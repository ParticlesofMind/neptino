import SwiftUI

struct AtlasView: View {
    @Environment(Account.self) private var account
    @Namespace private var zoom
    @State private var text = ""
    @State private var kind: AtlasEntry.Kind?
    @State private var showsSources = false

    private var atlas: Atlas { account.atlas }

    /// Only kinds with a few entries get a button.
    private var kinds: [AtlasEntry.Kind] {
        AtlasEntry.Kind.allCases.filter { kind in atlas.entries.count { $0.kind == kind } > 2 }
    }

    private var shown: [AtlasEntry] {
        let wanted = text.trimmingCharacters(in: .whitespaces)
        let found = atlas.entries.filter { entry in
            (kind == nil || entry.kind == kind) && (wanted.isEmpty
                || entry.title.localizedStandardContains(wanted)
                || entry.tags.contains { $0.localizedStandardContains(wanted) }
                || entry.summary?.localizedStandardContains(wanted) == true)
        }
        // Entries named after the search come before those that only mention it.
        return found.filter { $0.title.localizedStandardContains(wanted) } + found.filter { !$0.title.localizedStandardContains(wanted) }
    }

    var body: some View {
        let shown = shown
        NavigationStack {
            ScrollView {
                if !atlas.entries.isEmpty { filters }
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 156), spacing: 10)], spacing: 10) {
                    ForEach(shown) { entry in
                        NavigationLink(value: entry) { EntryCard(entry: entry, picture: atlas.pictures[entry.id]) }
                            .buttonStyle(Pressable()).matchedTransitionSource(id: entry.id, in: zoom)
                    }
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
            }
            .scrollDismissesKeyboard(.immediately)
            .safeAreaInset(edge: .top, spacing: 0) { searchRow }
            .overlay { if shown.isEmpty { empty } }
            .refreshable { await atlas.refresh() }
            .startsAtTop()
            .navigationDestination(for: AtlasEntry.self) { EntryView(entry: $0).navigationTransition(.zoom(sourceID: $0.id, in: zoom)) }
            .navigationDestination(isPresented: $showsSources) { SourcesView() }
        }
        .task { await atlas.refresh() }
    }

    private var searchRow: some View {
        HStack(spacing: 8) {
            HStack(spacing: 8) {
                Image(systemName: "magnifyingglass").foregroundStyle(.secondary).accessibilityHidden(true)
                TextField("Search the Atlas", text: $text).submitLabel(.search).autocorrectionDisabled()
                if !text.isEmpty { Button("Clear", systemImage: "xmark.circle.fill") { text = "" }.labelStyle(.iconOnly).foregroundStyle(.secondary) }
            }
            .padding(.horizontal, 12).frame(minHeight: 44).background(Color(.secondarySystemBackground), in: .rect(cornerRadius: 14))
            Button("Bring in material", systemImage: "plus") { showsSources = true }
                .labelStyle(.iconOnly).font(.headline).frame(width: 44, height: 44).background(Color(.secondarySystemBackground), in: .rect(cornerRadius: 14))
        }
        .padding(.horizontal, 16).padding(.vertical, 6).background(Color(.systemBackground))
    }

    private var filters: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 8) {
                filter("All", nil)
                ForEach(kinds, id: \.self) { filter($0.several, $0) }
            }
            .padding(.horizontal, 16)
        }
        .scrollIndicators(.hidden)
        .sensoryFeedback(.selection, trigger: kind)
    }

    private func filter(_ name: String, _ value: AtlasEntry.Kind?) -> some View {
        let isOn = kind == value
        return Button { withAnimation(.snappy) { kind = value } } label: {
            Text(name).font(.subheadline.weight(.semibold)).padding(.horizontal, 14).frame(minHeight: 36)
                .foregroundStyle(isOn ? Color.white : Color.primary)
                .background(isOn ? Color.brand : Color(.secondarySystemBackground), in: .capsule)
        }
        .buttonStyle(Pressable()).accessibilityAddTraits(isOn ? .isSelected : [])
    }

    @ViewBuilder private var empty: some View {
        if !atlas.hasLoaded { ProgressView().controlSize(.large) }
        else if atlas.entries.isEmpty, let problem = atlas.problem { ProblemView(problem: problem) { await atlas.refresh() } }
        else if !text.isEmpty { ContentUnavailableView.search(text: text) }
        else { ContentUnavailableView("Nothing here yet", systemImage: "globe.europe.africa") }
    }
}

/// The entry's picture, or its colour and symbol.
private struct EntryPicture: View {
    let entry: AtlasEntry
    let picture: String?
    var symbolSize: CGFloat = 44

