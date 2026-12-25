import Network
import Observation
import SwiftUI
import WebKit

/// One page of the site inside a native screen. The page leaves out its own title, menus and
/// buttons, tells the app where it is, and does what the app's buttons ask: see host.ts in the site.
@MainActor @Observable
final class WebPage: NSObject {
    enum Phase: Equatable { case loading, ready, failed(offline: Bool) }
    enum SaveStatus: String, Decodable { case none = "", saving, saved, failed }

    struct LessonState: Decodable, Equatable {
        struct Next: Decodable, Equatable { let order: Int; let title: String }
        let current: Int
        let parts: [LessonPart]
        let save: SaveStatus
        let next: Next?
    }

    struct BuilderState: Decodable, Equatable {
        let stage: String
        let title: String
        let courseId: String?
        let save: SaveStatus
    }

    private(set) var phase = Phase.loading
    private(set) var lesson: LessonState?
    private(set) var builder: BuilderState?
    /// Where the page has gone by itself, for the screens that need to close when it leaves.
    private(set) var address: URL?
    private(set) var canGoBack = false

    @ObservationIgnored let view: WKWebView
    @ObservationIgnored private var start: URL
    @ObservationIgnored private var observers: [NSKeyValueObservation] = []
    @ObservationIgnored let network = NWPathMonitor()
    @ObservationIgnored private(set) var isOffline = false
    @ObservationIgnored var downloads: [ObjectIdentifier: URL] = [:]
    /// Lessons say when they have something to show. Other pages are ready once they have loaded.
    @ObservationIgnored private let speaks: Bool

    /// iOS zooms in on a field with small text and stays there, which pushes buttons off the screen.
    /// The page keeps its size while someone types, and can still be pinched the rest of the time.
    private static let steadyWhileTyping = """
    (() => {
      const typing = (e) => e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')
      const hold = (on) => {
        const meta = document.querySelector('meta[name="viewport"]')
        if (!meta) return
        const rest = meta.content.replace(/, maximum-scale=1$/, '')
        meta.content = on ? rest + ', maximum-scale=1' : rest
      }
      document.addEventListener('touchstart', (e) => { if (typing(e)) hold(true) }, { capture: true, passive: true })
      document.addEventListener('focusin', (e) => { if (typing(e)) hold(true) }, true)
      document.addEventListener('focusout', () => hold(false), true)
    })()
    """

    init(_ url: URL) {
        start = url
        speaks = url.path.contains("/lessons/")
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.preferences.isElementFullscreenEnabled = true
        configuration.applicationNameForUserAgent = "NeptinoApp/\(Site.version)"
        // Lets lessons save themselves for use without a connection.
        configuration.limitsNavigationsToAppBoundDomains = true
        configuration.userContentController.addUserScript(WKUserScript(
            source: "document.documentElement.dataset.app = 'ios'", injectionTime: .atDocumentStart, forMainFrameOnly: true
        ))
        configuration.userContentController.addUserScript(WKUserScript(
            source: Self.steadyWhileTyping, injectionTime: .atDocumentStart, forMainFrameOnly: true
        ))
        view = WKWebView(frame: .zero, configuration: configuration)
        super.init()

        configuration.userContentController.addScriptMessageHandler(Listener(page: self), contentWorld: .page, name: "neptino")
        view.navigationDelegate = self
        view.uiDelegate = self
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.isOpaque = false
        view.backgroundColor = .systemBackground
        #if DEBUG
        view.isInspectable = true
        #endif
        observers = [
            view.observe(\.url) { [weak self] view, _ in MainActor.assumeIsolated { self?.address = view.url } },
            view.observe(\.canGoBack) { [weak self] view, _ in MainActor.assumeIsolated { self?.canGoBack = view.canGoBack } },
        ]
        network.pathUpdateHandler = { [weak self] path in
            MainActor.assumeIsolated {
                guard let self else { return }
                self.isOffline = path.status != .satisfied
                if !self.isOffline, self.phase == .failed(offline: true) { self.retry() }
            }
        }
        network.start(queue: .main)
        view.load(URLRequest(url: url))
    }

