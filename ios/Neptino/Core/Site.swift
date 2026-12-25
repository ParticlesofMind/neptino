import Foundation

/// The Neptino site the app works with. The address comes from NEPTINO_URL in the build settings.
enum Site {
    static let root: URL = {
        guard
            let text = Bundle.main.object(forInfoDictionaryKey: "NeptinoURL") as? String,
            let url = URL(string: text), url.host != nil,
            url.scheme == "https" || url.host == "localhost"
        else { fatalError("NeptinoURL in Info.plist must be an https address, or localhost for testing") }
        return url
    }()

    static func page(_ path: String) -> URL { URL(string: path, relativeTo: root)!.absoluteURL }

    static func owns(_ url: URL) -> Bool {
        url.scheme == root.scheme && url.host?.lowercased() == root.host?.lowercased()
    }

    static func lesson(_ course: String, _ order: Int, part: Int = 0) -> URL {
        page("/student/courses/\(course)/lessons/\(order)?step=\(part + 1)")
    }

    static func joinLink(_ course: String) -> URL { page("/join/\(course)?source=app") }

    /// The course in a class link, wherever the link was copied from.
    static func courseToJoin(in text: String) -> String? {
        guard let match = text.firstMatch(of: /\/join\/([0-9A-Fa-f]{8}(?:-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12})/) else { return nil }
        return match.1.lowercased()
    }

    static var version: String {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
    }
}
