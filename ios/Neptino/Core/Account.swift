import Foundation
import Observation
import UserNotifications

/// Everything that belongs to the person who is signed in. A new one is made for each sign-in.
@MainActor @Observable
final class Account {
    let userId: String
    let api: API
    let library: Library
    let classroom: Classroom
    let atlas: Atlas
    let keeper: Keeper
    let alerts: Alerts
    private(set) var person: Person?
    private(set) var teaches: Bool?
    private(set) var hasSeveralSchools = false
    /// The schools the person belongs to. Programs are theirs.
    private(set) var schools: [String] = []
    /// Runs a school, and so manages its people.
    private(set) var isAdmin = false
    /// Atlas is offered only while an AI answers.
    private(set) var atlasAnswers = false
    /// Set when the first load has no connection and nothing is saved yet.
    private(set) var problem: Problem?

    @ObservationIgnored private let shelf: Shelf

    init(session: Session, userId: String) {
        self.userId = userId
        api = API(session: session)
        shelf = Shelf(userId: userId)
        library = Library(api: api, shelf: shelf)
        classroom = Classroom(api: api, shelf: shelf, userId: userId)
        atlas = Atlas(api: api, shelf: shelf)
        keeper = Keeper(shelf: shelf)
        alerts = Alerts(shelf: shelf)
        person = shelf.read("person", as: Person.self)
        teaches = shelf.read("teaches", as: [Bool].self)?.first
    }

    func load() async {
        problem = nil
        do {
            async let person = api.person(userId)
            async let memberships = api.memberships(userId)
            let (latest, schools) = try await (person, memberships)
            self.person = latest
            self.schools = Array(Set(schools.compactMap(\.institutionId))).sorted()
            hasSeveralSchools = self.schools.count > 1
            let managers: Set = ["admin", "owner"]
            isAdmin = schools.contains { managers.contains($0.role) }
            let staff: Set = ["teacher", "admin", "owner"]
            let teaches = staff.contains(latest?.role ?? "") || schools.contains { staff.contains($0.role) }
            if self.teaches != teaches { self.teaches = teaches }
            save(latest, "person")
            save([teaches], "teaches")
        } catch {
            if teaches == nil { problem = Problem(error) }
        }
        await refresh()
        atlasAnswers = await api.atlasIsConnected()
    }

    func refresh() async {
        guard let teaches else { return }
        if teaches { await classroom.refresh(schools: schools) }
        await library.refresh()
        alerts.remember(library: library, classroom: classroom)
        await keeper.renew(library.outlines)
        try? await UNUserNotificationCenter.current().setBadgeCount(0)
    }

    func rename(first: String, last: String) async throws {
        try await api.rename(userId, first: first, last: last)
        person?.firstName = first
        person?.lastName = last
        save(person, "person")
    }

    private func save(_ value: some Encodable, _ name: String) {
        if let data = try? JSONEncoder().encode(value) { shelf.write(data, name) }
    }
}
