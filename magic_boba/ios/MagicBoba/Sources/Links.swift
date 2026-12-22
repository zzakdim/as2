import Foundation

/// boba:// links, for App Store In-App Event cards (Apple asks every event for a deep link) and anything
/// else that wants to open a part of the game: boba://winter, boba://daily, boba://endless, boba://book.
/// A link that arrives before the game page is ready waits for it; the game decides what each path does
/// (`BobaNative.openLink` in play.html) and ignores ones it doesn't know.
final class Links {
    static let shared = Links()
    private var deliver: ((String) -> Void)?
    private var pending: String?

    func receive(_ url: URL) {
        guard url.scheme?.lowercased() == "boba" else { return }
        let path = ((url.host ?? "") + url.path).trimmingCharacters(in: CharacterSet(charactersIn: "/")).lowercased()
        guard !path.isEmpty, path.count <= 40 else { return }
        Analytics.shared.log("link_open", ["path": path])
        if let deliver { deliver(path) } else { pending = path }
    }

    /// Called once the game page has said it's ready; delivers any link that came first.
    func gameReady(_ deliver: @escaping (String) -> Void) {
        self.deliver = deliver
        if let path = pending { pending = nil; deliver(path) }
    }
}
