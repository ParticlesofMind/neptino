import AVFoundation
import SwiftUI

/// What students handed in, from every course, with what still needs an answer first.
struct ReviewView: View {
    @Environment(Account.self) private var account
    @State private var showsAnswered = false

    private var classroom: Classroom { account.classroom }

    var body: some View {
        let work = classroom.work.filter { $0.work.needsReview != showsAnswered }
        let requests = classroom.courses.filter { !(classroom.classes[$0.id]?.pending ?? []).isEmpty }
        NavigationStack {
            ScrollView {
                LazyVStack(spacing: 10) {
                    if !showsAnswered {
                        AlertsCard(text: "Hear about it when students hand in work.")
                        ForEach(requests) { course in
                            NavigationLink(value: course) { requestCard(course) }.buttonStyle(Pressable())
                        }
                    }
                    ForEach(work) { item in NavigationLink(value: item) { WorkCard(item: item) }.buttonStyle(Pressable()) }
                }
                .padding(.horizontal, 16).padding(.bottom, 8)
            }
            .safeAreaInset(edge: .top, spacing: 0) {
                Picker("Show", selection: $showsAnswered) { Text("Waiting").tag(false); Text("Answered").tag(true) }.pickerStyle(.segmented)
                    .padding(.horizontal, 16).padding(.vertical, 8).background(Color.paper)
            }
            .background(Color.paper)
            .overlay {
                if work.isEmpty, showsAnswered || requests.isEmpty {
                    if !classroom.hasLoaded { ProgressView().controlSize(.large) }
                    else {
                        ContentUnavailableView(showsAnswered ? "Nothing answered yet" : "All caught up", systemImage: showsAnswered ? "text.bubble" : "checkmark.circle",
                                               description: Text(showsAnswered ? "Work you comment on is kept here." : "New work from your students appears here."))
                    }
                }
            }
            .refreshable { await classroom.refresh() }
            .startsAtTop(background: Color.paper)
            .navigationDestination(for: Classroom.Item.self) { WorkView(item: $0) }
            .navigationDestination(for: TaughtCourse.self) { TaughtCourseView(id: $0.id) }
            .navigationDestination(for: Stage.Place.self) { BuilderView(place: $0) }
        }
    }

    private func requestCard(_ course: TaughtCourse) -> some View {
        let count = classroom.classes[course.id]?.pending.count ?? 0
        return HStack {
            Label(count == 1 ? "1 student wants to join" : "\(count) students want to join", systemImage: "person.badge.plus").font(.headline)
            Spacer()
            Text(course.name).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
        }
        .padding(14).background(Color.panel, in: .rect(cornerRadius: 10))
    }
}

private struct WorkCard: View {
    let item: Classroom.Item

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Row {
                Text(item.work.student).font(.headline).frame(maxWidth: .infinity, alignment: .leading)
                if let ago = When.ago(item.work.handedInAt) { Text(ago).font(.footnote).foregroundStyle(.secondary) }
            }
            Text(item.work.task).font(.subheadline.weight(.medium))
            if item.work.recording != nil { Label("Spoken answer", systemImage: "waveform").foregroundStyle(.secondary) }
            else if !item.work.answer.isEmpty { Text(item.work.answer).font(.body).foregroundStyle(.secondary).lineLimit(3) }
            HStack {
                Text("\(item.course.name), \(item.work.lesson)").font(.footnote).foregroundStyle(.secondary).lineLimit(1)
                Spacer()
                if let correct = item.work.correct, let total = item.work.total { Text("\(correct) of \(total)").font(.footnote.bold()).foregroundStyle(correct == total ? .green : .orange) }
            }
        }
        .multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
        .padding(14).overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Color.line, lineWidth: 1) }.contentShape(.rect)
        .accessibilityElement(children: .combine)
    }
}

private struct WorkView: View {
    @Environment(Account.self) private var account
    @Environment(Route.self) private var route
    @Environment(\.dismiss) private var dismiss
    let item: Classroom.Item
    @State private var comment = ""
    @FocusState private var isWriting: Bool
    @State private var problem: String?
    @State private var done = false

    private var isUnchanged: Bool { comment.trimmingCharacters(in: .whitespacesAndNewlines) == item.work.comment }

