import Foundation

/// Copies of what the app last loaded, so every screen opens at once and also without a connection.
/// Each person has their own folder, and signing out deletes them all.
struct Shelf {
    private static let root = URL.applicationSupportDirectory.appending(path: "shelf", directoryHint: .isDirectory)
    private let folder: URL

    init(userId: String) {
        folder = Self.root.appending(path: userId, directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    func read<Value: Decodable>(_ name: String, as type: Value.Type) -> Value? {
        guard let data = try? Data(contentsOf: folder.appending(path: name + ".json")) else { return nil }
        return try? API.decoder.decode(type, from: data)
    }

    func write(_ data: Data, _ name: String) {
        try? data.write(to: folder.appending(path: name + ".json"), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    func remove(_ name: String) { try? FileManager.default.removeItem(at: folder.appending(path: name + ".json")) }

    static func empty() { try? FileManager.default.removeItem(at: root) }
}
