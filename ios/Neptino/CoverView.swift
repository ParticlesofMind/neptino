import UIKit

/// Covers the page while Neptino opens, and says what to do when it can't.
final class CoverView: UIView {
    var onRetry: (() -> Void)?

    private let octopus = UIImageView(image: UIImage(named: "Octopus"))
    private let spinner = UIActivityIndicatorView(style: .medium)
    private let title = UILabel()
    private let message = UILabel()
    private lazy var button = UIButton(
        configuration: .filled(),
        primaryAction: UIAction(title: "Try again") { [weak self] _ in self?.onRetry?() }
    )

    init() {
        super.init(frame: .zero)
        backgroundColor = .systemBackground

        title.font = .preferredFont(forTextStyle: .title2)
        message.font = .preferredFont(forTextStyle: .body)
        message.textColor = .secondaryLabel
        for label in [title, message] {
            label.adjustsFontForContentSizeCategory = true
            label.numberOfLines = 0
            label.textAlignment = .center
        }
        button.configuration?.buttonSize = .large

        let words = UIStackView(arrangedSubviews: [spinner, title, message, button])
        words.axis = .vertical
        words.alignment = .center
        words.spacing = 12
        words.setCustomSpacing(24, after: message)

        octopus.contentMode = .scaleAspectFit
        for subview in [octopus, words] {
            subview.translatesAutoresizingMaskIntoConstraints = false
            addSubview(subview)
        }
        NSLayoutConstraint.activate([
            // Same place and size as on the launch screen, so the change is not seen.
            octopus.centerXAnchor.constraint(equalTo: centerXAnchor),
            octopus.centerYAnchor.constraint(equalTo: centerYAnchor),
            octopus.widthAnchor.constraint(equalToConstant: 120),
            octopus.heightAnchor.constraint(equalToConstant: 120),
            words.topAnchor.constraint(equalTo: octopus.bottomAnchor, constant: 24),
            words.centerXAnchor.constraint(equalTo: centerXAnchor),
            words.widthAnchor.constraint(lessThanOrEqualToConstant: 320),
            words.leadingAnchor.constraint(greaterThanOrEqualTo: leadingAnchor, constant: 24),
        ])
        showLoading()
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    func showLoading() {
        reveal()
        spinner.startAnimating()
        for part in [title, message, button] { part.isHidden = true }
    }

    func showProblem(offline: Bool) {
        reveal()
        spinner.stopAnimating()
        title.text = offline ? "You're offline" : "Neptino didn't open"
        message.text = offline
            ? "Neptino opens again when you're back online."
            : "Something went wrong on the way. Try again in a moment."
        for part in [title, message, button] { part.isHidden = false }
        UIAccessibility.post(notification: .screenChanged, argument: title)
    }

    func hide() {
        guard !isHidden else { return }
        UIView.animate(withDuration: UIAccessibility.isReduceMotionEnabled ? 0 : 0.25) {
            self.alpha = 0
        } completion: { finished in
            if finished { self.isHidden = true }
        }
    }

    private func reveal() {
        layer.removeAllAnimations()
        isHidden = false
        alpha = 1
    }
}
