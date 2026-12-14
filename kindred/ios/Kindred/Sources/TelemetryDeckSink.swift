import CryptoKit
import Foundation
import UIKit

/// Sends the game's analytics events to TelemetryDeck (telemetrydeck.com), the same anonymous setup
/// Pup Blast uses (`pup_blast/www/js/analytics.js`), without an SDK:
/// - no names, emails or advertising IDs; each install gets a random ID that is SHA-256 hashed
///   before it leaves the phone, so a signal can't be traced back to a person;
/// - signals are kept in a small queue (UserDefaults) and sent in batches every few seconds and when
///   the app goes to the background; offline signals wait for the next try;
/// - debug builds send as test mode, which TelemetryDeck keeps apart from real data;
/// - the standard `TelemetryDeck.*` fields its own SDKs attach are filled in, so the built-in
///   dashboards (versions, OS, devices, languages, new users, retention) work.
/// Events arrive on the main thread (WKScriptMessageHandler, AppDelegate) and everything here runs there.
final class TelemetryDeckSink: AnalyticsSink {
    private let appID: String
    private let namespace: String
    private let endpoint = URL(string: "https://nom.telemetrydeck.com/v2/")!
    private let defaults = UserDefaults.standard
    private let installKey: String
    private let queueKey: String
    private let maxQueue = 300
    private let flushDelay: TimeInterval = 10
    private let resumeAfter: TimeInterval = 30 * 60

    private var install: [String: Any]
    private let clientUser: String
    private var sessionID = UUID().uuidString
    private var queue: [[String: Any]]
    private var flushScheduled = false
    private var sending = false
    private var backgroundedAt: Date?
    private let fixed: [String: String]
    private let console = ConsoleAnalytics()

    init(appID: String, namespace: String) {
        self.appID = appID
        self.namespace = namespace
        let key = namespace.lowercased()
        installKey = "\(key).telemetry.install"
        queueKey = "\(key).telemetry.queue"

        var rec = defaults.dictionary(forKey: installKey) ?? [:]
        let isNew = (rec["id"] as? String) == nil
        if isNew { rec = ["id": UUID().uuidString, "since": Date().timeIntervalSince1970, "sessions": 0, "days": 0] }
        install = rec
        let digest = SHA256.hash(data: Data((((rec["id"] as? String) ?? "") + key).utf8))
        clientUser = digest.map { String(format: "%02x", $0) }.joined()
        queue = (defaults.array(forKey: queueKey) as? [[String: Any]]) ?? []
        fixed = TelemetryDeckSink.deviceInfo(namespace: namespace)
        countSession()

        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(didEnterBackground), name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(willEnterForeground), name: UIApplication.willEnterForegroundNotification, object: nil)

