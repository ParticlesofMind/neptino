import SwiftUI

/// A lesson: the cards are the site's, everything around them is the app's.
struct LessonView: View {
    let place: LessonPlace

    var body: some View {
        PageHost(url: Site.lesson(place.course, place.order, part: place.part)) { Reader(place: place, page: $0) }
    }
}

private struct Reader: View {
    @Environment(Account.self) private var account
    @Environment(\.dismiss) private var dismiss
    @State private var place: LessonPlace
    let page: WebPage
    @State private var showsParts = false
    @State private var isTyping = false
    @State private var finished = 0

    init(place: LessonPlace, page: WebPage) {
        _place = State(initialValue: place)
        self.page = page
    }

    private var lesson: Lesson? { account.library.outlines[place.course]?.lessons.first { $0.order == place.order } }
    private var parts: [LessonPart] { page.lesson?.parts ?? lesson?.parts ?? [] }
    private var current: Int { page.lesson?.current ?? place.part }

    var body: some View {
        // The page leaves room for the bar itself, so its dialogs stay in place at the end of a part.
        WebPageView(page: page)
            .ignoresSafeArea(edges: .bottom)
            .ignoresSafeArea(.keyboard)
            .overlay { cover }
            .safeAreaInset(edge: .top, spacing: 0) {
                PartTrack(parts: parts, current: current).padding(.horizontal, 16).padding(.vertical, 8)
                    .background(Color(.systemBackground))
            }
            .overlay(alignment: .bottom) { if page.lesson != nil, !isTyping { bar.transition(.move(edge: .bottom).combined(with: .opacity)) } }
            .animation(.snappy, value: isTyping)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .principal) { heading } }
            .toolbar(.hidden, for: .tabBar)
            .toolbarBackground(Color(.systemBackground), for: .navigationBar)
            .sheet(isPresented: $showsParts) { PartsSheet(title: lesson?.title ?? "", parts: parts, current: current) { page.goToPart($0) } }
            .sensoryFeedback(.selection, trigger: page.lesson?.current)
            .sensoryFeedback(.success, trigger: finished)
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in isTyping = true }
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in isTyping = false }
            .onChange(of: page.lesson?.parts.reduce(0) { $0 + $1.handedIn }) { old, new in
                if let old, let new, new > old { finished += 1 }
            }
            .onChange(of: page.address) { _, address in
                // The page went somewhere else by itself, for example to the list of courses.
                if let address, Site.owns(address), !address.path.contains("/lessons/") { dismiss() }
            }
            .onAppear { account.library.opened(place.course) }
            .onDisappear { Task { try? await account.library.loadOutline(place.course) } }
    }

    private var heading: some View {
        VStack(spacing: 1) {
            Text(lesson?.title ?? "Lesson").font(.headline).lineLimit(1)
            Group {
                switch page.lesson?.save {
                case .saving: Text("Saving")
                case .failed: Text("Not saved yet").foregroundStyle(.red)
                default: Text(parts.isEmpty ? " " : "Part \(current + 1) of \(parts.count)")
                }
            }
            .font(.caption).foregroundStyle(.secondary)
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var cover: some View {
        switch page.phase {
        case .ready: EmptyView()
        case .failed: PageCover(page: page)
        case .loading:
            Group {
                if let lesson, place.part == 0 {
                    ZStack(alignment: .bottomLeading) {
                        Cover(lesson: lesson, numberSize: 360)
                        VStack(alignment: .leading, spacing: 10) {
                            Text("Lesson \(lesson.order)").font(.headline).opacity(0.85)
                            Text(lesson.title).font(.system(size: 52, weight: .bold)).tracking(-2).minimumScaleFactor(0.6)
                            ProgressView().tint(.white).padding(.top, 12)
                        }
                        .foregroundStyle(.white).padding(20).padding(.bottom, 80)
                    }
                } else {
                    Color(.systemBackground).overlay { ProgressView().controlSize(.large) }
                }
            }
            .ignoresSafeArea(edges: .bottom)
            .transition(.opacity)
        }
    }

    private var bar: some View {
        HStack(spacing: 10) {
            Button { page.goToPart(current - 1) } label: { Image(systemName: "chevron.left").font(.headline).frame(width: 30, height: 38) }
                .sideButton().disabled(current == 0).accessibilityLabel("Back")
            Button { showsParts = true } label: { Image(systemName: "list.bullet").font(.headline).frame(width: 30, height: 38) }
                .sideButton().accessibilityLabel("Parts of this lesson")
            Button(action: forward) {
                HStack {
                    Text(forwardLabel).lineLimit(1)
                    Spacer(minLength: 8)
                    Image(systemName: isLastPart && page.lesson?.next == nil ? "checkmark" : "arrow.right")
                }
                .font(.headline).frame(maxWidth: .infinity, minHeight: 38)
            }
            .mainButton()
        }
        .buttonBorderShape(.capsule)
        .padding(.horizontal, 16).padding(.top, 10)
        .frame(maxWidth: 560)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    private var isLastPart: Bool { current >= parts.count - 1 }
    private var forwardLabel: String {
        if !isLastPart { return parts[current + 1].title }
        return page.lesson?.next.map { "Next: \($0.title)" } ?? "Finish"
    }

    private func forward() {
        if !isLastPart { page.goToPart(current + 1); return }
        guard let next = page.lesson?.next else { return dismiss() }
        let course = place.course
        Task { try? await account.library.loadOutline(course) }
        withAnimation { place = LessonPlace(course: course, order: next.order) }
        page.open(Site.lesson(course, next.order))
    }
}

private struct PartsSheet: View {
    @Environment(\.dismiss) private var dismiss
    let title: String
    let parts: [LessonPart]
    let current: Int
    let pick: (Int) -> Void

    var body: some View {
        NavigationStack {
            List(parts.indices, id: \.self) { index in
                let part = parts[index]
                Button { pick(index); dismiss() } label: {
                    HStack(spacing: 14) {
                        Text("\(index + 1)").font(.headline.monospacedDigit()).foregroundStyle(index == current ? Color.brand : .secondary)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(part.title).font(index == current ? .headline : .body).foregroundStyle(Color.primary)
                            if !part.block.isEmpty { Text(part.block).font(.subheadline).foregroundStyle(.secondary) }
                        }
                        Spacer()
                        if part.isDone { Image(systemName: "checkmark.circle.fill").foregroundStyle(.green).accessibilityLabel("Handed in") }
                        else if part.tasks > 0 { Text(part.tasks == 1 ? "1 task" : "\(part.tasks) tasks").font(.subheadline).foregroundStyle(.secondary) }
                    }
                    .frame(minHeight: 44)
                }
                .accessibilityAddTraits(index == current ? .isSelected : [])
            }
            .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
        }
        .presentationDetents([.medium, .large])
    }
}
