import CryptoKit
import Foundation
import UIKit

/// In-house gameplay statistics (as2/analytics): sends the game's analytics events to our own Cloudflare
/// Worker. Source of truth: as2/analytics/client/HomeAnalyticsSink.swift. Each Swift game has a copy;
/// `node analytics/tools/sync.js` refreshes them and the analytics tests fail when a copy drifts.
///
/// Anonymous by design, so it is safe for young players:
/// - no names, emails, advertising IDs, IP addresses or locations; each install gets a random ID that is
///   SHA-256 hashed (with the game's name) before it leaves the phone;
/// - only what the game logs is sent, plus version, OS, device model and the phone's language and region setting.
/// Events wait in a small queue (UserDefaults) and go out in batches every few seconds and when the app goes
/// to the background; offline events wait for the next try. Debug builds send as test data, which the
/// dashboard keeps apart. With an empty `endpoint` nothing is kept or sent.
/// Events arrive on the main thread (WKScriptMessageHandler, AppDelegate) and everything here runs there.
final class HomeAnalyticsSink: AnalyticsSink {
    /// The Worker's ingest URL, e.g. https://game-stats.<account>.workers.dev/e (see as2/analytics/README.md).
    static let endpoint = "https://game-stats.bonepile-games.workers.dev/e"

    static var isEnabled: Bool { !endpoint.isEmpty }

    private let app: String
    private let url: URL?
    private let defaults = UserDefaults.standard
    private let installKey: String
    private let queueKey: String
    private let maxQueue = 300
    private let batchSize = 50
    private let flushDelay: TimeInterval = 8
    private let resumeAfter: TimeInterval = 30 * 60

    private let since: Date
    private let user: String
    private var sessionID = UUID().uuidString
    private var queue: [[String: Any]]
    private var flushScheduled = false
    private var sending = false
    private var backgroundedAt: Date?
    private let ctx: [String: Any]
    private let version: String
    private let logsResume: Bool

