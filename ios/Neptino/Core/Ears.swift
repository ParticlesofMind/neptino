import AVFoundation
import Observation
import Speech

/// How Atlas hears a question. It listens only after a press, stops by itself when the person stops,
/// and turns speech into words on the iPhone: no sound leaves it.
@MainActor @Observable
final class Ears {
    static let shared = Ears()

    private(set) var isListening = false
    private(set) var words = ""

    @ObservationIgnored private let engine = AVAudioEngine()
    @ObservationIgnored private var request: SFSpeechAudioBufferRecognitionRequest?
    @ObservationIgnored private var task: SFSpeechRecognitionTask?
    @ObservationIgnored private var silence: Task<Void, Never>?
    @ObservationIgnored private var done: ((String) -> Void)?
    @ObservationIgnored private var whenOver: ((String?) -> Void)?
    @ObservationIgnored private let voice = AVSpeechSynthesizer()

    /// False when this iPhone can't listen by itself, or isn't allowed to. A question can then still be typed.
    func listen(_ done: @escaping (String) -> Void) async -> Bool {
        hush()
        guard !isListening, let recognizer = SFSpeechRecognizer(), recognizer.isAvailable, recognizer.supportsOnDeviceRecognition,
              await Self.mayRecognise(), await AVAudioApplication.requestRecordPermission() else { return false }
        let request = SFSpeechAudioBufferRecognitionRequest()
        request.requiresOnDeviceRecognition = true
        request.shouldReportPartialResults = true
        request.addsPunctuation = true
        do {
            try AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker])
            try AVAudioSession.sharedInstance().setActive(true)
            Self.feed(request, from: engine.inputNode)
            engine.prepare()
            try engine.start()
        } catch {
            engine.inputNode.removeTap(onBus: 0)
            return false
        }
        (self.request, self.done, words, isListening) = (request, done, "", true)
        task = Self.recognise(request, with: recognizer) { [weak self] words, isOver in
            guard let self, self.isListening else { return }
            if let words { self.words = words }
            if isOver { self.finish() } else { self.waitForSilence(1.6) }
        }
        waitForSilence(6)
        return true
    }

    /// For a page that asks for one spoken question. Nil when nothing was said.
    func hear() async -> String? {
        await withCheckedContinuation { answer in
            var hasAnswered = false
            whenOver = { words in
                guard !hasAnswered else { return }
                hasAnswered = true
                answer.resume(returning: words)
            }
            Task { if await !listen({ [weak self] in self?.whenOver?($0) }) { whenOver?(nil) } }
        }
    }

    /// Ends listening and asks what was heard.
    func finish() {
        guard isListening else { return }
        let (heard, done) = (words, done)
        if heard.isEmpty { return stop() }
        done?(heard)
        stop()
    }

    func stop() {
        silence?.cancel()
        engine.stop()
        engine.inputNode.removeTap(onBus: 0)
        request?.endAudio()
        task?.cancel()
        (request, task, done, isListening, words) = (nil, nil, nil, false, "")
        whenOver?(nil)
        whenOver = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    func say(_ text: String) {
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: .duckOthers)
        voice.speak(AVSpeechUtterance(string: text))
    }

    func hush() { voice.stopSpeaking(at: .immediate) }

    private func waitForSilence(_ seconds: Double) {
        silence?.cancel()
        silence = Task { [weak self] in
            try? await Task.sleep(for: .seconds(seconds))
            if !Task.isCancelled { if self?.words.isEmpty == true { self?.stop() } else { self?.finish() } }
        }
    }

    // Sound and speech answer on threads of their own, so these stay off the main actor.
    nonisolated private static func mayRecognise() async -> Bool {
        await withCheckedContinuation { answer in SFSpeechRecognizer.requestAuthorization { answer.resume(returning: $0 == .authorized) } }
    }

    nonisolated private static func feed(_ request: SFSpeechAudioBufferRecognitionRequest, from input: AVAudioInputNode) {
        input.installTap(onBus: 0, bufferSize: 1024, format: input.outputFormat(forBus: 0)) { buffer, _ in request.append(buffer) }
    }

    nonisolated private static func recognise(
        _ request: SFSpeechAudioBufferRecognitionRequest, with recognizer: SFSpeechRecognizer, heard: @escaping @MainActor (String?, Bool) -> Void
    ) -> SFSpeechRecognitionTask {
        recognizer.recognitionTask(with: request) { result, error in
            let words = result?.bestTranscription.formattedString, isOver = error != nil || result?.isFinal == true
            Task { @MainActor in heard(words, isOver) }
        }
    }
}
