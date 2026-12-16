import SwiftUI
import AVFoundation

/// App entry point. The whole game runs in `GameViewController` (a full-screen web view that
/// hosts the bundled game in `Web/index.html`); this file only sets up the window and services.
@main
struct MusterApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)
                .background(Color("LaunchBackground"))
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        // .ambient: respects the silent switch and lets the player's own music keep playing.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        // Anonymous play statistics to our own analytics Worker (HomeAnalyticsSink, as2/analytics), once it is set up.
        if HomeAnalyticsSink.isEnabled {
            #if DEBUG
            Analytics.shared.sink = FanOutSink(sinks: [ConsoleAnalytics(), HomeAnalyticsSink(app: "muster")])
            #else
            Analytics.shared.sink = HomeAnalyticsSink(app: "muster")
            #endif
        }
        Analytics.shared.log("app_launch", [:])
        return true
    }

    // Landscape only: the battlefield is a wide map.
    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        .landscape
    }
}

/// Bridges the UIKit view controller into SwiftUI.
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
