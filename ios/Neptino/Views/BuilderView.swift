import SwiftUI

/// The four stages of making a course, named as on the site.
enum Stage: String, CaseIterable, Identifiable {
    case setup, create, preview, launch

    struct Place: Hashable { let course: String?; let stage: Stage }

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
                    ForEach(Stage.allCases) { Label($0.title, systemImage: $0.symbol).tag($0) }
                }
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    switch page.builder?.save {
                    case .saving: ProgressView().accessibilityLabel("Saving")
                    case .saved: Image(systemName: "checkmark.icloud").foregroundStyle(.secondary).accessibilityLabel("Saved")
                    case .failed: Image(systemName: "exclamationmark.icloud.fill").foregroundStyle(.red).accessibilityLabel("Not saved")
                    default: EmptyView()
                    }
                }
            }
            .toolbar(.hidden, for: .tabBar)
            .onChange(of: page.address) { _, address in
                if let address, Site.owns(address), address.path == "/teacher/courses" { dismiss() }
            }
            .onDisappear { Task { await account.classroom.refresh() } }
    }
}

struct AtlasView: View {
    var body: some View {
        NavigationStack {
            PageHost(url: Site.page("/teacher/atlas")) { page in
                WebPageView(page: page, bottomSpace: 96)
                    .ignoresSafeArea(edges: .bottom)
                    .overlay { PageCover(page: page) }
                    .toolbar {
                        if page.canGoBack { ToolbarItem(placement: .topBarLeading) { Button("Back", systemImage: "chevron.left") { page.view.goBack() } } }
                    }
            }
            .navigationTitle("Atlas").navigationBarTitleDisplayMode(.inline)
        }
    }
}
