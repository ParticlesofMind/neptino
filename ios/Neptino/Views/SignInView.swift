import AuthenticationServices
import CryptoKit
import SwiftUI

/// The way in: black by day and by night, the mark, and two things to choose from.
struct SignInView: View {
    @Environment(Session.self) private var session
    @Environment(Route.self) private var route
    @State private var path: [Step] = []
    @State private var page: SitePage?
    @State private var account = NewAccount()

    var body: some View {
        NavigationStack(path: $path) {
            Welcome(isReady: isReady, isJoining: route.joining != nil, signUp: signUp, logIn: logIn)
                .toolbar(.hidden, for: .navigationBar)
                .navigationDestination(for: Step.self) { step in
                    switch step {
                    case .logIn: LogIn(email: account.email, forgot: { account.email = $0; path.append(.forgot) })
                    case .forgot: Forgot(email: account.email, done: { path.removeLast() })
                    case .role: ChooseRole(account: account, next: { path.append(.name) }, school: isUnfinished ? nil : { page = .school })
                    case .name: GiveName(account: account) { path.append(.birth) }
                    case .birth: GiveBirthDate(minimumAge: minimumAge, next: afterBirthDate, tooYoung: isUnfinished ? turnAway : nil)
                    case .tooYoung:
                        Page("You can’t create an account yet", says: GiveBirthDate.refusal(minimumAge)) {
                        } action: {
                            Button("Back", action: { path = [] }).buttonStyle(Pill(isMain: true))
                        }
                        .navigationBarBackButtonHidden()
                    case .account: GiveAddress(account: account, joining: route.joining?.id) { path = [.logIn] }
                    }
                }
        }
        .tint(.white)
        .onChange(of: isUnfinished, initial: true) { _, isUnfinished in
            guard isUnfinished else { return }
            Task {
                if let name = await session.nameFromApple() { (account.firstName, account.lastName) = name }
                path = [route.joining == nil ? .role : .name]
            }
        }
        .onChange(of: path) { old, path in
            // Going all the way back is leaving. Coming in with Apple again brings the same questions.
            if path.isEmpty, !old.isEmpty, isUnfinished { Task { await session.signOut() } }
        }
        .environment(\.openURL, OpenURLAction { url in
            guard let known = SitePage(url) else { return .systemAction }
            page = known
            return .handled
        })
        .sheet(item: $page) { page in
            SiteSheet(title: page.title, url: page.url(joining: route.joining?.id)) { address in
                // The site moves on by itself once someone is signed in.
                guard ["/student", "/teacher", "/admin", "/join", "/select-institution"].contains(where: address.path.hasPrefix) else { return false }
                return await session.adoptFromPages()
            }
        }
    }

    private enum Step: Hashable { case logIn, forgot, role, name, birth, tooYoung, account }

    private var isUnfinished: Bool { if case .unfinished = session.state { true } else { false } }
    private var minimumAge: Int { session.config?.minimumAge ?? 16 }

    private func afterBirthDate() async throws {
        guard isUnfinished else { path.append(.account); return }
        if route.joining != nil { account.role = .student }
        try await session.finishSignUp(account)
    }

    private func turnAway() async throws {
        try await session.removeUnfinished()
        account = NewAccount()
        path = [.tooYoung]
    }

    private var isReady: Bool { if case .starting = session.state { false } else { true } }

    /// Where the site has to show its check, or does not say what someone agrees to, its own page does the work.
    private func signUp() {
        guard let config = session.config, !config.botCheck, config.termsVersion != nil, config.minimumAge != nil else { page = .signUp; return }
        path.append(route.joining == nil ? .role : .name)
    }

    private func logIn() {
        if session.config?.botCheck == true { page = .signIn } else { path.append(.logIn) }
    }

    private enum SitePage: String, Identifiable {
        case signIn, signUp, school, terms, privacy
        var id: Self { self }

        init?(_ url: URL) {
            switch url {
            case Site.page("/terms"): self = .terms
            case Site.page("/privacy"): self = .privacy
            default: return nil
            }
        }

