import UIKit
import UserNotifications

/// Opt-in daily puzzle reminders. The game decides the next 7 notes (it knows which days are solved
/// and the streak) and sends them here; each call replaces every pending Kindred note. Nothing is
/// scheduled unless the player turned reminders on and allowed notifications.
enum Reminders {
    private static let prefix = "kindred.daily."

    static func requestPermission(_ done: @escaping (Bool) -> Void) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, _ in
            DispatchQueue.main.async { done(granted) }
        }
    }

    /// `items`: [{ at: unix seconds, title, body }]. An empty list just clears pending notes.
    static func schedule(_ items: [[String: Any]]) {
        let center = UNUserNotificationCenter.current()
        center.getPendingNotificationRequests { pending in
            let old = pending.map(\.identifier).filter { $0.hasPrefix(prefix) }
            center.removePendingNotificationRequests(withIdentifiers: old)
            guard !items.isEmpty else { return }
            center.getNotificationSettings { settings in
                guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else { return }
                for (i, item) in items.prefix(7).enumerated() {
                    guard let at = (item["at"] as? NSNumber)?.doubleValue, at > Date().timeIntervalSince1970,
                          let body = item["body"] as? String, !body.isEmpty else { continue }
                    let content = UNMutableNotificationContent()
                    content.title = item["title"] as? String ?? "Kindred"
                    content.body = body
                    content.sound = .default
                    let when = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: Date(timeIntervalSince1970: at))
                    let trigger = UNCalendarNotificationTrigger(dateMatching: when, repeats: false)
                    center.add(UNNotificationRequest(identifier: prefix + String(i), content: content, trigger: trigger))
                }
            }
        }
    }
}
