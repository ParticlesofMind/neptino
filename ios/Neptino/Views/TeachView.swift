import CoreImage.CIFilterBuiltins
import SwiftUI

struct TeachView: View {
    @Environment(Account.self) private var account
    @State private var isCreating = false

    private var classroom: Classroom { account.classroom }

    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 12) {
                    ForEach(classroom.courses) { course in
                        NavigationLink(value: course) { TaughtBox(course: course, review: classroom.classes[course.id]) }.buttonStyle(Pressable())
                    }
                    if !classroom.courses.isEmpty { QuietButton("New course", systemImage: "plus") { isCreating = true } }
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
            }
            .background(Color.paper)
            .overlay { if classroom.courses.isEmpty { empty } }
            .refreshable { await classroom.refresh() }
            .startsAtTop()
            .navigationDestination(for: TaughtCourse.self) { TaughtCourseView(id: $0.id) }
            .navigationDestination(for: Stage.Place.self) { BuilderView(place: $0) }
            .navigationDestination(isPresented: $isCreating) { BuilderView(place: .init(course: nil, stage: .setup)) }
        }
    }

    @ViewBuilder private var empty: some View {
        if let problem = classroom.problem { ProblemView(problem: problem) { await classroom.refresh() } }
        else if classroom.hasLoaded {
            ContentUnavailableView {
                Label("Make your first course", systemImage: "books.vertical")
            } description: { Text("Set it up, fill its lessons with cards, then open it to your class.") } actions: {
                Button("New course") { isCreating = true }.buttonStyle(SolidButton())
            }
        } else { ProgressView().controlSize(.large) }
    }
}

private struct TaughtBox: View {
    @Environment(Account.self) private var account
    let course: TaughtCourse
    let review: ClassReview?

    var body: some View {
        CourseBox(name: course.name, lessons: account.library.outlines[course.id]?.lessons ?? []) {
            HStack(spacing: 0) {
                Text(facts).foregroundStyle(Color.quiet).frame(maxWidth: .infinity, alignment: .leading)
                if let waiting = review?.waiting, waiting > 0 { Text("\(waiting) to review").foregroundStyle(Color.here) }
            }
        }
        .task { if account.library.outlines[course.id] == nil { try? await account.library.loadOutline(course.id) } }
    }

    private var facts: String {
        let state = course.isOpen ? "Open" : "Not open yet"
        guard let count = review?.students.count else { return state }
        return state + (count == 1 ? ", 1 student" : ", \(count) students")
    }
}

/// One course as its teacher runs it: building it, inviting the class, and the students in it.
struct TaughtCourseView: View {
    @Environment(Account.self) private var account
    @Environment(Route.self) private var route
    @Environment(\.dynamicTypeSize) private var size
    let id: String
    @State private var problem: String?
    @State private var showsCode = false

    private var course: TaughtCourse? { account.classroom.courses.first { $0.id == id } }
    private var review: ClassReview? { account.classroom.classes[id] }

