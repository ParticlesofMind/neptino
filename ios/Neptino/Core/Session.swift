import Foundation
import Observation
import WebKit

enum Problem: LocalizedError {
    case offline, signedOut, message(String)

    var errorDescription: String? {
        switch self {
        case .offline: "You're offline. Connect to the internet and try again."
        case .signedOut: "Sign in again to continue."
        case .message(let text): text
        }
    }

    /// Reads a failed request. Nil when the request was only cancelled.
    init?(_ error: Error) {
        if let problem = error as? Problem { self = problem; return }
        if error is CancellationError { return nil }
        guard let error = error as? URLError else { self = .message("Something went wrong. Try again in a moment."); return }
        switch error.code {
        case .cancelled: return nil
        case .notConnectedToInternet, .networkConnectionLost, .dataNotAllowed, .cannotConnectToHost, .cannotFindHost, .timedOut, .dnsLookupFailed:
            self = .offline
        default: self = .message("Something went wrong. Try again in a moment.")
        }
    }
}

/// Who is signed in. The app and the web pages inside it share one session, kept in the pages'
/// cookies the way the site itself writes it, so either can renew it. A copy in the Keychain
/// survives if iOS clears the cookies, and serves checks made in the background.
@MainActor @Observable
final class Session {
    /// `unfinished` is someone who came in with Apple and has not yet said who they are.
    enum State { case starting, signedOut, unfinished, signedIn(userId: String) }

    private(set) var state = State.starting
    private(set) var config: SiteConfig?
    /// Whether Supabase takes people who come with Apple. The last answer is kept, so the button is there at once.
    private(set) var takesApple = UserDefaults.standard.bool(forKey: "takes-apple")
    @ObservationIgnored private var renewal: Task<Tokens, Error>?
    private let cookies = WKWebsiteDataStore.default().httpCookieStore

    struct Tokens {
        /// The whole answer from Supabase, because the site expects every field of it.
        let raw: Data
        let access: String
        let refresh: String
        let expires: Date
        let userId: String
        /// Came in with Apple, which says neither whether someone teaches nor how old they are.
        let isUnfinished: Bool

        init?(_ raw: Data) {
            guard
                let json = try? JSONSerialization.jsonObject(with: raw) as? [String: Any],
                let access = json["access_token"] as? String, let refresh = json["refresh_token"] as? String,
                let user = json["user"] as? [String: Any], let userId = user["id"] as? String
            else { return nil }
            isUnfinished = (user["app_metadata"] as? [String: Any])?["provider"] as? String == "apple"
                && (user["user_metadata"] as? [String: Any])?["signup_intent"] as? String == nil
            let expires = (json["expires_at"] as? Double).map(Date.init(timeIntervalSince1970:))
                ?? .now.addingTimeInterval(json["expires_in"] as? Double ?? 0)
            (self.raw, self.access, self.refresh, self.expires, self.userId) = (raw, access, refresh, expires, userId)
        }
    }

    var userId: String? { if case .signedIn(let id) = state { id } else { nil } }

    // MARK: Starting and ending

    func start() async {
        guard case .starting = state else { return }
        if let tokens = await stored() {
            // They may have finished on the site in the meantime.
            if let latest = await tokens.isUnfinished ? renewed(tokens) : tokens { enter(latest) }
        } else {
            state = .signedOut
        }
        _ = try? await loadConfig(fresh: true)
        await askAboutApple()
    }

    /// The same tokens when they can't be renewed just now, and nil when they are no longer good, which has signed the person out.
    private func renewed(_ tokens: Tokens) async -> Tokens? {
        do { return try await renew(tokens) } catch Problem.signedOut { return nil } catch { return tokens }
    }

    private func enter(_ tokens: Tokens) { state = tokens.isUnfinished ? .unfinished : .signedIn(userId: tokens.userId) }

    private func askAboutApple() async {
        struct Settings: Decodable { let external: [String: Bool] }
        guard let config else { return }
        var request = URLRequest(url: config.supabaseUrl.appending(path: "auth/v1/settings"), cachePolicy: .reloadIgnoringLocalCacheData)
        request.setValue(config.supabaseKey, forHTTPHeaderField: "apikey")
        guard
            let (data, response) = try? await URLSession.shared.data(for: request), (response as? HTTPURLResponse)?.statusCode == 200,
            let settings = try? JSONDecoder().decode(Settings.self, from: data)
        else { return }
        takesApple = settings.external["apple"] == true
        UserDefaults.standard.set(takesApple, forKey: "takes-apple")
    }

