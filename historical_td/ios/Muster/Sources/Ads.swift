import UIKit
#if canImport(GoogleMobileAds)
import GoogleMobileAds
#endif

/// How a rewarded ad ended. The game only grants the hint or extra tray for `.earned`.
enum AdOutcome: String {
    case earned       // watched to the end: give the reward
    case closed       // player closed it early
    case unavailable  // no ad loaded (offline, no fill, SDK not set up)
}

protocol RewardedAdProvider: AnyObject {
    func start()
    func showRewarded(from controller: UIViewController, completion: @escaping (AdOutcome) -> Void)
}

/// Full-screen ad between levels. `completion(shown)` runs once it is closed, or at once with
/// `false` if none is ready.
protocol InterstitialAdProvider: AnyObject {
    func start()
    func showInterstitial(from controller: UIViewController, completion: @escaping (Bool) -> Void)
}

/// The answer to the game's neutral age screen, kept on this device. Only "under 13 or not" is stored,
/// never the year. `nil` until the player has answered; ads don't start before that.
enum AgeGate {
    private static let key = "muster.ageGate.child"
    static var isChild: Bool? {
        get { UserDefaults.standard.object(forKey: key) as? Bool }
        set { UserDefaults.standard.set(newValue, forKey: key) }
    }
}

enum Ads {
    /// Must run before the ads SDK starts. Everyone gets general-audience (G) ads; under-13s are also
    /// tagged child-directed and under the age of consent, so Google serves them only family-safe ads.
    static func configure(child: Bool) {
        #if canImport(GoogleMobileAds)
        let config = MobileAds.shared.requestConfiguration
        config.maxAdContentRating = .general
        if child {
            config.tagForChildDirectedTreatment = true
            config.tagForUnderAgeOfConsent = true
        }
        #endif
    }

    /// Uses Google AdMob when its Swift package is added to the project (see ios/README.md);
    /// until then a simulated ad runs, so the whole flow can be tested without an ad account.
    static let shared: RewardedAdProvider = {
        #if canImport(GoogleMobileAds)
        return AdMobRewardedProvider(adUnitID: AdMobRewardedProvider.unitIDFromInfoPlist)
        #else
        return SimulatedRewardedAd()
        #endif
    }()

    static let interstitial: InterstitialAdProvider = {
        #if canImport(GoogleMobileAds)
        return AdMobInterstitialProvider(adUnitID: AdMobInterstitialProvider.unitIDFromInfoPlist)
        #else
        return SimulatedInterstitialAd()
        #endif
    }()
}

// MARK: - Simulated ad (default; no SDK needed)

/// A 3-second stand-in for a real rewarded ad, presented natively like a real one would be.
final class SimulatedRewardedAd: RewardedAdProvider {
    func start() {}

    func showRewarded(from controller: UIViewController, completion: @escaping (AdOutcome) -> Void) {
        let ad = SimulatedAdViewController(completion: completion)
        ad.modalPresentationStyle = .overFullScreen
        ad.modalTransitionStyle = .crossDissolve
        controller.present(ad, animated: true)
    }
}

/// A 3-second stand-in for a real interstitial.
final class SimulatedInterstitialAd: InterstitialAdProvider {
    func start() {}

    func showInterstitial(from controller: UIViewController, completion: @escaping (Bool) -> Void) {
        let ad = SimulatedAdViewController(message: "A real interstitial ad will play here\nonce AdMob is connected.", closeTitle: "Close") { _ in completion(true) }
        ad.modalPresentationStyle = .overFullScreen
        ad.modalTransitionStyle = .crossDissolve
        controller.present(ad, animated: true)
    }
}

private final class SimulatedAdViewController: UIViewController {
    private let completion: (AdOutcome) -> Void
    private let message: String
    private let closeTitle: String
    private var remaining = 3
    private var timer: Timer?
    private let countdown = UILabel()

    init(message: String = "A real rewarded ad will play here\nonce AdMob is connected.", closeTitle: String = "Close (no reward)",
         completion: @escaping (AdOutcome) -> Void) {
        self.completion = completion
        self.message = message
        self.closeTitle = closeTitle
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("not used") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor.black.withAlphaComponent(0.85)

        let title = UILabel()
        title.text = "📺 Simulated ad"
        title.font = .systemFont(ofSize: 26, weight: .bold)
        title.textColor = .white

        let body = UILabel()
        body.text = message
        body.numberOfLines = 0
        body.textAlignment = .center
        body.textColor = UIColor.white.withAlphaComponent(0.8)

        countdown.font = .monospacedDigitSystemFont(ofSize: 44, weight: .heavy)
        countdown.textColor = .white
        countdown.text = "\(remaining)"

        let close = UIButton(type: .system)
        close.setTitle(closeTitle, for: .normal)
        close.tintColor = UIColor.white.withAlphaComponent(0.7)
        close.addTarget(self, action: #selector(closeEarly), for: .touchUpInside)

        let stack = UIStackView(arrangedSubviews: [title, body, countdown, close])
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 18
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            stack.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 24),
        ])

        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.tick() }
    }

    private func tick() {
        remaining -= 1
        countdown.text = remaining > 0 ? "\(remaining)" : "✓"
        if remaining <= 0 { finish(.earned) }
    }

    @objc private func closeEarly() { finish(.closed) }

    private func finish(_ outcome: AdOutcome) {
        timer?.invalidate()
        timer = nil
        dismiss(animated: true) { [completion] in completion(outcome) }
    }
}

