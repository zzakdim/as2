// Opens mahjongnight:// links, such as mahjongnight://join/ABCDE from an invite link.
// SceneDelegate.swift hands every link it gets (at launch or while running) to LinksPlugin.open.
// The link waits here until the web side takes it, so one that arrives before the page has loaded
// is not lost. The JavaScript side is in proto/play.html (invite links): it calls take() at start and again on each "open".
import Capacitor
import Foundation

@objc(LinksPlugin)
public class LinksPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LinksPlugin"
    public let jsName = "Links"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "take", returnType: CAPPluginReturnPromise),
    ]

    private static var pending: String?
    private static weak var shared: LinksPlugin?

    override public func load() {
        LinksPlugin.shared = self
    }

    static func open(_ url: URL) {
        guard url.scheme?.lowercased() == "mahjongnight" else { return }
        DispatchQueue.main.async {
            pending = url.absoluteString
            shared?.notifyListeners("open", data: [:])
        }
    }

    @objc func take(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let url = LinksPlugin.pending
            LinksPlugin.pending = nil
            if let url = url { call.resolve(["url": url]) } else { call.resolve([:]) }
        }
    }
}
