import UIKit

/// Taptic Engine patterns for the game's moments (names sent by ui.js `haptic(kind)`).
final class Haptics {
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let rigid = UIImpactFeedbackGenerator(style: .rigid)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)
    private let notify = UINotificationFeedbackGenerator()

    init() {
        [light, medium, heavy].forEach { $0.prepare() }
    }

    func play(_ kind: String) {
        switch kind {
        case "light":   light.impactOccurred(intensity: 0.6)
        case "medium":  medium.impactOccurred(intensity: 0.8)
        case "heavy":   heavy.impactOccurred(intensity: 1.0)
        case "warning": notify.notificationOccurred(.warning)
        case "error":   sequence([(0, rigid, 0.8), (0.1, rigid, 0.6), (0.2, rigid, 0.5)])
        case "success": notify.notificationOccurred(.success)
        default:        break
        }
    }

    private func sequence(_ steps: [(delay: TimeInterval, generator: UIImpactFeedbackGenerator, intensity: CGFloat)]) {
        for step in steps {
            DispatchQueue.main.asyncAfter(deadline: .now() + step.delay) {
                step.generator.impactOccurred(intensity: step.intensity)
            }
        }
    }
}
