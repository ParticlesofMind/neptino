import SwiftUI

/// Every comment a teacher wrote, from all courses, newest first.
struct FeedbackView: View {
    @Environment(Account.self) private var account
    @Namespace private var zoom
    /// New when the tab was opened. They stay marked until the student leaves.
    @State private var new: Set<String> = []

    var body: some View {
        let comments = account.library.comments
        NavigationStack {
            ScrollView {
                LazyVStack(spacing: 10) {
                    if !comments.isEmpty { AlertsCard(text: "Hear about it when your teacher writes to you.") }
                    ForEach(comments) { item in
                        NavigationLink(value: LessonPlace(course: item.course.id, order: item.comment.lesson, part: item.comment.part)) {
                            CommentCard(item: item, isNew: new.contains(item.id))
                        }
                        .buttonStyle(Pressable())
                    }
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
            }
            .background(Color(.systemGroupedBackground))
            .overlay {
                if comments.isEmpty {
                    ContentUnavailableView("No comments yet", systemImage: "text.bubble", description: Text("When your teacher answers your work, you read it here."))
                }
            }
            .refreshable { await account.library.refresh() }
            .startsAtTop(background: Color(.systemGroupedBackground))
            .learningDestinations(zoom: zoom)
        }
        .onChange(of: comments, initial: true) { _, comments in
            new.formUnion(comments.filter(account.library.isNew).map(\.id))
        }
        .onAppear { account.library.markSeen(comments) }
        .onDisappear { account.library.markSeen(account.library.comments); new = [] }
    }
}

private struct CommentCard: View {
    let item: Library.Comment
    let isNew: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(item.comment.task).font(.headline)
                Spacer()
                if isNew { Text("New").font(.caption.bold()).foregroundStyle(.white).padding(.horizontal, 10).padding(.vertical, 4).background(Color.brand, in: .capsule) }
            }
            Text(item.comment.comment).font(.body)
            if !item.comment.answer.isEmpty {
                HStack(spacing: 12) {
                    Capsule().fill(Color(.separator)).frame(width: 3)
                    Text(item.comment.answer).font(.callout).foregroundStyle(.secondary).lineLimit(4)
                }
                .fixedSize(horizontal: false, vertical: true)
            }
            if item.comment.givenBack { Label("Given back, so you can change your answer", systemImage: "arrow.uturn.backward").font(.subheadline.weight(.medium)).foregroundStyle(Color.brand) }
            Text([item.lesson, When.ago(item.comment.at)].compactMap { $0 }.joined(separator: ", ")).font(.footnote).foregroundStyle(.secondary)
        }
        .multilineTextAlignment(.leading)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 20))
        .accessibilityElement(children: .combine)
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
                Label(text, systemImage: "bell.badge.fill").font(.headline)
                Row {
                    Button("Turn on alerts") { Task { await account.alerts.turn(on: true); wasOffered = true } }.buttonStyle(.borderedProminent)
                    Button("Not now") { withAnimation { wasOffered = true } }.buttonStyle(.bordered)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(14)
            .background(Color.brand.opacity(0.1), in: .rect(cornerRadius: 20))
        }
    }
}
