import SwiftUI

/// Atlas over any screen of the app: summoned by name, by a press, or over an Atlas entry. It teaches, and goes away again.
/// The talk is paper and ink, with nothing saved. A spoken question is answered aloud, and Atlas then listens for the next one.
struct AtlasSheet: View {
    @Environment(Account.self) private var account
    @Environment(Route.self) private var route
    @Environment(\.dismiss) private var dismiss
    let summons: Route.Summons
    @State private var talk: AtlasTalk?
    @State private var text = ""
    @State private var ears = Ears.shared
    @FocusState private var isTyping: Bool

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                if let talk { turns(talk) } else { ProgressView() }
                asking
            }
            .background(Color.paper)
            .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(Color.paper, for: .navigationBar)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Close") { leave() } }
                ToolbarItem(placement: .principal) { Text(title).font(.headline).foregroundStyle(Color.ink).lineLimit(1) }
            }
        }
        .presentationDetents([.medium, .large]).presentationDragIndicator(.visible)
        .presentationBackground(Color.paper)
        .task { await begin() }
        .onDisappear { ears.hush(); if ears.isListening { ears.stop() } }
    }

    private var title: String {
        if let about = summons.about { return about }
        if let work = summons.work?.work { return "\(work.student), \(work.task)" }
        return summons.comment == nil ? "Atlas" : "Your teacher\u{2019}s comment"
    }

    private func turns(_ talk: AtlasTalk) -> some View {
        ScrollViewReader { reader in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 18) {
                    if talk.turns.isEmpty, !talk.isThinking, talk.problem == nil, summons.about == nil, summons.comment == nil, summons.work == nil {
                        Text(ears.isListening ? "Listening." : "Ask Atlas about anything in Neptino: a word, an idea, a lesson, a person.")
                            .foregroundStyle(Color.quiet)
                    }
                    if let comment = summons.comment?.comment.comment { Text(comment).foregroundStyle(Color.quiet) }
                    ForEach(talk.turns) { turn in
                        Text(turn.text)
                            .foregroundStyle(turn.side == .person ? Color.quiet : Color.ink)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .accessibilityLabel(turn.side == .person ? "You: \(turn.text)" : "Atlas: \(turn.text)")
                            .id(turn.id)
                        // Only teachers have the chart, so only they are led to it.
                        if account.teaches == true, !turn.entries.isEmpty {
                            VStack(alignment: .leading, spacing: 0) {
                                ForEach(turn.entries, id: \.self) { title in
                                    Button(title) { route.entry = title; route.tab = .atlas; leave() }
                                        .buttonStyle(Pressable()).foregroundStyle(Color.here).frame(minHeight: 44).accessibilityHint("Shows it in the Atlas")
                                }
                            }
                        }
                    }
                    if talk.isThinking {
                        Rectangle().fill(Color.ink).frame(width: 1, height: 20).opacity(0.8)
                            .accessibilityLabel("Atlas is thinking")
                            .phaseAnimator([1, 0.1]) { view, phase in view.opacity(phase) } animation: { _ in .easeInOut(duration: 0.6) }
                    }
                    if let problem = talk.problem {
                        Text(problem).foregroundStyle(Color.quiet)
                        Button("Ask again") { Task { await talk.askAgain() } }.fontDesign(.default).buttonStyle(Pressable()).foregroundStyle(Color.ink).frame(minHeight: 44)
                    }
                    if ears.isListening, !ears.words.isEmpty { Text(ears.words).foregroundStyle(Color.quiet).italic() }
                    Color.clear.frame(height: 1).id("end")
                }
                .reads().padding(.horizontal, 16).padding(.vertical, 12)
            }
            .onChange(of: talk.turns) { withAnimation { reader.scrollTo("end") } }
            .onChange(of: talk.isThinking) { withAnimation { reader.scrollTo("end") } }
        }
    }

    private var asking: some View {
        VStack(spacing: 0) {
            Divider().overlay(Color.line)
            HStack(alignment: .bottom, spacing: 8) {
                TextField("Ask", text: $text, prompt: .prompt("Ask"), axis: .vertical)
                    .lineLimit(1...5).focused($isTyping).submitLabel(.send)
                    .onSubmit { Task { await send() } }
                    .frame(minHeight: 44)
                if text.trimmingCharacters(in: .whitespaces).isEmpty {
                    Button(ears.isListening ? "Stop" : "Speak") {
                        if ears.isListening { ears.finish() } else { Task { await listen() } }
                    }
                    .frame(minHeight: 44)
                } else {
                    Button("Ask") { Task { await send() } }.frame(minHeight: 44).disabled(talk?.isThinking ?? true)
                }
            }
            .buttonStyle(Pressable()).foregroundStyle(Color.ink).padding(.horizontal, 16)
            Text("Atlas is a program and can be wrong. Nothing here is saved.")
                .font(.footnote).foregroundStyle(Color.quiet).frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 16).padding(.bottom, 10)
        }
    }

    private func begin() async {
        let talk = AtlasTalk(api: account.api, over: summons)
        self.talk = talk
        if summons.spoken { await listen() }
        else if summons.about != nil || summons.comment != nil || summons.work != nil { await talk.ask("") }
        else { isTyping = true }
    }

    private func send() async {
        let question = text
        text = ""
        await talk?.ask(question)
    }

    /// Listens for one question, answers it aloud, and listens again: a talk without touching the screen.
    private func listen() async {
        guard let talk else { return }
        isTyping = false
        let hears = await ears.listen { question in
            Task {
                guard let answer = await talk.ask(question) else { return }
                ears.say(answer) { Task { await listen() } }
            }
        }
        if !hears { isTyping = true }
    }

    private func leave() {
        ears.hush()
        if ears.isListening { ears.stop() }
        dismiss()
    }
}
