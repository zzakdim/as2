import SwiftUI
import AVFoundation

/// App entry point. The whole game runs in `GameViewController` (a full-screen web view that
/// hosts the bundled game in `Web/index.html`); this file only sets up the window and services.
@main
struct MagicBobaApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)
                .background(Color("LaunchBackground"))
                .onOpenURL { url in Links.shared.receive(url) }   // boba:// (Links.swift)
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    /// TelemetryDeck app ID for Magic Boba (telemetrydeck.com > the app > Settings). Empty: events only go to the Xcode console.
    static let telemetryDeckAppID = "ACC187EF-9077-4972-BEB3-EA2BC97E4977"

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        // .ambient: the game respects the silent switch and lets the player's own music keep playing,
        // which is what players expect from a casual puzzle game.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        // Ads start from GameViewController once the consent flow has run (Consent.swift).
        // Events go to TelemetryDeck and to our own analytics Worker (HomeAnalyticsSink, as2/analytics),
        // each only when it is set up. Our Worker reuses TelemetryDeck's install record for the start day.
        var sinks: [AnalyticsSink] = []
        if !Self.telemetryDeckAppID.isEmpty {
            sinks.append(TelemetryDeckSink(appID: Self.telemetryDeckAppID, namespace: "MagicBoba"))
        }
        if HomeAnalyticsSink.isEnabled {
            sinks.append(HomeAnalyticsSink(app: "magicboba", reuseInstallKey: "magicboba.telemetry.install"))
        }
        if sinks.count == 1 { Analytics.shared.sink = sinks[0] } else if sinks.count > 1 { Analytics.shared.sink = FanOutSink(sinks: sinks) }
        Analytics.shared.log("app_launch", [:])
        return true
    }
}

/// Bridges the UIKit game controller into SwiftUI.
struct GameView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> GameViewController { GameViewController() }
    func updateUIViewController(_ controller: GameViewController, context: Context) {}
}

extension Bundle {
    var appVersion: String {
        let v = infoDictionary?["CFBundleShortVersionString"] as? String ?? "0"
        let b = infoDictionary?["CFBundleVersion"] as? String ?? "0"
        return "\(v) (\(b))"
    }
}
