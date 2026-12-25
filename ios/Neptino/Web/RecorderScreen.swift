import AVFoundation
import SwiftUI

/// Records a spoken answer with the iPhone's own recorder. The student sees their voice as they
/// speak, and can listen before they keep it.
struct RecorderScreen: View {
    struct Recording { let audio: Data; let seconds: Int }

    @State private var recorder: Recorder
    let title: String
    let finish: (Recording?) -> Void

    private init(title: String, limit: Double, finish: @escaping (Recording?) -> Void) {
        self.title = title
        self.finish = finish
        _recorder = State(initialValue: Recorder(limit: limit))
    }

    /// Nil when the student cancels. Throws when they don't allow the microphone.
    static func present(title: String, limit: Double) async throws -> Recording? {
        guard await AVAudioApplication.requestRecordPermission() else { throw Problem.message("The microphone is not allowed.") }
        guard let front = UIViewController.front else { throw Problem.message("The recorder could not open.") }
        return await withCheckedContinuation { answer in
            var hasAnswered = false
            let screen = RecorderScreen(title: title, limit: limit) { recording in
                guard !hasAnswered else { return }
                hasAnswered = true
                front.dismiss(animated: true)
                answer.resume(returning: recording)
            }
            let sheet = UIHostingController(rootView: screen)
            // Closing by a swipe could throw a recording away, so only the buttons close it.
            sheet.isModalInPresentation = true
            sheet.sheetPresentationController?.detents = [.medium()]
            front.present(sheet, animated: true)
        }
    }

    var body: some View {
        VStack(spacing: 20) {
            HStack {
                Button("Cancel") { recorder.discard(); finish(nil) }
                Spacer()
                Button("Keep") { finish(recorder.result()) }
                    .fontWeight(.semibold)
                    .disabled(recorder.stage != .made)
            }
            Text(title.isEmpty ? "Your answer" : title)
                .font(.title2.weight(.semibold)).reads().multilineTextAlignment(.center).lineLimit(2)
            Waveform(levels: recorder.levels, isLive: recorder.stage == .recording)
                .frame(maxHeight: .infinity)
            Text("\(clock(recorder.seconds)) of \(clock(recorder.limit))")
                .font(.body.monospacedDigit()).foregroundStyle(Color.quiet)
            if let problem = recorder.problem { Text(problem).font(.callout).foregroundStyle(Color.wrong).multilineTextAlignment(.center) }
            controls
        }
        .padding(20).foregroundStyle(Color.ink).tint(Color.ink)
        .frame(maxWidth: .infinity, maxHeight: .infinity).background(Color.paper)
        .sensoryFeedback(.impact, trigger: recorder.stage)
        .onDisappear { recorder.discard() }
    }

    private var controls: some View {
        HStack(spacing: 32) {
            if recorder.stage == .made {
                Button { recorder.togglePlaying() } label: { round(recorder.isPlaying ? "pause.fill" : "play.fill", Color.ink) }
                    .accessibilityLabel(recorder.isPlaying ? "Pause" : "Listen")
                Button { recorder.record() } label: { round("arrow.counterclockwise", Color.quiet) }
                    .accessibilityLabel("Record again")
            } else {
                Button { recorder.stage == .recording ? recorder.stop() : recorder.record() } label: {
                    round(recorder.stage == .recording ? "stop.fill" : "mic.fill", Color.wrong)
                }
                .accessibilityLabel(recorder.stage == .recording ? "Stop" : "Record")
            }
        }
    }

    private func round(_ symbol: String, _ colour: Color) -> some View {
        Image(systemName: symbol).font(.title).foregroundStyle(Color.paper)
            .frame(width: 72, height: 72).background(colour, in: .circle)
            .contentTransition(.symbolEffect(.replace))
    }

    private func clock(_ seconds: Double) -> String { Duration.seconds(Int(seconds)).formatted(.time(pattern: .minuteSecond)) }
}

private struct Waveform: View {
    let levels: [Float]
    let isLive: Bool

    var body: some View {
        GeometryReader { space in
            let count = max(1, Int(space.size.width / 6))
            let shown = Array(repeating: Float(0), count: max(0, count - levels.count)) + levels.suffix(count)
            HStack(spacing: 3) {
                ForEach(shown.indices, id: \.self) { index in
                    Capsule().fill(isLive ? Color.wrong : Color.ink)
                        .frame(width: 3, height: max(3, CGFloat(shown[index]) * space.size.height))
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .accessibilityHidden(true)
    }
}

@MainActor @Observable
private final class Recorder: NSObject, AVAudioRecorderDelegate, AVAudioPlayerDelegate {
    enum Stage { case ready, recording, made }

    let limit: Double
    private(set) var stage = Stage.ready
    private(set) var seconds = 0.0
    private(set) var levels: [Float] = []
    private(set) var isPlaying = false
    private(set) var problem: String?

    @ObservationIgnored private var recorder: AVAudioRecorder?
    @ObservationIgnored private var player: AVAudioPlayer?
    @ObservationIgnored private var meter: Task<Void, Never>?
    @ObservationIgnored private let file = URL.temporaryDirectory.appending(path: "\(UUID().uuidString).m4a")

    init(limit: Double) { self.limit = limit }

    func record() {
        player?.stop()
        isPlaying = false
        problem = nil
        do {
            try AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothHFP])
            try AVAudioSession.sharedInstance().setActive(true)
            // Speech stays clear at this rate, and five minutes stay well under the 6 MB limit.
            let recorder = try AVAudioRecorder(url: file, settings: [
                AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44_100, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 64_000,
            ])
            recorder.delegate = self
            recorder.isMeteringEnabled = true
            guard recorder.record(forDuration: limit) else { throw Problem.offline }
            self.recorder = recorder
            (seconds, levels, stage) = (0, [], .recording)
            UIApplication.shared.isIdleTimerDisabled = true
            meter = Task { [weak self] in
                while !Task.isCancelled {
                    self?.measure()
                    try? await Task.sleep(for: .milliseconds(60))
                }
            }
        } catch {
            problem = "Recording didn't start. Another app may be using the microphone."
        }
    }

    func stop() { recorder?.stop() }

    func togglePlaying() {
        if isPlaying { player?.pause(); isPlaying = false; return }
        if player == nil {
            player = try? AVAudioPlayer(contentsOf: file)
            player?.delegate = self
        }
        isPlaying = player?.play() ?? false
    }

    func result() -> RecorderScreen.Recording? {
        guard let audio = try? Data(contentsOf: file) else { return nil }
        return .init(audio: audio, seconds: max(1, Int(seconds.rounded())))
    }

    func discard() {
        meter?.cancel()
        UIApplication.shared.isIdleTimerDisabled = false
        recorder?.delegate = nil
        recorder?.stop()
        player?.stop()
        try? FileManager.default.removeItem(at: file)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    private func measure() {
        guard let recorder, recorder.isRecording else { return }
        recorder.updateMeters()
        seconds = recorder.currentTime
        // From quiet room to close voice, as a share of the full height.
        levels.append(max(0, min(1, (recorder.averagePower(forChannel: 0) + 50) / 45)))
    }

    /// Also after a phone call interrupted it: what was said until then is kept.
    nonisolated func audioRecorderDidFinishRecording(_ recorder: AVAudioRecorder, successfully: Bool) {
        Task { @MainActor in
            meter?.cancel()
            player = nil
            stage = successfully ? .made : .ready
            if !successfully { problem = "The recording was interrupted. Try again." }
        }
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully: Bool) {
        Task { @MainActor in isPlaying = false }
    }
}
