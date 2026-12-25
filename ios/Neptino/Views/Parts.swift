import SwiftUI

extension Color {
    /// Neptino's blue, dark enough for white words on it.
    static let brand = Color("AccentColor")

    /// From the site's own "#1b3560".
    init(hex: String) {
        let value = UInt32(hex.dropFirst(), radix: 16) ?? 0x1B3560
        self.init(red: Double(value >> 16 & 0xFF) / 255, green: Double(value >> 8 & 0xFF) / 255, blue: Double(value & 0xFF) / 255)
    }
}

/// A picture from the web, or one stored inside the lesson itself.
struct Picture: View {
    let address: String?
    @State private var image: UIImage?

    var body: some View {
        // The picture fills whatever it is given and never decides the size.
        Color.clear
            .overlay {
                if let image { Image(uiImage: image).resizable().scaledToFill().transition(.opacity) }
            }
            .clipped()
            // Clipping hides the overflow but still lets it take taps meant for the card beside it.
            .allowsHitTesting(false)
            .task(id: address) {
                guard let address else { image = nil; return }
                let loaded = await Self.load(address)
                withAnimation(.easeOut(duration: 0.25)) { image = loaded }
            }
    }

    private static let memory = NSCache<NSString, UIImage>()

    private static func load(_ address: String) async -> UIImage? {
        if let known = memory.object(forKey: address as NSString) { return known }
        guard let url = URL(string: address) else { return nil }
        let data: Data?
        if url.scheme == "data" {
            data = address.firstIndex(of: ",").flatMap { Data(base64Encoded: String(address[address.index(after: $0)...])) }
        } else {
            data = try? await URLSession.shared.data(for: URLRequest(url: url, cachePolicy: .returnCacheDataElseLoad)).0
        }
        guard let data, let full = UIImage(data: data) else { return nil }
        let widest: CGFloat = 1400
        let scale = min(1, widest / max(full.size.width, full.size.height))
        let image = await full.byPreparingThumbnail(ofSize: CGSize(width: full.size.width * scale, height: full.size.height * scale)) ?? full
        memory.setObject(image, forKey: address as NSString)
        return image
    }
}

/// A lesson's picture, or its module's colour with its number, dark enough at the foot for white words.
struct Cover: View {
    let lesson: Lesson
    var numberSize: CGFloat = 200

    var body: some View {
        ZStack {
            Color(hex: lesson.colour)
            LinearGradient(colors: [.white.opacity(0.16), .clear], startPoint: .topLeading, endPoint: .center)
            if lesson.cover == nil {
                Text("\(lesson.order)")
                    .font(.system(size: numberSize, weight: .heavy)).tracking(-numberSize * 0.06)
                    .foregroundStyle(.white.opacity(0.13))
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                    .padding(.trailing, numberSize * 0.06)
                    .accessibilityHidden(true)
            } else {
                Picture(address: lesson.cover)
            }
            LinearGradient(stops: [.init(color: .black.opacity(0.1), location: 0), .init(color: .black.opacity(0.55), location: 0.5), .init(color: .black.opacity(0.85), location: 1)], startPoint: .top, endPoint: .bottom)
                .opacity(lesson.cover == nil ? 0.35 : 1)
        }
        .clipped()
    }
}

/// One segment for each part of a lesson, filled as its tasks are handed in.
struct PartTrack: View {
    let parts: [LessonPart]
    var current: Int?
    var colour = Color.brand

    var body: some View {
        HStack(spacing: 4) {
            ForEach(parts.indices, id: \.self) { index in
                let part = parts[index]
                let share = part.tasks > 0 ? Double(part.handedIn) / Double(part.tasks) : (current.map { index < $0 } ?? false) ? 1 : 0
                GeometryReader { space in
                    Capsule().fill(colour.opacity(index == current ? 0.4 : 0.18))
                        .overlay(alignment: .leading) { Capsule().fill(colour).frame(width: space.size.width * share) }
                }
            }
        }
        .frame(height: 4)
        .animation(.snappy, value: parts)
        .animation(.snappy, value: current)
        .accessibilityHidden(true)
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
            Button("Try again") { Task { await retry() } }.buttonStyle(.borderedProminent)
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
    func startsAtTop(background: Color = Color(.systemBackground)) -> some View {
        toolbar(.hidden, for: .navigationBar)
            .safeAreaInset(edge: .top, spacing: 0) { Color.clear.frame(height: 0).background(background, ignoresSafeAreaEdges: .top) }
    }

    /// For a screen opened from another: only Back and its actions, in one slim bar. The title is for VoiceOver and the way back.
    func slimBar(_ title: String) -> some View {
        navigationTitle(title).navigationBarTitleDisplayMode(.inline).toolbar(removing: .title)
    }

    /// The glass buttons of iOS 26, and plain filled ones before it.
    @ViewBuilder func mainButton() -> some View {
        if #available(iOS 26, *) { buttonStyle(.glassProminent) } else { buttonStyle(.borderedProminent) }
    }

    @ViewBuilder func sideButton() -> some View {
        if #available(iOS 26, *) { buttonStyle(.glass) } else { buttonStyle(.bordered).background(.regularMaterial, in: .capsule) }
    }
}

/// An action at the end of a list, for what is needed now and then.
struct QuietButton: View {
    let title: String
    let symbol: String
    let action: () -> Void

    init(_ title: String, systemImage: String, action: @escaping () -> Void) { (self.title, symbol, self.action) = (title, systemImage, action) }

    var body: some View {
        Button(action: action) {
            Label(title, systemImage: symbol).font(.subheadline.weight(.semibold)).foregroundStyle(Color.brand)
                .frame(maxWidth: .infinity, minHeight: 48).background(Color.brand.opacity(0.1), in: .rect(cornerRadius: 16))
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
