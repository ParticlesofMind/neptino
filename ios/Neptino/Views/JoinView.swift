import SwiftUI
import VisionKit

/// Joining a class: scan the teacher's code, paste a link, or arrive from a link that was tapped.
struct JoinView: View {
    @Environment(Account.self) private var account
    @Environment(\.dismiss) private var dismiss
    @State var course: String?
    @State private var found: JoinCourse?
    @State private var outcome: Outcome?
    @State private var problem: String?
    @State private var link = ""

    private enum Outcome { case joined, pending, declined, unavailable }

    var body: some View {
        NavigationStack {
            Group {
                if let outcome { result(outcome) }
                else if let found { confirm(found) }
                else if course != nil {
                    if let problem { ProblemView(problem: .message(problem)) { await look() } } else { ProgressView().controlSize(.large) }
                }
                else { ask }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity).background(Color.paper)
            .navigationTitle("Join a class").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
        }
        .task(id: course) { await look() }
        .sensoryFeedback(.success, trigger: outcome == .joined)
    }

    private var ask: some View {
        VStack(spacing: 20) {
            if DataScannerViewController.isSupported {
                CodeScanner { text in if let id = Site.courseToJoin(in: text) { course = id } }
                    .clipShape(.rect(cornerRadius: 28))
                    .overlay(alignment: .bottom) {
                        Text("Point at the code your teacher shows").font(.headline).foregroundStyle(.white)
                            .padding(.horizontal, 16).padding(.vertical, 10).background(.black.opacity(0.55), in: .capsule).padding(16)
                    }
            }
            VStack(alignment: .leading, spacing: 10) {
                Text(DataScannerViewController.isSupported ? "Or use the link they sent you" : "Use the link your teacher sent you").font(.headline)
                TextField("Paste the class link", text: $link, prompt: .prompt("Paste the class link"))
                    .textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
                    .padding(.horizontal, 16).frame(minHeight: 54).background(Color.panel, in: .rect(cornerRadius: .corner))
                if !link.isEmpty, Site.courseToJoin(in: link) == nil { Text("That isn't a Neptino class link.").font(.callout).foregroundStyle(Color.quiet) }
            }
            if !DataScannerViewController.isSupported { Spacer() }
        }
        .padding(20)
        .onChange(of: link) { _, link in if let id = Site.courseToJoin(in: link) { course = id } }
    }

    private func confirm(_ found: JoinCourse) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            Spacer()
            Text(found.courseName).font(.title.weight(.semibold)).reads()
            if let text = found.courseDescription, !text.isEmpty { Text(text).font(.title3).reads().foregroundStyle(Color.quiet) }
            Spacer()
            if let problem { Text(problem).font(.callout).foregroundStyle(Color.wrong) }
            if found.isTeacher {
                Text("This is your own course. Your students join with this link.").foregroundStyle(Color.quiet)
            } else {
                Text("Your teacher sees your name, and the work you hand in.").font(.callout).foregroundStyle(Color.quiet)
                ActionButton(action: { try await join(found.id) }, problem: $problem) { Text("Join this class").frame(maxWidth: .infinity, minHeight: 38) }
                    .mainButton()
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(24)
    }

    private func result(_ outcome: Outcome) -> some View {
        let (title, symbol, text) = switch outcome {
        case .joined: ("You're in", "checkmark.circle.fill", "The course is on your Learn tab.")
        case .pending: ("Your teacher has your request", "clock.fill", "You can start as soon as they let you in.")
        case .declined: ("You don't have access", "hand.raised.fill", "Talk to your teacher if you think that is a mistake.")
        case .unavailable: ("This course isn't taking new students", "lock.fill", "Ask your teacher to open it.")
        }
        return ContentUnavailableView {
            Label(title, systemImage: symbol)
        } description: { Text(text) } actions: {
            Button(outcome == .joined ? "Start learning" : "Close") {
                if outcome == .joined { Route.shared.tab = .learn }
                dismiss()
            }
            .buttonStyle(SolidButton())
        }
    }

    private func look() async {
        guard let course, found == nil else { return }
        problem = nil
        do {
            found = try await account.api.courseToJoin(course)
            if found == nil { outcome = .unavailable }
        } catch { problem = Problem(error)?.localizedDescription }
    }

    private func join(_ id: String) async throws {
        let answer = try await account.api.join(id)
        await account.library.refresh()
        outcome = answer == "pending" ? .pending : answer == "declined" ? .declined : .joined
    }
}

private struct CodeScanner: UIViewControllerRepresentable {
    let found: (String) -> Void

    func makeUIViewController(context: Context) -> DataScannerViewController {
        let scanner = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.qr])], isHighlightingEnabled: true)
        scanner.delegate = context.coordinator
        return scanner
    }

    func updateUIViewController(_ scanner: DataScannerViewController, context: Context) { try? scanner.startScanning() }
    static func dismantleUIViewController(_ scanner: DataScannerViewController, coordinator: Coordinator) { scanner.stopScanning() }
    func makeCoordinator() -> Coordinator { Coordinator(found: found) }

    final class Coordinator: NSObject, DataScannerViewControllerDelegate {
        let found: (String) -> Void
        init(found: @escaping (String) -> Void) { self.found = found }

        func dataScanner(_ scanner: DataScannerViewController, didAdd items: [RecognizedItem], allItems: [RecognizedItem]) {
            for case .barcode(let code) in items { if let text = code.payloadStringValue { found(text) } }
        }
    }
}
