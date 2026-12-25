import SwiftUI

/// Every comment a teacher wrote, from all courses, newest first.
struct FeedbackView: View {
    @Environment(Account.self) private var account
    @Environment(Route.self) private var route
    /// New when the tab was opened. They stay marked until the student leaves.
    @State private var new: Set<String> = []

    var body: some View {
        let comments = account.library.comments
        NavigationStack {
            ScrollView {
                LazyVStack(spacing: 10) {
                    if !comments.isEmpty { AlertsCard(text: "Hear about it when your teacher writes to you.") }
                    ForEach(comments) { item in
                        Button { route.enter(item.course.id, at: Address(order: item.comment.lesson, part: item.comment.part)) } label: {
                            CommentCard(item: item, isNew: new.contains(item.id))
                        }
                        .buttonStyle(Pressable())
                    }
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
            }
            .background(Color.paper)
            .overlay {
                if comments.isEmpty {
                    ContentUnavailableView("No comments yet", systemImage: "text.bubble", description: Text("When your teacher answers your work, you read it here."))
                }
            }
            .refreshable { await account.library.refresh() }
            .startsAtTop(background: Color.paper)
        }
        .onChange(of: comments, initial: true) { _, comments in
            new.formUnion(comments.filter(account.library.isNew).map(\.id))
        }
        .onAppear { account.library.markSeen(comments) }
        .onDisappear { account.library.markSeen(account.library.comments); new = [] }
    }
}

private struct CommentCard: View {
    @Environment(Account.self) private var account
    @Environment(Route.self) private var route
    let item: Library.Comment
    let isNew: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(item.comment.task).font(.subheadline.weight(.semibold)).foregroundStyle(.secondary)
                Spacer()
                if isNew { Text("New").font(.caption.bold()).foregroundStyle(Color.paper).padding(.horizontal, 10).padding(.vertical, 4).background(Color.here, in: .capsule) }
            }
            Text(item.comment.comment).font(.body)
            if !item.comment.answer.isEmpty {
                HStack(spacing: 12) {
                    Capsule().fill(Color(.separator)).frame(width: 3)
                    Text(item.comment.answer).font(.callout).foregroundStyle(.secondary).lineLimit(4)
                }
                .fixedSize(horizontal: false, vertical: true)
            }
            if item.comment.givenBack { Label("Given back, so you can change your answer", systemImage: "arrow.uturn.backward").font(.subheadline.weight(.medium)).foregroundStyle(Color.ink) }
            Text([item.lesson, When.ago(item.comment.at)].compactMap { $0 }.joined(separator: ", ")).font(.footnote).foregroundStyle(.secondary)
        }
        .multilineTextAlignment(.leading)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Color.line, lineWidth: 1) }.contentShape(.rect)
        .accessibilityElement(children: .combine)
        .contextMenu {
            if account.atlasAnswers {
                Button("Ask Atlas about this comment", systemImage: "point.3.connected.trianglepath.dotted") { route.summonAtlas(about: item.comment.comment) }
            }
        }
        .accessibilityActions {
            if account.atlasAnswers {
                Button("Ask Atlas about this comment") { route.summonAtlas(about: item.comment.comment) }
            }
        }
    }
}

/// Offers alerts once, where they make sense, until the person decides.
struct AlertsCard: View {
    @Environment(Account.self) private var account
    @AppStorage("alerts-offered") private var wasOffered = false
    let text: String

    var body: some View {
        if !wasOffered, !account.alerts.isOn, !account.alerts.isRefused {
            VStack(alignment: .leading, spacing: 12) {
                Text(text).font(.headline)
                Row {
                    Button("Turn on alerts") { Task { await account.alerts.turn(on: true); wasOffered = true } }.mainButton()
                    Button("Not now") { withAnimation { wasOffered = true } }.sideButton()
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(14)
            .background(Color.panel, in: .rect(cornerRadius: 10))
        }
    }
}
