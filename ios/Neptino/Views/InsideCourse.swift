import SwiftUI

/// Inside a course there are two sheets, side by side: the contents, and what is at one of its addresses.
/// Only one of them is ever on the screen, and it has all of it.
struct InsideCourse: View {
    @Environment(Account.self) private var account
    @Environment(\.accessibilityReduceMotion) private var isStill
    let visit: Visit
    let leave: () -> Void
    /// What to show. The sheet keeps its place while someone looks at the contents.
    @State private var address: Address?
    /// Where the open lesson says it is.
    @State private var here: Address?
    @State private var showsContents: Bool
    @State private var pull: CGFloat = 0

    init(visit: Visit, leave: @escaping () -> Void) {
        (self.visit, self.leave) = (visit, leave)
        _address = State(initialValue: visit.address)
        _here = State(initialValue: visit.address)
        _showsContents = State(initialValue: visit.address == nil)
    }

    private var outline: CourseOutline? { account.library.outlines[visit.course] }

    var body: some View {
        GeometryReader { space in
            let width = space.size.width + space.safeAreaInsets.leading + space.safeAreaInsets.trailing
            ZStack {
                Contents(outline: outline, here: here, leave: leave) { go(to: $0) }
                    .offset(x: (showsContents ? 0 : -width) + pull)
                    .accessibilityHidden(!showsContents)
                    .gesture(sideways(width, isOn: showsContents && address != nil))
                if let address {
                    LessonView(course: visit.course, address: $address, start: address) { here = $0 } showContents: { turn(to: true) }
                        .overlay(alignment: .leading) {
                            // The edge of the sheet, to pull the contents back in.
                            Edge().frame(width: 18).gesture(sideways(width, isOn: !showsContents)).ignoresSafeArea()
                        }
                        .offset(x: (showsContents ? width : 0) + pull)
                        .accessibilityHidden(showsContents)
                }
            }
        }
        .background(Color.paper.ignoresSafeArea())
        .statusBarHidden().persistentSystemOverlays(.hidden)
        .sensoryFeedback(.selection, trigger: showsContents)
        .task { try? await account.library.loadOutline(visit.course) }
        .accessibilityAction(.escape) { if showsContents { leave() } else { turn(to: true) } }
    }

    private func go(to wanted: Address) {
        // The same part again is only a step across.
        if wanted.order != here?.order || wanted.part != here?.part || address == nil { (address, here) = (wanted, wanted) }
        turn(to: false)
    }

    private func turn(to contents: Bool) {
        if contents { Task { try? await account.library.loadOutline(visit.course) } }
        withAnimation(isStill ? nil : .smooth(duration: 0.35)) { (showsContents, pull) = (contents, 0) }
    }

    private func sideways(_ width: CGFloat, isOn: Bool) -> Sideways {
        Sideways(isOn: isOn) { moved in
            pull = showsContents ? min(0, moved) : max(0, moved)
        } ended: { reach in
            let hasCrossed = (showsContents ? -reach : reach) > width * 0.4
            turn(to: hasCrossed ? !showsContents : showsContents)
        }
    }
}

/// Something to touch over a page, which would otherwise take every finger for itself.
private struct Edge: UIViewRepresentable {
    func makeUIView(context: Context) -> UIView { UIView() }
    func updateUIView(_ view: UIView, context: Context) {}
}

