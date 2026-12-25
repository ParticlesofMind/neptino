import SwiftUI

extension Color {
    /// From the site's own "#1b3560".
    init(hex: String) {
        let value = UInt32(hex.dropFirst(), radix: 16) ?? 0x1B3560
        self.init(red: Double(value >> 16 & 0xFF) / 255, green: Double(value >> 8 & 0xFF) / 255, blue: Double(value & 0xFF) / 255)
    }
}

struct ProblemView: View {
    let problem: Problem
    let retry: () async -> Void

    var body: some View {
        ContentUnavailableView {
            Label(isOffline ? "You're offline" : "This didn't load", systemImage: isOffline ? "wifi.slash" : "exclamationmark.triangle")
        } description: {
            Text(isOffline ? "Connect to the internet, then try again." : problem.localizedDescription)
        } actions: {
            Button("Try again") { Task { await retry() } }.buttonStyle(SolidButton())
        }
    }

    private var isOffline: Bool { if case .offline = problem { true } else { false } }
}

/// Shows that an action is running on its own button, and says what went wrong under it.
struct ActionButton<Label: View>: View {
    let action: () async throws -> Void
    @Binding var problem: String?
    @ViewBuilder let label: Label
    @State private var isRunning = false

    var body: some View {
        Button {
            isRunning = true
            problem = nil
            Task {
                do { try await action() } catch { problem = Problem(error)?.localizedDescription }
                isRunning = false
            }
        } label: {
            label.opacity(isRunning ? 0 : 1).overlay { if isRunning { ProgressView() } }
        }
        .disabled(isRunning)
    }
}

extension View {
    /// For the first screen of a tab: the tab already says where you are, so the content starts at the top.
    /// The clock keeps a plain background while the content scrolls under it.
    func startsAtTop(background: Color = .paper) -> some View {
        toolbar(.hidden, for: .navigationBar)
            .safeAreaInset(edge: .top, spacing: 0) { Color.clear.frame(height: 0).background(background, ignoresSafeAreaEdges: .top) }
    }

    /// For a screen opened from another: only Back and its actions, in one slim bar. The title is for VoiceOver and the way back.
    func slimBar(_ title: String) -> some View {
        navigationTitle(title).navigationBarTitleDisplayMode(.inline).toolbar(removing: .title)
    }

    func mainButton() -> some View { buttonStyle(SolidButton()) }
    func sideButton() -> some View { buttonStyle(OutlineButton()) }
}

/// An action at the end of a list, for what is needed now and then.
struct QuietButton: View {
    let title: String
    let symbol: String
    let action: () -> Void

    init(_ title: String, systemImage: String, action: @escaping () -> Void) { (self.title, symbol, self.action) = (title, systemImage, action) }

    var body: some View {
        Button(action: action) {
            Label(title, systemImage: symbol).foregroundStyle(Color.ink).frame(maxWidth: .infinity, minHeight: 48, alignment: .leading).contentShape(.rect)
        }
        .buttonStyle(Pressable())
    }
}

/// A row that becomes a column at the largest text sizes, where side by side would cut words off.
struct Row<Content: View>: View {
    @Environment(\.dynamicTypeSize) private var size
    var spacing: CGFloat? = nil
    @ViewBuilder let content: Content

    var body: some View {
        let layout = size.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12)) : AnyLayout(HStackLayout(spacing: spacing))
        layout { content }
    }
}
