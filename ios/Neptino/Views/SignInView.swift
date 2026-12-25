import SwiftUI

struct SignInView: View {
    @Environment(Session.self) private var session
    @Environment(Route.self) private var route
    @State private var email = ""
    @State private var password = ""
    @State private var problem: String?
    @State private var page: SitePage?
    @FocusState private var focus: Field?

    private enum Field { case email, password }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                Image("Octopus").resizable().scaledToFit().frame(width: 88, height: 88).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 8) {
                    Text("Neptino").font(.system(size: 52, weight: .bold)).tracking(-2)
                    Text(route.joining == nil ? "Sign in to go on with your courses." : "Sign in to join the class.")
                        .font(.title3).foregroundStyle(.secondary)
                }
                if session.config?.botCheck == true {
                    Button { page = .signIn } label: { wide("Sign in") }.mainButton()
                } else {
                    form
                }
                VStack(alignment: .leading, spacing: 4) {
                    Button("Create an account") { page = .signUp }.frame(minHeight: 44)
                    Button("Forgot your password?") { page = .reset }.frame(minHeight: 44)
                }
                .font(.body.weight(.medium))
            }
            .frame(maxWidth: 440, alignment: .leading)
            .padding(24)
            .padding(.top, 40)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .scrollBounceBehavior(.basedOnSize)
        .background { LinearGradient(colors: [Color.accentColor.opacity(0.14), .clear], startPoint: .top, endPoint: .center).ignoresSafeArea() }
        .sheet(item: $page) { page in
            SiteSheet(title: page.title, url: page.url(joining: route.joining?.id)) { address in
                // The site moves on by itself once someone is signed in.
                guard ["/student", "/teacher", "/admin", "/join", "/select-institution"].contains(where: address.path.hasPrefix) else { return false }
                return await session.adoptFromPages()
            }
        }
    }

    private var form: some View {
        VStack(alignment: .leading, spacing: 12) {
            field { TextField("Email", text: $email).keyboardType(.emailAddress).textContentType(.username) }
                .focused($focus, equals: .email).submitLabel(.next).onSubmit { focus = .password }
            field { SecureField("Password", text: $password).textContentType(.password) }
                .focused($focus, equals: .password).submitLabel(.go).onSubmit { Task { await signIn() } }
            if let problem { Text(problem).font(.callout).foregroundStyle(.red).accessibilityAddTraits(.updatesFrequently) }
            ActionButton(action: { try await session.signIn(email: email.trimmingCharacters(in: .whitespaces), password: password) }, problem: $problem) { wide("Sign in") }
                .mainButton()
                .disabled(email.isEmpty || password.isEmpty)
                .padding(.top, 8)
        }
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
    }

    private func signIn() async {
        guard !email.isEmpty, !password.isEmpty else { return }
        problem = nil
        do { try await session.signIn(email: email.trimmingCharacters(in: .whitespaces), password: password) }
        catch { problem = Problem(error)?.localizedDescription }
    }

    private func field(@ViewBuilder _ content: () -> some View) -> some View {
        content().font(.body).padding(.horizontal, 16).frame(minHeight: 54)
            .background(Color(.systemBackground), in: .rect(cornerRadius: 16))
            .overlay { RoundedRectangle(cornerRadius: 16).stroke(Color(.separator)) }
    }

    private func wide(_ text: String) -> some View {
        Text(text).font(.headline).frame(maxWidth: .infinity, minHeight: 38)
    }

    private enum SitePage: String, Identifiable {
        case signIn, signUp, reset
        var id: Self { self }
        var title: String { switch self { case .signIn: "Sign in"; case .signUp: "Create an account"; case .reset: "Reset your password" } }

        func url(joining course: String?) -> URL {
            let next = course.map { "/join/\($0)?source=app".addingPercentEncoding(withAllowedCharacters: .alphanumerics)! }
            return switch self {
            case .signIn: Site.page("/login" + (next.map { "?next=\($0)" } ?? ""))
            case .signUp: Site.page("/signup" + (next.map { "?intent=join_course&next=\($0)" } ?? ""))
            case .reset: Site.page("/forgot-password")
            }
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
            Color(.systemBackground)
            if let page { content(page) }
        }
        .onAppear { if page == nil { page = WebPage(url) } }
    }
}

/// Stands over a page until it has something to show.
struct PageCover: View {
    let page: WebPage

    var body: some View {
        switch page.phase {
        case .ready: EmptyView()
        case .loading: Color(.systemBackground).overlay { ProgressView().controlSize(.large) }.ignoresSafeArea(edges: .bottom)
        case .failed(let offline):
            ProblemView(problem: offline ? .offline : .message("Something went wrong on the way. Try again in a moment.")) { page.retry() }
                .background(Color(.systemBackground))
        }
    }
}
