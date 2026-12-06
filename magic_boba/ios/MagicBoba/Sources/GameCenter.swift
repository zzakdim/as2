import GameKit
import UIKit

/// Game Center: signs the player in quietly at launch, reports the total-stars leaderboard and
/// achievement progress the game sends, and shows the dashboard from Settings.
///
/// Create these in App Store Connect ▸ your app ▸ Game Center (ids must match the game's
/// `reportGameCenter()` in play.html):
///   Leaderboards: boba.levels_solved and boba.endless_best (classic, high score, integer)
///                 boba.daily_moves (recurring, every 1 day starting at 00:00 UTC, low score first, integer)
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

    /// Daily Brew: submits the moves tagged with the puzzle's date (context = YYYYMMDD), then reports
    /// the player's live rank so the game can show "#3 of 120 so far".
    func submitDaily(moves: Int, leaderboard id: String, day: Int, completion: @escaping ([String: Any]) -> Void) {
        guard isAuthenticated else { return }
        GKLeaderboard.submitScore(moves, context: day, player: GKLocalPlayer.local, leaderboardIDs: [id]) { [weak self] error in
            if let error { print("Daily submit failed: \(error.localizedDescription)"); return }
            self?.loadDailyRanks(leaderboard: id, includePrevious: false, completion: completion)
        }
    }

    /// The player's rank today (live) and on the previous day (final, once it has ended). Each result
    /// carries the day from the score's context, so a rank is always filed under the puzzle it was for.
    func loadDailyRanks(leaderboard id: String, includePrevious: Bool, completion: @escaping ([String: Any]) -> Void) {
        guard isAuthenticated else { return }
        GKLeaderboard.loadLeaderboards(IDs: [id]) { boards, error in
            guard let board = boards?.first else {
                if let error { print("Daily board unavailable: \(error.localizedDescription)") }
                return
            }
            Self.localRank(in: board, final: false, completion: completion)
            guard includePrevious else { return }
            board.loadPreviousOccurrence { previous, _ in
                if let previous { Self.localRank(in: previous, final: true, completion: completion) }
            }
        }
    }

    private static func localRank(in board: GKLeaderboard, final: Bool, completion: @escaping ([String: Any]) -> Void) {
        board.loadEntries(for: .global, timeScope: .allTime, range: NSRange(location: 1, length: 1)) { local, _, total, error in
            guard error == nil, let local, local.context > 0 else { return }   // no score on that day
            let info: [String: Any] = ["day": local.context, "rank": local.rank, "total": total, "final": final]
            DispatchQueue.main.async { completion(info) }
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