        var title: String {
            switch self { case .signIn: "Log in"; case .signUp: "Sign up"; case .school: "Set up a school"; case .terms: "Terms of Use"; case .privacy: "Privacy Policy" }
        }

        func url(joining course: String?) -> URL {
            let next = course.map { "/join/\($0)?source=app".addingPercentEncoding(withAllowedCharacters: .alphanumerics)! }
            return switch self {
            case .signIn: Site.page("/login" + (next.map { "?next=\($0)" } ?? ""))
            case .signUp: Site.page("/signup" + (next.map { "?intent=join_course&next=\($0)" } ?? ""))
            case .school: Site.page("/signup?intent=setup_institution")
            case .terms: Site.page("/terms")
            case .privacy: Site.page("/privacy")
            }
        }
    }
}

// MARK: - Welcome

/// The mark at about a third of the height, what to do in the lower half. While the app starts there is only the mark.
private struct Welcome: View {
    let isReady: Bool
    let isJoining: Bool
    let signUp: () -> Void
    let logIn: () -> Void
    @Environment(Session.self) private var session
    @Environment(\.verticalSizeClass) private var height
    @ScaledMetric(relativeTo: .largeTitle) private var nameSize = 38

    var body: some View {
        GeometryReader { space in
            ScrollView {
                Group {
                    if height == .compact {
                        HStack(spacing: 48) { mark.frame(maxWidth: .infinity); choices.frame(maxWidth: 400) }
                    } else {
                        VStack(spacing: 0) {
                            Spacer(minLength: 24).frame(maxHeight: space.size.height * 0.17)
                            mark
                            Spacer(minLength: 40)
                            choices.frame(maxWidth: 400)
                            Spacer(minLength: 24).frame(maxHeight: space.size.height * 0.1)
                        }
                    }
                }
                .padding(.horizontal, 32)
                .frame(maxWidth: .infinity, minHeight: space.size.height)
            }
            .scrollBounceBehavior(.basedOnSize)
            // With very large text it scrolls, and then not through the clock.
            .safeAreaInset(edge: .top, spacing: 0) { Color.clear.frame(height: 0).background(.black, ignoresSafeAreaEdges: .top) }
        }
        .background(Color.black.ignoresSafeArea())
    }

    private var mark: some View {
        VStack(spacing: 22) {
            OctopusFigure().frame(width: 232, height: 232).padding(.vertical, -26).accessibilityHidden(true)
            Text("Neptino").font(.system(size: nameSize, weight: .heavy)).lineLimit(1).minimumScaleFactor(0.5).fixedSize(horizontal: false, vertical: true)
                .foregroundStyle(.white).accessibilityAddTraits(.isHeader)
            if isJoining { Text("Sign up or log in to join the class.").font(.callout).foregroundStyle(Color.dim).multilineTextAlignment(.center) }
        }
    }

    private var choices: some View {
        VStack(spacing: 20) {
            Button("Sign up with email", action: signUp).buttonStyle(Pill(isMain: true))
            Button("Log in", action: logIn).buttonStyle(Pill())
            if session.takesApple { ContinueWithApple().padding(.top, 16) }
            Text(.init("By creating an account or using this app, you agree to Neptino's [Terms of Use](\(Site.page("/terms").absoluteString)) and [Privacy Policy](\(Site.page("/privacy").absoluteString))"))
                .font(.footnote).foregroundStyle(.white).tint(.link).fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 14).padding(.top, 16)
        }
        .animation(.easeOut(duration: 0.3)) { $0.opacity(isReady ? 1 : 0) }
        .disabled(!isReady).accessibilityHidden(!isReady)
    }
}

/// Apple asks who it is, in its own sheet. Neptino gets a name the first time, an address, and proof that Apple said so.
private struct ContinueWithApple: View {
    @Environment(Session.self) private var session
    @Environment(\.authorizationController) private var authorization
    @State private var problem: String?

    var body: some View {
        ActionButton(action: ask, problem: $problem) {
            Text("Continue with Apple").padding(.horizontal, 24).frame(maxWidth: .infinity)
                .overlay(alignment: .leading) { Image(systemName: "apple.logo").font(.title3).dynamicTypeSize(...DynamicTypeSize.xxxLarge).accessibilityHidden(true) }
        }
        .buttonStyle(Pill())
        Trouble(problem)
    }