    @discardableResult
    func loadConfig(fresh: Bool = false) async throws -> SiteConfig {
        if let config, !fresh { return config }
        do {
            var request = URLRequest(url: Site.page("/api/app/config"), cachePolicy: .reloadIgnoringLocalCacheData)
            request.timeoutInterval = 15
            let (data, response) = try await URLSession.shared.data(for: request)
            guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
            let latest = try JSONDecoder().decode(SiteConfig.self, from: data)
            UserDefaults.standard.set(data, forKey: "site-config")
            config = latest
            return latest
        } catch {
            guard
                let saved = UserDefaults.standard.data(forKey: "site-config"),
                let earlier = try? JSONDecoder().decode(SiteConfig.self, from: saved)
            else { throw error }
            config = earlier
            return earlier
        }
    }

    func signIn(email: String, password: String) async throws {
        let data = try await requestTokens("password", ["email": email, "password": password])
        guard let tokens = Tokens(data) else { throw Problem.message("Neptino didn't answer as expected. Try again in a moment.") }
        await keep(tokens)
        enter(tokens)
    }

    /// Makes an account, with the same details as the site's own page. False when the address has to be confirmed first.
    func signUp(_ details: NewAccount, joining course: String?) async throws -> Bool {
        guard let terms = try await loadConfig().termsVersion, let role = course == nil ? details.role : .student else {
            throw Problem.message("Your account couldn't be created. Try again in a moment.")
        }
        let (first, last) = (details.firstName.trimmed, details.lastName.trimmed)
        let studio = role == .teacher ? [first, last].filter { !$0.isEmpty }.joined(separator: " ") + " Studio" : nil
        let about: [String: Any?] = [
            "first_name": first, "last_name": last,
            "signup_intent": course != nil ? "join_course" : role == .teacher ? "create_courses" : "learn_independently",
            "user_role": role.rawValue,
            "institution_name": studio, "institution_type": role == .teacher ? "independent" : nil,
            "invite_token": nil, "terms_version": terms,
        ]
        let data = try await ask(
            "signup", ["email": details.email.trimmed, "password": details.password, "data": about.mapValues { $0 ?? NSNull() }],
            comingBackTo: (course.map { "/join/\($0)?source=app" } ?? "/").escaped,
            otherwise: "Your account couldn't be created. Try again in a moment."
        )
        guard let tokens = Tokens(data) else { return false }
        await keep(tokens)
        enter(tokens)
        return true
    }

    /// With what Apple says about someone. Apple gives their name only the first time, so it is kept until they have finished.
    func signIn(appleToken: String, nonce: String, name: PersonNameComponents?) async throws {
        let data = try await requestTokens("id_token", ["provider": "apple", "id_token": appleToken, "nonce": nonce])
        guard let tokens = Tokens(data) else { throw Problem.message("Neptino didn't answer as expected. Try again in a moment.") }
        if tokens.isUnfinished, name?.givenName != nil || name?.familyName != nil {
            UserDefaults.standard.set([tokens.userId, name?.givenName ?? "", name?.familyName ?? ""], forKey: Self.appleName)
        }
        await keep(tokens)
        enter(tokens)
    }

    private static let appleName = "apple-name"

    /// The name Apple gave for the person who is finishing their account.
    func nameFromApple() async -> (first: String, last: String)? {
        guard
            let kept = UserDefaults.standard.stringArray(forKey: Self.appleName), kept.count == 3,
            let tokens = await stored(), tokens.userId == kept[0]
        else { return nil }
        return (kept[1], kept[2])
    }

    /// Finishes the account of someone who came in with Apple.
    func finishSignUp(_ details: NewAccount) async throws {
        guard let terms = try await loadConfig().termsVersion else { throw Problem.message("Your account couldn't be finished. Try again in a moment.") }
        try await callAccount("finish_sign_up", [
            "p_first_name": details.firstName.trimmed, "p_last_name": details.lastName.trimmed,
            "p_teaches": details.role == .teacher, "p_terms_version": terms,
        ])
        UserDefaults.standard.removeObject(forKey: Self.appleName)
        // What is kept about them still says unfinished.
        guard let old = await stored() else { throw Problem.signedOut }
        if let tokens = await renewed(old) { state = .signedIn(userId: tokens.userId) }
    }

    /// Someone too young keeps no account.
    func removeUnfinished() async throws {
        try await callAccount("delete_my_account", [:])
        UserDefaults.standard.removeObject(forKey: Self.appleName)
        await signOut()
    }

