// The app's main view controller. It registers our own local plugins.
// scripts/ship/ios-setup.mjs points Main.storyboard at this class.
import Capacitor
import WebKit

class AppViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(ReviewPlugin())
        bridge?.registerPluginInstance(GameCenterPlugin())
        bridge?.registerPluginInstance(LinksPlugin())
    }
}