    private func ask() async throws {
        let nonce = (0..<32).map { _ in String(format: "%02x", UInt8.random(in: .min ... .max)) }.joined()
        let request = ASAuthorizationAppleIDProvider().createRequest()
        request.requestedScopes = [.fullName, .email]
        request.nonce = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
        do {
            guard
                case .appleID(let person) = try await authorization.performRequest(request),
                let token = person.identityToken.flatMap({ String(data: $0, encoding: .utf8) })
            else { throw Problem.message("Apple didn't answer as expected. Try again in a moment.") }
            try await session.signIn(appleToken: token, nonce: nonce, name: person.fullName)
        } catch let error as ASAuthorizationError {
            if error.code != .canceled { throw Problem.message("Apple couldn't sign you in. Try again in a moment.") }
        }
    }
}

// MARK: - Log in

private struct LogIn: View {
    @Environment(Session.self) private var session
    @State var email: String
    let forgot: (String) -> Void
    @State private var password = ""
    @State private var problem: String?
    @FocusState private var focus: Field?

    private enum Field { case email, password }

    var body: some View {
        Page("Log in") {
            Entry { TextField("Email", text: $email, prompt: .hint("Email")).keyboardType(.emailAddress).textContentType(.username).textInputAutocapitalization(.never) }
                .focused($focus, equals: .email).submitLabel(.next).onSubmit { focus = .password }
            PasswordEntry(text: $password, prompt: "Password") { Task { await go() } }
                .focused($focus, equals: .password)
            Trouble(problem)
            Button("Forgot your password?") { forgot(email.trimmed) }
                .font(.callout).foregroundStyle(Color.link).frame(minHeight: 44)
        } action: {
            ActionButton(action: { try await session.signIn(email: email.trimmed, password: password) }, problem: $problem) { Text("Log in") }
                .buttonStyle(Pill(isMain: true)).disabled(!isFilled)
        }
        .task { focus = email.isEmpty ? .email : .password }
    }

    private var isFilled: Bool { !email.trimmed.isEmpty && !password.isEmpty }

    private func go() async {
        guard isFilled else { focus = email.trimmed.isEmpty ? .email : .password; return }
        problem = nil
        do { try await session.signIn(email: email.trimmed, password: password) } catch { problem = Problem(error)?.localizedDescription }
    }
}

private struct Forgot: View {
    @Environment(Session.self) private var session
    @State var email: String
    let done: () -> Void
    @State private var isSent = false
    @State private var problem: String?
    @FocusState private var isTyping: Bool

    var body: some View {
        if isSent {
            Page("Check your inbox", says: "We sent a link to \(email.trimmed). Open it to choose a new password. It works for an hour.") {
            } action: {
                Button("Back to log in", action: done).buttonStyle(Pill(isMain: true))
            }
        } else {
            Page("Forgot your password?", says: "We’ll send you a link to choose a new one.") {
                Entry { TextField("Email", text: $email, prompt: .hint("Email")).keyboardType(.emailAddress).textContentType(.username).textInputAutocapitalization(.never) }
                    .focused($isTyping)
                Trouble(problem)
            } action: {
                ActionButton(action: {
                    try await session.sendReset(to: email)
                    withAnimation { isSent = true }
                }, problem: $problem) { Text("Send the link") }
                    .buttonStyle(Pill(isMain: true)).disabled(!email.isAddress)
            }
            .task { isTyping = true }
        }
    }
}

// MARK: - Sign up, one thing at a time

private struct ChooseRole: View {
    let account: NewAccount
    let next: () -> Void
    /// A school is set up with an address and a password, so not by someone who is already in with Apple.
    let school: (() -> Void)?

    var body: some View {
        Page("How will you use Neptino?") {
            choice("Student", "Learn on your own, or join a class.", .student)
            choice("Teacher", "Build courses and teach your classes.", .teacher).padding(.top, 4)
        } action: {
            if let school { Button("Setting up a school?", action: school).font(.callout).foregroundStyle(Color.link).frame(minHeight: 44) }
        }
    }

