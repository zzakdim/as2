import Foundation
import UserNotifications

/// Local reminder notifications: no server, no push certificate. The game (`Tips` and `Remind` in play.html)
/// works out the whole plan and sends it each time the app goes to the background; it replaces everything pending.
enum Reminders {
    private static let prefix = "boba."
    private static var center: UNUserNotificationCenter { .current() }

    /// "granted", "denied" or "notDetermined". With `ask`, shows iOS's permission prompt first if it is still open.
    static func status(ask: Bool, then: @escaping (String) -> Void) {
        let read = {
            center.getNotificationSettings { settings in
                let status: String
                switch settings.authorizationStatus {
                case .authorized, .provisional, .ephemeral: status = "granted"
                case .denied: status = "denied"
                default: status = "notDetermined"
                }
                DispatchQueue.main.async { then(status) }
            }
        }
        if ask {
            center.requestAuthorization(options: [.alert, .sound]) { _, _ in read() }
        } else {
            read()
        }
    }

    /// items: [{ id, at (ms since 1970), title, body }]. An empty list cancels everything.
    static func schedule(_ items: [[String: Any]]) {
        center.getPendingNotificationRequests { pending in
            center.removePendingNotificationRequests(withIdentifiers: pending.map { $0.identifier }.filter { $0.hasPrefix(prefix) })
            for item in items {
                guard let id = item["id"] as? String, let title = item["title"] as? String,
                      let body = item["body"] as? String, let at = (item["at"] as? NSNumber)?.doubleValue else { continue }
                let when = Date(timeIntervalSince1970: at / 1000)
                guard when > Date() else { continue }
                let content = UNMutableNotificationContent()
                content.title = title
                content.body = body
                content.sound = .default
                let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: when)
                center.add(UNNotificationRequest(identifier: prefix + id, content: content,
                                                 trigger: UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)))
            }
        }
    }
}
