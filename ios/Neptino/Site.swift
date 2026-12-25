import Foundation

/// The Neptino site the app shows. The address comes from NEPTINO_URL in the build settings.
enum Site {
    static let root: URL = {
        guard
            let text = Bundle.main.object(forInfoDictionaryKey: "NeptinoURL") as? String,
            let url = URL(string: text), url.scheme == "https", url.host != nil
        else { fatalError("NeptinoURL in Info.plist must be an https address") }
        return url
    }()

    /// The site sends students from here to their own area, and anyone signed out to the sign-in page.
    static let start = root.appendingPathComponent("teacher")

    static func owns(_ url: URL) -> Bool {
        url.scheme == "https" && url.host?.lowercased() == root.host?.lowercased()
    }
}