    private func choice(_ name: String, _ meaning: String, _ role: NewAccount.Role) -> some View {
        Button { account.role = role; next() } label: {
            VStack(alignment: .leading, spacing: 6) {
                Text(name).font(.title2.weight(.bold)).foregroundStyle(.white)
                Text(meaning).font(.callout).foregroundStyle(Color.dim)
            }
            .multilineTextAlignment(.leading)
            .padding(24).frame(maxWidth: .infinity, minHeight: 116, alignment: .leading)
            .overlay { RoundedRectangle(cornerRadius: 28).strokeBorder(.white, lineWidth: 1) }
            .contentShape(.rect(cornerRadius: 28))
        }
        .buttonStyle(Pressable()).accessibilityElement(children: .combine)
    }
}

private struct GiveName: View {
    @Bindable var account: NewAccount
    let next: () -> Void
    @FocusState private var focus: Field?

    private enum Field { case first, last }

    var body: some View {
        Page("What’s your name?") {
            Entry { TextField("First name", text: $account.firstName, prompt: .hint("First name")).textContentType(.givenName) }
                .focused($focus, equals: .first).submitLabel(.next).onSubmit { focus = .last }
            Entry { TextField("Last name, optional", text: $account.lastName, prompt: .hint("Last name (optional)")).textContentType(.familyName) }
                .focused($focus, equals: .last).submitLabel(.continue).onSubmit { if isFilled { next() } }
        } action: {
            Button("Continue", action: next).buttonStyle(Pill(isMain: true)).disabled(!isFilled)
        }
        .textInputAutocapitalization(.words)
        .task { focus = .first }
    }

    private var isFilled: Bool { !account.firstName.trimmed.isEmpty }
}

private struct GiveBirthDate: View {
    let minimumAge: Int
    let next: () async throws -> Void
    /// For someone who already has an account to take back.
    var tooYoung: (() async throws -> Void)?
    /// Starts at today, which is nobody's answer, so the wheel does not suggest one.
    @State private var date = Date.now
    @State private var isChosen = false
    @State private var problem: String?

    var body: some View {
        Page("When were you born?", says: "Used once to check your age. It is not stored.") {
            DatePicker("Date of birth", selection: $date, in: Self.earliest...Date.now, displayedComponents: .date)
                .datePickerStyle(.wheel).labelsHidden().frame(maxWidth: .infinity)
                // The wheels are a little wider than the column on the smallest iPhones.
                .padding(.horizontal, -24)
                .onChange(of: date) { isChosen = true; problem = nil }
            Trouble(problem)
        } action: {
            ActionButton(action: {
                let oldEnough = Calendar(identifier: .gregorian).date(byAdding: .year, value: minimumAge, to: date).map { $0 <= .now } ?? false
                if oldEnough { try await next() }
                else if let tooYoung { try await tooYoung() }
                else { throw Problem.message(Self.refusal(minimumAge)) }
            }, problem: $problem) { Text("Continue") }
            .buttonStyle(Pill(isMain: true)).disabled(!isChosen)
        }
    }

    static func refusal(_ age: Int) -> String { "You need to be at least \(age) to create an account. Ask your teacher how you can take part." }

    private static let earliest = Calendar(identifier: .gregorian).date(from: DateComponents(year: 1900, month: 1, day: 1))!
}

private struct GiveAddress: View {
    @Environment(Session.self) private var session
    @Bindable var account: NewAccount
    let joining: String?
    let logIn: () -> Void
    @State private var isWaiting = false
    @State private var problem: String?
    @FocusState private var focus: Field?

    private enum Field { case email, password }

