// Local reminder notifications: no server, no push certificate. The JavaScript side (www/js/reminders.js)
// works out the whole plan and calls schedule() every time the app goes to the background, which replaces
// everything pending. Registered by AppViewController.swift.
import Capacitor
import UserNotifications

@objc(RemindersPlugin)
public class RemindersPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RemindersPlugin"
    public let jsName = "Reminders"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "permission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "schedule", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelAll", returnType: CAPPluginReturnPromise),
    ]
    private let prefix = "pb."
    private var center: UNUserNotificationCenter { UNUserNotificationCenter.current() }

    // "granted", "denied" or "notDetermined" (provisional and ephemeral count as granted).
    @objc func permission(_ call: CAPPluginCall) {
        center.getNotificationSettings { settings in
            let status: String
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral: status = "granted"
            case .denied: status = "denied"
            default: status = "notDetermined"
            }
            call.resolve(["status": status])
        }
    }

    @objc func request(_ call: CAPPluginCall) {
        center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            call.resolve(["granted": granted])
        }
    }

    // items: [{ id, at (ms since 1970), title, body }]. Replaces every reminder this app has pending.
    @objc func schedule(_ call: CAPPluginCall) {
        let items = call.getArray("items", JSObject.self) ?? []
        removeOurs {
            let now = Date()
            for item in items {
                guard let id = item["id"] as? String, let title = item["title"] as? String,
                      let body = item["body"] as? String, let at = item["at"] as? Double else { continue }
                let when = Date(timeIntervalSince1970: at / 1000)
                guard when > now else { continue }
                let content = UNMutableNotificationContent()
                content.title = title
                content.body = body
                content.sound = .default
                let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: when)
                let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
                self.center.add(UNNotificationRequest(identifier: self.prefix + id, content: content, trigger: trigger))
            }
            call.resolve(["scheduled": items.count])
        }
    }

    @objc func cancelAll(_ call: CAPPluginCall) {
        removeOurs { call.resolve() }
    }

    private func removeOurs(then: @escaping () -> Void) {
        center.getPendingNotificationRequests { pending in
            let ids = pending.map { $0.identifier }.filter { $0.hasPrefix(self.prefix) }
            self.center.removePendingNotificationRequests(withIdentifiers: ids)
            then()
        }
    }
}
