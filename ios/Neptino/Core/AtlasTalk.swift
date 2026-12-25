import Foundation
import Observation

/// A talk with Atlas from a native screen: a few turns, nothing kept. The site builds the prompt and holds the rules.
@MainActor @Observable
final class AtlasTalk {
    struct Turn: Identifiable, Equatable {
        enum Side { case person, atlas }
        let id = UUID()
        let side: Side
        let text: String
    }

    private(set) var turns: [Turn] = []
    private(set) var isThinking = false
    private(set) var problem: String?
    /// What the talk is about, when Atlas was summoned over something.
    let about: String?

    @ObservationIgnored private let api: API

    init(api: API, about: String?) {
        (self.api, self.about) = (api, about)
    }

    /// Asks, and returns the answer when there is one. With nothing typed and something pointed at, Atlas explains that.
    @discardableResult
    func ask(_ text: String) async -> String? {
        let question = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !isThinking, !question.isEmpty || (about != nil && turns.isEmpty) else { return nil }
        if !question.isEmpty { turns.append(Turn(side: .person, text: question)) }
        (isThinking, problem) = (true, nil)
        defer { isThinking = false }
        do {
            let messages = turns.map { ["role": $0.side == .person ? "user" : "assistant", "content": $0.text] }
            let answer = try await api.askAtlas(selection: about, messages: messages)
            turns.append(Turn(side: .atlas, text: answer))
            return answer
        } catch {
            problem = Problem(error)?.errorDescription ?? "Atlas could not answer."
            return nil
        }
    }
}