    var body: some View {
        if isWaiting {
            Page("Check your email", says: "We sent a link to \(account.email.trimmed). Open it to finish your account, then log in here.") {
            } action: {
                Button("Go to log in", action: logIn).buttonStyle(Pill(isMain: true))
            }
            .navigationBarBackButtonHidden()
        } else {
            Page("Your email and a password") {
                Entry { TextField("Email", text: $account.email, prompt: .hint("Email")).keyboardType(.emailAddress).textContentType(.username).textInputAutocapitalization(.never) }
                    .focused($focus, equals: .email).submitLabel(.next).onSubmit { focus = .password }
                PasswordEntry(text: $account.password, prompt: "Password, 8+ characters") { Task { await go() } }
                    .focused($focus, equals: .password)
                Trouble(problem)
            } action: {
                ActionButton(action: create, problem: $problem) { Text("Create account") }
                    .buttonStyle(Pill(isMain: true)).disabled(!isFilled)
            }
            .task { focus = .email }
        }
    }

    private var isFilled: Bool { account.email.isAddress && !account.password.isEmpty }

    private func create() async throws {
        guard account.password.count >= 8 else { throw Problem.message("Your password needs at least 8 characters.") }
        let isIn = try await session.signUp(account, joining: joining)
        account.password = ""
        if !isIn { withAnimation { isWaiting = true } }
    }

    private func go() async {
        guard isFilled else { focus = account.email.isAddress ? .password : .email; return }
        problem = nil
        do { try await create() } catch { problem = Problem(error)?.localizedDescription }
    }
}

// MARK: - What these screens are made of

private extension Color {
    static let link = Color(hex: "#4A94FF")
    /// Words on that blue, where white is too faint.
    static let onLink = Color(hex: "#0B1220")
    static let dim = Color(hex: "#A3A3AB")
    static let edge = Color(hex: "#6E6E77")
    static let trouble = Color(hex: "#FF9D8F")
}

private extension ShapeStyle where Self == Color {
    static var link: Color { .link }
}

private extension Text {
    static func hint(_ words: String) -> Text { Text(words).foregroundStyle(Color.dim) }
}

private extension String {
    /// Enough of an address to be worth sending.
    var isAddress: Bool { trimmed.wholeMatch(of: /[^@\s]+@[^@\s]+\.[^@\s]+/) != nil }
}

/// A full-width capsule: blue for the main thing, an outline for the other.
private struct Pill: ButtonStyle {
    var isMain = false
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold)).foregroundStyle(words).tint(words)
            .multilineTextAlignment(.center)
            .padding(.horizontal, 20).padding(.vertical, 10).frame(maxWidth: .infinity, minHeight: 50)
            .background { if isMain { Capsule().fill(Color.link.opacity(isEnabled ? 1 : 0.35)) } else { Capsule().strokeBorder(.white, lineWidth: 1) } }
            .contentShape(.capsule)
            .opacity(!isEnabled && !isMain ? 0.45 : configuration.isPressed ? 0.6 : 1)
    }

    private var words: Color { !isMain ? .white : isEnabled ? .onLink : .white.opacity(0.6) }
}

/// One question on black, with its button always in reach above the keyboard. Sideways, or with very large text,
/// there is no room for both: the button then follows what is filled in.
private struct Page<Content: View, Action: View>: View {
    let title: String
    let says: String?
    let content: Content
    let action: Action
    @Environment(\.verticalSizeClass) private var height
    @Environment(\.dynamicTypeSize) private var textSize

    private var isTight: Bool { height == .compact || textSize.isAccessibilitySize }

    init(_ title: String, says: String? = nil, @ViewBuilder content: () -> Content, @ViewBuilder action: () -> Action) {
        (self.title, self.says, self.content, self.action) = (title, says, content(), action())
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(title).font((height == .compact ? Font.title3 : .title).weight(.bold)).foregroundStyle(.white).accessibilityAddTraits(.isHeader)
                if let says { Text(says).font(.callout).foregroundStyle(Color.dim) }
                if height != .compact { Color.clear.frame(height: 4) }
                content
                if isTight { action.frame(maxWidth: .infinity).padding(.top, 8) }
            }
            .frame(maxWidth: 440, alignment: .leading)
            .padding(.horizontal, 32).padding(.top, height == .compact ? 0 : 8).padding(.bottom, 16)
            .frame(maxWidth: .infinity)
        }
        .scrollBounceBehavior(.basedOnSize)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if !isTight {
                action.frame(maxWidth: 440).padding(.horizontal, 32).padding(.vertical, 12).frame(maxWidth: .infinity).background(.black)
            }
        }
        .background(Color.black.ignoresSafeArea())
        .navigationTitle(title).navigationBarTitleDisplayMode(.inline).toolbar(removing: .title)
        .toolbarBackground(.hidden, for: .navigationBar)
    }
}