    private func callAccount(_ function: String, _ body: [String: Any]) async throws {
        let config = try await loadConfig()
        var request = URLRequest(url: config.supabaseUrl.appending(path: "rest/v1/rpc/\(function)"))
        request.httpMethod = "POST"
        request.timeoutInterval = 20
        request.setValue(config.supabaseKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(try await token())", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (_, response) = try await URLSession.shared.data(for: request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard status < 500 else { throw URLError(.badServerResponse) }
        guard 200..<300 ~= status else { throw Problem.message("Your account couldn't be finished. Try again in a moment.") }
    }

    /// Sends the link for a new password.
    func sendReset(to email: String) async throws {
        _ = try await ask("recover", ["email": email.trimmed], comingBackTo: "/reset-password", otherwise: "The link couldn't be sent. Try again in a moment.")
    }

    /// After someone signed in or up on one of the site's own pages.
    func adoptFromPages() async -> Bool {
        guard let tokens = await fromCookies() else { return false }
        Keychain.save(tokens.raw)
        enter(tokens)
        return true
    }

    func signOut() async {
        if let config, let tokens = await stored() {
            var request = URLRequest(url: config.supabaseUrl.appending(path: "auth/v1/logout").appending(queryItems: [.init(name: "scope", value: "local")]))
            request.httpMethod = "POST"
            request.timeoutInterval = 5
            request.setValue(config.supabaseKey, forHTTPHeaderField: "apikey")
            request.setValue("Bearer \(tokens.access)", forHTTPHeaderField: "Authorization")
            _ = try? await URLSession.shared.data(for: request)
        }
        await forget()
    }

    /// Takes everything of this person off the device, saved lessons included.
    private func forget() async {
        Keychain.clear()
        await WKWebsiteDataStore.default().removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast)
        state = .signedOut
    }

    // MARK: Tokens

    /// An access token that is good for at least the next minute.
    func token() async throws -> String {
        guard let tokens = await stored() else { await forget(); throw Problem.signedOut }
        if tokens.expires > .now.addingTimeInterval(60) { return tokens.access }
        if let renewal { return try await renewal.value.access }
        let task = Task { try await renew(tokens) }
        renewal = task
        defer { renewal = nil }
        return try await task.value.access
    }

    private func renew(_ old: Tokens) async throws -> Tokens {
        do {
            let data = try await requestTokens("refresh_token", ["refresh_token": old.refresh])
            guard let tokens = Tokens(data) else { throw URLError(.badServerResponse) }
            await keep(tokens)
            return tokens
        } catch Problem.message {
            // Refused. A page may have renewed the session a moment earlier.
            if let latest = await fromCookies(), latest.refresh != old.refresh, latest.expires > .now { return latest }
            await forget()
            throw Problem.signedOut
        }
    }

    private func requestTokens(_ grant: String, _ body: [String: String]) async throws -> Data {
        try await ask("token", body, query: [.init(name: "grant_type", value: grant)], otherwise: "You couldn't be signed in. Try again in a moment.")
    }