    private static let colours = ["#1b3560", "#6a2730", "#1d4a3c", "#57401a", "#44305f", "#234a5a"]
    private var colour: String {
        Self.colours[(AtlasEntry.Kind.allCases.firstIndex(of: entry.kind) ?? 0) % Self.colours.count]
    }

    var body: some View {
        ZStack {
            Color(hex: colour)
            if let picture { Picture(address: picture) }
            else { Image(systemName: entry.kind.symbol).font(.system(size: symbolSize)).foregroundStyle(.white.opacity(0.3)) }
            LinearGradient(stops: [.init(color: .clear, location: 0.3), .init(color: .black.opacity(0.8), location: 1)], startPoint: .top, endPoint: .bottom)
        }
        .accessibilityHidden(true)
    }
}

private struct EntryCard: View {
    let entry: AtlasEntry
    let picture: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Spacer(minLength: 0)
            Text(entry.title).font(.headline).lineLimit(3).minimumScaleFactor(0.8)
            Text(entry.kind.name).font(.caption.weight(.medium)).opacity(0.85)
        }
        .multilineTextAlignment(.leading).foregroundStyle(.white).padding(12)
        .frame(maxWidth: .infinity, minHeight: 148, maxHeight: 148, alignment: .leading)
        .background { EntryPicture(entry: entry, picture: picture) }
        .clipShape(.rect(cornerRadius: 20))
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .accessibilityElement(children: .combine)
    }
}

private struct EntryView: View {
    @Environment(Account.self) private var account
    let entry: AtlasEntry

    private var links: [AtlasMedia] { entry.media.filter { $0.link != nil } }
    private var connections: [AtlasEntry] { entry.connections.compactMap { account.atlas.entry(titled: $0.title) } }
    private var article: URL {
        URL(string: "https://en.wikipedia.org/wiki")!.appending(path: entry.article.replacingOccurrences(of: " ", with: "_"))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                header
                VStack(alignment: .leading, spacing: 20) {
                    if let summary = entry.summary { Text(summary).font(.body).lineSpacing(4).textSelection(.enabled) }
                    if !links.isEmpty {
                        section("Sources") {
                            ForEach(links) { media in
                                if let link = media.link { Link(destination: link) { row(media.symbol, media.title, media.description) } }
                            }
                        }
                    }
                    if !connections.isEmpty {
                        section("Connected to") {
                            ForEach(connections) { other in
                                NavigationLink(value: other) { row(other.kind.symbol, other.title, other.kind.name) }
                            }
                        }
                    }
                    Link(destination: article) { Label("Read more on Wikipedia, the source of the picture", systemImage: "arrow.up.right") }
                        .font(.subheadline)
                }
                .padding(.horizontal, 16)
            }
            .padding(.bottom, 16)
        }
        .ignoresSafeArea(edges: .top)
        .slimBar(entry.title)
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 4) {
            Spacer(minLength: 0)
            Label(entry.kind.name, systemImage: entry.kind.symbol).font(.subheadline).opacity(0.9)
            Text(entry.title).font(.title.bold())
            Text([entry.eraLabel, entry.domain].compactMap(\.self).joined(separator: ", ")).font(.subheadline).opacity(0.85)
        }
        // The room at the top keeps large text clear of the clock and the back button.
        .foregroundStyle(.white).padding(16).padding(.top, 96)
        .frame(maxWidth: .infinity, minHeight: 300, alignment: .leading)
        .background { EntryPicture(entry: entry, picture: account.atlas.pictures[entry.id], symbolSize: 140) }
        .clipped()
    }

    private func section(_ title: String, @ViewBuilder rows: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title).font(.headline)
            rows().buttonStyle(Pressable())
        }
    }

    private func row(_ symbol: String, _ title: String, _ detail: String?) -> some View {
        HStack(spacing: 14) {
            Image(systemName: symbol).font(.title3).foregroundStyle(Color.brand).frame(width: 32)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.headline).foregroundStyle(Color.primary)
                if let detail { Text(detail).font(.subheadline).foregroundStyle(.secondary).lineLimit(3) }
            }
            Spacer(minLength: 0)
        }
        .multilineTextAlignment(.leading).padding(12)
        .background(Color(.secondarySystemBackground), in: .rect(cornerRadius: 16))
    }
}

/// Bringing in material from outside sources is still the site's own page.
private struct SourcesView: View {
    var body: some View {
        PageHost(url: Site.page("/teacher/atlas?bring=1")) { page in
            WebPageView(page: page, bottomSpace: 96).ignoresSafeArea(edges: .bottom).overlay { PageCover(page: page) }
        }
        .navigationTitle("Bring in material").navigationBarTitleDisplayMode(.inline)
    }
}