/// One line to fill in.
private struct Entry<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        content.font(.body).foregroundStyle(.white).autocorrectionDisabled()
            .padding(.horizontal, 22).padding(.vertical, 10).frame(minHeight: 54)
            .overlay { Capsule().strokeBorder(Color.edge, lineWidth: 1) }
    }
}

/// A password, which can be shown while it is typed.
private struct PasswordEntry: View {
    @Binding var text: String
    let prompt: String
    let submit: () -> Void
    @State private var isShown = false
    @FocusState private var isTyping: Bool

    var body: some View {
        Group {
            Entry {
                Group {
                    if isShown { TextField(prompt, text: $text, prompt: .hint(prompt)) } else { SecureField(prompt, text: $text, prompt: .hint(prompt)) }
                }
                // Not `.newPassword`: iOS then shows what is typed in plain letters.
                .textContentType(.password).textInputAutocapitalization(.never)
                .submitLabel(.go).onSubmit(submit).focused($isTyping)
                .padding(.trailing, 40)
            }
            .overlay(alignment: .trailing) {
                Button {
                    // It becomes another field, so the keyboard has to be told to stay.
                    let wasTyping = isTyping
                    isShown.toggle()
                    if wasTyping { Task { isTyping = true } }
                } label: {
                    Image(systemName: isShown ? "eye.slash" : "eye").font(.body).dynamicTypeSize(...DynamicTypeSize.xxxLarge)
                        .foregroundStyle(Color.dim).frame(width: 52, height: 52).contentShape(.rect)
                }
                .buttonStyle(Pressable()).accessibilityLabel(isShown ? "Hide the password" : "Show the password")
            }
        }
    }
}

/// What went wrong, under what it is about. VoiceOver says it when it appears.
private struct Trouble: View {
    let problem: String?
    init(_ problem: String?) { self.problem = problem }

    var body: some View {
        if let problem {
            Text(problem).font(.callout).foregroundStyle(Color.trouble).fixedSize(horizontal: false, vertical: true)
                .onChange(of: problem, initial: true) { AccessibilityNotification.Announcement(problem).post() }
        }
    }
}

/// One of the site's own pages in a sheet, for the things people do once.
struct SiteSheet: View {
    @Environment(\.dismiss) private var dismiss
    let title: String
    let url: URL
    /// True when the page has done its work and the sheet can close.
    var isDone: (URL) async -> Bool = { _ in false }

    var body: some View {
        NavigationStack {
            PageHost(url: url) { page in
                WebPageView(page: page)
                    .ignoresSafeArea(edges: .bottom)
                    .overlay { PageCover(page: page) }
                    .onChange(of: page.address) { _, address in
                        guard let address else { return }
                        Task { if await isDone(address) { dismiss() } }
                    }
            }
            .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
        }
    }
}

/// Makes a page once, when its screen appears, and keeps it for as long as the screen lives.
struct PageHost<Content: View>: View {
    let url: URL
    @ViewBuilder let content: (WebPage) -> Content
    @State private var page: WebPage?

    var body: some View {
        ZStack {
            Color.paper
            if let page { content(page) }
        }
        .background(Color.paper.ignoresSafeArea())
        .onAppear { if page == nil { page = WebPage(url) } }
    }
}

/// Stands over a page until it has something to show.
struct PageCover: View {
    let page: WebPage

    var body: some View {
        switch page.phase {
        case .ready: EmptyView()
        case .loading: Color.paper.overlay { ProgressView().controlSize(.large).tint(Color.ink) }.ignoresSafeArea(edges: .bottom)
        case .failed(let offline):
            ProblemView(problem: offline ? .offline : .message("Something went wrong on the way. Try again in a moment.")) { page.retry() }
                .background(Color.paper)
        }
    }
}
