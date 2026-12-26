import Foundation

struct SiteConfig: Codable {
    let supabaseUrl: URL
    let supabaseKey: String
    /// People then sign in on the site's own page, which shows the check.
    let botCheck: Bool
    /// What someone agrees to and how old they must be. Without these two, accounts are made on the site's own page.
    let termsVersion: String?
    let minimumAge: Int?
}

struct Person: Codable {
    var firstName: String?
    var lastName: String?
    var email: String?
    var role: String?

    var name: String { [firstName, lastName].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " ") }
}

struct Membership: Codable { let institutionId: String?; let role: String }

// MARK: - Learning

struct CourseSummary: Codable, Identifiable, Hashable {
    let id: String
    let courseName: String
    let courseDescription: String?
    let teacherName: String?
    let isOpen: Bool
    let isPending: Bool
    let lessonCount: Int
    let handedInCount: Int
    let feedbackCount: Int
}

struct CourseOutline: Codable {
    let id: String
    let name: String
    let description: String
    let teacherName: String
    let isPreview: Bool
    let next: Int?
    let lessons: [Lesson]
    let comments: [TeacherComment]
    let pictures: [String]
    /// Entries of the Atlas library that the lessons name. Older outlines have none.
    var reading: [FurtherReading]? = nil

    var nextLesson: Lesson? { lessons.first { $0.order == next } }
    var openLessons: [Lesson] { lessons.filter { !$0.parts.isEmpty } }
    var tasks: Int { lessons.reduce(0) { $0 + $1.tasks } }
    var handedIn: Int { lessons.reduce(0) { $0 + $1.handedIn } }

    var modules: [Module] {
        lessons.reduce(into: []) { modules, lesson in
            if modules.last?.name == lesson.module { modules[modules.count - 1].lessons.append(lesson) }
            else { modules.append(Module(id: modules.count, name: lesson.module, lessons: [lesson])) }
        }
    }

    struct Module: Identifiable { let id: Int; let name: String; var lessons: [Lesson] }
}

struct Lesson: Codable, Identifiable, Hashable {
    let order: Int
    let title: String
    let module: String
    let colour: String
    let cover: String?
    let tasks: Int
    let handedIn: Int
    let isDone: Bool
    let started: Bool
    let parts: [LessonPart]

    var id: Int { order }

    /// Where to go on: the first part with something left to hand in.
    var nextPart: Int { isDone ? 0 : parts.firstIndex { $0.tasks > $0.handedIn } ?? 0 }

    var progress: String {
        if parts.isEmpty { return "Nothing here yet" }
        if isDone { return "Done" }
        if tasks == 0 { return "To read" }
        let count = tasks == 1 ? "1 task" : "\(tasks) tasks"
        return handedIn > 0 ? "\(handedIn) of \(count) handed in" : count
    }
}

struct LessonPart: Codable, Hashable {
    let title: String
    let block: String
    let tasks: Int
    let handedIn: Int
    /// The text of its cards, for the search. Missing in what an open page says about itself.
    var words: String?

    var isDone: Bool { tasks > 0 && handedIn >= tasks }
}

/// Further reading: what the course names, kept in its own place after the lessons. Nothing is picked for the student.
struct FurtherReading: Codable, Identifiable, Hashable {
    let id: String
    let title: String
    let kind: String
    let era: String
    let summary: String
    /// The lessons that name it, first one first.
    let lessons: [Int]
}

/// A card as Atlas may see it. The site decides what is in it, for example no answer while a task with a key is open again.
struct CardFocus: Codable, Hashable {
    let title: String
    let text: String
    let isTask: Bool
    let isClosed: Bool
    let answer: String
    let answerWithheld: Bool
    let handedIn: Bool
    let result: String
}

struct TeacherComment: Codable, Identifiable, Hashable {
    let id: String
    let lesson: Int
    let part: Int
    let task: String
    let answer: String
    let comment: String
    let at: String?
    let givenBack: Bool
    /// Missing in courses that were kept on the iPhone by an earlier version.
    let card: CardFocus?

    /// Changes when the teacher writes again, so a new comment on the same task counts as new.
    var stamp: String { "\(id) \(at ?? "")" }
}

struct JoinCourse: Codable {
    let id: String
    let courseName: String
    let courseDescription: String?
    let isTeacher: Bool
}

// MARK: - Teaching

/// A program of a school: courses in an order, with a credential at the end. Made and changed on the site's page.
struct Program: Codable, Identifiable, Hashable {
    let id: String
    let name: String
    let description: String?
    let durationLabel: String?
    let programCourses: [ProgramCourse]?

    var courseCount: Int { programCourses?.count ?? 0 }

    struct ProgramCourse: Codable, Hashable { let courseId: String }
}

struct TaughtCourse: Codable, Identifiable, Hashable {
    let id: String
    let courseName: String?
    let courseSubtitle: String?
    let courseDescription: String?
    let courseImage: String?
    let visibilitySettings: Visibility?

    struct Visibility: Codable, Hashable { let visible: Bool?; let enrollment: Bool? }

    var name: String { courseName.flatMap { $0.isEmpty ? nil : $0 } ?? "Untitled course" }
    var isOpen: Bool { visibilitySettings?.visible == true }
    var takesStudents: Bool { isOpen && visibilitySettings?.enrollment == true }
}

struct ClassReview: Codable {
    let students: [ClassStudent]
    let pending: [PendingStudent]
    let tasks: Int
    let work: [HandedInWork]

    var waiting: Int { work.filter(\.needsReview).count }
}

struct ClassStudent: Codable, Identifiable, Hashable { let id: String; let name: String; let handedIn: Int; let waiting: Int }
struct PendingStudent: Codable, Identifiable, Hashable { let id: String; let name: String; let email: String }

struct HandedInWork: Codable, Identifiable, Hashable {
    let id: String
    let student: String
    let lesson: String
    let task: String
    let prompt: String
    let kind: String
    let answer: String
    let recording: String?
    let correct: Int?
    let total: Int?
    let handedInAt: String?
    let comment: String
    let needsReview: Bool

    var stamp: String { "\(id) \(handedInAt ?? "")" }
}

// MARK: - Dates

enum When {
    /// "2 hours ago", from the database's own way of writing a time.
    static func ago(_ text: String?) -> String? {
        guard let text else { return nil }
        let parser = ISO8601DateFormatter()
        parser.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let plain = ISO8601DateFormatter()
        guard let date = parser.date(from: text) ?? plain.date(from: text) else { return nil }
        return min(date, .now).formatted(.relative(presentation: .named))
    }
}