    /// A question to Supabase about someone's account.
    private func ask(_ what: String, _ body: [String: Any], query: [URLQueryItem] = [], comingBackTo next: String? = nil, otherwise: String) async throws -> Data {
        let config = try await loadConfig()
        var address = URLComponents(url: config.supabaseUrl.appending(path: "auth/v1/\(what)").appending(queryItems: query), resolvingAgainstBaseURL: false)!
        if let next {
            // Exactly the addresses the site's own pages use, because Supabase only sends people to addresses it knows.
            address.percentEncodedQuery = "redirect_to=" + (Site.page("/auth/callback").absoluteString + "?next=" + next).escaped
        }
        var request = URLRequest(url: address.url!)
        request.httpMethod = "POST"
        request.timeoutInterval = 20
        request.setValue(config.supabaseKey, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, response) = try await URLSession.shared.data(for: request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if status == 200 { return data }
        let code = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["error_code"] as? String
        switch (status, code) {
        case (_, "invalid_credentials"): throw Problem.message("That email and password don't match. Check them and try again.")
        case (_, "email_not_confirmed"): throw Problem.message("Open the link we emailed you to confirm your address, then log in.")
        case (_, "user_already_exists"), (_, "email_exists"): throw Problem.message("There is already an account with this email address. Log in instead.")
        case (_, "email_address_invalid"), (_, "validation_failed"): throw Problem.message("Check the email address. It doesn't look right.")
        case (_, "email_address_not_authorized"): throw Problem.message("Neptino can't send email to this address yet. Try again later.")
        case (_, "weak_password"): throw Problem.message("Choose a password that is harder to guess.")
        case (_, "over_email_send_rate_limit"): throw Problem.message("Neptino has sent as many emails as it can for now. Try again in an hour.")
        case (_, "signup_disabled"): throw Problem.message("New accounts can't be created right now.")
        case (429, _) where what != "token": throw Problem.message("Too many attempts. Wait a few minutes and try again.")
        case (429, _), (500..., _): throw URLError(.badServerResponse)
        default: throw Problem.message(otherwise)
        }
    }

    // MARK: Where the session is kept

    /// Whichever copy is newer: a page may have renewed the session since the app last did.
    private func stored() async -> Tokens? {
        let copies = [await fromCookies(), Keychain.read().flatMap(Tokens.init)].compactMap { $0 }
        guard let newest = copies.max(by: { $0.expires < $1.expires }) else { return nil }
        if copies.count == 1 || copies[0].refresh != copies[1].refresh { await keep(newest) }
        return newest
    }

    private func keep(_ tokens: Tokens) async {
        Keychain.save(tokens.raw)
        guard let name = cookieName() else { return }
        let value = "base64-" + tokens.raw.base64URL
        let size = 3180
        let pieces = stride(from: 0, to: value.count, by: size).map { start in
            String(value.dropFirst(start).prefix(size))
        }
        let names = pieces.count == 1 ? [name] : pieces.indices.map { "\(name).\($0)" }
        for old in await cookies.allCookies() where isOurs(old, name) && !names.contains(old.name) { await cookies.deleteCookie(old) }
        for (name, piece) in zip(names, pieces) {
            var properties: [HTTPCookiePropertyKey: Any] = [
                .name: name, .value: piece, .domain: Site.root.host!, .path: "/",
                .expires: Date.now.addingTimeInterval(400 * 24 * 3600), .sameSitePolicy: HTTPCookieStringPolicy.sameSiteLax,
            ]
            if Site.root.scheme == "https" { properties[.secure] = "TRUE" }
            if let cookie = HTTPCookie(properties: properties) { await cookies.setCookie(cookie) }
        }
    }

    private func fromCookies() async -> Tokens? {
        guard let name = cookieName() else { return nil }
        let ours = await cookies.allCookies().filter { isOurs($0, name) }
        let value = ours.first { $0.name == name }?.value
            ?? ours.sorted { piece($0) < piece($1) }.map(\.value).joined()
        guard value.hasPrefix("base64-"), let raw = Data(base64URL: String(value.dropFirst(7))) else { return nil }
        return Tokens(raw)
    }

    private func piece(_ cookie: HTTPCookie) -> Int { cookie.name.split(separator: ".").last.flatMap { Int($0) } ?? 0 }

    private func isOurs(_ cookie: HTTPCookie, _ name: String) -> Bool {
        guard cookie.domain.trimmingPrefix(".") == Site.root.host! else { return false }
        return cookie.name == name || (cookie.name.hasPrefix(name + ".") && Int(cookie.name.dropFirst(name.count + 1)) != nil)
    }

    /// The name supabase-js gives its cookie: the first part of the project's address.
    private func cookieName() -> String? {
        let known = config ?? UserDefaults.standard.data(forKey: "site-config").flatMap { try? JSONDecoder().decode(SiteConfig.self, from: $0) }
        return known?.supabaseUrl.host?.split(separator: ".").first.map { "sb-\($0)-auth-token" }
    }
}

/// What someone fills in to make an account. Their date of birth is not in it: the app only looks at it, and it goes nowhere.
@MainActor @Observable
final class NewAccount {
    enum Role: String { case student, teacher }

    var role: Role?
    var firstName = ""
    var lastName = ""
    var email = ""
    var password = ""
}

extension String {
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
    /// As `encodeURIComponent` does it.
    fileprivate var escaped: String { addingPercentEncoding(withAllowedCharacters: .init(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.!~*'()"))! }
}

private enum Keychain {
    private static let query: [CFString: Any] = [
        kSecClass: kSecClassGenericPassword, kSecAttrService: "com.particlesofmind.neptino.session", kSecAttrAccount: "session",
    ]

    static func save(_ data: Data) {
        // Readable while the phone is locked, so a check in the background works, but never on another device.
        let values: [CFString: Any] = [kSecValueData: data, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        if SecItemUpdate(query as CFDictionary, values as CFDictionary) == errSecItemNotFound {
            SecItemAdd(query.merging(values) { $1 } as CFDictionary, nil)
        }
    }

    static func read() -> Data? {
        var found: CFTypeRef?
        let status = SecItemCopyMatching(query.merging([kSecReturnData: true]) { $1 } as CFDictionary, &found)
        return status == errSecSuccess ? found as? Data : nil
    }

    static func clear() { SecItemDelete(query as CFDictionary) }
}

private extension Data {
    var base64URL: String {
        base64EncodedString().replacing("+", with: "-").replacing("/", with: "_").replacing("=", with: "")
    }

    init?(base64URL text: String) {
        let plain = text.replacing("-", with: "+").replacing("_", with: "/")
        self.init(base64Encoded: plain + String(repeating: "=", count: (4 - plain.count % 4) % 4))
    }
}
