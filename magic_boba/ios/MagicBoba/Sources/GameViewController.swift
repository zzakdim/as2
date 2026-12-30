import UIKit
import WebKit
import StoreKit

/// Hosts the game (bundled HTML/JS in `Web/`) in a full-screen WKWebView and answers the
/// messages the game posts to `window.webkit.messageHandlers.boba`:
///
/// | type             | payload                 | what happens                                   |
/// |------------------|-------------------------|------------------------------------------------|
/// | `haptic`         | `kind`                  | plays a Taptic Engine pattern (`Haptics`)      |
/// | `save`           | `json`                  | stores the save locally and in iCloud          |
/// | `track`          | `name`, `props`         | forwards an analytics event (`Analytics`)      |
/// | `showRewardedAd` | `id`, `placement`       | shows a rewarded ad, replies `adResult`        |
/// | `showInterstitial` | `id`, `placement`     | shows an interstitial, replies `adResult` when closed |
/// | `requestReview`  | —                       | asks iOS to show the App Store rating prompt   |
/// | `ready`          | —                       | replies with purchases, prices, privacy options, iCloud save |
/// | `purchase`       | `product`               | StoreKit 2 purchase (`Store`)                  |
/// | `restore`        | —                       | Restore purchases (`AppStore.sync`)            |
/// | `gameCenter`     | `kind`, ids, values     | leaderboard score / achievement progress       |
/// | `dailyScore`     | `board`, `value`, `day` | Daily Brew moves (context = day), replies `dailyRank` |
/// | `dailyRanks`     | `board`                 | today's live and yesterday's final rank → `dailyRank` |
/// | `showGameCenter` | —                       | Game Center dashboard                          |
/// | `privacyChoices` | —                       | Google consent form (EEA ad privacy choices)   |
/// | `openURL`        | `url`                   | opens privacy/support pages in Safari          |
/// | `remind`         | `id`, `ask`             | notification permission (asks iOS if `ask`) → `remindResult` |
/// | `reminders`      | `items`                 | replaces the pending local reminders (`Reminders`) |
/// | `share`          | `text`                  | iOS share sheet with the player's Daily Brew result |
///
/// Native → game calls go through `window.BobaNative` (`adResult`, `pause`, `resume`,
/// `entitlements`, `purchaseResult`, `price`, `privacyOptions`, `cloudSave`, `pad`, `dailyRank`, `remindResult`).
final class GameViewController: UIViewController {
    private var webView: WKWebView!
    private let saves = SaveStore()
    private let haptics = Haptics()
    private var controllers: Controllers?

