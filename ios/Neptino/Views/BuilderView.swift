import SwiftUI

/// The stages of making a course, named as on the site. The app has no page for Preview: there the teacher goes inside.
enum Stage: String, CaseIterable, Identifiable {
    case setup, create, preview, launch

    struct Place: Hashable { let course: String?; let stage: Stage }

    /// What there is to make. Seeing it as a student is a visit, not a page.
    static let toMake: [Stage] = [.setup, .create, .launch]

    var id: Self { self }
    var title: String { switch self { case .setup: "Setup"; case .create: "Canvas"; case .preview: "Preview"; case .launch: "Launch" } }
    var symbol: String { switch self { case .setup: "slider.horizontal.3"; case .create: "rectangle.on.rectangle.angled"; case .preview: "eye"; case .launch: "paperplane" } }
    var purpose: String {
        switch self {
        case .setup: "What the course is and how it runs"
        case .create: "Lessons and their cards"
        case .preview: "The course as a student sees it"
        case .launch: "Open it, and everyone's work"
        }
    }
}

/// The course builder, with the app's own title and a menu of stages.
struct BuilderView: View {
    let place: Stage.Place

    var body: some View {
        PageHost(url: Site.page("/teacher/coursebuilder?view=\(place.stage.rawValue)" + (place.course.map { "&id=\($0)" } ?? ""))) {
            Builder(place: place, page: $0)
        }
    }
}

private struct Builder: View {
    @Environment(Account.self) private var account
    @Environment(\.dismiss) private var dismiss
    let place: Stage.Place
    let page: WebPage

    private var stage: Stage { page.builder.flatMap { Stage(rawValue: $0.stage) } ?? place.stage }

    var body: some View {
        WebPageView(page: page)
            .ignoresSafeArea(edges: .bottom).ignoresSafeArea(.keyboard)
            .overlay { PageCover(page: page) }
            .navigationTitle(stage.title).navigationBarTitleDisplayMode(.inline)
            .toolbarTitleMenu {
                Picker("Stage", selection: Binding { stage } set: { page.setStage($0.rawValue) }) {
                    ForEach(Stage.toMake) { Label($0.title, systemImage: $0.symbol).tag($0) }
                }
            }
            .toolbar {
                if page.hasAtlas {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Atlas") { Task { await page.askAtlas() } }.accessibilityHint("Answers questions about this course")
                    }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    switch page.builder?.save {
                    case .saving: ProgressView().accessibilityLabel("Saving")
                    case .saved: Image(systemName: "checkmark.icloud").foregroundStyle(Color.quiet).accessibilityLabel("Saved")
                    case .failed: Image(systemName: "exclamationmark.icloud.fill").foregroundStyle(Color.wrong).accessibilityLabel("Not saved")
                    default: EmptyView()
                    }
                }
            }
            .toolbar(.hidden, for: .tabBar)
            .onChange(of: page.address) { _, address in
                if let address, Site.owns(address), address.path == "/teacher/courses" { dismiss() }
            }
            .onDisappear {
                Task {
                    await page.finishSaving()
                    await account.classroom.refresh()
                }
            }
    }
}
