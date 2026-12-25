import Foundation
import Observation

/// The people, works, places and ideas a teacher can look things up in.
@MainActor @Observable
final class Atlas {
    private(set) var entries: [AtlasEntry]
    /// Free pictures from Wikipedia, by the entry's id.
    private(set) var pictures: [String: String]
    private(set) var hasLoaded: Bool
    private(set) var problem: Problem?

    @ObservationIgnored private let api: API
    @ObservationIgnored private let shelf: Shelf

    init(api: API, shelf: Shelf) {
        (self.api, self.shelf) = (api, shelf)
        let saved = shelf.read("atlas", as: [AtlasEntry].self)
        entries = Self.merged(saved ?? [])
        pictures = shelf.read("atlas-pictures", as: [AtlasPicture].self).map(Self.byEntry) ?? [:]
        hasLoaded = saved != nil
    }

    func refresh() async {
        do {
            let data = try await api.atlas()
            entries = Self.merged(try API.decoder.decode([AtlasEntry].self, from: data))
            shelf.write(data, "atlas")
            problem = nil
        } catch {
            problem = Problem(error)
        }
        hasLoaded = true
        await findPictures()
    }

    func entry(titled title: String) -> AtlasEntry? { entries.first { $0.key == title.lowercased() } }

    /// Every entry a line leads to: those this one names, in its words, and then those that name it.
    func neighbours(of entry: AtlasEntry) -> [(relationship: String?, entry: AtlasEntry)] {
        var known: Set = [entry.id]
        let named = entry.connections.compactMap { link in self.entry(titled: link.title).map { (relationship: link.relationship, entry: $0) } }
        let naming = entries.filter { other in other.connections.contains { $0.title.lowercased() == entry.key } }.map { (relationship: String?.none, entry: $0) }
        return (named + naming).filter { known.insert($0.entry.id).inserted }
    }

    private func findPictures() async {
        let missing = entries.filter { pictures[$0.id] == nil }
        guard !missing.isEmpty, let found = try? await Wikipedia.pictures(for: missing), !found.isEmpty else { return }
        pictures.merge(Self.byEntry(found)) { $1 }
        let all = pictures.map { AtlasPicture(entry: $0.key, address: $0.value) }
        if let data = try? JSONEncoder().encode(all) { shelf.write(data, "atlas-pictures") }
    }

    private static func byEntry(_ pictures: [AtlasPicture]) -> [String: String] {
        Dictionary(pictures.map { ($0.entry, $0.address) }) { $1 }
    }

    /// Some subjects are in the Atlas twice. They show once, with the longer text and everything linked to either.
    private static func merged(_ rows: [AtlasEntry]) -> [AtlasEntry] {
        Dictionary(grouping: rows, by: \.key).values.compactMap { same in
            guard var best = same.max(by: { ($0.summary?.count ?? 0) < ($1.summary?.count ?? 0) }) else { return nil }
            best.media = same.flatMap(\.media)
            return best
        }
        .sorted { $0.title.localizedStandardCompare($1.title) == .orderedAscending }
    }
}

struct AtlasPicture: Codable { let entry: String; let address: String }

struct AtlasEntry: Decodable, Identifiable, Hashable {
    let id: String
    let title: String
    let knowledgeType: String
    let domain: String?
    let eraLabel: String?
    let summary: String?
    let tags: [String]
    let article: String
    let connections: [Connection]
    var media: [AtlasMedia]

    /// When it was, with BCE below zero. Nil when the entry only names an age.
    let year: Int?
    /// Entries that were brought in together for one subject.
    let pack: String?

    struct Connection: Decodable, Hashable { let title: String; let relationship: String? }

    var key: String { title.lowercased() }
    var kind: Kind { Kind(rawValue: knowledgeType) ?? .instance }

    enum Kind: String, CaseIterable {
        case person = "Person", work = "Work", place = "Environment", concept = "Concept", event = "Time", instance = "Instance"
        case institution = "Institution", movement = "Movement", technology = "Technology", process = "Process"

        var name: String {
            switch self {
            case .place: "Place"
            case .concept: "Idea"
            case .event: "Event"
            case .instance: "Topic"
            default: rawValue
            }
        }
        var several: String {
            switch self {
            case .person: "People"
            case .technology: "Technologies"
            case .process: "Processes"
            default: name + "s"
            }
        }
        var symbol: String {
            switch self {
            case .person: "person.fill"
            case .work: "book.closed.fill"
            case .place: "mappin.and.ellipse"
            case .concept: "lightbulb.fill"
            case .event: "calendar"
            case .instance: "globe"
            case .institution: "building.columns.fill"
            case .movement: "wind"
            case .technology: "gearshape.2.fill"
            case .process: "arrow.triangle.2.circlepath"
            }
        }
    }