        if isNew { log("TelemetryDeck.Acquisition.newInstallDetected", [:]) }
        if !queue.isEmpty { scheduleFlush() }
    }

    // MARK: AnalyticsSink

    func log(_ name: String, _ props: [String: Any]) {
        #if DEBUG
        console.log(name, props)
        #endif
        var payload = fixed
        let since = Date(timeIntervalSince1970: (install["since"] as? Double) ?? Date().timeIntervalSince1970)
        payload["TelemetryDeck.Acquisition.firstSessionDate"] = Self.dayFormatter.string(from: since)
        payload["TelemetryDeck.Retention.totalSessionsCount"] = String((install["sessions"] as? Int) ?? 0)
        payload["TelemetryDeck.Retention.distinctDaysUsed"] = String((install["days"] as? Int) ?? 0)
        payload["TelemetryDeck.Device.orientation"] = UIDevice.current.orientation.isLandscape ? "Landscape" : "Portrait"
        if let style = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first?.traitCollection.userInterfaceStyle {
            payload["TelemetryDeck.UserPreference.colorScheme"] = style == .dark ? "Dark" : "Light"
        }
        payload["TelemetryDeck.Accessibility.isReduceMotionEnabled"] = UIAccessibility.isReduceMotionEnabled ? "true" : "false"
        payload["\(namespace).daysSinceInstall"] = String(Int(Date().timeIntervalSince(since) / 86400))
        var floatValue: Double?
        for (key, value) in props {
            if key == "_value" { floatValue = (value as? NSNumber)?.doubleValue; continue }
            if let text = Self.text(value) { payload["\(namespace).\(key)"] = text }
        }
        var signal: [String: Any] = [
            "sessionID": sessionID, "type": name, "payload": payload,
            "receivedAt": Self.isoFormatter.string(from: Date()),
        ]
        if let floatValue, floatValue.isFinite { signal["floatValue"] = floatValue }
        #if DEBUG
        signal["isTestMode"] = true
        #endif
        queue.append(signal)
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
        guard !appID.isEmpty else { queue.removeAll(); persist(); completion?(); return } // no app ID yet: send nothing
        guard !sending, !queue.isEmpty else { completion?(); return }
        let batch = Array(queue.prefix(50))
        let body = batch.map { signal -> [String: Any] in
            var s = signal
            s["appID"] = appID
            s["clientUser"] = clientUser
            s["telemetryClientVersion"] = "\(namespace) 1"
            return s
        }
        guard let data = try? JSONSerialization.data(withJSONObject: body) else {
            queue.removeFirst(batch.count); persist(); completion?(); return // a signal that can't be encoded never will be
        }
        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.setValue("application/json; charset=utf-8", forHTTPHeaderField: "Content-Type")
        request.httpBody = data
        sending = true
        URLSession.shared.dataTask(with: request) { [weak self] _, response, _ in
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            DispatchQueue.main.async {
                guard let self else { completion?(); return }
                self.sending = false
                // Sent, or rejected for good (4xx): drop them. Network errors keep them for the next try.
                if (200..<500).contains(status) {
                    self.queue.removeFirst(min(batch.count, self.queue.count))
                    self.persist()
                }
                if !self.queue.isEmpty && status != 0 { self.scheduleFlush() }
                completion?()
            }
        }.resume()
    }

    private func persist() {
        defaults.set(queue, forKey: queueKey)
    }

    // MARK: Sessions

    private func countSession() {
        let today = Self.dayFormatter.string(from: Date())
        install["sessions"] = ((install["sessions"] as? Int) ?? 0) + 1
        if install["lastDay"] as? String != today {
            install["days"] = ((install["days"] as? Int) ?? 0) + 1
            install["lastDay"] = today
        }
        defaults.set(install, forKey: installKey)
    }

    @objc private func didEnterBackground() {
        backgroundedAt = Date()
        let app = UIApplication.shared
        var task = UIBackgroundTaskIdentifier.invalid
        task = app.beginBackgroundTask { app.endBackgroundTask(task); task = .invalid }
        flush {
            if task != .invalid { app.endBackgroundTask(task); task = .invalid }
        }
    }

    // Back after half an hour away: a new session, as TelemetryDeck's own SDK counts them.
    @objc private func willEnterForeground() {
        defer { backgroundedAt = nil }
        guard let away = backgroundedAt, Date().timeIntervalSince(away) > resumeAfter else { return }
        sessionID = UUID().uuidString
        countSession()
        log("app_open", ["resumed": true])
    }

    // MARK: Helpers

    private static func text(_ value: Any) -> String? {
        if let number = value as? NSNumber {
            if CFGetTypeID(number) == CFBooleanGetTypeID() { return number.boolValue ? "true" : "false" }
            return number.stringValue
        }
        if let string = value as? String { return string }
        return nil // nested objects and null are left out
    }

    private static let isoFormatter: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    private static let dayFormatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = Calendar(identifier: .gregorian)
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    // The fields that don't change while the app runs (names from docs.telemetrydeck.com/ingest/default-parameters/).
    private static func deviceInfo(namespace: String) -> [String: String] {
        let info = Bundle.main.infoDictionary ?? [:]
        let version = info["CFBundleShortVersionString"] as? String ?? "0"
        let build = info["CFBundleVersion"] as? String ?? "0"
        let device = UIDevice.current
        let os = device.userInterfaceIdiom == .pad ? "iPadOS" : "iOS"
        let parts = device.systemVersion.split(separator: ".").map(String.init)
        var system = utsname()
        uname(&system)
        let model = withUnsafePointer(to: &system.machine) {
            $0.withMemoryRebound(to: CChar.self, capacity: MemoryLayout.size(ofValue: system.machine)) { String(cString: $0) }
        }
        let screen = UIScreen.main
        var out: [String: String] = [
            "TelemetryDeck.AppInfo.version": version,
            "TelemetryDeck.AppInfo.buildNumber": build,
            "TelemetryDeck.AppInfo.versionAndBuildNumber": "\(version) (build \(build))",
            "TelemetryDeck.Device.platform": os,
            "TelemetryDeck.Device.operatingSystem": os,
            "TelemetryDeck.Device.modelName": model,
            "TelemetryDeck.Device.systemVersion": device.systemVersion,
            "TelemetryDeck.Device.systemMajorVersion": parts.first ?? "",
            "TelemetryDeck.Device.systemMajorMinorVersion": parts.prefix(2).joined(separator: "."),
            "TelemetryDeck.Device.screenResolutionWidth": String(Int(screen.nativeBounds.width)),
            "TelemetryDeck.Device.screenResolutionHeight": String(Int(screen.nativeBounds.height)),
            "TelemetryDeck.Device.screenScaleFactor": String(Double(screen.scale)),
            "TelemetryDeck.Device.timeZone": TimeZone.current.identifier,
            "TelemetryDeck.SDK.name": namespace,
            "\(namespace).version": version,
        ]
        if let locale = Locale.preferredLanguages.first {
            out["TelemetryDeck.RunContext.locale"] = locale
            out["TelemetryDeck.UserPreference.language"] = String(locale.split(separator: "-").first ?? "")
        }
        if let region = Locale.current.region?.identifier { out["TelemetryDeck.UserPreference.region"] = region }
        return out
    }
}
