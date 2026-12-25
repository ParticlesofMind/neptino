import CoreImage.CIFilterBuiltins
import SwiftUI

struct TeachView: View {
    @Environment(Account.self) private var account
    @State private var isCreating = false

    private var classroom: Classroom { account.classroom }

    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVStack(spacing: 16) {
                    ForEach(classroom.courses.enumerated().map { ($0, $1) }, id: \.1.id) { index, course in
                        NavigationLink(value: course) { TaughtCard(course: course, review: classroom.classes[course.id], index: index) }.buttonStyle(Pressable())
                    }
                }
                .padding(20)
            }
            .overlay { if classroom.courses.isEmpty { empty } }
            .refreshable { await classroom.refresh() }
            .navigationTitle("Courses")
            .toolbar { Button("New course", systemImage: "plus") { isCreating = true } }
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
                Button("New course") { isCreating = true }.buttonStyle(.borderedProminent)
            }
        } else { ProgressView().controlSize(.large) }
    }
}

private struct TaughtCard: View {
    let course: TaughtCourse
    let review: ClassReview?
    let index: Int

    private static let colours = ["#1b3560", "#6a2730", "#1d4a3c", "#57401a", "#44305f", "#234a5a"]

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Label(course.isOpen ? "Open" : "Not open yet", systemImage: course.isOpen ? "circle.fill" : "circle.dashed")
                    .font(.caption.weight(.semibold)).padding(.horizontal, 10).padding(.vertical, 6).background(.black.opacity(0.25), in: .capsule)
                Spacer()
                if let waiting = review?.waiting, waiting > 0 {
                    Text("\(waiting) to review").font(.caption.bold()).foregroundStyle(.black).padding(.horizontal, 10).padding(.vertical, 6).background(.white, in: .capsule)
                }
            }
            .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
            Spacer(minLength: 40)
            Text(course.name).font(.system(.title, weight: .bold)).tracking(-0.8).multilineTextAlignment(.leading)
            if let count = review?.students.count { Text(count == 1 ? "1 student" : "\(count) students").font(.subheadline).opacity(0.85) }
        }
        .foregroundStyle(.white).padding(20)
        .frame(maxWidth: .infinity, minHeight: 200, alignment: .leading)
        .background {
            ZStack {
                Color(hex: Self.colours[index % Self.colours.count])
                Picture(address: course.courseImage)
                LinearGradient(colors: [.white.opacity(0.12), .black.opacity(course.courseImage == nil ? 0.15 : 0.7)], startPoint: .top, endPoint: .bottom)
            }
        }
        .clipShape(.rect(cornerRadius: 28))
        .accessibilityElement(children: .combine)
    }
}

/// One course as its teacher runs it: building it, inviting the class, and the students in it.
struct TaughtCourseView: View {
    @Environment(Account.self) private var account
    let id: String
    @State private var problem: String?
    @State private var showsCode = false

    private var course: TaughtCourse? { account.classroom.courses.first { $0.id == id } }
    private var review: ClassReview? { account.classroom.classes[id] }

    var body: some View {
        List {
            Section {
                ForEach(Stage.allCases) { stage in
                    NavigationLink(value: Stage.Place(course: id, stage: stage)) {
                        Label {
                            VStack(alignment: .leading, spacing: 2) { Text(stage.title).font(.headline); Text(stage.purpose).font(.subheadline).foregroundStyle(.secondary) }
                        } icon: { Image(systemName: stage.symbol).foregroundStyle(Color.brand) }
                        .padding(.vertical, 4)
                    }
                }
            }
            if course?.takesStudents == true {
                Section {
                    Button("Show the class code", systemImage: "qrcode") { showsCode = true }
                    ShareLink(item: Site.joinLink(id)) { Label("Send the class link", systemImage: "square.and.arrow.up") }
                } header: { Text("Invite") } footer: { Text("Students scan the code with their camera or in the Neptino app.") }
            }
            if let pending = review?.pending, !pending.isEmpty {
                Section("Want to join") { ForEach(pending) { PendingRow(course: id, student: $0, problem: $problem) } }
            }
            Section {
                if let review {
                    if review.students.isEmpty { Text("Nobody has joined yet.").foregroundStyle(.secondary) }
                    ForEach(review.students) { student in
                        HStack {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(student.name).font(.headline)
                                if review.tasks > 0 {
                                    ProgressView(value: Double(min(student.handedIn, review.tasks)), total: Double(review.tasks))
                                    Text("\(student.handedIn) of \(review.tasks) tasks").font(.subheadline).foregroundStyle(.secondary)
                                }
                            }
                            if student.waiting > 0 { Text("\(student.waiting) new").font(.caption.bold()).foregroundStyle(.white).padding(.horizontal, 10).padding(.vertical, 4).background(Color.brand, in: .capsule) }
                        }
                        .padding(.vertical, 4)
                    }
                } else { ProgressView() }
            } header: { Text("Students") } footer: { if let problem { Text(problem).foregroundStyle(.red) } }
        }
        .navigationTitle(course?.name ?? "Course")
        .refreshable { await account.classroom.refresh() }
        .task { try? await account.classroom.loadClass(id) }
        .sheet(isPresented: $showsCode) { ClassCode(name: course?.name ?? "", link: Site.joinLink(id)) }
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
                ActionButton(action: { try await account.classroom.decide(course, student: student.id, accept: true) }, problem: $problem) { Text("Let in") }.buttonStyle(.borderedProminent)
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
                Text(name).font(.largeTitle.bold()).multilineTextAlignment(.center)
                if let code { Image(uiImage: code).interpolation(.none).resizable().scaledToFit().frame(maxWidth: 420).accessibilityLabel("Class code") }
                Text("Scan to join").font(.title3).foregroundStyle(.secondary)
            }
            .padding(32).frame(maxWidth: .infinity, maxHeight: .infinity)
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
