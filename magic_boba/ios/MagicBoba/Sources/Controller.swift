import GameController

/// Game controller support (MFi, PlayStation, Xbox, Siri Remote-style micro gamepads).
/// Button presses are forwarded to the game as simple names; the game moves a focus ring over cups
/// and buttons and handles them (`BobaNative.pad` in play.html):
///   d-pad / left stick → up, down, left, right   A → a (pick up / pour / press)
///   B → b (undo, or back out of a menu)          Y → y (restart)   Menu → menu (settings)
final class Controllers {
    private var send: (String) -> Void
    private var observers: [NSObjectProtocol] = []
    private var stickHeld: String?

    init(send: @escaping (String) -> Void) {
        self.send = send
        let nc = NotificationCenter.default
        observers.append(nc.addObserver(forName: .GCControllerDidConnect, object: nil, queue: .main) { [weak self] note in
            guard let pad = note.object as? GCController else { return }
            self?.attach(pad)
        })
        GCController.controllers().forEach(attach)
    }

    deinit { observers.forEach(NotificationCenter.default.removeObserver) }

    private func attach(_ controller: GCController) {
        let press: (String) -> GCControllerButtonValueChangedHandler = { [weak self] name in
            { _, _, pressed in if pressed { self?.send(name) } }
        }
        if let pad = controller.extendedGamepad {
            pad.dpad.up.pressedChangedHandler = press("up")
            pad.dpad.down.pressedChangedHandler = press("down")
            pad.dpad.left.pressedChangedHandler = press("left")
            pad.dpad.right.pressedChangedHandler = press("right")
            pad.buttonA.pressedChangedHandler = press("a")
            pad.buttonB.pressedChangedHandler = press("b")
            pad.buttonY.pressedChangedHandler = press("y")
            pad.buttonMenu.pressedChangedHandler = press("menu")
            // The stick acts like the d-pad: one step per push, not a stream.
            pad.leftThumbstick.valueChangedHandler = { [weak self] _, x, y in
                guard let self else { return }
                let dir: String? = abs(x) < 0.5 && abs(y) < 0.5 ? nil
                    : abs(x) > abs(y) ? (x > 0 ? "right" : "left") : (y > 0 ? "up" : "down")
                if dir != self.stickHeld, let dir { self.send(dir) }
                self.stickHeld = dir
            }
        } else if let micro = controller.microGamepad {
            micro.reportsAbsoluteDpadValues = false
            micro.dpad.up.pressedChangedHandler = press("up")
            micro.dpad.down.pressedChangedHandler = press("down")
            micro.dpad.left.pressedChangedHandler = press("left")
            micro.dpad.right.pressedChangedHandler = press("right")
            micro.buttonA.pressedChangedHandler = press("a")
            micro.buttonX.pressedChangedHandler = press("b")
            micro.buttonMenu.pressedChangedHandler = press("menu")
        }
    }
}
