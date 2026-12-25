import CoreImage.CIFilterBuiltins
import SwiftUI

struct TeachView: View {
    @Environment(Account.self) private var account
    @State private var isCreating = false
    @State private var program: ProgramPage?

    private var classroom: Classroom { account.classroom }

    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 12) {
                    ForEach(classroom.courses) { course in
                        NavigationLink(value: course) { TaughtBox(course: course, review: classroom.classes[course.id]) }.buttonStyle(Pressable())
                    }
                    if !classroom.courses.isEmpty { QuietButton("New course", systemImage: "plus") { isCreating = true } }
                    if !account.schools.isEmpty, !classroom.courses.isEmpty { programs }
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
            }
            .background(Color.paper)
            .overlay { if classroom.courses.isEmpty { empty } }
            .refreshable { await classroom.refresh(schools: account.schools) }
            .sheet(item: $program, onDismiss: { Task { await classroom.refresh(schools: account.schools) } }) { SiteSheet(title: $0.title, url: Site.page($0.path)) { address in
                // The page goes back to the courses list once a program is saved or removed.
                Site.owns(address) && address.path == "/teacher/courses"
            }.atlasComesHere() }
            .startsAtTop()
            .navigationDestination(for: TaughtCourse.self) { TaughtCourseView(id: $0.id) }
            .navigationDestination(for: Stage.Place.self) { BuilderView(place: $0) }
            .navigationDestination(isPresented: $isCreating) { BuilderView(place: .init(course: nil, stage: .setup)) }
        }
    }

    /// Programs: courses of a school in an order. The site's page makes and changes them; the app lists them.
    private var programs: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Programs").label().padding(.top, 20).padding(.bottom, 6)
            ForEach(classroom.programs) { each in
                Button { program = ProgramPage(id: each.id, title: each.name) } label: {
                    Row(spacing: 8) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(each.name).reads().foregroundStyle(Color.ink)
                            Text(each.courseCount == 1 ? "1 course" : "\(each.courseCount) courses").font(.subheadline).foregroundStyle(Color.quiet)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Color.quiet)
                    }
                    .padding(.vertical, 10)
                }
                .buttonStyle(Pressable())
                Divider().overlay(Color.line)
            }
            QuietButton("New program", systemImage: "plus") { program = ProgramPage(id: nil, title: "New program") }
        }
    }

    private struct ProgramPage: Identifiable {
        let id: String?
        let title: String
        var path: String { "/teacher/programs/new" + (id.map { "?id=\($0)" } ?? "") }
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
            Row(spacing: 4) {
                Text(facts).foregroundStyle(Color.quiet).fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, alignment: .leading)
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
    let id: String
    @State private var problem: String?
    @State private var showsCode = false

    private var course: TaughtCourse? { account.classroom.courses.first { $0.id == id } }
    private var review: ClassReview? { account.classroom.classes[id] }

    var body: some View {
        List { Group {
            Section { stages; visit }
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
                                    Text("\(student.handedIn) of \(review.tasks) tasks").font(.subheadline).foregroundStyle(Color.quiet)
                                }
                            }
                            if student.waiting > 0 { Text("\(student.waiting) to review").font(.subheadline).foregroundStyle(Color.here) }
                        }
                        .padding(.vertical, 4)
                    }
                } else { ProgressView() }
            } header: { Text("Students") } footer: { if let problem { Text(problem).foregroundStyle(Color.wrong) } }
        }.onPaper() }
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
        .sheet(isPresented: $showsCode) { ClassCode(name: course?.name ?? "", link: Site.joinLink(id)).atlasComesHere() }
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

    private var stages: some View {
        ForEach(Stage.toMake) { stage in
            NavigationLink(value: Stage.Place(course: id, stage: stage)) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(stage.title).foregroundStyle(Color.ink)
                    Text(stage.purpose).font(.subheadline).foregroundStyle(Color.quiet)
                }
            }
            .listRowSeparator(stage == Stage.toMake.first ? .hidden : .automatic, edges: .top)
        }
    }

    @ViewBuilder private var nobody: some View {
        if course?.takesStudents == true {
            Text("Nobody has joined yet. Show your class the code, or send them the link.").foregroundStyle(Color.quiet)
            Button("Show the class code", systemImage: "qrcode") { showsCode = true }
            ShareLink(item: Site.joinLink(id)) { Label("Send the class link", systemImage: "square.and.arrow.up") }
        } else { Text("Open the course in Launch to let students join.").foregroundStyle(Color.quiet) }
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
            if !student.email.isEmpty, student.email != student.name { Text(student.email).font(.subheadline).foregroundStyle(Color.quiet) }
            HStack {
                ActionButton(action: { try await account.classroom.decide(course, student: student.id, accept: true) }, problem: $problem) { Text("Let in") }.buttonStyle(SolidButton())
                ActionButton(action: { try await account.classroom.decide(course, student: student.id, accept: false) }, problem: $problem) { Text("Decline") }.sideButton()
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
                Text(name).font(.title2.weight(.semibold)).reads().multilineTextAlignment(.center)
                if let code { Image(uiImage: code).interpolation(.none).resizable().scaledToFit().padding(12).background(.white).frame(maxWidth: 420).accessibilityLabel("Class code") }
                Text("Scan to join").font(.title3).foregroundStyle(Color.quiet)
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