// MARK: - Google AdMob (compiled only when the GoogleMobileAds package is added)

#if canImport(GoogleMobileAds)
import GoogleMobileAds

/// The app does not track (no App Tracking Transparency prompt, App Privacy says "not used to track"),
/// so every ad request asks for non-personalized ads only (npa=1), as Mole Patch does after its 2.1 tracking rejection.
func nonPersonalizedRequest() -> Request {
    let request = Request()
    let extras = Extras()
    extras.additionalParameters = ["npa": "1"]
    request.register(extras)
    return request
}

/// Rewarded ads through Google Mobile Ads SDK 12.x (the Swift-named API: `MobileAds`, `RewardedAd`,
/// `Request`, `FullScreenContentDelegate`). If you use SDK 11.x, the same calls carry a `GAD` prefix.
/// NOT compiled or tested in this repo yet. Build it once with the package added, then test with
/// Google's test ad unit before switching to your own.
final class AdMobRewardedProvider: NSObject, RewardedAdProvider, FullScreenContentDelegate {
    /// Google's public test unit. Put your real unit ID in Info.plist under `MusterRewardedAdUnitID`.
    static let testUnitID = "ca-app-pub-3940256099942544/1712485313"
    static var unitIDFromInfoPlist: String {
        #if DEBUG
        return testUnitID   // Xcode runs show Google's test ads: tapping your own live ads breaks AdMob policy
        #else
        return (Bundle.main.object(forInfoDictionaryKey: "MusterRewardedAdUnitID") as? String).flatMap { $0.isEmpty ? nil : $0 } ?? testUnitID
        #endif
    }

    private let adUnitID: String
    private var ad: RewardedAd?
    private var completion: ((AdOutcome) -> Void)?
    private var earned = false

    init(adUnitID: String) {
        self.adUnitID = adUnitID
    }

    func start() {
        // Family-friendly art attracts all ages: keep ads to general-audience content (rating G).
        MobileAds.shared.requestConfiguration.maxAdContentRating = .general
        MobileAds.shared.start(completionHandler: nil)
        load()
    }

    private func load() {
        RewardedAd.load(with: adUnitID, request: nonPersonalizedRequest()) { [weak self] ad, error in
            if let error { print("Rewarded ad failed to load: \(error.localizedDescription)") }
            self?.ad = ad
            ad?.fullScreenContentDelegate = self
        }
    }

    func showRewarded(from controller: UIViewController, completion: @escaping (AdOutcome) -> Void) {
        guard let ad else {
            completion(.unavailable)
            load()
            return
        }
        self.completion = completion
        earned = false
        ad.present(from: controller) { [weak self] in self?.earned = true }
    }

    func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) {
        completion?(earned ? .earned : .closed)
        completion = nil
        self.ad = nil
        load()
    }

    func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) {
        completion?(.unavailable)
        completion = nil
        self.ad = nil
        load()
    }
}

/// Interstitials through Google Mobile Ads SDK 12.x. Unit ID from Info.plist `MusterInterstitialAdUnitID`
/// (empty = Google's test unit). `MobileAds.shared.start` is called by the rewarded provider.
final class AdMobInterstitialProvider: NSObject, InterstitialAdProvider, FullScreenContentDelegate {
    static let testUnitID = "ca-app-pub-3940256099942544/4411468910"
    static var unitIDFromInfoPlist: String {
        #if DEBUG
        return testUnitID   // Xcode runs show Google's test ads: tapping your own live ads breaks AdMob policy
        #else
        return (Bundle.main.object(forInfoDictionaryKey: "MusterInterstitialAdUnitID") as? String).flatMap { $0.isEmpty ? nil : $0 } ?? testUnitID
        #endif
    }

    private let adUnitID: String
    private var ad: InterstitialAd?
    private var completion: ((Bool) -> Void)?
    private var started = false
    private var loading = false
    private var retryDelay: TimeInterval = 15   // never request an ad before consent is settled

    init(adUnitID: String) {
        self.adUnitID = adUnitID
    }

    func start() { started = true; load() }

    private func load() {
        guard started, !loading, ad == nil else { return }
        loading = true
        InterstitialAd.load(with: adUnitID, request: nonPersonalizedRequest()) { [weak self] ad, error in
            guard let self else { return }
            self.loading = false
            self.ad = ad
            ad?.fullScreenContentDelegate = self
            if let error {
                // No fill is common for a new ad unit: keep retrying, backing off up to 5 minutes.
                print("Interstitial failed to load: \(error.localizedDescription)")
                let delay = self.retryDelay
                self.retryDelay = min(self.retryDelay * 2, 300)
                DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in self?.load() }
            } else {
                self.retryDelay = 15
            }
        }
    }

    func showInterstitial(from controller: UIViewController, completion: @escaping (Bool) -> Void) {
        guard let ad else {
            completion(false)
            load()
            return
        }
        self.completion = completion
        ad.present(from: controller)
    }

    private func finish(shown: Bool) {
        completion?(shown)
        completion = nil
        ad = nil
        load()
    }

    func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) { finish(shown: true) }

    func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) { finish(shown: false) }
}
#endif