/// A finger moving across. It leaves up and down to the list, and a row under the finger is not a tap.
private struct Sideways: UIGestureRecognizerRepresentable {
    let isOn: Bool
    let moved: (CGFloat) -> Void
    /// Where the finger would have come to rest.
    let ended: (CGFloat) -> Void

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Judge { Judge() }

    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
        let pan = UIPanGestureRecognizer()
        pan.delegate = context.coordinator
        pan.isEnabled = isOn
        return pan
    }

    func updateUIGestureRecognizer(_ pan: UIPanGestureRecognizer, context: Context) { if pan.isEnabled != isOn { pan.isEnabled = isOn } }

    func handleUIGestureRecognizerAction(_ pan: UIPanGestureRecognizer, context: Context) {
        let across = pan.translation(in: pan.view).x
        switch pan.state {
        case .changed: moved(across)
        case .ended: ended(across + pan.velocity(in: pan.view).x * 0.2)
        case .cancelled, .failed: ended(0)
        default: break
        }
    }

    final class Judge: NSObject, UIGestureRecognizerDelegate {
        func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
            guard let pan = recognizer as? UIPanGestureRecognizer else { return true }
            let speed = pan.velocity(in: pan.view)
            return abs(speed.x) > abs(speed.y)
        }
    }
}

/// Which course to go into, and the address to open at once.
struct Visit: Identifiable, Equatable {
    let course: String
    var address: Address?
    var id: String { course }
}

/// Every address in a course. The parts of one lesson show at a time.
private struct Contents: View {
    let outline: CourseOutline?
    let here: Address?
    let leave: () -> Void
    let go: (Address) -> Void
    @State private var open: Int?
    @State private var showsReading = false
    @State private var entry: String?

    @ScaledMetric private var column = 48.0

    var body: some View {
        ScrollViewReader { reader in
            ScrollView {
                if let outline {
                    LazyVStack(alignment: .leading, spacing: 0) {
                        ForEach(outline.modules) { module in
                            if !module.name.isEmpty {
                                Text(module.name).label().padding(.leading, 48).padding(.top, 24).padding(.bottom, 4).accessibilityAddTraits(.isHeader)
                            }
                            ForEach(module.lessons) { lesson in VStack(spacing: 0) { row(lesson) }.id(lesson.order) }
                        }
                        if let reading = outline.reading, !reading.isEmpty { further(reading) }
                        about(outline)
                    }
                    .padding(.horizontal, 16).padding(.bottom, 32)
                }
            }
            .onChange(of: here?.order ?? outline?.next, initial: true) { _, order in
                guard let order else { return }
                open = order
                reader.scrollTo(order, anchor: .center)
            }
        }
        .safeAreaInset(edge: .top, spacing: 0) {
            HStack(spacing: 0) {
                IconButton("Leave the course", systemImage: "xmark", action: leave)
                Text(outline?.name ?? "").font(.headline).reads().lineLimit(2).minimumScaleFactor(0.6).padding(.leading, 16).frame(maxWidth: .infinity, alignment: .leading)
                if let outline, !outline.isPreview { KeepButton(outline: outline) }
            }
            .padding(.horizontal, 4).background(Color.paper)
        }
        .overlay { if outline == nil { ProgressView() } }
        .background(Color.paper.ignoresSafeArea())
        .foregroundStyle(Color.ink)
    }

    @ViewBuilder private func row(_ lesson: Lesson) -> some View {
        let isOpen = open == lesson.order
        Button { withAnimation(.smooth(duration: 0.25)) { open = isOpen ? nil : lesson.order } } label: {
            HStack(alignment: .firstTextBaseline, spacing: 0) {
                Text("\(lesson.order)").monospacedDigit().foregroundStyle(here?.order == lesson.order ? Color.here : .quiet).frame(minWidth: min(column, 78), alignment: .leading)
                Text(lesson.title).reads().fontWeight(isOpen ? .semibold : .regular).frame(maxWidth: .infinity, alignment: .leading)
                if !isOpen { HStack(spacing: 4) { ForEach(lesson.parts.indices, id: \.self) { PartDot(part: lesson.parts[$0], size: 7) } }.padding(.leading, 12) }
            }
            .multilineTextAlignment(.leading).frame(minHeight: 44).contentShape(.rect)
        }
        .buttonStyle(Pressable()).disabled(lesson.parts.isEmpty).opacity(lesson.parts.isEmpty ? 0.4 : 1)
        .accessibilityLabel("Lesson \(lesson.order), \(lesson.title), \(lesson.progress)").accessibilityHint(isOpen ? "Hides its parts" : "Shows its parts")
        if isOpen {
            ForEach(lesson.parts.indices, id: \.self) { index in
                let part = lesson.parts[index]
                let isHere = here?.order == lesson.order && here?.part == index
                Button { go(Address(order: lesson.order, part: index)) } label: {
                    HStack(spacing: 12) {
                        AddressLine(address: Address(order: lesson.order, part: index), title: part.title, isHere: isHere)
                        PartDot(part: part, isHere: isHere)
                    }
                    .frame(minHeight: 44).contentShape(.rect)
                }
                .buttonStyle(Pressable()).accessibilityAddTraits(isHere ? .isSelected : [])
                .accessibilityValue(part.tasks == 0 ? "" : "\(part.handedIn) of \(part.tasks) handed in")
            }
        }
    }

