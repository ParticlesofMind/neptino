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
    enum State { case starting, signedOut, signedIn(userId: String) }

    private(set) var state = State.starting
    private(set) var config: SiteConfig?
    @ObservationIgnored private var renewal: Task<Tokens, Error>?
    private let cookies = WKWebsiteDataStore.default().httpCookieStore

    struct Tokens {
        /// The whole answer from Supabase, because the site expects every field of it.
        let raw: Data
        let access: String
        let refresh: String
        let expires: Date
        let userId: String

        init?(_ raw: Data) {
            guard
                let json = try? JSONSerialization.jsonObject(with: raw) as? [String: Any],
                let access = json["access_token"] as? String, let refresh = json["refresh_token"] as? String,
                let userId = (json["user"] as? [String: Any])?["id"] as? String
            else { return nil }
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
            state = .signedIn(userId: tokens.userId)
        } else {
            state = .signedOut
        }
        _ = try? await loadConfig(fresh: true)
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
        state = .signedIn(userId: tokens.userId)
    }

    /// After someone signed in or up on one of the site's own pages.
    func adoptFromPages() async -> Bool {
        guard let tokens = await fromCookies() else { return false }
        Keychain.save(tokens.raw)
        state = .signedIn(userId: tokens.userId)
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
        let config = try await loadConfig()
        var request = URLRequest(url: config.supabaseUrl.appending(path: "auth/v1/token").appending(queryItems: [.init(name: "grant_type", value: grant)]))
        request.httpMethod = "POST"
        request.timeoutInterval = 20
        request.setValue(config.supabaseKey, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(body)
        let (data, response) = try await URLSession.shared.data(for: request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if status == 200 { return data }
        let code = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["error_code"] as? String
        switch (status, code) {
        case (_, "invalid_credentials"): throw Problem.message("That email and password don't match. Check them and try again.")
        case (_, "email_not_confirmed"): throw Problem.message("Open the link we emailed you to confirm your address, then sign in.")
        case (429, _), (500..., _): throw URLError(.badServerResponse)
        default: throw Problem.message("You couldn't be signed in. Try again in a moment.")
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
