import SwiftUI

/// One course: how far the student is, and its lessons by module.
struct CourseView: View {
    @Environment(Account.self) private var account
    let course: CourseSummary
    let zoom: Namespace.ID

    private var outline: CourseOutline? { account.library.outlines[course.id] }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                header
                if let outline {
                    LazyVStack(alignment: .leading, spacing: 32) {
                        ForEach(outline.modules) { module in ModuleSection(course: course.id, module: module, zoom: zoom) }
                    }
                    .padding(.horizontal, 20).padding(.vertical, 28)
                }
            }
        }
        .ignoresSafeArea(edges: .top)
        .overlay { if outline == nil { ProgressView().controlSize(.large) } }
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { if let outline { KeepButton(outline: outline) } }
        .refreshable { try? await account.library.loadOutline(course.id) }
        .task { try? await account.library.loadOutline(course.id) }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(course.courseName).font(.system(size: 44, weight: .bold)).tracking(-1.6).minimumScaleFactor(0.6)
            if let teacher = course.teacherName, !teacher.isEmpty { Text("With \(teacher)").font(.headline).opacity(0.85) }
            if let text = course.courseDescription, !text.isEmpty { Text(text).font(.body).opacity(0.9) }
            if let outline, outline.tasks > 0 {
                VStack(alignment: .leading, spacing: 8) {
                    ProgressView(value: Double(outline.handedIn), total: Double(outline.tasks)).tint(.white)
                    Text("\(outline.handedIn) of \(outline.tasks) tasks handed in").font(.subheadline).opacity(0.85)
                }
                .padding(.top, 6)
            }
            if let next = outline?.nextLesson {
                NavigationLink(value: LessonPlace(course: course.id, order: next.order)) {
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(next.started ? "Continue" : "Start").font(.subheadline).foregroundStyle(.black.opacity(0.65))
                            Text(next.title).font(.title3.bold()).multilineTextAlignment(.leading)
                        }
                        Spacer()
                        Image(systemName: "arrow.right").font(.title3.bold())
                    }
                    .foregroundStyle(.black).padding(18).background(.white, in: .rect(cornerRadius: 22))
                }
                .buttonStyle(Pressable()).padding(.top, 8)
            }
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 20).padding(.top, 120).padding(.bottom, 26)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(alignment: .bottom) {
            // Taller than the header, so pulling down shows more of the colour instead of white.
            Color(hex: outline?.nextLesson?.colour ?? "#1b3560")
                .overlay { LinearGradient(colors: [.white.opacity(0.14), .clear], startPoint: .topTrailing, endPoint: .bottomLeading) }
                .padding(.top, -600)
        }
    }
}

private struct ModuleSection: View {
    let course: String
    let module: CourseOutline.Module
    let zoom: Namespace.ID

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(module.name.isEmpty ? "Lessons" : module.name).font(.title2.bold()).padding(.bottom, 6)
            ForEach(module.lessons) { lesson in
                let place = LessonPlace(course: course, order: lesson.order)
                NavigationLink(value: place) { LessonRow(lesson: lesson) }
                    .buttonStyle(Pressable()).disabled(lesson.parts.isEmpty)
                    .matchedTransitionSource(id: place.id, in: zoom)
            }
        }
    }
}

struct LessonRow: View {
    let lesson: Lesson

    var body: some View {
        HStack(spacing: 14) {
            Cover(lesson: lesson, numberSize: 0)
                .overlay {
                    if lesson.cover == nil { Text("\(lesson.order)").font(.title.bold()).foregroundStyle(.white) }
                }
                .frame(width: 72, height: 72).clipShape(.rect(cornerRadius: 18))
            VStack(alignment: .leading, spacing: 4) {
                Text(lesson.title).font(.headline).multilineTextAlignment(.leading)
                Text(lesson.progress).font(.subheadline).foregroundStyle(.secondary)
                if lesson.handedIn > 0, !lesson.isDone { PartTrack(parts: lesson.parts) }
            }
            Spacer(minLength: 0)
            if lesson.isDone { Image(systemName: "checkmark.circle.fill").font(.title2).foregroundStyle(.green).accessibilityHidden(true) }
        }
        .padding(.vertical, 6).contentShape(.rect)
        .opacity(lesson.parts.isEmpty ? 0.5 : 1)
        .accessibilityElement(children: .combine)
    }
}

/// Saves the whole course on the iPhone, or takes it off again.
private struct KeepButton: View {
    @Environment(Account.self) private var account
    let outline: CourseOutline

    var body: some View {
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
