import SwiftUI

/// Finds words in the titles and cards of every lesson.
struct SearchView: View {
    @Environment(Account.self) private var account
    @Environment(Route.self) private var route
    @State private var text = ""

    private struct Hit: Identifiable {
        let course: CourseSummary
        let lesson: Lesson
        let part: Int
        var address: Address { Address(order: lesson.order, part: part) }
        var id: String { "\(course.id) \(lesson.order).\(part)" }
    }

    /// Every address whose title or words match. A lesson's own name finds all of its parts.
    private var hits: [Hit] {
        let wanted = text.trimmingCharacters(in: .whitespaces)
        guard !wanted.isEmpty else { return [] }
        return account.library.open.flatMap { course in
            (account.library.outlines[course.id]?.openLessons ?? []).flatMap { lesson -> [Hit] in
                let isWhole = lesson.title.localizedStandardContains(wanted) || lesson.module.localizedStandardContains(wanted)
                return lesson.parts.indices.filter {
                    isWhole || lesson.parts[$0].title.localizedStandardContains(wanted) || lesson.parts[$0].words?.localizedStandardContains(wanted) == true
                }.map { Hit(course: course, lesson: lesson, part: $0) }
            }
        }
    }

    var body: some View {
        let hits = hits
        NavigationStack {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 4) {
                    ForEach(hits) { hit in
                        Button { route.enter(hit.course.id, at: hit.address) } label: {
                            AddressLine(address: hit.address, title: hit.lesson.parts[hit.part].title).frame(minHeight: 44).contentShape(.rect)
                        }
                        .buttonStyle(Pressable())
                    }
                    // What the lessons don't hold, Atlas may: the search is also a way to summon it.
                    if account.atlasAnswers, !text.trimmingCharacters(in: .whitespaces).isEmpty {
                        Button { route.summonAtlas(about: text.trimmingCharacters(in: .whitespaces)) } label: {
                            Label("Ask Atlas about \u{201C}\(text.trimmingCharacters(in: .whitespaces))\u{201D}", systemImage: "point.3.connected.trianglepath.dotted")
                                .foregroundStyle(Color.here).frame(minHeight: 44).frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect)
                        }
                        .buttonStyle(Pressable()).padding(.top, hits.isEmpty ? 0 : 12)
                    }
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
            }
            .background(Color.paper)
            .overlay { if hits.isEmpty, !text.isEmpty, !account.atlasAnswers { ContentUnavailableView.search(text: text) } }
            .searchable(text: $text, prompt: "Anything in your lessons")
            .slimBar("Search").toolbarBackground(Color.paper, for: .navigationBar).toolbarBackground(.visible, for: .navigationBar)
            .safeAreaInset(edge: .top, spacing: 0) { Color.clear.frame(height: 0).background(Color.paper, ignoresSafeAreaEdges: .top) }
        }
    }
}
