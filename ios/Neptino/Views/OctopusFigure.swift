import SceneKit
import SwiftUI

/// The octopus as a figure. It sways a little, and turns with a finger drawn across it.
struct OctopusFigure: UIViewRepresentable {
    @Environment(\.accessibilityReduceMotion) private var isStill

    func makeCoordinator() -> Hand { Hand() }

    func makeUIView(context: Context) -> SCNView {
        let view = SCNView()
        view.backgroundColor = .clear
        view.antialiasingMode = .multisampling4X
        view.preferredFramesPerSecond = Hand.calm
        view.alpha = 0

        // The model stands in a node that sways, inside one that the finger turns.
        let (scene, turning, swaying) = (SCNScene(), context.coordinator.turning, context.coordinator.swaying)
        turning.addChildNode(swaying)
        scene.rootNode.addChildNode(turning)

        // As wide as the view, seen from slightly above.
        let camera = SCNNode()
        camera.camera = SCNCamera()
        camera.camera?.fieldOfView = 22
        camera.position = SCNVector3(0, 1.81, 10.34)
        camera.look(at: SCNVector3(0, 0.56, 0))
        scene.rootNode.addChildNode(camera)

        scene.lightingEnvironment.contents = Self.room
        scene.lightingEnvironment.intensity = 1
        for (place, strength, colour) in [(SCNVector3(-3, 5, 6), 820.0, UIColor.white), (SCNVector3(4, 2, -4), 900.0, UIColor(red: 0.74, green: 0.85, blue: 1, alpha: 1))] {
            let lamp = SCNNode()
            lamp.light = SCNLight()
            lamp.light?.type = .directional
            lamp.light?.intensity = strength
            lamp.light?.color = colour
            lamp.position = place
            lamp.look(at: SCNVector3Zero)
            scene.rootNode.addChildNode(lamp)
        }

        // Read and prepared aside, so that the app starts without waiting for it. Then it comes out of the black.
        Task {
            guard let model = await Model.read() else { return }
            for part in model.parts { swaying.addChildNode(part) }
            _ = await view.prepare([scene])
            view.scene = scene
            UIView.animate(withDuration: 0.5) { view.alpha = 1 }
        }

        let pan = UIPanGestureRecognizer(target: context.coordinator, action: #selector(Hand.turn))
        pan.delegate = context.coordinator
        view.addGestureRecognizer(pan)
        return view
    }

    func updateUIView(_ view: SCNView, context: Context) {
        let node = context.coordinator.swaying
        node.removeAction(forKey: "sway")
        guard !isStill else { return node.eulerAngles = SCNVector3Zero }
        let steps = [0.22, -0.22].map { angle in
            let step = SCNAction.rotateTo(x: 0, y: angle, z: angle * 0.08, duration: 3.2)
            step.timingMode = .easeInEaseOut
            return step
        }
        node.runAction(.repeatForever(.sequence(steps)), forKey: "sway")
    }

    /// Only one place uses the parts at a time: first the reader, then the view.
    private struct Model: @unchecked Sendable {
        let parts: [SCNNode]

        static func read() async -> Model? {
            await Task.detached(priority: .userInitiated) {
                guard let url = Bundle.main.url(forResource: "Octopus", withExtension: "usdz"), let scene = try? SCNScene(url: url) else { return nil }
                return Model(parts: scene.rootNode.childNodes)
            }.value
        }
    }

    /// A soft light from above, so that the skin and the glasses have something to mirror.
    private static let room = UIGraphicsImageRenderer(size: CGSize(width: 256, height: 128)).image { drawing in
        let colours = [UIColor.white, UIColor(white: 0.62, alpha: 1), UIColor(white: 0.28, alpha: 1)].map(\.cgColor)
        guard let light = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colours as CFArray, locations: [0, 0.5, 1]) else { return }
        drawing.cgContext.drawLinearGradient(light, start: .zero, end: CGPoint(x: 0, y: 128), options: [])
    }

    @MainActor
    final class Hand: NSObject, UIGestureRecognizerDelegate {
        /// Pictures a second: few for the slow sway, more under a finger.
        static let (calm, quick) = (30, 60)
        let swaying = SCNNode()
        let turning = SCNNode()
        private var start: Float = 0

        @objc func turn(_ pan: UIPanGestureRecognizer) {
            guard let view = pan.view as? SCNView else { return }
            switch pan.state {
            case .began, .changed:
                if pan.state == .began {
                    // It may still be on its way back from the last time.
                    start = turning.presentation.eulerAngles.y
                    view.preferredFramesPerSecond = Self.quick
                }
                turning.eulerAngles.y = start + Float(pan.translation(in: view).x / view.bounds.width) * .pi
            default:
                // It comes back to face you, the short way round.
                turning.eulerAngles.y = remainder(turning.eulerAngles.y, 2 * .pi)
                SCNTransaction.begin()
                SCNTransaction.animationDuration = 0.7
                SCNTransaction.animationTimingFunction = CAMediaTimingFunction(name: .easeOut)
                SCNTransaction.completionBlock = { Task { @MainActor in view.preferredFramesPerSecond = Self.calm } }
                turning.eulerAngles.y = 0
                SCNTransaction.commit()
            }
        }

        /// Only sideways: up and down still scrolls.
        func gestureRecognizerShouldBegin(_ gesture: UIGestureRecognizer) -> Bool {
            guard let pan = gesture as? UIPanGestureRecognizer else { return true }
            let speed = pan.velocity(in: pan.view)
            return abs(speed.x) > abs(speed.y)
        }
    }
}
