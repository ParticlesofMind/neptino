import Foundation
import Observation

/// The courses someone teaches, their students, and the work waiting for an answer.
@MainActor @Observable
final class Classroom {
    private(set) var courses: [TaughtCourse]
    private(set) var classes: [String: ClassReview] = [:]
    private(set) var programs: [Program] = []
    private(set) var hasLoaded: Bool
    private(set) var problem: Problem?

    @ObservationIgnored private let api: API
    @ObservationIgnored private let shelf: Shelf
    @ObservationIgnored private let userId: String

    init(api: API, shelf: Shelf, userId: String) {
        (self.api, self.shelf, self.userId) = (api, shelf, userId)
        let saved = shelf.read("taught", as: [TaughtCourse].self)
        courses = saved ?? []
        programs = shelf.read("programs", as: [Program].self) ?? []
        hasLoaded = saved != nil
        for course in courses { classes[course.id] = shelf.read("class-\(course.id)", as: ClassReview.self) }
    }

    struct Item: Identifiable, Hashable {
        let course: TaughtCourse
        let work: HandedInWork
        var id: String { work.id }
    }

    var work: [Item] {
        courses.flatMap { course in (classes[course.id]?.work ?? []).map { Item(course: course, work: $0) } }
            .sorted { ($0.work.handedInAt ?? "") > ($1.work.handedInAt ?? "") }
    }
    var waiting: Int { classes.values.reduce(0) { $0 + $1.waiting + $1.pending.count } }

    func refresh(schools: [String] = []) async {
        do {
            async let taught = api.taughtCourses(userId)
            async let programs = schools.isEmpty ? Data("[]".utf8) : api.programs(of: schools)
            let (data, programData) = try await (taught, programs)
            courses = try API.decoder.decode([TaughtCourse].self, from: data)
            shelf.write(data, "taught")
            // Programs belong to a school, so someone teaching on their own has none.
            if let programs = try? API.decoder.decode([Program].self, from: programData) {
                self.programs = programs
                shelf.write(programData, "programs")
            }
            hasLoaded = true
            // A few at a time: each one reads a whole class.
            var waiting = courses.map(\.id)[...]
            await withTaskGroup(of: Void.self) { group in
                for _ in 0..<4 { if let id = waiting.popFirst() { group.addTask { try? await self.loadClass(id) } } }
                while await group.next() != nil {
                    if let id = waiting.popFirst() { group.addTask { try? await self.loadClass(id) } }
                }
            }
            problem = nil
        } catch {
            problem = Problem(error)
        }
        hasLoaded = true
    }

    func loadClass(_ course: String) async throws {
        let data = try await api.classReview(course)
        classes[course] = try API.decoder.decode(ClassReview.self, from: data)
        shelf.write(data, "class-\(course)")
    }

    func review(_ item: Item, comment: String, giveBack: Bool) async throws {
        try await api.review(item.work.id, comment: comment, giveBack: giveBack)
        try? await loadClass(item.course.id)
    }

    func decide(_ course: String, student: String, accept: Bool) async throws {
        try await api.decide(course, students: [student], accept: accept)
        try? await loadClass(course)
    }
}
