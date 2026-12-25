import SwiftUI

/// Finds words in the titles and cards of every lesson.
struct SearchView: View {
    @Environment(Account.self) private var account
    @Namespace private var zoom
    @State private var text = ""

    private struct Hit: Identifiable {
        let course: CourseSummary
        let lesson: Lesson
        let part: Int?
        var place: LessonPlace { LessonPlace(course: course.id, order: lesson.order, part: part ?? 0, from: part.map { "part \($0) " } ?? "") }
        var id: String { place.id }
    }

    private var hits: [Hit] {
        let wanted = text.trimmingCharacters(in: .whitespaces)
        return account.library.open.flatMap { course in
            (account.library.outlines[course.id]?.openLessons ?? []).flatMap { lesson -> [Hit] in
                let whole = Hit(course: course, lesson: lesson, part: nil)
                if wanted.isEmpty { return [whole] }
                let isWhole = lesson.title.localizedStandardContains(wanted) || lesson.module.localizedStandardContains(wanted)
                let parts = lesson.parts.indices.filter {
                    lesson.parts[$0].title.localizedStandardContains(wanted) || lesson.parts[$0].words?.localizedStandardContains(wanted) == true
                }
                return (isWhole ? [whole] : []) + parts.map { Hit(course: course, lesson: lesson, part: $0) }
            }
        }
    }

    var body: some View {
        let hits = hits
        NavigationStack {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 6) {
                    ForEach(hits) { hit in
                        NavigationLink(value: hit.place) {
                            if let part = hit.part {
                                HStack(spacing: 14) {
                                    Image(systemName: "text.page").font(.title3).foregroundStyle(Color.accentColor).frame(width: 72, height: 56)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(hit.lesson.parts[part].title).font(.headline)
                                        Text("Lesson \(hit.lesson.order), \(hit.lesson.title)").font(.subheadline).foregroundStyle(.secondary)
                                    }
                                    Spacer(minLength: 0)
                                }
                                .multilineTextAlignment(.leading).contentShape(.rect)
                            } else {
                                LessonRow(lesson: hit.lesson)
                            }
                        }
                        .buttonStyle(Pressable()).matchedTransitionSource(id: hit.id, in: zoom)
                    }
                }
                .padding(.horizontal, 20).padding(.vertical, 8)
            }
            .overlay { if hits.isEmpty, !text.isEmpty { ContentUnavailableView.search(text: text) } }
            .navigationTitle("Search")
            .searchable(text: $text, prompt: "Anything in your lessons")
            .learningDestinations(zoom: zoom)
        }
    }
}
