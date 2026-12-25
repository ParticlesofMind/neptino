import Foundation
import Observation
import UIKit
import WebKit

/// Saves whole courses on the device, so their lessons open without a connection.
/// The pages do the saving themselves: see keep-course.ts and app-sw.js in the site.
@MainActor @Observable
final class Keeper {
    enum State: Equatable { case none, saving, kept, failed }

    private var kept: [String: Date]
    private var saving: Set<String> = []
    private var failed: Set<String> = []
    @ObservationIgnored private let shelf: Shelf

    init(shelf: Shelf) {
        self.shelf = shelf
        kept = shelf.read("kept", as: [String: Date].self) ?? [:]
    }

    var courses: [String] { kept.keys.sorted() }

    func state(_ course: String) -> State {
        if saving.contains(course) { return .saving }
        if failed.contains(course) { return .failed }
        return kept[course] == nil ? .none : .kept
    }

    func keep(_ outline: CourseOutline) async {
        guard !saving.contains(outline.id), let first = outline.openLessons.first else { return }
        saving.insert(outline.id)
        failed.remove(outline.id)
        defer { saving.remove(outline.id) }

        let page = WebPage(Site.lesson(outline.id, first.order))
        // A page outside any window is put to sleep, so it stands behind the app while it works.
        guard let window = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.keyWindow }).first else { return }
        page.view.frame = CGRect(x: 0, y: 0, width: 390, height: 700)
        window.insertSubview(page.view, at: 0)
        defer { page.view.removeFromSuperview() }

        let arguments: [String: Any] = ["course": outline.id, "lessons": outline.openLessons.map(\.order), "pictures": outline.pictures]
        let script = """
            while (!window.neptino?.keepCourse) await new Promise((next) => setTimeout(next, 100))
            const { missedPages } = await window.neptino.keepCourse({ courseId: course, lessons, pictures })
            return missedPages
            """
        do {
            try await page.waitUntilReady()
            let missed = try await page.view.callAsyncJavaScript(script, arguments: arguments, contentWorld: .page) as? Int
            guard missed == 0 else { throw Problem.offline }
            kept[outline.id] = .now
            save()
        } catch {
            // An earlier copy still works.
            if kept[outline.id] == nil { failed.insert(outline.id) }
        }
    }

    func remove(_ course: String) async {
        kept[course] = nil
        failed.remove(course)
        save()
        // The courses share one store on the device, which can be emptied once none is left.
        guard kept.isEmpty else { return }
        await WKWebsiteDataStore.default().removeData(ofTypes: [WKWebsiteDataTypeFetchCache], modifiedSince: .distantPast)
    }

    /// Lessons change, so a kept course is saved again once a day.
    func renew(_ outlines: [String: CourseOutline]) async {
        for (course, date) in kept where date < .now.addingTimeInterval(-24 * 3600) {
            if let outline = outlines[course] { await keep(outline) }
        }
    }

    private func save() {
        if let data = try? JSONEncoder().encode(kept) { shelf.write(data, "kept") }
    }
}
