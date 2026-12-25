import SwiftUI

/// One course: its lessons by module, with how far the student is.
struct CourseView: View {
    @Environment(Account.self) private var account
    let course: CourseSummary
    let zoom: Namespace.ID

    private var outline: CourseOutline? { account.library.outlines[course.id] }

    var body: some View {
        ScrollView {
            if let outline {
                LazyVStack(alignment: .leading, spacing: 20) {
                    if outline.tasks > 0 {
                        HStack(spacing: 12) {
                            ProgressView(value: Double(outline.handedIn), total: Double(outline.tasks))
                            Text("\(outline.handedIn) of \(outline.tasks) tasks").font(.subheadline).foregroundStyle(.secondary).fixedSize()
                        }
                        .accessibilityElement(children: .combine)
                    }
                    ForEach(outline.modules) { module in ModuleSection(course: course.id, module: module, zoom: zoom) }
                    about
                }
                .padding(.horizontal, 16).padding(.bottom, 16)
            }
        }
        .overlay { if outline == nil { ProgressView().controlSize(.large) } }
        .slimBar(course.courseName)
        .toolbar { if let outline { KeepButton(outline: outline) } }
        .refreshable { try? await account.library.loadOutline(course.id) }
        .task { try? await account.library.loadOutline(course.id) }
    }

    /// Read once, so it comes after the lessons.
    @ViewBuilder private var about: some View {
        let teacher = course.teacherName.flatMap { $0.isEmpty ? nil : "With \($0)" }
        let text = [course.courseDescription, teacher].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: "\n\n")
        if !text.isEmpty { Text(text).font(.subheadline).foregroundStyle(.secondary) }
    }
}

private struct ModuleSection: View {
    let course: String
    let module: CourseOutline.Module
    let zoom: Namespace.ID

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            if !module.name.isEmpty { Text(module.name).font(.subheadline.weight(.semibold)).foregroundStyle(.secondary).accessibilityAddTraits(.isHeader) }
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
        HStack(spacing: 12) {
            Cover(lesson: lesson, numberSize: 0)
                .overlay {
                    if lesson.cover == nil { Text("\(lesson.order)").font(.title3.bold()).foregroundStyle(.white) }
                }
                .frame(width: 52, height: 52).clipShape(.rect(cornerRadius: 14))
            VStack(alignment: .leading, spacing: 2) {
                Text(lesson.title).font(.headline).multilineTextAlignment(.leading)
                Text(lesson.progress).font(.subheadline).foregroundStyle(.secondary)
                if lesson.handedIn > 0, !lesson.isDone { PartTrack(parts: lesson.parts) }
            }
            Spacer(minLength: 0)
            if lesson.isDone { Image(systemName: "checkmark.circle.fill").font(.title2).foregroundStyle(.green).accessibilityHidden(true) }
        }
        .padding(.vertical, 4).contentShape(.rect)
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
