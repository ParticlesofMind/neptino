import Foundation
import Observation

/// What Atlas says, and the entries of its library that it could draw on.
struct AtlasAnswer: Decodable {
    struct Entry: Decodable, Equatable { let id: String; let title: String }
    let message: String
    let entries: [Entry]?
}

/// A talk with Atlas from a native screen: a few turns, nothing kept. The site builds the prompt and holds the rules.
@MainActor @Observable
final class AtlasTalk {
    struct Turn: Identifiable, Equatable {
        enum Side { case person, atlas }
        let id = UUID()
        let side: Side
        let text: String
        /// Entries of the library that the answer names.
        var entries: [String] = []
    }

    private(set) var turns: [Turn] = []
    private(set) var isThinking = false
    private(set) var problem: String?
    @ObservationIgnored private let summons: Route.Summons
    private var points: Bool { summons.about != nil || summons.comment != nil || summons.work != nil }

    @ObservationIgnored private let api: API

    init(api: API, over summons: Route.Summons) {
        (self.api, self.summons) = (api, summons)
    }

    /// Asks, and returns the answer when there is one. With nothing typed and something pointed at, Atlas explains that.
    @discardableResult
    func ask(_ text: String) async -> String? {
        let question = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !isThinking, !question.isEmpty || (points && turns.isEmpty) else { return nil }
        // A question that got no answer is replaced, not asked twice.
        if turns.last?.side == .person { turns.removeLast() }
        if !question.isEmpty { turns.append(Turn(side: .person, text: question)) }
        (isThinking, problem) = (true, nil)
        defer { isThinking = false }
        do {
            let messages = turns.map { ["role": $0.side == .person ? "user" : "assistant", "content": $0.text] }
            let answer = try await api.askAtlas(over: summons, messages: messages)
            let named = (answer.entries ?? []).map(\.title).filter { $0 != summons.about && answer.message.localizedStandardContains($0) }
            turns.append(Turn(side: .atlas, text: answer.message, entries: named))
            return answer.message
        } catch {
            problem = Problem(error)?.errorDescription ?? "Atlas could not answer."
            return nil
        }
    }

    /// The same question once more, after a failure.
    func askAgain() async { await ask(turns.last?.side == .person ? turns.last?.text ?? "" : "") }
}
