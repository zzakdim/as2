import Foundation

/// Persists the game's save blob (coins, progress, unlocks, settings) in UserDefaults and mirrors it
/// to iCloud key-value storage, so progress follows the player across their devices.
/// The web layer owns the format and does the merging (`Save.merge` in play.html); this side only
/// stores and returns blobs, after checking they are valid JSON objects so nothing else can ever be
/// injected into the page.
final class SaveStore {
    private let key = "kindred.save.v1"
    private let defaults: UserDefaults
    private let cloud: CloudKeyValueStore?
    /// Called on the main queue when another device pushes a newer save.
    var onCloudChange: ((String) -> Void)?

    init(defaults: UserDefaults = .standard, cloud: CloudKeyValueStore? = SaveStore.defaultCloud()) {
        self.defaults = defaults
        self.cloud = cloud
        cloud?.observeChanges { [weak self] in
            guard let self, let json = self.cloudJSON() else { return }
            DispatchQueue.main.async { self.onCloudChange?(json) }
        }
        cloud?.synchronize()
    }

    /// The local save, as JSON. The game merges in `cloudJSON()` itself once it has started.
    func loadJSON() -> String? {
        guard let json = defaults.string(forKey: key), Self.isValidJSONObject(json) else { return nil }
        return json
    }

    /// The last save any of the player's devices wrote to iCloud, if valid.
    func cloudJSON() -> String? {
        guard let json = cloud?.string(forKey: key), Self.isValidJSONObject(json) else { return nil }
        return json
    }

    func store(json: String) {
        // iCloud key-value storage allows 1 MB in total; a save is a few KB.
        guard json.utf8.count < 512_000, Self.isValidJSONObject(json) else { return }
        defaults.set(json, forKey: key)
        cloud?.set(json, forKey: key)
    }

    static func isValidJSONObject(_ json: String) -> Bool {
        guard let data = json.data(using: .utf8),
              let object = try? JSONSerialization.jsonObject(with: data) else { return false }
        return object is [String: Any]
    }

    static func defaultCloud() -> CloudKeyValueStore? {
        #if canImport(UIKit)
        return UbiquitousStore()
        #else
        return nil
        #endif
    }
}

/// The slice of NSUbiquitousKeyValueStore the save needs (a protocol so tests can use a fake).
protocol CloudKeyValueStore: AnyObject {
    func string(forKey key: String) -> String?
    func set(_ value: String, forKey key: String)
    @discardableResult func synchronize() -> Bool
    func observeChanges(_ handler: @escaping () -> Void)
}

#if canImport(UIKit)
final class UbiquitousStore: CloudKeyValueStore {
    private let store = NSUbiquitousKeyValueStore.default
    private var token: NSObjectProtocol?
    func string(forKey key: String) -> String? { store.string(forKey: key) }
    func set(_ value: String, forKey key: String) { store.set(value, forKey: key) }
    @discardableResult func synchronize() -> Bool { store.synchronize() }
    func observeChanges(_ handler: @escaping () -> Void) {
        token = NotificationCenter.default.addObserver(
            forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: store, queue: .main) { _ in handler() }
    }
}
#endif
