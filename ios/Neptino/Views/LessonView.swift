import SwiftUI

/// What is at an address. It has the whole screen: the cards are the site's, and the app adds one strip,
/// which says where this is and what comes next, and steps aside while someone goes on.
struct LessonView: View {
    let course: String
    @Binding var address: Address?
    let start: Address
    let isAt: (Address) -> Void
    let showContents: () -> Void

    var body: some View {
        PageHost(url: Site.lesson(course, start.order, part: start.part)) {
            Reader(course: course, address: $address, page: $0, isAt: isAt, showContents: showContents)
        }
    }
}

private struct Reader: View {
    @Environment(Account.self) private var account
    let course: String
    @Binding var address: Address?
    let page: WebPage
    let isAt: (Address) -> Void
    let showContents: () -> Void
    @Environment(\.scenePhase) private var phase
    @State private var isTyping = false
    @State private var finished = 0
    private let ears = Ears.shared

    private var order: Int { address?.order ?? 1 }
    private var lesson: Lesson? { account.library.outlines[course]?.lessons.first { $0.order == order } }
    private var parts: [LessonPart] { page.lesson?.parts ?? lesson?.parts ?? [] }
    private var here: Address { Address(order: order, part: page.lesson?.current ?? address?.part ?? 0) }
    private var isReady: Bool { page.phase == .ready }
    private var hasFailed: Bool { if case .failed = page.phase { true } else { false } }
    /// Not over a film, and not while the app is away.
    private var waitsForName: Bool { page.hasAtlas && !page.isWide && phase == .active }
    private var showsStrip: Bool {
        ears.isListening || !isTyping && !page.isWide && !page.isAtlasOpen && (!isReady || page.showsControls || UIAccessibility.isVoiceOverRunning || page.lesson?.save == .failed)
    }