    var body: some View {
        List {
            Section { stages }
            Section { visit }
            if let pending = review?.pending, !pending.isEmpty {
                Section("Want to join") { ForEach(pending) { PendingRow(course: id, student: $0, problem: $problem) } }
            }
            Section {
                if let review {
                    if review.students.isEmpty { nobody }
                    ForEach(review.students) { student in
                        HStack {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(student.name).font(.headline)
                                if review.tasks > 0 {
                                    ProgressView(value: Double(min(student.handedIn, review.tasks)), total: Double(review.tasks))
                                    Text("\(student.handedIn) of \(review.tasks) tasks").font(.subheadline).foregroundStyle(.secondary)
                                }
                            }
                            if student.waiting > 0 { Text("\(student.waiting) new").font(.caption.bold()).foregroundStyle(Color.paper).padding(.horizontal, 10).padding(.vertical, 4).background(Color.ink, in: .capsule) }
                        }
                        .padding(.vertical, 4)
                    }
                } else { ProgressView() }
            } header: { Text("Students") } footer: { if let problem { Text(problem).foregroundStyle(.red) } }
        }
        .listStyle(.plain).listSectionSpacing(.compact)
        .contentMargins(.top, 0, for: .scrollContent)
        .scrollContentBackground(.hidden).background(Color.paper)
        .slimBar(course?.name ?? "Course")
        .toolbar {
            if course?.takesStudents == true {
                ShareLink(item: Site.joinLink(id)) { Label("Send the class link", systemImage: "square.and.arrow.up") }
                Button("Show the class code", systemImage: "qrcode") { showsCode = true }
            }
        }
        .refreshable { await account.classroom.refresh() }
        .task { try? await account.classroom.loadClass(id) }
        .sheet(isPresented: $showsCode) { ClassCode(name: course?.name ?? "", link: Site.joinLink(id)) }
    }

    /// The way into the course, exactly as a student has it.
    private var visit: some View {
        Button { route.enter(id) } label: {
            HStack {
                Text("Go inside as a student").foregroundStyle(Color.ink)
                Spacer()
                Image(systemName: "arrow.right").foregroundStyle(Color.ink)
            }
        }
        .disabled(account.library.outlines[id]?.openLessons.isEmpty ?? true)
    }

    /// The four stages side by side, so the students are on the first screen too.
    private var stages: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: size.isAccessibilitySize ? 140 : 72), spacing: 8)], spacing: 8) {
            ForEach(Stage.allCases) { stage in
                NavigationLink(value: Stage.Place(course: id, stage: stage)) {
                    VStack(spacing: 6) {
                        Image(systemName: stage.symbol).font(.title3).foregroundStyle(Color.ink).frame(height: 24)
                        Text(stage.title).font(.footnote.weight(.semibold)).foregroundStyle(Color.primary)
                    }
                    .frame(maxWidth: .infinity, minHeight: 64)
                    .background(Color.panel, in: .rect(cornerRadius: 16))
                    .accessibilityElement(children: .combine).accessibilityHint(stage.purpose)
                }
                .buttonStyle(Pressable())
            }
        }
        .listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
    }

    @ViewBuilder private var nobody: some View {
        if course?.takesStudents == true {
            Text("Nobody has joined yet. Show your class the code, or send them the link.").foregroundStyle(.secondary)
            Button("Show the class code", systemImage: "qrcode") { showsCode = true }
            ShareLink(item: Site.joinLink(id)) { Label("Send the class link", systemImage: "square.and.arrow.up") }
        } else { Text("Open the course in Launch to let students join.").foregroundStyle(.secondary) }
    }
}

private struct PendingRow: View {
    @Environment(Account.self) private var account
    let course: String
    let student: PendingStudent
    @Binding var problem: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(student.name).font(.headline)
            if !student.email.isEmpty, student.email != student.name { Text(student.email).font(.subheadline).foregroundStyle(.secondary) }
            HStack {
                ActionButton(action: { try await account.classroom.decide(course, student: student.id, accept: true) }, problem: $problem) { Text("Let in") }.buttonStyle(SolidButton())
                ActionButton(action: { try await account.classroom.decide(course, student: student.id, accept: false) }, problem: $problem) { Text("Decline") }.buttonStyle(.bordered)
            }
        }
        .padding(.vertical, 4)
    }
}

/// The class code at full size, bright enough for the back row.
private struct ClassCode: View {
    @Environment(\.dismiss) private var dismiss
    let name: String
    let link: URL

    var body: some View {
        NavigationStack {
            VStack(spacing: 24) {
                Text(name).font(.title2.bold()).multilineTextAlignment(.center)
                if let code { Image(uiImage: code).interpolation(.none).resizable().scaledToFit().frame(maxWidth: 420).accessibilityLabel("Class code") }
                Text("Scan to join").font(.title3).foregroundStyle(.secondary)
            }
            .padding(32).frame(maxWidth: .infinity, maxHeight: .infinity).background(Color.paper)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
        }
    }

    private var code: UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(link.absoluteString.utf8)
        guard let small = filter.outputImage, let image = CIContext().createCGImage(small, from: small.extent) else { return nil }
        return UIImage(cgImage: image)
    }
}