    /// - app: the game's slug on the dashboard (e.g. "magicboba").
    /// - reuseInstallKey: a UserDefaults key holding an older install record (`id`, `since`), such as
    ///   TelemetryDeckSink's, so installs from before this sink keep their start day.
    /// - logsResume: log `app_open` (resumed) when the app comes back after half an hour away, which starts
    ///   a new session. Other sinks keep their own copy of that event to themselves, so leave it on.
    init(app: String, reuseInstallKey: String? = nil, logsResume: Bool = true) {
        self.app = app
        self.logsResume = logsResume
        url = Self.endpoint.isEmpty ? nil : URL(string: Self.endpoint)
        installKey = "\(app).home.install"
        queueKey = "\(app).home.queue"

        var rec = defaults.dictionary(forKey: installKey) ?? [:]
        if (rec["id"] as? String) == nil {
            let store = defaults // a closure can't capture self until every property is set
            let old = reuseInstallKey.flatMap { store.dictionary(forKey: $0) } ?? [:]
            rec = [
                "id": (old["id"] as? String) ?? UUID().uuidString,
                "since": (old["since"] as? Double) ?? Date().timeIntervalSince1970,
            ]
            defaults.set(rec, forKey: installKey)
        }
        since = Date(timeIntervalSince1970: (rec["since"] as? Double) ?? Date().timeIntervalSince1970)
        let digest = SHA256.hash(data: Data("\((rec["id"] as? String) ?? ""):\(app):home".utf8))
        user = digest.map { String(format: "%02x", $0) }.joined()
        queue = (defaults.array(forKey: queueKey) as? [[String: Any]]) ?? []
        if url == nil { queue = []; defaults.removeObject(forKey: queueKey) }
        version = (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String) ?? "0"
        ctx = Self.deviceInfo()

        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(didEnterBackground), name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(willEnterForeground), name: UIApplication.willEnterForegroundNotification, object: nil)
        if !queue.isEmpty { scheduleFlush() }
    }

    // MARK: AnalyticsSink

    func log(_ name: String, _ props: [String: Any]) {
        guard url != nil, !name.hasPrefix("TelemetryDeck.") else { return }
        var p: [String: Any] = [:]
        var value: Double?
        for (key, raw) in props {
            if key == "_value" { value = (raw as? NSNumber)?.doubleValue; continue }
            if let v = Self.plain(raw) { p[key] = v }
        }
        p["daysSinceInstall"] = Int(Date().timeIntervalSince(since) / 86400)
        var event: [String: Any] = [
            "type": name, "t": Int(Date().timeIntervalSince1970 * 1000), "sid": sessionID, "v": version, "p": p,
        ]
        if let value, value.isFinite { event["n"] = value }
        #if DEBUG
        event["test"] = true
        #endif
        queue.append(event)
        if queue.count > maxQueue { queue.removeFirst(queue.count - maxQueue) }
        persist()
        scheduleFlush()
    }

    // MARK: Sending

    private func scheduleFlush() {
        guard !flushScheduled else { return }
        flushScheduled = true
        DispatchQueue.main.asyncAfter(deadline: .now() + flushDelay) { [weak self] in
            self?.flushScheduled = false
            self?.flush()
        }
    }

    private func flush(completion: (() -> Void)? = nil) {
        guard let url, !sending, !queue.isEmpty else { completion?(); return }
        // Test events never mix with real ones: each batch is one or the other.
        let test = (queue[0]["test"] as? Bool) ?? false
        var picked: [Int] = []
        for (i, e) in queue.enumerated() where ((e["test"] as? Bool) ?? false) == test {
            picked.append(i)
            if picked.count == batchSize { break }
        }
        let events = picked.map { i -> [String: Any] in var e = queue[i]; e.removeValue(forKey: "test"); return e }
        var context = ctx
        context["test"] = test
        let body: [String: Any] = ["app": app, "user": user, "first": Self.dayFormatter.string(from: since), "ctx": context, "events": events]
        guard let data = try? JSONSerialization.data(withJSONObject: body) else {
            drop(picked); completion?(); return // events that can't be encoded never will be
        }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = data
        sending = true
        URLSession.shared.dataTask(with: request) { [weak self] _, response, _ in
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            DispatchQueue.main.async {
                guard let self else { completion?(); return }
                self.sending = false
                // Stored, or refused for good (4xx): drop them. Network and server errors keep them for the next try.
                // New events are only ever appended, so the picked indices still point at the same events.
                if (200..<500).contains(status) { self.drop(picked) }
                if !self.queue.isEmpty && status != 0 && status < 500 { self.scheduleFlush() }
                completion?()
            }
        }.resume()
    }

    private func drop(_ indices: [Int]) {
        for i in indices.sorted(by: >) where i < queue.count { queue.remove(at: i) }
        persist()
    }

    private func persist() {
        defaults.set(queue, forKey: queueKey)
    }

    // MARK: Sessions

    @objc private func didEnterBackground() {
        backgroundedAt = Date()
        let app = UIApplication.shared
        var task = UIBackgroundTaskIdentifier.invalid
        task = app.beginBackgroundTask { app.endBackgroundTask(task); task = .invalid }
        flush {
            if task != .invalid { app.endBackgroundTask(task); task = .invalid }
        }
    }

    @objc private func willEnterForeground() {
        defer { backgroundedAt = nil }
        guard let away = backgroundedAt, Date().timeIntervalSince(away) > resumeAfter else { return }
        sessionID = UUID().uuidString
        if logsResume { log("app_open", ["resumed": true]) }
    }

    // MARK: Helpers

    /// Strings, numbers and booleans pass; nested objects and null are left out.
    private static func plain(_ value: Any) -> Any? {
        if let number = value as? NSNumber {
            if CFGetTypeID(number) == CFBooleanGetTypeID() { return number.boolValue }
            return number
        }
        if let string = value as? String { return string }
        return nil
    }

    private static let dayFormatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "UTC")
        f.calendar = Calendar(identifier: .gregorian)
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    private static func deviceInfo() -> [String: Any] {
        let device = UIDevice.current
        var system = utsname()
        uname(&system)
        let model = withUnsafeBytes(of: system.machine) { raw in
            String(decoding: raw.prefix(while: { $0 != 0 }), as: UTF8.self)
        }
        var out: [String: Any] = [
            "p": device.userInterfaceIdiom == .pad ? "iPadOS" : "iOS",
            "os": device.systemVersion,
            "m": model,
        ]
        if let locale = Locale.preferredLanguages.first {
            out["l"] = String(locale.split(separator: "-").first ?? "")
        }
        if let region = Locale.current.region?.identifier { out["r"] = region }
        return out
    }
}

/// Hands every event to several sinks (e.g. TelemetryDeck and our own Worker).
struct FanOutSink: AnalyticsSink {
    let sinks: [AnalyticsSink]

    func log(_ name: String, _ props: [String: Any]) {
        for sink in sinks { sink.log(name, props) }
    }
}
