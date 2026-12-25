import BackgroundTasks
import Foundation
import Observation
import UserNotifications

/// Tells students about new comments and teachers about new work. iOS lets the app look for news
/// from time to time, more often for people who use it often, so an alert can come some time later.
@MainActor @Observable
final class Alerts {
    static let task = "com.particlesofmind.neptino.refresh"

    private(set) var isOn = false
    /// Turned off in the iPhone's Settings, where only the person can turn it on again.
    private(set) var isRefused = false
    @ObservationIgnored private let shelf: Shelf

    init(shelf: Shelf) { self.shelf = shelf }

    func check() async {
        let status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
        isOn = status == .authorized && wanted
        isRefused = status == .denied
    }

    func turn(on: Bool) async {
        if on { _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) }
        write([on ? "on" : "off"], "alerts")
        await check()
        if isOn { Self.schedule() }
    }

    private var wanted: Bool { shelf.read("alerts", as: [String].self)?.first == "on" }

    static func schedule() {
        let request = BGAppRefreshTaskRequest(identifier: task)
        request.earliestBeginDate = .now.addingTimeInterval(30 * 60)
        try? BGTaskScheduler.shared.submit(request)
    }

    // MARK: News

    /// What the person has now been shown in the app needs no alert any more.
    func remember(library: Library, classroom: Classroom) {
        write(news(library, classroom).map(\.id), "known-news")
    }

    /// Runs in the background, after both have been refreshed.
    func announce(library: Library, classroom: Classroom) async {
        await check()
        let all = news(library, classroom)
        // Without an earlier list everything would look new.
        guard let known = shelf.read("known-news", as: [String].self) else { return remember(library: library, classroom: classroom) }
        let fresh = all.filter { !known.contains($0.id) }
        remember(library: library, classroom: classroom)
        guard isOn, !fresh.isEmpty else { return }
        for item in fresh.count > 3 ? [Self.summary(fresh)] : fresh {
            let content = UNMutableNotificationContent()
            content.title = item.title
            content.body = item.body
            content.sound = .default
            content.badge = (library.unseen + classroom.waiting) as NSNumber
            content.userInfo = ["tab": item.tab]
            try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: item.id, content: content, trigger: nil))
        }
    }

    private struct News { let id, title, body, tab: String }

    private func news(_ library: Library, _ classroom: Classroom) -> [News] {
        library.comments.map { item in
            News(id: "comment \(item.id)", title: item.comment.givenBack ? "Your teacher gave work back to you" : "New comment from your teacher",
                 body: "\(item.comment.task), in \(item.lesson)", tab: "feedback")
        } + classroom.work.filter(\.work.needsReview).map { item in
            News(id: "work \(item.work.stamp)", title: "\(item.work.student) handed in work", body: "\(item.work.task), in \(item.course.name)", tab: "review")
        } + classroom.courses.flatMap { course in
            (classroom.classes[course.id]?.pending ?? []).map { student in
                News(id: "join \(course.id) \(student.id)", title: "\(student.name) wants to join", body: course.name, tab: "review")
            }
        }
    }

    private static func summary(_ news: [News]) -> News {
        let isWork = news.contains { $0.tab == "review" }
        return News(id: "summary \(Date.now.timeIntervalSince1970)", title: isWork ? "\(news.count) things from your students" : "\(news.count) new comments from your teacher",
                    body: "Open Neptino to see them.", tab: isWork ? "review" : "feedback")
    }

    private func write(_ list: [String], _ name: String) {
        if let data = try? JSONEncoder().encode(list) { shelf.write(data, name) }
    }
}
