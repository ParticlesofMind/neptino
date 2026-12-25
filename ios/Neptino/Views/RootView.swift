import SwiftUI

struct RootView: View {
    @Environment(Session.self) private var session
    @Environment(Route.self) private var route
    @State private var account: Account?

    var body: some View {
        ZStack {
            switch session.state {
            case .starting: Color(.systemBackground).overlay { Image("Octopus").resizable().scaledToFit().frame(width: 120, height: 120) }.ignoresSafeArea()
            case .signedOut: SignInView().transition(.opacity)
            case .signedIn:
                if let account { MainTabs().environment(account).id(account.userId).transition(.opacity) }
            }
        }
        .animation(.easeOut(duration: 0.25), value: session.userId)
        .task { await session.start() }
        .onChange(of: session.userId, initial: true) { _, userId in
            if let userId { account = Account(session: session, userId: userId) }
            else if case .signedOut = session.state { account = nil; Shelf.empty(); URLCache.shared.removeAllCachedResponses() }
        }
    }
}

private struct MainTabs: View {
    @Environment(Account.self) private var account
    @Environment(Route.self) private var route
    @Environment(\.scenePhase) private var phase
    @State private var tab = Route.Place.learn
    @State private var lastRefresh = Date.distantPast

    var body: some View {
        @Bindable var route = route
        Group {
            switch account.teaches {
            case nil: starting
            case false?: student
            case true?: teacher
            }
        }
        .sheet(item: $route.joining) { JoinView(course: $0.id) }
        .task { await account.load(); lastRefresh = .now; await account.alerts.check() }
        .onChange(of: phase) {
            guard phase == .active, lastRefresh < .now.addingTimeInterval(-30) else { return }
            lastRefresh = .now
            Task { await account.refresh(); await account.alerts.check() }
        }
        .onChange(of: route.tab, initial: true) { _, wanted in
            if let wanted { tab = wanted; route.tab = nil }
        }
        .onChange(of: account.teaches, initial: true) { _, teaches in
            if teaches == true, tab == .learn { tab = .courses }
        }
    }

    @ViewBuilder private var starting: some View {
        if let problem = account.problem {
            ProblemView(problem: problem) { await account.load() }
        } else {
            ProgressView().controlSize(.large)
        }
    }

    private var student: some View {
        TabView(selection: $tab) {
            Tab("Learn", systemImage: "book.fill", value: Route.Place.learn) { LearnView() }
            Tab("Feedback", systemImage: "text.bubble.fill", value: Route.Place.feedback) { FeedbackView() }
                .badge(account.library.unseen)
            Tab("You", systemImage: "person.crop.circle.fill", value: Route.Place.you) { YouView() }
            Tab(value: Route.Place.search, role: .search) { SearchView() }
        }
        .minimizesOnScroll()
    }

    private var teacher: some View {
        TabView(selection: $tab) {
            Tab("Courses", systemImage: "books.vertical.fill", value: Route.Place.courses) { TeachView() }
            Tab("To review", systemImage: "tray.full.fill", value: Route.Place.review) { ReviewView() }
                .badge(account.classroom.waiting)
            Tab("Atlas", systemImage: "globe.europe.africa.fill", value: Route.Place.atlas) { AtlasView() }
            if !account.library.courses.isEmpty {
                Tab("Learn", systemImage: "book.fill", value: Route.Place.learn) { LearnView() }
            }
            Tab("You", systemImage: "person.crop.circle.fill", value: Route.Place.you) { YouView() }
        }
        .minimizesOnScroll()
    }
}

private extension View {
    /// The tab bar steps back while someone reads, on iPhones that can.
    @ViewBuilder func minimizesOnScroll() -> some View {
        if #available(iOS 26, *) { tabBarMinimizeBehavior(.onScrollDown) } else { self }
    }
}
