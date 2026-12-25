import SwiftUI

/// What to go on with, then every course with its lessons.
struct LearnView: View {
    @Environment(Account.self) private var account
    @Namespace private var zoom
    @State private var path = NavigationPath()
    @State private var isJoining = false

    private var library: Library { account.library }

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    if let next = library.next {
                        NavigationLink(value: LessonPlace(course: next.course.id, order: next.lesson.order)) {
                            ContinueCard(course: next.course, lesson: next.lesson)
                        }
                        .buttonStyle(Pressable())
                        .matchedTransitionSource(id: LessonPlace(course: next.course.id, order: next.lesson.order).id, in: zoom)
                        .padding(.horizontal, 16)
                    }
                    // One course has room for all its lessons. Several get a row each.
                    if library.open.count == 1, let course = library.open.first { LessonList(course: course, outline: library.outlines[course.id], zoom: zoom) }
                    else { ForEach(library.open) { course in CourseShelf(course: course, outline: library.outlines[course.id], zoom: zoom) } }
                    waiting
                    if !library.courses.isEmpty { QuietButton("Join a class", systemImage: "plus") { isJoining = true }.padding(.horizontal, 16) }
                }
                .padding(.vertical, 8)
            }
            .overlay { if library.open.isEmpty && !library.courses.contains(where: \.isPending) { empty } }
            .refreshable { await library.refresh() }
            .startsAtTop()
            .learningDestinations(zoom: zoom)
            .sheet(isPresented: $isJoining) { JoinView(course: nil) }
        }
        .sensoryFeedback(.selection, trigger: path.count)
    }

    @ViewBuilder private var waiting: some View {
        let courses = library.courses.filter { !$0.isOpen }
        if !courses.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                ForEach(courses) { course in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(course.courseName).font(.headline)
                        Text(course.isPending ? "Your teacher has your request. You can start as soon as they let you in." : "Closed by your teacher for now. Your work is kept.")
                            .font(.subheadline).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(16)
                    .background(Color(.secondarySystemBackground), in: .rect(cornerRadius: 20))
                }
            }
            .padding(.horizontal, 16)
        }
    }

    @ViewBuilder private var empty: some View {
        if let problem = library.problem {
            ProblemView(problem: problem) { await library.refresh() }
        } else if library.hasLoaded {
            ContentUnavailableView {
                Label("Join your first class", systemImage: "qrcode.viewfinder")
            } description: {
                Text("Scan the code your teacher shows, or paste the link they sent you.")
            } actions: {
                Button("Join a class") { isJoining = true }.buttonStyle(.borderedProminent)
            }
        } else {
            ProgressView().controlSize(.large)
        }
    }
}

struct Pressable: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? 0.97 : 1).animation(.snappy(duration: 0.2), value: configuration.isPressed)
    }
}

extension View {
    /// Where courses and lessons lead, the same from every tab.
    func learningDestinations(zoom: Namespace.ID) -> some View {
        navigationDestination(for: LessonPlace.self) { place in
            LessonView(place: place).navigationTransition(.zoom(sourceID: place.id, in: zoom))
        }
        .navigationDestination(for: CourseSummary.self) { CourseView(course: $0, zoom: zoom) }
    }
}

private struct ContinueCard: View {
    let course: CourseSummary
    let lesson: Lesson

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Row(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Lesson \(lesson.order), \(lesson.progress.lowercased())").font(.subheadline).opacity(0.85)
                    Text(lesson.title).font(.title2.bold()).lineLimit(3).multilineTextAlignment(.leading)
                }
                Spacer(minLength: 0)
                Label(lesson.started ? "Continue" : "Start", systemImage: "play.fill")
                    .font(.subheadline.bold()).foregroundStyle(.black).padding(.horizontal, 14).frame(minHeight: 40).background(.white, in: .capsule).fixedSize()
            }
            PartTrack(parts: lesson.parts, colour: .white)
        }
        .foregroundStyle(.white)
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .bottomLeading)
        .background { Cover(lesson: lesson, numberSize: 120) }
        .clipShape(.rect(cornerRadius: 24))
        .accessibilityElement(children: .combine)
    }
}

private struct LessonList: View {
    let course: CourseSummary
    let outline: CourseOutline?
    let zoom: Namespace.ID

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            CourseLink(course: course, outline: outline)
            ForEach(outline?.openLessons ?? []) { lesson in
                let place = LessonPlace(course: course.id, order: lesson.order, from: "list ")
                NavigationLink(value: place) { LessonRow(lesson: lesson) }
                    .buttonStyle(Pressable()).matchedTransitionSource(id: place.id, in: zoom)
            }
        }
        .padding(.horizontal, 16)
    }
}

/// The way to a course, small enough to leave the room to its lessons.
private struct CourseLink: View {
    let course: CourseSummary
    let outline: CourseOutline?

    var body: some View {
        NavigationLink(value: course) {
            HStack(spacing: 6) {
                Text(course.courseName).fontWeight(.semibold).foregroundStyle(Color.primary).lineLimit(1)
                if let outline, outline.tasks > 0 { Text("\(outline.handedIn) of \(outline.tasks) tasks").lineLimit(1).layoutPriority(1) }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.caption.bold())
            }
            .font(.subheadline).foregroundStyle(.secondary).frame(minHeight: 36).contentShape(.rect)
        }
        .buttonStyle(.plain)
    }
}

private struct CourseShelf: View {
    let course: CourseSummary
    let outline: CourseOutline?
    let zoom: Namespace.ID

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            CourseLink(course: course, outline: outline).padding(.horizontal, 16)
            ScrollView(.horizontal) {
                LazyHStack(spacing: 10) {
                    ForEach(outline?.openLessons ?? []) { lesson in
                        let place = LessonPlace(course: course.id, order: lesson.order, from: "shelf ")
                        NavigationLink(value: place) { LessonCard(lesson: lesson) }
                            .buttonStyle(Pressable())
                            .matchedTransitionSource(id: place.id, in: zoom)
                    }
                }
                .scrollTargetLayout().padding(.horizontal, 16)
            }
            .scrollIndicators(.hidden).scrollTargetBehavior(.viewAligned)
            .frame(height: 150)
        }
    }
}

private struct LessonCard: View {
    let lesson: Lesson

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text("\(lesson.order)").font(.title3.bold().monospacedDigit()).opacity(lesson.cover == nil ? 0 : 1)
                Spacer()
                if lesson.isDone { Image(systemName: "checkmark.circle.fill").font(.title3).accessibilityLabel("Done") }
            }
            Spacer(minLength: 0)
            Text(lesson.title).font(.subheadline.bold()).multilineTextAlignment(.leading).lineLimit(3)
            if lesson.handedIn > 0, !lesson.isDone { PartTrack(parts: lesson.parts, colour: .white) }
        }
        .foregroundStyle(.white).padding(12)
        .frame(width: 140, height: 150, alignment: .leading)
        .background { Cover(lesson: lesson, numberSize: 120) }
        .clipShape(.rect(cornerRadius: 20))
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .accessibilityElement(children: .combine)
    }
}