    override func loadView() {
        let content = WKUserContentController()
        content.add(WeakScriptHandler(self), name: "boba")

        // Hand the game its last save before any of its scripts run.
        #if DEBUG
        let build = "debug"
        #else
        let build = "release"   // hides developer mode in App Store builds
        #endif
        let links = Self.jsonString([
            "privacy": Bundle.main.object(forInfoDictionaryKey: "BobaPrivacyURL") as? String ?? "",
            "support": Bundle.main.object(forInfoDictionaryKey: "BobaSupportURL") as? String ?? "",
        ])
        let boot = "window.__BOBA_SAVE__ = \(saves.loadJSON() ?? "null"); window.__BOBA_VERSION__ = '\(Bundle.main.appVersion)'; "
            + "window.__BOBA_BUILD__ = '\(build)'; window.__BOBA_LINKS__ = \(links);"
        content.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let config = WKWebViewConfiguration()
        config.userContentController = content
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []   // Web Audio may start on the first tap
        config.suppressesIncrementalRendering = true           // no half-drawn first frame

        let web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "LaunchBackground")
        web.scrollView.backgroundColor = UIColor(named: "LaunchBackground")
        web.scrollView.contentInsetAdjustmentBehavior = .never  // the page handles safe areas itself (env(safe-area-inset-*))
        web.scrollView.bounces = false
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        web.allowsLinkPreview = false
        web.allowsBackForwardNavigationGestures = false
        web.navigationDelegate = self
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }  // Safari ▸ Develop menu can inspect the game
        #endif
        webView = web
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        guard let index = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web") else {
            assertionFailure("Web/index.html missing from the bundle: run `python3 magic_boba/ios/build_web.py`")
            return
        }
        webView.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())

        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(appPaused), name: UIApplication.willResignActiveNotification, object: nil)
        nc.addObserver(self, selector: #selector(appResumed), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .bottom }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }

    private var servicesStarted = false
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard !servicesStarted else { return }
        servicesStarted = true
        GameCenter.shared.authenticate(presentingFrom: self)
        saves.onCloudChange = { [weak self] json in self?.callGame("window.BobaNative && BobaNative.cloudSave(\(json))") }
        controllers = Controllers { [weak self] button in self?.callGame("window.BobaNative && BobaNative.pad(\(Self.jsonString(button)))") }
        let store = Store.shared
        store.onPrice = { [weak self] name, price in self?.callGame("window.BobaNative && BobaNative.price(\(Self.jsonString(name)), \(Self.jsonString(price)))") }
        store.onEntitlements = { [weak self] owned in self?.callGame("window.BobaNative && BobaNative.entitlements(\(Self.jsonString(owned)))") }
        store.start()
        startAds()
    }

    /// Age screen first (asked once, in the game: a neutral "what year were you born?"), then consent
    /// (EEA), then the ads SDK. Ads are never requested before both are settled; under-13s get
    /// child-directed, non-personalised ads only.
    private var adsStarted = false
    private func startAds() {
        guard !adsStarted, servicesStarted, let child = AgeGate.isChild else { return }
        adsStarted = true
        Ads.configure(child: child)
        Consent.gather(from: self, child: child) { [weak self] canRequestAds in
            if canRequestAds { Ads.shared.start(); Ads.interstitial.start() }
            self?.callGame("window.BobaNative && BobaNative.privacyOptions && BobaNative.privacyOptions(\(Consent.privacyOptionsRequired))")
        }
    }

    /// Encodes a value as a JavaScript literal (JSON is valid JS), so text from the App Store
    /// (prices, names) can never break out of the string.
    static func jsonString(_ value: Any) -> String {
        guard JSONSerialization.isValidJSONObject([value]),
              let data = try? JSONSerialization.data(withJSONObject: [value]),
              let text = String(data: data, encoding: .utf8) else { return "null" }
        return String(text.dropFirst().dropLast())   // unwrap the [ ]
    }

    @objc private func appPaused() { callGame("window.BobaNative && window.BobaNative.pause()") }
    @objc private func appResumed() { callGame("window.BobaNative && window.BobaNative.resume()") }

    private func sendDailyRank(_ info: [String: Any]) {
        callGame("window.BobaNative && BobaNative.dailyRank && BobaNative.dailyRank(\(Self.jsonString(info)))")
    }

    private func callGame(_ js: String) {
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    fileprivate func handle(_ body: [String: Any]) {
        guard let type = body["type"] as? String else { return }
        switch type {
        case "haptic":
            haptics.play(body["kind"] as? String ?? "")
        case "save":
            if let json = body["json"] as? String { saves.store(json: json) }
        case "track":
            Analytics.shared.log(body["name"] as? String ?? "unknown", body["props"] as? [String: Any] ?? [:])
        case "showRewardedAd":
            let id = (body["id"] as? NSNumber)?.intValue ?? 0
            Ads.shared.showRewarded(from: self) { [weak self] outcome in
                self?.callGame("window.BobaNative.adResult(\(id), \(outcome == .earned), '\(outcome.rawValue)')")
            }
        case "showInterstitial":
            let id = (body["id"] as? NSNumber)?.intValue ?? 0
            Ads.interstitial.showInterstitial(from: self) { [weak self] shown in
                self?.callGame("window.BobaNative.adResult(\(id), \(shown), '\(shown ? "closed" : "unavailable")')")
            }
        case "requestReview":
            if let scene = view.window?.windowScene { AppStore.requestReview(in: scene) }
        case "ready":
            Task { await Store.shared.loadProducts(); await Store.shared.refreshEntitlements() }
            // Another device may have saved since this one last ran: let the game merge it in.
            if let json = saves.cloudJSON() { callGame("window.BobaNative && BobaNative.cloudSave(\(json))") }
            callGame("window.BobaNative && BobaNative.privacyOptions && BobaNative.privacyOptions(\(Consent.privacyOptionsRequired))")
            if AgeGate.isChild == nil { callGame("window.BobaNative && BobaNative.askAge && BobaNative.askAge()") }
            Links.shared.gameReady { [weak self] path in self?.callGame("window.BobaNative && BobaNative.openLink && BobaNative.openLink(\(Self.jsonString(path)))") }
        case "age":
            // The answer to the age screen: only whether the player is under 13 is kept.
            if AgeGate.isChild == nil, let child = body["child"] as? Bool { AgeGate.isChild = child; startAds() }
        case "purchase":
            let product = body["product"] as? String ?? ""
            Task { [weak self] in
                let (ok, message) = await Store.shared.purchase(product)
                self?.callGame("window.BobaNative.purchaseResult(\(Self.jsonString(product)), \(ok), \(Self.jsonString(message ?? "")))")
            }
        case "restore":
            Task { [weak self] in
                let message = await Store.shared.restore()
                self?.callGame("window.BobaNative.purchaseResult('', false, \(Self.jsonString(message)))")
            }
        case "gameCenter":
            if body["kind"] as? String == "score", let board = body["board"] as? String, let value = (body["value"] as? NSNumber)?.intValue {
                GameCenter.shared.submit(score: value, leaderboard: board)
            } else if body["kind"] as? String == "achievement", let id = body["id"] as? String, let percent = (body["percent"] as? NSNumber)?.doubleValue {
                GameCenter.shared.report(achievement: id, percent: percent)
            }
        case "dailyScore":
            if let board = body["board"] as? String, let value = (body["value"] as? NSNumber)?.intValue,
               let day = (body["day"] as? NSNumber)?.intValue {
                GameCenter.shared.submitDaily(moves: value, leaderboard: board, day: day) { [weak self] info in self?.sendDailyRank(info) }
            }
        case "dailyRanks":
            if let board = body["board"] as? String {
                GameCenter.shared.loadDailyRanks(leaderboard: board, includePrevious: true) { [weak self] info in self?.sendDailyRank(info) }
            }
        case "showGameCenter":
            GameCenter.shared.showDashboard(from: self)
        case "privacyChoices":
            Consent.showPrivacyOptions(from: self)
        case "openURL":
            if let text = body["url"] as? String, let url = URL(string: text), url.scheme == "https" { UIApplication.shared.open(url) }
        case "remind":
            let id = (body["id"] as? NSNumber)?.intValue ?? 0
            Reminders.status(ask: body["ask"] as? Bool ?? false) { [weak self] status in
                self?.callGame("window.BobaNative.remindResult(\(id), '\(status)')")
            }
        case "reminders":
            Reminders.schedule(body["items"] as? [[String: Any]] ?? [])
        case "share":
            guard let text = body["text"] as? String, !text.isEmpty, presentedViewController == nil else { return }
            let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
            sheet.completionWithItemsHandler = { activity, completed, _, _ in
                Analytics.shared.log(completed ? "share_done" : "share_cancel", ["kind": "daily", "activity": activity?.rawValue ?? ""])
            }
            if let pop = sheet.popoverPresentationController { // iPad: anchor the popover to the middle of the screen
                pop.sourceView = view
                pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
                pop.permittedArrowDirections = []
            }
            present(sheet, animated: true)
        default:
            break
        }
    }
}

extension GameViewController: WKNavigationDelegate {
    // Keep the game inside the app: local files load here, web links open in Safari.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if url.isFileURL || url.scheme == "about" { return decisionHandler(.allow) }
        if url.scheme == "https" || url.scheme == "http" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    // If iOS kills the web content process (memory pressure), reload: the save is in UserDefaults.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }
}

/// Avoids the retain cycle WKUserContentController would otherwise create with the controller.
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: GameViewController?
    init(_ target: GameViewController) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        target?.handle(body)
    }
}
