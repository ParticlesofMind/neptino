import BackgroundTasks
import SwiftUI
import UserNotifications

@main
struct NeptinoApp: App {
    @UIApplicationDelegateAdaptor private var delegate: AppDelegate
    @Environment(\.scenePhase) private var phase
    @State private var session = Session()
    @State private var route = Route.shared

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(session)
                .environment(route)
                .tint(Color.ink)
                .onOpenURL { route.open($0) }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    if let url = activity.webpageURL { route.open(url) }
                }
        }
        .onChange(of: phase) { if phase == .background { Alerts.schedule() } }
        .backgroundTask(.appRefresh(Alerts.task)) { await Self.lookForNews() }
    }

    /// iOS starts the app for a moment to see whether there is anything to tell.
    @MainActor private static func lookForNews() async {
        Alerts.schedule()
        let session = Session()
        await session.start()
        guard let userId = session.userId else { return }
        let account = Account(session: session, userId: userId)
        guard account.teaches != nil else { return }
        if account.teaches == true { await account.classroom.refresh() }
        await account.library.refresh()
        await account.alerts.announce(library: account.library, classroom: account.classroom)
    }
}

/// Where the app should go next, asked for by a link, an alert or another screen.
@MainActor @Observable
final class Route {
    static let shared = Route()

    enum Place: String, Hashable { case learn, search, feedback, courses, review, atlas, you }

    var tab: Place?
    /// A class link that was opened, kept until someone is signed in.
    var joining: Joining?
    /// The course someone is inside of. It covers everything else.
    var visit: Visit?
    /// Atlas, summoned over whatever screen is open. Nil when it has gone away again.
    var atlas: Summons?

    struct Summons: Identifiable {
        let id = UUID()
        /// What was pointed at, such as an entry's name.
        var about: String?
        /// A teacher's comment that was pointed at, with the work it is about.
        var comment: Library.Comment?
        /// Work a student handed in, which the teacher has open.
        var work: Classroom.Item?
        /// The summons was spoken, so the answer is spoken too.
        var spoken = false
    }

    /// What is open on the screen, such as an entry of the chart, so that "Hey Atlas" knows what "this" is.
    var looking: String?
    /// The student's work that is open, for the same reason.
    var reviewing: Classroom.Item?
    /// The screens and sheets that can show Atlas, the front one last. A sheet can only open over the front one.
    fileprivate(set) var fronts: [UUID] = []
    /// An entry the chart should go to, by its title.
    var entry: String?

    func summonAtlas(about: String? = nil, spoken: Bool = false) {
        atlas = Summons(about: about ?? (spoken ? looking : nil), work: spoken && about == nil ? reviewing : nil, spoken: spoken)
    }

    func summonAtlas(over comment: Library.Comment) { atlas = Summons(comment: comment) }
    func summonAtlas(over work: Classroom.Item) { atlas = Summons(work: work) }

    struct Joining: Identifiable { let id: String }

    func enter(_ course: String, at address: Address? = nil) {
        withAnimation(.smooth(duration: 0.35)) { visit = Visit(course: course, address: address) }
    }

    func leave() { withAnimation(.smooth(duration: 0.35)) { visit = nil } }

    func open(_ url: URL) {
        if let course = Site.courseToJoin(in: url.absoluteString) { joining = Joining(id: course) }
    }
}

/// Lets Atlas come over this screen or sheet while it is the front one.
private struct AtlasFront: ViewModifier {
    @Environment(Route.self) private var route
    @State private var id = UUID()

    func body(content: Content) -> some View {
        content
            .foregroundStyle(Color.ink)
            .sheet(item: Binding { route.fronts.last == id ? route.atlas : nil } set: { if route.fronts.last == id { route.atlas = $0 } }) { AtlasSheet(summons: $0) }
            .onAppear { if !route.fronts.contains(id) { route.fronts.append(id) } }
            .onDisappear { route.fronts.removeAll { $0 == id } }
    }
}

extension View {
    /// For the app itself and for each sheet it opens.
    func atlasComesHere() -> some View { modifier(AtlasFront()) }
}

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        URLCache.shared = URLCache(memoryCapacity: 32 << 20, diskCapacity: 256 << 20)
        UIDevice.current.beginGeneratingDeviceOrientationNotifications()
        return true
    }

    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask { Turning.allowed }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        let tab = response.notification.request.content.userInfo["tab"] as? String
        await MainActor.run { Route.shared.tab = tab.flatMap(Route.Place.init) }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .sound]
    }
}