    var body: some View {
        ScrollViewReader { reader in ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(item.work.student).font(.headline)
                    Text("\(item.work.task), \(item.work.lesson)").font(.subheadline).foregroundStyle(.secondary)
                }
                if !item.work.prompt.isEmpty { Text(item.work.prompt).font(.callout).padding(16).frame(maxWidth: .infinity, alignment: .leading).overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Color.line, lineWidth: 1) }.contentShape(.rect) }
                answer
                if account.atlasAnswers {
                    Button("Ask Atlas about this work") { route.summonAtlas(over: item) }
                        .buttonStyle(Pressable()).foregroundStyle(Color.here).frame(minHeight: 44)
                }
                VStack(alignment: .leading, spacing: 10) {
                    Text("Your comment").font(.headline)
                    TextField("What did they do well, and what next?", text: $comment, axis: .vertical).lineLimit(4...12).focused($isWriting)
                        .padding(16).overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Color.line, lineWidth: 1) }.contentShape(.rect)
                    if let problem { Text(problem).font(.callout).foregroundStyle(.red) }
                    ActionButton(action: { try await send(giveBack: false) }, problem: $problem) { Text("Send comment").font(.headline).frame(maxWidth: .infinity, minHeight: 38) }
                        .mainButton().disabled(isUnchanged)
                    ActionButton(action: { try await send(giveBack: true) }, problem: $problem) { Text("Give back to change").font(.headline).frame(maxWidth: .infinity, minHeight: 38) }
                        .sideButton()
                    Text("Giving it back lets \(item.work.student) change the answer and hand it in again.").font(.footnote).foregroundStyle(.secondary)
                }
                .id("comment")
            }
            .padding(.horizontal, 16).padding(.bottom, 16)
        }
        // Lifts the comment and its buttons above the keyboard once it is up.
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardDidShowNotification)) { _ in
            if isWriting { withAnimation { reader.scrollTo("comment", anchor: .bottom) } }
        } }
        .scrollDismissesKeyboard(.interactively)
        .slimBar(item.work.student)
        .toolbar(.hidden, for: .tabBar)
        .onAppear { if comment.isEmpty { comment = item.work.comment }; route.reviewing = item }
        .onDisappear { if route.reviewing == item { route.reviewing = nil } }
        .sensoryFeedback(.success, trigger: done)
    }

    @ViewBuilder private var answer: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let path = item.work.recording { RecordingPlayer(path: path) }
            if !item.work.answer.isEmpty {
                Text(item.work.answer).font(item.work.kind == "code" ? .body.monospaced() : .title3).textSelection(.enabled)
            } else if item.work.recording == nil {
                NavigationLink(value: Stage.Place(course: item.course.id, stage: .launch)) { Label("Open this answer in Launch", systemImage: "arrow.up.forward.square") }
            }
            if let correct = item.work.correct, let total = item.work.total {
                Label("\(correct) of \(total) correct", systemImage: correct == total ? "checkmark.circle.fill" : "circle.lefthalf.filled").font(.headline).foregroundStyle(correct == total ? .green : .orange)
            }
        }
    }

    private func send(giveBack: Bool) async throws {
        try await account.classroom.review(item, comment: comment.trimmingCharacters(in: .whitespacesAndNewlines), giveBack: giveBack)
        done = true
        dismiss()
    }
}

private struct RecordingPlayer: View {
    @Environment(Account.self) private var account
    let path: String
    @State private var player: AVPlayer?
    @State private var isPlaying = false
    @State private var problem: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ActionButton(action: { try await toggle() }, problem: $problem) {
                Label(isPlaying ? "Pause" : "Listen to the answer", systemImage: isPlaying ? "pause.fill" : "play.fill").font(.headline).frame(maxWidth: .infinity, minHeight: 44)
            }
            .sideButton()
            if let problem { Text(problem).font(.callout).foregroundStyle(.red) }
        }
        .onReceive(NotificationCenter.default.publisher(for: AVPlayerItem.didPlayToEndTimeNotification)) { note in
            guard note.object as? AVPlayerItem === player?.currentItem else { return }
            isPlaying = false
            player?.seek(to: .zero)
            Ears.shared.resumeWatching()
        }
        .onDisappear { if isPlaying { player?.pause(); isPlaying = false; Ears.shared.resumeWatching() } }
    }

    private func toggle() async throws {
        if isPlaying { player?.pause(); isPlaying = false; Ears.shared.resumeWatching(); return }
        if player == nil {
            player = AVPlayer(url: try await account.api.recording(path))
        }
        // The microphone doesn't wait for "Hey Atlas" while a student is speaking.
        Ears.shared.pauseWatching()
        try? AVAudioSession.sharedInstance().setCategory(.playback)
        player?.play()
        isPlaying = true
    }
}