    /// What the lessons name, for whoever wants to know more. It waits after the last lesson, closed.
    @ViewBuilder private func further(_ reading: [FurtherReading]) -> some View {
        Button { withAnimation(.smooth(duration: 0.25)) { showsReading.toggle() } } label: {
            Text("Further reading").reads().fontWeight(showsReading ? .semibold : .regular).padding(.leading, 48).frame(maxWidth: .infinity, minHeight: 44, alignment: .leading).contentShape(.rect)
        }
        .buttonStyle(Pressable()).padding(.top, 24).accessibilityHint(showsReading ? "Hides the list" : "Shows the list")
        if showsReading {
            ForEach(reading) { item in
                Button { withAnimation(.smooth(duration: 0.25)) { entry = entry == item.id ? nil : item.id } } label: {
                    VStack(alignment: .leading, spacing: 4) {
                        HStack(alignment: .firstTextBaseline, spacing: 12) {
                            Text(item.title).reads().frame(maxWidth: .infinity, alignment: .leading)
                            Text(item.era).font(.subheadline).foregroundStyle(Color.quiet)
                        }
                        if entry == item.id, !item.summary.isEmpty { Text(item.summary).font(.subheadline).reads().foregroundStyle(Color.quiet).padding(.bottom, 8) }
                    }
                    .multilineTextAlignment(.leading).padding(.leading, 48).padding(.vertical, 8).frame(minHeight: 44).contentShape(.rect)
                }
                .buttonStyle(Pressable()).accessibilityHint(entry == item.id ? "Hides what it is" : "Says what it is")
            }
        }
    }

    @ViewBuilder private func about(_ outline: CourseOutline) -> some View {
        let text = [outline.description, outline.teacherName.isEmpty ? "" : "With \(outline.teacherName)"].filter { !$0.isEmpty }.joined(separator: "\n\n")
        if !text.isEmpty { Text(text).font(.subheadline).reads().foregroundStyle(Color.quiet).padding(.leading, 48).padding(.top, 32) }
    }
}

/// Saves the whole course on the iPhone, or takes it off again.
private struct KeepButton: View {
    @Environment(Account.self) private var account
    let outline: CourseOutline

    var body: some View {
        state.labelStyle(.iconOnly).font(.system(size: 18)).frame(width: 44, height: 44)
    }

    @ViewBuilder private var state: some View {
        let keeper = account.keeper
        switch keeper.state(outline.id) {
        case .none: Button("Save for offline", systemImage: "arrow.down.circle") { Task { await keeper.keep(outline) } }
        case .saving: ProgressView().accessibilityLabel("Saving for offline")
        case .failed: Button("Saving didn't finish. Try again", systemImage: "exclamationmark.arrow.circlepath") { Task { await keeper.keep(outline) } }
        case .kept:
            Menu("Saved for offline", systemImage: "checkmark.circle.fill") {
                Section("These lessons open without a connection.") {
                    Button("Save the latest version", systemImage: "arrow.clockwise") { Task { await keeper.keep(outline) } }
                    Button("Remove from this iPhone", systemImage: "trash", role: .destructive) { Task { await keeper.remove(outline.id) } }
                }
            }
        }
    }
}
