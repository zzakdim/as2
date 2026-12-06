import GameKit
import UIKit

/// Game Center: signs the player in quietly at launch, reports the total-stars leaderboard and
/// achievement progress the game sends, and shows the dashboard from Settings.
///
/// Create these in App Store Connect ▸ your app ▸ Game Center (ids must match the game's
/// `reportGameCenter()` in play.html):
///   Leaderboards: boba.levels_solved and boba.endless_best (classic, high score, integer)
///   Achievements: boba.first_win, boba.level_40, boba.level_80, boba.level_120, boba.level_160, boba.perfect_10, boba.regular,
///                 boba.golden_tip, boba.all_stars
final class GameCenter {
    static let shared = GameCenter()
    private(set) var isAuthenticated = false
    private var reported: [String: Double] = [:] // avoid re-sending the same progress

    func authenticate(presentingFrom controller: UIViewController) {
        GKLocalPlayer.local.authenticateHandler = { [weak self, weak controller] signInController, error in
            if let signInController, let controller {
                controller.present(signInController, animated: true)    // first launch: Apple's sign-in sheet
                return
            }
            self?.isAuthenticated = GKLocalPlayer.local.isAuthenticated
            if let error { print("Game Center unavailable: \(error.localizedDescription)") }
        }
    }

    func submit(score: Int, leaderboard: String) {
        guard isAuthenticated else { return }
        GKLeaderboard.submitScore(score, context: 0, player: GKLocalPlayer.local,
                                  leaderboardIDs: [leaderboard]) { error in
            if let error { print("Leaderboard submit failed: \(error.localizedDescription)") }
        }
    }

    func report(achievement id: String, percent: Double) {
        guard isAuthenticated, percent > (reported[id] ?? 0) else { return }
        reported[id] = percent
        let achievement = GKAchievement(identifier: id)
        achievement.percentComplete = min(100, percent)
        achievement.showsCompletionBanner = true
        GKAchievement.report([achievement]) { error in
            if let error { print("Achievement report failed: \(error.localizedDescription)") }
        }
    }

    func showDashboard(from controller: UIViewController) {
        guard isAuthenticated else {
            authenticate(presentingFrom: controller)
            return
        }
        let dashboard = GKGameCenterViewController(state: .dashboard)
        dashboard.gameCenterDelegate = DashboardCloser.shared
        controller.present(dashboard, animated: true)
    }
}

private final class DashboardCloser: NSObject, GKGameCenterControllerDelegate {
    static let shared = DashboardCloser()
    func gameCenterViewControllerDidFinish(_ controller: GKGameCenterViewController) {
        controller.dismiss(animated: true)
    }
}