    private enum Key: String, CodingKey {
        case id, title, knowledgeType, domain, eraLabel, summary, tags, metadata, encyclopediaMedia
    }
    private struct Details: Decodable {
        let wikipediaTitle: String?, atlasPack: String?
        let startYear: Year?, birthYear: Year?, foundedYear: Year?, publicationYear: Year?, inventionYear: Year?, originYear: Year?, yearPublished: Year?, year: Year?, founded: Year?
        var first: Int? { [startYear, birthYear, foundedYear, publicationYear, inventionYear, originYear, yearPublished, year, founded].lazy.compactMap { $0?.value }.first }
    }
    /// Years are written as a number in some entries and in words in others.
    private struct Year: Decodable {
        let value: Int?
        init(from decoder: Decoder) throws {
            let box = try decoder.singleValueContainer()
            if let number = try? box.decode(Int.self) { value = number } else { value = (try? box.decode(String.self)).flatMap(AtlasEntry.year) }
        }
    }

    /// The first year in "1564-1616", "c. 283 BCE", "15th century" or "Early modern".
    static func year(in words: String) -> Int? {
        let text = words.lowercased()
        if let match = text.firstMatch(of: /(\d{1,2})(?:st|nd|rd|th)(?:[^0-9]*?(\d{1,2})(?:st|nd|rd|th))?[^0-9]*?century(\s*bce?)?/), let century = Int(match.1) {
            return match.3 == nil ? century * 100 - 50 : 50 - century * 100
        }
        if let match = text.firstMatch(of: /(\d{3,4})/), let year = Int(match.1) {
            return text[match.range.upperBound...].contains("bc") && !text.contains("present") ? -year : year
        }
        return text.hasPrefix("early modern") ? 1600 : text.hasPrefix("modern") ? 1930 : nil
    }
    private struct Links: Decodable { let connections: [Connection]? }

    init(from decoder: Decoder) throws {
        let row = try decoder.container(keyedBy: Key.self)
        id = try row.decode(String.self, forKey: .id)
        title = try row.decode(String.self, forKey: .title)
        knowledgeType = try row.decode(String.self, forKey: .knowledgeType)
        domain = try row.decodeIfPresent(String.self, forKey: .domain)
        eraLabel = try row.decodeIfPresent(String.self, forKey: .eraLabel)
        summary = try row.decodeIfPresent(String.self, forKey: .summary)
        tags = try row.decodeIfPresent([String].self, forKey: .tags) ?? []
        // The details are free-form, so an entry still shows when its own have another shape.
        let details = try? row.decode(Details.self, forKey: .metadata)
        article = details?.wikipediaTitle ?? title
        year = details?.first ?? eraLabel.flatMap(Self.year)
        pack = details?.atlasPack
        connections = (try? row.decode(Links.self, forKey: .metadata))?.connections ?? []
        media = try row.decodeIfPresent([AtlasMedia].self, forKey: .encyclopediaMedia) ?? []
    }
}

struct AtlasMedia: Decodable, Identifiable, Hashable {
    let id: String
    let mediaType: String
    let title: String
    let description: String?
    let url: String?

    /// Where it opens. Entries without a real address yet have none, or one at example.com.
    var link: URL? {
        guard let link = url.flatMap(URL.init(string:)), link.scheme == "https", link.host() != "example.com" else { return nil }
        return link
    }
    var symbol: String {
        switch mediaType {
        case "Audio": "speaker.wave.2.fill"
        case "Video", "Documentary": "play.rectangle.fill"
        case "Image", "Gallery": "photo.fill"
        case "Map": "map.fill"
        default: "text.page.fill"
        }
    }
}

/// Looks up pictures for entries by title. Only the titles are sent.
private enum Wikipedia {
    private struct Answer: Decodable {
        let query: Query?
        struct Query: Decodable { let normalized: [Move]?; let redirects: [Move]?; let pages: [Page]? }
        struct Move: Decodable { let from: String; let to: String }
        struct Page: Decodable { let title: String; let thumbnail: Thumbnail? }
        struct Thumbnail: Decodable { let source: String }
    }

    static func pictures(for entries: [AtlasEntry]) async throws -> [AtlasPicture] {
        var found: [AtlasPicture] = []
        // Fifty titles are the most that one question may hold.
        for start in stride(from: 0, to: entries.count, by: 50) {
            let some = entries[start..<min(start + 50, entries.count)]
            let address = URL(string: "https://en.wikipedia.org/w/api.php")!.appending(queryItems: [
                "action": "query", "format": "json", "formatversion": "2", "redirects": "1", "prop": "pageimages",
                "piprop": "thumbnail", "pithumbsize": "1000", "pilimit": "50", "titles": some.map(\.article).joined(separator: "|"),
            ].map(URLQueryItem.init))
            let (data, _) = try await URLSession.shared.data(from: address)
            guard let query = try JSONDecoder().decode(Answer.self, from: data).query else { continue }
            let moves = Dictionary(((query.normalized ?? []) + (query.redirects ?? [])).map { ($0.from, $0.to) }) { $1 }
            let pages = Dictionary((query.pages ?? []).map { ($0.title, $0.thumbnail?.source) }) { first, _ in first }
            for entry in some {
                var title = entry.article
                for _ in 0..<3 { title = moves[title] ?? title }
                if let picture = pages[title] ?? nil { found.append(AtlasPicture(entry: entry.id, address: picture)) }
            }
        }
        return found
    }
}
