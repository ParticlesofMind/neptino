import SwiftUI

struct YouView: View {
    @Environment(Account.self) private var account
    @Environment(Session.self) private var session
    @State private var page: SitePage?
    @State private var isRenaming = false
    @State private var isLeaving = false

    private enum SitePage: String, Identifiable {
        case account = "/account", schools = "/select-institution", privacy = "/privacy", terms = "/terms"
        var id: Self { self }
        var title: String { switch self { case .account: "Your data and account"; case .schools: "Your schools"; case .privacy: "Privacy"; case .terms: "Terms" } }
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Button { isRenaming = true } label: {
                        Row(spacing: 12) {
                            Text(initials).font(.headline).foregroundStyle(Color.paper).frame(width: 44, height: 44).background(Color.ink, in: .circle).dynamicTypeSize(...DynamicTypeSize.xxxLarge).accessibilityHidden(true)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(name).font(.headline).foregroundStyle(Color.primary)
                                Text(account.person?.email ?? "").font(.subheadline).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Text("Edit").foregroundStyle(Color.ink)
                        }
                    }
                }
                alerts
                if !account.keeper.courses.isEmpty { kept }
                Section {
                    if account.hasSeveralSchools { link(.schools, "building.columns") }
                    link(.account, "person.text.rectangle")
                    link(.privacy, "hand.raised")
                    link(.terms, "doc.text")
                }
                Section {
                    Button("Sign out", role: .destructive) { isLeaving = true }
                } footer: {
                    Text("Neptino \(Site.version)").frame(maxWidth: .infinity).padding(.top, 12)
                }
            }
            .listStyle(.plain).contentMargins(.top, 8, for: .scrollContent)
            .scrollContentBackground(.hidden).background(Color.paper)
            .startsAtTop(background: Color.paper)
            .confirmationDialog("Sign out of Neptino?", isPresented: $isLeaving, titleVisibility: .visible) {
                Button("Sign out", role: .destructive) { Task { await session.signOut() } }
            } message: {
                Text("Courses saved on this iPhone are removed. Work you handed in stays in your account.")
            }
            .sheet(item: $page) { SiteSheet(title: $0.title, url: Site.page($0.rawValue)) }
            .sheet(isPresented: $isRenaming) { NameSheet(person: account.person) }
            .task { await account.alerts.check() }
        }
    }

    private var name: String { account.person.map { $0.name.isEmpty ? "Add your name" : $0.name } ?? "" }
    private var initials: String {
        [account.person?.firstName, account.person?.lastName].compactMap { $0?.first.map(String.init) }.joined().uppercased()
    }

    private var alerts: some View {
        Section {
            if account.alerts.isRefused {
                Button("Turn on alerts in Settings") {
                    if let url = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(url) }
                }
            } else {
                Toggle("Alerts", isOn: Binding { account.alerts.isOn } set: { on in Task { await account.alerts.turn(on: on) } })
            }
        } footer: {
            Text(account.teaches == true
                ? "When students hand in work or ask to join. Your iPhone checks from time to time, so an alert can come a while later."
                : "When your teacher comments on your work. Your iPhone checks from time to time, so an alert can come a while later.")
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

    private func link(_ target: SitePage, _ symbol: String) -> some View {
        Button { page = target } label: { Label(target.title, systemImage: symbol).foregroundStyle(Color.primary) }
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
                Section {
                    TextField("First name", text: $first).textContentType(.givenName)
                    TextField("Last name", text: $last).textContentType(.familyName)
                } footer: {
                    if let problem { Text(problem).foregroundStyle(.red) } else { Text("This is the name others in your courses see.") }
                }
            }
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
