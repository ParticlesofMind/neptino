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
    /// True while the iPhone waits to hear its name. Nothing heard is kept or sent.
    private(set) var isWatching = false

    /// Whether the person has asked for "Hey Atlas" at all. Off until they switch it on.
    static var heyAtlas: Bool {
        get { UserDefaults.standard.bool(forKey: "heyAtlas") }
        set { UserDefaults.standard.set(newValue, forKey: "heyAtlas") }
    }

    @ObservationIgnored private let engine = AVAudioEngine()
    @ObservationIgnored private var request: SFSpeechAudioBufferRecognitionRequest?
    @ObservationIgnored private var task: SFSpeechRecognitionTask?
    @ObservationIgnored private var silence: Task<Void, Never>?
    @ObservationIgnored private var done: ((String) -> Void)?
    @ObservationIgnored private var whenOver: ((String?) -> Void)?
    @ObservationIgnored private let voice = AVSpeechSynthesizer()
    @ObservationIgnored private let spoken = Spoken()
    /// True while Atlas is being read aloud.
    private(set) var isSpeaking = false
    @ObservationIgnored private var watch: SFSpeechRecognitionTask?
    @ObservationIgnored private var watchRequest: SFSpeechAudioBufferRecognitionRequest?
    @ObservationIgnored private var watchRestart: Task<Void, Never>?
    @ObservationIgnored private var onName: (() -> Void)?
    /// Who waits for the name now. A screen that closes late can't stop the one that took over from it.
    @ObservationIgnored private var watcher: String?

    private init() {
        // A call, or headphones going in or out, stops the engine without a word. Listening starts afresh after it.
        let center = NotificationCenter.default
        center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.soundChanged() }
        }
        center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            let hasEnded = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt == AVAudioSession.InterruptionType.ended.rawValue
            MainActor.assumeIsolated { if hasEnded { self?.resumeWatching() } else { self?.soundChanged(restarts: false) } }
        }
    }

    private func soundChanged(restarts: Bool = true) {
        // Starting to listen changes the sound too. Only a stopped engine needs help.
        guard !restarts || !engine.isRunning else { return }
        if isListening { finish() }
        else if isWatching { if restarts { restartWatching() } else { pauseWatching() } }
    }

    /// False when this iPhone can't listen by itself, or isn't allowed to. A question can then still be typed.
    func listen(_ done: @escaping (String) -> Void) async -> Bool {
        hush()
        pauseWatching()
        guard !isListening, let recognizer = SFSpeechRecognizer(), recognizer.isAvailable, recognizer.supportsOnDeviceRecognition,
              await Self.mayRecognise(), await AVAudioApplication.requestRecordPermission() else { resumeWatching(); return false }
        // The questions above take time, and only one listener can hold the microphone.
        guard !isListening else { return false }
        pauseWatching()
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
            resumeWatching()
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
        resumeWatching()
    }

    // MARK: Hearing its name

    /// Waits for "Hey Atlas" (or just "Atlas") while a lesson is open, and only if the person switched it on.
    /// The words go through the iPhone's own on-device recogniser and are thrown away as they come; only the name counts.
    /// Apple ends an on-device task after about a minute, so it is started again until stopWatching(on:).
    func watchForName(on screen: String, then onName: @escaping () -> Void) {
        guard Self.heyAtlas else { return }
        (self.onName, watcher) = (onName, screen)
        guard !isWatching, !isListening else { return }
        Task { await startWatching() }
    }

    func stopWatching(on screen: String) {
        guard watcher == screen else { return }
        (onName, watcher) = (nil, nil)
        pauseWatching()
    }

    /// Also while something else needs the microphone, such as a spoken answer.
    func pauseWatching() {
        watchRestart?.cancel()
        watchRestart = nil
        guard isWatching else { return }
        isWatching = false
        watch?.cancel()
        watchRequest?.endAudio()
        (watch, watchRequest) = (nil, nil)
        engine.stop()
        engine.inputNode.removeTap(onBus: 0)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    private func startWatching() async {
        guard onName != nil, !isWatching, !isListening, let recognizer = SFSpeechRecognizer(), recognizer.isAvailable,
              recognizer.supportsOnDeviceRecognition, await Self.mayRecognise(), await AVAudioApplication.requestRecordPermission() else { return }
        // The screen may have closed, or another listener begun, while permission was looked up.
        guard onName != nil, !isWatching, !isListening, !isSpeaking else { return }
        let request = SFSpeechAudioBufferRecognitionRequest()
        request.contextualStrings = ["Hey Atlas", "Atlas"]
        request.requiresOnDeviceRecognition = true
        request.shouldReportPartialResults = true
        request.taskHint = .search
        do {
            try AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .measurement, options: [.mixWithOthers, .defaultToSpeaker])
            try AVAudioSession.sharedInstance().setActive(true)
            Self.feed(request, from: engine.inputNode)
            engine.prepare()
            try engine.start()
        } catch {
            engine.inputNode.removeTap(onBus: 0)
            return
        }
        (watchRequest, isWatching) = (request, true)
        watch = Self.recognise(request, with: recognizer) { [weak self] words, isOver in
            guard let self, self.isWatching else { return }
            if let words, Self.names(words) {
                self.pauseWatching()
                self.onName?()
                return
            }
            if isOver { self.restartWatching() }
        }
    }

    private func restartWatching() {
        pauseWatching()
        watchRestart = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(400))
            guard !Task.isCancelled else { return }
            await self?.startWatching()
        }
    }

    /// "Hey Atlas", "hey, atlas, what", or "Atlas?" alone. Words can arrive several at a time, so the name need not come last.
    nonisolated static func names(_ words: String) -> Bool {
        let heard = words.lowercased().filter { $0.isLetter || $0.isWhitespace }.split(separator: " ")
        return heard == ["atlas"] || zip(heard, heard.dropFirst()).contains { $0 == "hey" && $1 == "atlas" }
    }

    /// Once a question has been heard and answered, the name is listened for again.
    func resumeWatching() {
        guard onName != nil, Self.heyAtlas else { return }
        restartWatching()
    }

    /// Reads Atlas aloud in the best voice this iPhone has for the text's language, then calls `done`.
    func say(_ text: String, in language: String? = nil, done: (() -> Void)? = nil) {
        hush()
        pauseWatching()
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: .duckOthers)
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = Self.bestVoice(for: language ?? Locale.current.language.minimalIdentifier)
        utterance.rate = AVSpeechUtteranceDefaultSpeechRate * 0.95
        spoken.done = { [weak self] in self?.isSpeaking = false; done?(); self?.resumeWatching() }
        voice.delegate = spoken
        isSpeaking = true
        voice.speak(utterance)
    }

    func hush() {
        let wasSpeaking = isSpeaking
        spoken.done = nil
        isSpeaking = false
        voice.stopSpeaking(at: .immediate)
        // Cut short, the voice doesn't reach the end that would bring the name back.
        if wasSpeaking { resumeWatching() }
    }

    /// The clearest voice installed for a language: premium, then enhanced, then whatever there is.
    nonisolated private static func bestVoice(for language: String) -> AVSpeechSynthesisVoice? {
        let voices = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.hasPrefix(language) }
        return voices.first { $0.quality == .premium } ?? voices.first { $0.quality == .enhanced } ?? voices.first
            ?? AVSpeechSynthesisVoice(language: language)
    }

    /// Hears the end of what is being read, on the synthesiser's own thread.
    private final class Spoken: NSObject, AVSpeechSynthesizerDelegate, @unchecked Sendable {
        var done: (() -> Void)?
        func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
            Task { @MainActor in self.done?(); self.done = nil }
        }
        func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
            Task { @MainActor in self.done = nil }
        }
    }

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
