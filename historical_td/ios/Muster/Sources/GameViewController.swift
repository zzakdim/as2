import UIKit
import WebKit
import StoreKit

/// Hosts the game (bundled HTML/JS in `Web/`) in a full-screen WKWebView and answers the
/// messages the game posts to `window.webkit.messageHandlers.muster`:
///
/// | type            | payload        | what happens                                        |
/// |-----------------|----------------|-----------------------------------------------------|
/// | `haptic`        | `kind`         | plays a Taptic Engine pattern (`Haptics`)           |
/// | `save`          | `json`         | stores the save locally and in iCloud               |
/// | `track`         | `name`,`props` | forwards an analytics event (`Analytics`)           |
/// | `requestReview` | —              | asks iOS to show the App Store rating prompt        |
/// | `ready`         | —              | replies with another device's iCloud save, if any   |
/// | `showRewardedAd`| `id`,`placement` | rewarded ad; replies `adResult(id, earned)`        |
/// | `showInterstitial`| `id`,`placement` | ad break between battles; replies `adResult`     |
/// | `purchase`      | `product`      | StoreKit 2 purchase (`Store`), replies `purchaseResult` |
/// | `restore`       | —              | Restore purchases                                   |
/// | `privacyChoices`| —              | Google consent form (EEA ad privacy choices)        |
/// | `openURL`       | `url`          | opens privacy/support pages in Safari               |
///
/// Native → game calls go through `window.MusterNative` (`pause`, `resume`, `cloudSave`, `adResult`,
/// `entitlements`, `price`, `purchaseResult`).
final class GameViewController: UIViewController {
    private var webView: WKWebView!
    private let saves = SaveStore()
    private let haptics = Haptics()

    override func loadView() {
        let content = WKUserContentController()
        content.add(WeakScriptHandler(self), name: "muster")

        // Hand the game its last save before any of its scripts run.
        #if DEBUG
        let build = "debug"
        #else
        let build = "release"
        #endif
        let links = Self.jsonString([
            "privacy": Bundle.main.object(forInfoDictionaryKey: "MusterPrivacyURL") as? String ?? "",
            "support": Bundle.main.object(forInfoDictionaryKey: "MusterSupportURL") as? String ?? "",
        ])
        let boot = "window.__MUSTER_SAVE__ = \(saves.loadJSON() ?? "null"); window.__MUSTER_VERSION__ = '\(Bundle.main.appVersion)'; "
            + "window.__MUSTER_BUILD__ = '\(build)'; window.__MUSTER_LINKS__ = \(links);"
        content.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let config = WKWebViewConfiguration()
        config.userContentController = content
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []   // Web Audio may start on the first tap
        config.suppressesIncrementalRendering = true

        let web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "LaunchBackground")
        web.scrollView.backgroundColor = UIColor(named: "LaunchBackground")
        web.scrollView.contentInsetAdjustmentBehavior = .never  // the page handles safe areas (env(safe-area-inset-*))
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        web.allowsLinkPreview = false
        web.allowsBackForwardNavigationGestures = false
        web.navigationDelegate = self
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }  // Safari ▸ Develop can inspect the game
        #endif
        webView = web
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        guard let index = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web") else {
            assertionFailure("Web/index.html missing from the bundle: run `python3 historical_td/ios/build_web.py`")
            return
        }
        webView.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
        saves.onCloudChange = { [weak self] json in self?.callGame("window.MusterNative && MusterNative.cloudSave(\(json))") }

        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(appPaused), name: UIApplication.willResignActiveNotification, object: nil)
        nc.addObserver(self, selector: #selector(appResumed), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    private var servicesStarted = false
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard !servicesStarted else { return }
        servicesStarted = true
        let store = Store.shared
        store.onPrice = { [weak self] name, price in self?.callGame("window.MusterNative && MusterNative.price(\(Self.jsonString(name)), \(Self.jsonString(price)))") }
        store.onEntitlements = { [weak self] owned in self?.callGame("window.MusterNative && MusterNative.entitlements(\(Self.jsonString(owned)))") }
        store.start()
        startAds()
    }

    /// Age screen first (asked once, in the game: a neutral "what year were you born?"), then consent
    /// (EEA), then the ads SDK. Ads are never requested before both are settled; under-13s get
    /// child-directed ads only.
    private var adsStarted = false
    private func startAds() {
        guard !adsStarted, servicesStarted, let child = AgeGate.isChild else { return }
        adsStarted = true
        Ads.configure(child: child)
        Consent.gather(from: self, child: child) { [weak self] canRequestAds in
            if canRequestAds { Ads.shared.start(); Ads.interstitial.start() }
            self?.callGame("window.MusterNative && MusterNative.privacyOptions && MusterNative.privacyOptions(\(Consent.privacyOptionsRequired))")
        }
    }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }   // swipes near the edges go to the game first
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }

    @objc private func appPaused() { callGame("window.MusterNative && MusterNative.pause()") }
    @objc private func appResumed() { callGame("window.MusterNative && MusterNative.resume()") }

    private func callGame(_ js: String) {
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    static func jsonString(_ value: Any) -> String {
        guard JSONSerialization.isValidJSONObject([value]),
              let data = try? JSONSerialization.data(withJSONObject: [value]),
              let text = String(data: data, encoding: .utf8) else { return "null" }
        return String(text.dropFirst().dropLast())   // strip the wrapping array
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
        case "requestReview":
            if let scene = view.window?.windowScene { AppStore.requestReview(in: scene) }
        case "ready":
            Task { await Store.shared.loadProducts(); await Store.shared.refreshEntitlements() }
            // Another device may have saved since this one last ran: let the game merge it in.
            if let json = saves.cloudJSON() { callGame("window.MusterNative && MusterNative.cloudSave(\(json))") }
            callGame("window.MusterNative && MusterNative.privacyOptions && MusterNative.privacyOptions(\(Consent.privacyOptionsRequired))")
            if AgeGate.isChild == nil { callGame("window.MusterNative && MusterNative.askAge && MusterNative.askAge()") }
        case "age":
            // The answer to the age screen: only whether the player is under 13 is kept.
            if AgeGate.isChild == nil, let child = body["child"] as? Bool { AgeGate.isChild = child; startAds() }
        case "showRewardedAd":
            let id = (body["id"] as? NSNumber)?.intValue ?? 0
            Ads.shared.showRewarded(from: self) { [weak self] outcome in
                self?.callGame("window.MusterNative.adResult(\(id), \(outcome == .earned))")
            }
        case "showInterstitial":
            let id = (body["id"] as? NSNumber)?.intValue ?? 0
            Ads.interstitial.showInterstitial(from: self) { [weak self] shown in
                self?.callGame("window.MusterNative.adResult(\(id), \(shown))")
            }
        case "purchase":
            let product = body["product"] as? String ?? ""
            Task { [weak self] in
                let (ok, message) = await Store.shared.purchase(product)
                self?.callGame("window.MusterNative.purchaseResult(\(Self.jsonString(product)), \(ok), \(Self.jsonString(message ?? "")))")
            }
        case "restore":
            Task { [weak self] in
                let message = await Store.shared.restore()
                self?.callGame("window.MusterNative.purchaseResult('', false, \(Self.jsonString(message)))")
            }
        case "privacyChoices":
            Consent.showPrivacyOptions(from: self)
        case "openURL":
            if let text = body["url"] as? String, let url = URL(string: text), url.scheme == "https" { UIApplication.shared.open(url) }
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
        if url.isFileURL || url.scheme == "about" || url.scheme == "data" || url.scheme == "blob" { return decisionHandler(.allow) }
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
