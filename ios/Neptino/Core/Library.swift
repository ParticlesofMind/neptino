import Foundation
import Observation

/// The courses someone learns in, with their lessons, progress and their teachers' comments.
@MainActor @Observable
final class Library {
    private(set) var courses: [CourseSummary]
    private(set) var outlines: [String: CourseOutline] = [:]
    /// False until the first answer, from the network or from the shelf.
    private(set) var hasLoaded: Bool
    private(set) var problem: Problem?
    private(set) var seenComments: Set<String>
    /// The course opened last leads the Learn tab.
    private(set) var latestCourse: String?

    @ObservationIgnored private let api: API
    @ObservationIgnored private let shelf: Shelf

    init(api: API, shelf: Shelf) {
        (self.api, self.shelf) = (api, shelf)
        let saved = shelf.read("courses", as: [CourseSummary].self)
        courses = saved ?? []
        hasLoaded = saved != nil
        seenComments = Set(shelf.read("seen-comments", as: [String].self) ?? [])
        latestCourse = shelf.read("latest-course", as: [String].self)?.first
        for course in courses { outlines[course.id] = shelf.read("outline-\(course.id)", as: CourseOutline.self) }
    }

    struct Comment: Identifiable, Hashable {
        let course: CourseSummary
        let lesson: String
        let comment: TeacherComment
        var id: String { "\(course.id) \(comment.stamp)" }
    }

    var open: [CourseSummary] { courses.filter(\.isOpen) }
    var comments: [Comment] {
        open.flatMap { course in
            (outlines[course.id]?.comments ?? []).map { comment in
                Comment(course: course, lesson: outlines[course.id]?.lessons.first { $0.order == comment.lesson }?.title ?? "", comment: comment)
            }
        }.sorted { ($0.comment.at ?? "") > ($1.comment.at ?? "") }
    }
    var unseen: Int { comments.filter { !seenComments.contains($0.id) }.count }
    func isNew(_ comment: Comment) -> Bool { !seenComments.contains(comment.id) }

    /// What to go on with: the course opened last, or the newest one that has a lesson.
    var next: (course: CourseSummary, lesson: Lesson)? {
        let ordered = open.filter { $0.id == latestCourse } + open.filter { $0.id != latestCourse }
        for course in ordered { if let lesson = outlines[course.id]?.nextLesson { return (course, lesson) } }
        return nil
    }

    func refresh() async {
        do {
            let data = try await api.studentCourses()
            courses = try API.decoder.decode([CourseSummary].self, from: data)
            shelf.write(data, "courses")
            await withTaskGroup(of: Void.self) { group in
                for course in open { group.addTask { try? await self.loadOutline(course.id) } }
            }
            problem = nil
        } catch {
            problem = Problem(error)
        }
        hasLoaded = true
    }

    func loadOutline(_ course: String) async throws {
        let data = try await api.outline(course)
        outlines[course] = try API.decoder.decode(CourseOutline.self, from: data)
        shelf.write(data, "outline-\(course)")
    }

    func opened(_ course: String) {
        latestCourse = course
        save([course], "latest-course")
    }

    func markSeen(_ comments: [Comment]) {
        seenComments.formUnion(comments.map(\.id))
        save(Array(seenComments), "seen-comments")
    }

    private func save(_ list: [String], _ name: String) {
        if let data = try? JSONEncoder().encode(list) { shelf.write(data, name) }
    }
}
