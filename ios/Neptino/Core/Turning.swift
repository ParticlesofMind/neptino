import UIKit

/// Turns the iPhone's screen on its side for a film, and back when the film is over.
@MainActor
enum Turning {
    private(set) static var allowed: UIInterfaceOrientationMask = UIDevice.current.userInterfaceIdiom == .pad ? .all : .allButUpsideDown

    static func onItsSide(_ isOn: Bool) {
        guard UIDevice.current.userInterfaceIdiom == .phone else { return }
        allowed = isOn ? .landscape : .allButUpsideDown
        guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else { return }
        scene.keyWindow?.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
        // Someone who already holds the iPhone sideways keeps it that way.
        if UIDevice.current.orientation.isLandscape { return }
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: isOn ? .landscapeRight : .portrait)) { _ in }
    }
}
