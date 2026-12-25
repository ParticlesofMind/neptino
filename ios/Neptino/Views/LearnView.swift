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
                VStack(alignment: .leading, spacing: 36) {
                    if let next = library.next {
                        NavigationLink(value: LessonPlace(course: next.course.id, order: next.lesson.order)) {
                            ContinueCard(course: next.course, lesson: next.lesson)
                        }
                        .buttonStyle(Pressable())
                        .matchedTransitionSource(id: LessonPlace(course: next.course.id, order: next.lesson.order).id, in: zoom)
                        .padding(.horizontal, 20)
                    }
                    ForEach(library.open) { course in CourseShelf(course: course, outline: library.outlines[course.id], zoom: zoom) }
                    waiting
                }
                .padding(.top, 8).padding(.bottom, 32)
            }
            .overlay { if library.open.isEmpty && !library.courses.contains(where: \.isPending) { empty } }
            .refreshable { await library.refresh() }
            .navigationTitle("Learn")
            .toolbar { Button("Join a class", systemImage: "plus") { isJoining = true } }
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
            .padding(.horizontal, 20)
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
            Spacer(minLength: 0)
            Text("Lesson \(lesson.order), \(course.courseName)").font(.subheadline.weight(.medium)).opacity(0.85)
            Text(lesson.title).font(.system(size: 40, weight: .bold)).tracking(-1.4).lineSpacing(-4)
                .lineLimit(4).minimumScaleFactor(0.6).multilineTextAlignment(.leading)
            PartTrack(parts: lesson.parts, colour: .white).padding(.vertical, 6)
            Row {
                Text(lesson.progress).font(.subheadline).opacity(0.85)
                Spacer()
                Label(lesson.started ? "Continue" : "Start", systemImage: "play.fill")
                    .font(.headline).foregroundStyle(.black).padding(.horizontal, 20).frame(minHeight: 48).background(.white, in: .capsule)
            }
        }
        .foregroundStyle(.white)
        .padding(22)
        .frame(maxWidth: .infinity, minHeight: 380, alignment: .bottomLeading)
        .background { Cover(lesson: lesson, numberSize: 320) }
        .clipShape(.rect(cornerRadius: 32))
        .accessibilityElement(children: .combine)
    }
}

private struct CourseShelf: View {
    let course: CourseSummary
    let outline: CourseOutline?
    let zoom: Namespace.ID

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            NavigationLink(value: course) {
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text(course.courseName).font(.title2.bold()).multilineTextAlignment(.leading)
                    Image(systemName: "chevron.right").font(.headline).foregroundStyle(.secondary)
                }
            }
            .buttonStyle(.plain).padding(.horizontal, 20)
            ScrollView(.horizontal) {
                LazyHStack(spacing: 12) {
                    ForEach(outline?.openLessons ?? []) { lesson in
                        let place = LessonPlace(course: course.id, order: lesson.order, from: "shelf ")
                        NavigationLink(value: place) { LessonCard(lesson: lesson) }
                            .buttonStyle(Pressable())
                            .matchedTransitionSource(id: place.id, in: zoom)
                    }
                }
                .scrollTargetLayout().padding(.horizontal, 20)
            }
            .scrollIndicators(.hidden).scrollTargetBehavior(.viewAligned)
            .frame(height: 220)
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
            Text(lesson.title).font(.headline).multilineTextAlignment(.leading).lineLimit(4)
            if lesson.handedIn > 0, !lesson.isDone { PartTrack(parts: lesson.parts, colour: .white) }
        }
        .foregroundStyle(.white).padding(16)
        .frame(width: 164, height: 220, alignment: .leading)
        .background { Cover(lesson: lesson, numberSize: 120) }
        .clipShape(.rect(cornerRadius: 24))
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .accessibilityElement(children: .combine)
    }
}