    deinit { network.cancel() }

    func open(_ url: URL) {
        start = url
        lesson = nil
        phase = .loading
        view.load(URLRequest(url: url))
    }

    func retry() { open(address.flatMap { Site.owns($0) ? $0 : nil } ?? start) }

    func goToPart(_ index: Int) { call("window.neptino?.goToPart?.(index)", ["index": index]) }
    func setStage(_ stage: String) { call("window.neptino?.setStage?.(stage)", ["stage": stage]) }

    private func call(_ script: String, _ arguments: [String: Any]) {
        view.callAsyncJavaScript(script, arguments: arguments, in: nil, in: .page)
    }

    /// For work that needs a page nobody is looking at.
    func waitUntilReady() async throws {
        for _ in 0..<300 {
            if phase == .ready { return }
            if case .failed = phase { throw Problem.offline }
            try await Task.sleep(for: .milliseconds(100))
        }
        throw Problem.offline
    }

    func fail(_ error: Error) {
        let error = error as NSError
        // A newer navigation, or one that became a download, replaced this one.
        if error.domain == NSURLErrorDomain, error.code == NSURLErrorCancelled { return }
        if error.domain == "WebKitErrorDomain", error.code == 102 { return }
        phase = .failed(offline: isOffline || error.code == NSURLErrorNotConnectedToInternet)
    }

    func didLoad() { if !speaks || lesson != nil { phase = .ready } }

    /// iOS stops the page to free memory while the app is in the background.
    func didStop() {
        phase = .loading
        view.reload()
    }

    // MARK: What the page says

    fileprivate func hear(_ body: Any) async throws -> Any? {
        guard let message = body as? [String: Any], let type = message["type"] as? String else { return nil }
        switch type {
        case "lesson":
            let state: LessonState = try decode(message)
            if state != lesson { lesson = state }
            phase = .ready
        case "builder":
            let state: BuilderState = try decode(message)
            if state != builder { builder = state }
        case "closed":
            phase = .ready
        case "record":
            let limit = message["limit"] as? Double ?? 60
            guard let recording = try await RecorderScreen.present(title: message["title"] as? String ?? "", limit: limit) else { return nil }
            return ["audio": recording.audio.base64EncodedString(), "seconds": recording.seconds]
        default: break
        }
        return nil
    }

    private func decode<Value: Decodable>(_ message: [String: Any]) throws -> Value {
        try JSONDecoder().decode(Value.self, from: JSONSerialization.data(withJSONObject: message))
    }

    /// Holds the page weakly, because WebKit keeps its listeners for as long as the page lives.
    private final class Listener: NSObject, WKScriptMessageHandlerWithReply {
        weak var page: WebPage?
        init(page: WebPage) { self.page = page }

        func userContentController(
            _ controller: WKUserContentController, didReceive message: WKScriptMessage,
            replyHandler: @escaping @MainActor @Sendable (Any?, String?) -> Void
        ) {
            guard let page, message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == Site.root.host else { return replyHandler(nil, "Not available here") }
            let body = message.body
            Task { @MainActor in
                do { replyHandler(try await page.hear(body) ?? NSNull(), nil) }
                catch { replyHandler(nil, error.localizedDescription) }
            }
        }
    }
}

/// Puts a page on screen. The page scrolls under whatever stands at the bottom.
struct WebPageView: UIViewRepresentable {
    let page: WebPage
    var bottomSpace: CGFloat = 0

    func makeUIView(context: Context) -> WKWebView { page.view }

    func updateUIView(_ view: WKWebView, context: Context) {
        guard view.scrollView.contentInset.bottom != bottomSpace else { return }
        view.scrollView.contentInset.bottom = bottomSpace
        view.scrollView.verticalScrollIndicatorInsets.bottom = bottomSpace
    }
}