    var body: some View {
        ZStack {
            Color.paper
            WebPageView(page: page).ignoresSafeArea(.keyboard)
            if !isReady { beginning }
        }
        .ignoresSafeArea()
        .overlay { if hasFailed { PageCover(page: page) } }
        .overlay(alignment: .bottom) { if showsStrip { strip.transition(.move(edge: .bottom)) } }
        .animation(.smooth(duration: 0.25), value: showsStrip)
        .sensoryFeedback(.success, trigger: finished)
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in isTyping = true }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in isTyping = false; page.showControls() }
        .onChange(of: address) { old, new in
            guard let new, new != old else { return }
            if new.order == old?.order, isReady { page.goToPart(new.part) } else { page.open(Site.lesson(course, new.order, part: new.part)) }
        }
        .onChange(of: page.lesson?.current) { if page.lesson != nil { isAt(here) } }
        .onChange(of: page.lesson?.parts.reduce(0) { $0 + $1.handedIn }) { old, new in
            if let old, let new, new > old { finished += 1 }
        }
        .onChange(of: page.address) { _, went in
            // The page went somewhere else by itself, for example to the list of courses.
            if let went, Site.owns(went), !went.path.contains("/lessons/") { showContents() }
        }
        .onAppear { account.library.opened(course) }
        .onChange(of: page.isAtlasOpen) { if !page.isAtlasOpen { ears.hush() } }
        .onChange(of: waitsForName, initial: true) { if waitsForName { ears.watchForName(on: "lesson") { summon() } } else { ears.stopWatching(on: "lesson") } }
        .onDisappear {
            ears.stopWatching(on: "lesson")
            ears.stop()
            ears.hush()
            page.setWide(false)
            Task { try? await account.library.loadOutline(course) }
        }
    }

    /// The first lines of the page, where the page itself will put them.
    private var beginning: some View {
        GeometryReader { space in
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 12) {
                    Text(here.text).monospacedDigit()
                    Text(lesson?.title ?? "")
                }
                .label().padding(.bottom, 4)
                Text(parts.indices.contains(here.part) ? parts[here.part].title : "").font(.system(size: 28, weight: .semibold)).reads().foregroundStyle(Color.ink)
            }
            .padding(.horizontal, 16).padding(.top, max(space.safeAreaInsets.top, UIApplication.topInset) + 20)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color.paper)
        }
    }

    /// Atlas is a word on the strip. A press makes it listen, and it goes again when it is no longer needed.
    private func summon() {
        if ears.isListening { return ears.finish() }
        Task {
            let hears = await ears.listen { question in
                Task { if let answer = await page.askAtlas(question), !answer.isEmpty, page.isAtlasOpen { ears.say(answer) } }
            }
            // Without ears there is still the keyboard.
            if !hears { await page.askAtlas() }
        }
    }

    @ViewBuilder private var strip: some View {
        if ears.isListening { listening } else { way }
    }

    private var listening: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(ears.words.isEmpty ? "Ask Atlas" : ears.words).fontDesign(ears.words.isEmpty ? .default : .serif).foregroundStyle(ears.words.isEmpty ? Color.quiet : .ink)
                .frame(maxWidth: .infinity, alignment: .leading).accessibilityAddTraits(.updatesFrequently)
            Button("Type") { ears.stop(); Task { await page.askAtlas() } }.frame(minHeight: 52)
            Button("Stop") { ears.stop() }.frame(minHeight: 52)
        }
        .buttonStyle(Pressable()).foregroundStyle(Color.ink).padding(.horizontal, 16)
        .background(Color.paper, ignoresSafeAreaEdges: [.bottom, .horizontal])
        .overlay(alignment: .top) { Color.here.frame(height: 2).ignoresSafeArea(edges: .horizontal) }
    }

    private var way: some View {
        HStack(spacing: 0) {
            Button(action: showContents) {
                HStack(spacing: 6) {
                    Image(systemName: "chevron.left").foregroundStyle(Color.ink)
                    Text(here.text).monospacedDigit().foregroundStyle(Color.here)
                }
                .padding(.horizontal, 16).frame(minHeight: 52).contentShape(.rect)
            }
            .accessibilityLabel("Contents. You are at \(here.text)")
            if page.lesson?.save == .failed { Text("Not saved").foregroundStyle(Color.wrong).fixedSize() }
            if page.hasAtlas { Button("Atlas", action: summon).foregroundStyle(ears.isWatching ? Color.here : .ink).padding(.horizontal, 12).frame(minHeight: 52).accessibilityHint("Listens to a question about this") }
            Button(action: forward) {
                HStack(spacing: 10) {
                    Text(forwardLabel).lineLimit(1)
                    Image(systemName: isLast ? "checkmark" : "arrow.right")
                }
                .foregroundStyle(Color.ink).padding(.horizontal, 16)
                .frame(maxWidth: .infinity, minHeight: 52, alignment: .trailing).contentShape(.rect)
            }
        }
        .font(.body).buttonStyle(Pressable())
        .background(Color.paper, ignoresSafeAreaEdges: [.bottom, .horizontal])
        .overlay(alignment: .top) { Color.line.frame(height: 1).ignoresSafeArea(edges: .horizontal) }
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    private var isLastPart: Bool { here.part >= parts.count - 1 }
    private var isLast: Bool { isLastPart && page.lesson?.next == nil }
    private var forwardLabel: String {
        if !isLastPart { return parts[here.part + 1].title }
        return page.lesson?.next?.title ?? "Finish"
    }

    private func forward() {
        guard isReady else { return }
        if !isLastPart { page.goToPart(here.part + 1) }
        else if let next = page.lesson?.next {
            address = Address(order: next.order)
            isAt(Address(order: next.order))
            Task { try? await account.library.loadOutline(course) }
        } else { showContents() }
    }
}

private extension UIApplication {
    /// The room the camera takes at the top of the screen.
    static var topInset: CGFloat { shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first?.safeAreaInsets.top ?? 0 }
}
