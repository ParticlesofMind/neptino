import SwiftUI

/// Every course is a box, and a tap goes inside, to the address where the student left off.
struct LearnView: View {
    @Environment(Account.self) private var account
    @Environment(Route.self) private var route
    @State private var isJoining = false

    private var library: Library { account.library }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 20) {
                ForEach(library.courses) { course in
                    let outline = library.outlines[course.id]
                    if course.isOpen {
                        let next = outline?.nextLesson ?? outline?.openLessons.first
                        Button { route.enter(course.id, at: next.map { Address(order: $0.order, part: $0.nextPart) }) } label: {
                            CourseBox(name: course.courseName, lessons: outline?.lessons ?? [], next: next?.order) {
                                if let next { AddressLine(address: Address(order: next.order, part: next.nextPart), title: next.parts[next.nextPart].title, isHere: true, symbol: "arrow.right") }
                            }
                        }
                        .buttonStyle(Pressable())
                    } else {
                        CourseBox(name: course.courseName, lessons: []) {
                            Text(course.isPending ? "Waiting for your teacher to let you in." : "Closed by your teacher for now. Your work is kept.").foregroundStyle(Color.quiet)
                        }
                    }
                }
                if !library.courses.isEmpty { QuietButton("Join a class", systemImage: "plus") { isJoining = true } }
            }
            .padding(.horizontal, 16).padding(.vertical, 8)
        }
        .background(Color.paper)
        .overlay { if library.courses.isEmpty { empty } }
        .refreshable { await library.refresh() }
        .safeAreaInset(edge: .top, spacing: 0) { Color.clear.frame(height: 0).background(Color.paper, ignoresSafeAreaEdges: .top) }
        .sheet(isPresented: $isJoining) { JoinView(course: nil).atlasComesHere() }
    }

    @ViewBuilder private var empty: some View {
        if let problem = library.problem {
            ProblemView(problem: problem) { await library.refresh() }
        } else if library.hasLoaded {
            VStack(alignment: .leading, spacing: 8) {
                Text("No course yet").font(.title2.weight(.semibold)).reads()
                Text("Scan the code your teacher shows, or paste the link they sent you.").foregroundStyle(Color.quiet)
                Button("Join a class") { isJoining = true }.buttonStyle(SolidButton()).padding(.top, 12)
            }
            .padding(16).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        } else {
            ProgressView()
        }
    }
}

/// An address and what is there, the same wherever one is shown.
struct AddressLine: View {
    let address: Address
    let title: String
    var isHere = false
    var symbol: String?
    @ScaledMetric private var column = 48.0

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 0) {
            Text(address.text).monospacedDigit().foregroundStyle(isHere ? Color.here : .quiet).frame(minWidth: min(column, 78), alignment: .leading)
            Text(title).reads().foregroundStyle(Color.ink).frame(maxWidth: .infinity, alignment: .leading)
            if let symbol { Image(systemName: symbol).foregroundStyle(Color.ink) }
        }
        .multilineTextAlignment(.leading)
    }
}
