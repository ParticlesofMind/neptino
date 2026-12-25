import SwiftUI

struct YouView: View {
    @Environment(Account.self) private var account
    @Environment(Session.self) private var session
    @AppStorage("heyAtlas") private var hearsName = false
    @State private var page: SitePage?
    @State private var isRenaming = false
    @State private var isLeaving = false

    private enum SitePage: String, Identifiable {
        case account = "/account", schools = "/select-institution", admin = "/admin", privacy = "/privacy", terms = "/terms"
        var id: Self { self }
        var title: String {
            switch self {
            case .account: "Your data and account"; case .schools: "Your schools"; case .admin: "People"; case .privacy: "Privacy"; case .terms: "Terms"
            }
        }
    }

    var body: some View {
        NavigationStack {
            List { Group {
                Section {
                    Button { isRenaming = true } label: {
                        Row(spacing: 12) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(name).font(.headline).foregroundStyle(Color.ink)
                                Text(account.person?.email ?? "").font(.subheadline).foregroundStyle(Color.quiet)
                            }
                            Spacer()
                            Text("Edit").foregroundStyle(Color.ink)
                        }
                    }
                    .listRowSeparator(.hidden, edges: .top)
                }
                alerts
                name(said: "Hey Atlas")
                if !account.keeper.courses.isEmpty { kept }
                Section {
                    if account.hasSeveralSchools { link(.schools) }
                    if account.isAdmin { link(.admin) }
                    link(.account)
                    link(.privacy)
                    link(.terms)
                }
                Section {
                    Button("Sign out", role: .destructive) { isLeaving = true }.foregroundStyle(Color.wrong)
                } footer: {
                    note("Neptino \(Site.version)")
                }
            }.onPaper() }
            .listStyle(.plain).contentMargins(.top, 8, for: .scrollContent)
            .scrollContentBackground(.hidden).background(Color.paper)
            .startsAtTop(background: Color.paper)
            .confirmationDialog("Sign out of Neptino?", isPresented: $isLeaving, titleVisibility: .visible) {
                Button("Sign out", role: .destructive) { Task { await session.signOut() } }
            } message: {
                Text("Courses saved on this iPhone are removed. Work you handed in stays in your account.")
            }
            .sheet(item: $page) { SiteSheet(title: $0.title, url: Site.page($0.rawValue)).atlasComesHere() }
            .sheet(isPresented: $isRenaming) { NameSheet(person: account.person).atlasComesHere() }
            .task { await account.alerts.check() }
        }
    }

    private var name: String { account.person.map { $0.name.isEmpty ? "Add your name" : $0.name } ?? "" }

    private var alerts: some View {
        Section {
            if account.alerts.isRefused {
                Button("Turn on alerts in Settings") {
                    if let url = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(url) }
                }
            } else {
                Toggle("Alerts", isOn: Binding { account.alerts.isOn } set: { on in Task { await account.alerts.turn(on: on) } }).tint(Color.quiet)
            }
        } footer: {
            note(account.teaches == true
                ? "When students hand in work or ask to join. Your iPhone checks from time to time, so an alert can come a while later."
                : "When your teacher comments on your work. Your iPhone checks from time to time, so an alert can come a while later.")
        }
    }

    /// Off until someone asks for it: a microphone that waits is theirs to switch on.
    private func name(said: String) -> some View {
        Section {
            Toggle("“\(said)”", isOn: $hearsName).tint(Color.quiet)
        } footer: {
            note("Say it on any screen, then ask. Your iPhone listens for the name itself. Nothing is kept or sent until you ask.")
        }
    }

    private var kept: some View {
        Section("Saved for offline") {
            ForEach(account.keeper.courses, id: \.self) { id in
                Label(account.library.outlines[id]?.name ?? "Course", systemImage: "checkmark.circle.fill")
                    .swipeActions { Button("Remove", role: .destructive) { Task { await account.keeper.remove(id) } } }
            }
        }
    }

    private func note(_ text: String) -> some View {
        Text(text).font(.footnote).foregroundStyle(Color.quiet).listRowSeparator(.hidden)
    }

    private func link(_ target: SitePage) -> some View {
        Button { page = target } label: { Text(target.title).foregroundStyle(Color.ink) }
    }
}

private struct NameSheet: View {
    @Environment(Account.self) private var account
    @Environment(\.dismiss) private var dismiss
    @State private var first: String
    @State private var last: String
    @State private var problem: String?

    init(person: Person?) {
        _first = State(initialValue: person?.firstName ?? "")
        _last = State(initialValue: person?.lastName ?? "")
    }

    var body: some View {
        NavigationStack {
            Form {
                Group { Section {
                    TextField("First name", text: $first, prompt: .prompt("First name")).textContentType(.givenName)
                    TextField("Last name", text: $last, prompt: .prompt("Last name")).textContentType(.familyName)
                } footer: {
                    if let problem { Text(problem).foregroundStyle(Color.wrong) } else { Text("This is the name others in your courses see.").foregroundStyle(Color.quiet) }
                } }.listRowBackground(Color.panel).listRowSeparatorTint(Color.line)
            }
            .scrollContentBackground(.hidden).background(Color.paper)
            .navigationTitle("Your name").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    ActionButton(action: { try await save() }, problem: $problem) { Text("Save") }.disabled(trimmed(first).isEmpty)
                }
            }
        }
        .presentationDetents([.medium])
    }

    private func trimmed(_ text: String) -> String { text.trimmingCharacters(in: .whitespaces) }
    private func save() async throws {
        try await account.rename(first: trimmed(first), last: trimmed(last))
        dismiss()
    }
}
