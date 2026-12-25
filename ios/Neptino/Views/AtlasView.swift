import SwiftUI

/// Everything in the Atlas on one sheet. Time runs from left to right between meridians, a point is an entry,
/// a larger point is connected to more, and a line is a connection.
struct AtlasView: View {
    @Environment(Account.self) private var account
    @Environment(\.accessibilityReduceMotion) private var isStill
    @State private var chart = AtlasChart(entries: [])
    @State private var camera = AtlasCamera(x: AtlasChart.size.width / 2, y: AtlasChart.size.height / 2, scale: 0.4)
    @State private var chosen: AtlasEntry?
    @State private var kind: AtlasEntry.Kind?
    @State private var text = ""
    @State private var reading: AtlasEntry?
    @State private var showsSources = false
    @State private var dragStart: AtlasCamera?
    @State private var pinchStart: AtlasCamera?
    @FocusState private var isSearching: Bool

    private var atlas: Atlas { account.atlas }

    var body: some View {
        NavigationStack {
            GeometryReader { space in
                AtlasSheet(chart: chart, camera: camera, chosen: chosen, kind: kind, top: space.safeAreaInsets.top) { choose($0) }
                    .contentShape(.rect)
                    .onTapGesture { isSearching = false; withAnimation(.smooth(duration: 0.25)) { chosen = nil } }
                    .gesture(drag).simultaneousGesture(pinch(space.size))
                    .ignoresSafeArea()
            }
            .background(Color.paper)
            .overlay { if atlas.entries.isEmpty { empty } }
            .safeAreaInset(edge: .bottom, spacing: 0) { if !atlas.entries.isEmpty { foot } }
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(isPresented: $showsSources) { SourcesView() }
        }
        .sheet(item: $reading) { entry in EntryView(entry: entry) { other in reading = nil; choose(other) } }
        .task { await atlas.refresh() }
        .onChange(of: atlas.entries, initial: true) { _, entries in chart = AtlasChart(entries: entries) }
        .sensoryFeedback(.selection, trigger: chosen)
    }

    private func choose(_ entry: AtlasEntry) {
        guard let point = chart.points[entry.id] else { return }
        isSearching = false
        text = ""
        withAnimation(isStill ? nil : .smooth(duration: 0.6)) {
            chosen = entry
            camera = AtlasCamera(x: point.x, y: point.y, scale: max(camera.scale, 0.9)).kept
        }
    }

    private var drag: some Gesture {
        DragGesture(minimumDistance: 6)
            .onChanged { drag in
                guard pinchStart == nil else { dragStart = nil; return }
                let start = dragStart ?? camera
                dragStart = start
                camera = start.moved(by: drag.translation)
            }
            .onEnded { drag in
                guard let start = dragStart else { return }
                dragStart = nil
                withAnimation(.smooth(duration: 0.5)) { camera = start.moved(by: drag.predictedEndTranslation) }
            }
    }

    private func pinch(_ size: CGSize) -> some Gesture {
        MagnifyGesture()
            .onChanged { pinch in
                let start = pinchStart ?? camera
                pinchStart = start
                let scale = min(2, max(0.24, start.scale * pinch.magnification))
                // What is between the fingers stays between them.
                let away = CGSize(width: pinch.startLocation.x - size.width / 2, height: pinch.startLocation.y - size.height / 2)
                camera = AtlasCamera(x: start.x + away.width / start.scale - away.width / scale, y: start.y + away.height / start.scale - away.height / scale, scale: scale).kept
            }
            .onEnded { _ in pinchStart = nil }
    }

    private var foot: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let chosen, !isSearching { about(chosen) }
            if isSearching { results }
            if chosen == nil, !isSearching { kinds }
            HStack(spacing: 4) {
                Image(systemName: "magnifyingglass").foregroundStyle(Color.quiet).accessibilityHidden(true)
                TextField("Find in the Atlas", text: $text).focused($isSearching).submitLabel(.search).autocorrectionDisabled()
                    .padding(.leading, 8).frame(minHeight: 44)
                    .onSubmit { if let first = found.first { choose(first) } }
                if isSearching { Button("Close") { isSearching = false; text = "" }.frame(minHeight: 44) }
                else { IconButton("Bring in material", systemImage: "plus") { showsSources = true } }
            }
        }
        .padding(.leading, 16).padding(.trailing, 8).padding(.vertical, 4)
        .background(Color.paper)
        .overlay(alignment: .top) { Color.line.frame(height: 1) }
    }

    private var kinds: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 20) {
                ForEach(AtlasEntry.Kind.allCases.filter { kind in atlas.entries.contains { $0.kind == kind } }, id: \.self) { each in
                    Button { withAnimation(.smooth(duration: 0.25)) { kind = kind == each ? nil : each } } label: {
                        HStack(spacing: 6) {
                            Circle().fill(each.colour).frame(width: 9, height: 9)
                            Text(each.several).foregroundStyle(kind == nil || kind == each ? Color.ink : .quiet).fontWeight(kind == each ? .semibold : .regular)
                        }
                        .font(.subheadline).frame(minHeight: 44).contentShape(.rect)
                    }
                    .buttonStyle(Pressable()).accessibilityAddTraits(kind == each ? .isSelected : [])
                }
            }
        }
        .scrollIndicators(.hidden)
    }

    private func about(_ entry: AtlasEntry) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Button { reading = entry } label: {
                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .firstTextBaseline) {
                        Text(entry.title).font(.headline).frame(maxWidth: .infinity, alignment: .leading)
                        Image(systemName: "arrow.up").foregroundStyle(Color.ink)
                    }
                    Text([entry.kind.name, entry.eraLabel].compactMap { $0 }.joined(separator: ", ")).font(.subheadline).foregroundStyle(Color.quiet)
                    if let summary = entry.summary { Text(summary).lineLimit(3) }
                }
                .foregroundStyle(Color.ink).multilineTextAlignment(.leading).padding(.top, 12).padding(.trailing, 8).contentShape(.rect)
            }
            .buttonStyle(Pressable()).accessibilityHint("Opens the whole entry")
            let others = entry.connections.compactMap { link in atlas.entry(titled: link.title).map { (link, $0) } }
            if !others.isEmpty {
                ScrollView(.horizontal) {
                    HStack(alignment: .top, spacing: 20) {
                        ForEach(others, id: \.1.id) { link, other in
                            Button { choose(other) } label: {
                                VStack(alignment: .leading, spacing: 0) {
                                    if let relationship = link.relationship { Text(relationship).font(.footnote).foregroundStyle(Color.quiet) }
                                    Text(other.title).font(.subheadline).foregroundStyle(Color.here)
                                }
                                .frame(minHeight: 44).contentShape(.rect)
                            }
                            .buttonStyle(Pressable())
                        }
                    }
                }
                .scrollIndicators(.hidden)
            }
        }
    }

    private var found: [AtlasEntry] {
        let wanted = text.trimmingCharacters(in: .whitespaces)
        guard !wanted.isEmpty else { return [] }
        let named = atlas.entries.filter { $0.title.localizedStandardContains(wanted) }
        let mentioned = atlas.entries.filter { entry in
            !named.contains(entry) && (entry.tags.contains { $0.localizedStandardContains(wanted) } || entry.summary?.localizedStandardContains(wanted) == true)
        }
        return named + mentioned
    }

    private var results: some View {
        let found = found
        return ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
                ForEach(found) { entry in
                    Button { choose(entry) } label: {
                        HStack(spacing: 12) {
                            Circle().fill(entry.kind.colour).frame(width: 9, height: 9)
                            Text(entry.title).foregroundStyle(Color.ink)
                            Spacer()
                            Text(entry.eraLabel ?? "").font(.subheadline).foregroundStyle(Color.quiet).lineLimit(1)
                        }
                        .frame(minHeight: 44).contentShape(.rect)
                    }
                    .buttonStyle(Pressable())
                }
                if found.isEmpty, !text.isEmpty { Text("Nothing by that name").foregroundStyle(Color.quiet).frame(minHeight: 44) }
            }
            .padding(.trailing, 8)
        }
        .frame(maxHeight: text.isEmpty ? 0 : 260)
    }

    @ViewBuilder private var empty: some View {
        if !atlas.hasLoaded { ProgressView() }
        else if let problem = atlas.problem { ProblemView(problem: problem) { await atlas.refresh() } }
        else { Text("Nothing here yet").foregroundStyle(Color.quiet) }
    }
}

extension AtlasEntry.Kind {
    /// The Atlas's own five colours, each for one sort of thing.
    var colour: Color {
        switch self {
        case .person, .place, .institution: Color(hex: "#6b8fc4")
        case .work: Color(hex: "#b87c5c")
        case .event: Color(hex: "#b87070")
        case .concept, .movement: Color(hex: "#a89450")
        case .technology, .process, .instance: Color(hex: "#5c9970")
        }
    }
}

/// Where the sheet is seen from.
struct AtlasCamera: Equatable {
    var x, y, scale: CGFloat

    func moved(by drag: CGSize) -> AtlasCamera { AtlasCamera(x: x - drag.width / scale, y: y - drag.height / scale, scale: scale).kept }
    /// Never off the sheet.
    var kept: AtlasCamera {
        AtlasCamera(x: min(AtlasChart.size.width, max(0, x)), y: min(AtlasChart.size.height, max(0, y)), scale: scale)
    }
}

/// Where each entry stands, worked out once: across by its year, and down by its field, far enough apart to read.
struct AtlasChart {
    static let size = CGSize(width: 3400, height: 1000)
    /// Busy centuries get more of the sheet than quiet ones.
    private static let scaleOfTime: [(year: CGFloat, x: CGFloat)] = [
        (-3000, 80), (-800, 240), (0, 640), (500, 800), (1000, 900), (1400, 1100), (1500, 1400), (1600, 1980),
        (1700, 2320), (1800, 2560), (1900, 2880), (2000, 3240), (2100, 3340),
    ]
    static let meridians = [-500, 0, 500, 1000, 1400, 1500, 1600, 1700, 1800, 1900, 2000]

    private(set) var entries: [AtlasEntry] = []
    private(set) var points: [String: CGPoint] = [:]
    private(set) var lines: [(from: String, to: String)] = []
    private(set) var links: [String: Int] = [:]

    init(entries: [AtlasEntry]) {
        self.entries = entries
        let byTitle = Dictionary(entries.map { ($0.key, $0.id) }) { first, _ in first }
        var known: Set<Set<String>> = []
        func join(_ a: String, _ b: String) {
            guard a != b, known.insert([a, b]).inserted else { return }
            lines.append((a, b))
            links[a, default: 0] += 1
            links[b, default: 0] += 1
        }
        for entry in entries { for link in entry.connections { if let other = byTitle[link.title.lowercased()] { join(entry.id, other) } } }

        let fields = Array(Set(entries.map { $0.domain ?? "" })).sorted()
        var places = entries.enumerated().map { index, entry in
            let field = CGFloat(fields.firstIndex(of: entry.domain ?? "") ?? 0) + 0.5
            // The golden ratio spreads neighbours without any of them landing by chance.
            let spread = (CGFloat(index) * 0.618).truncatingRemainder(dividingBy: 1) - 0.5
            return CGPoint(x: Self.x(of: entry.year ?? -3000), y: Self.size.height * (field / CGFloat(max(fields.count, 1)) + spread * 0.45))
        }
        let homes = places.map(\.x)
        for _ in 0..<240 {
            for a in places.indices {
                for b in places.indices where b > a {
                    let dx = places[b].x - places[a].x, dy = places[b].y - places[a].y
                    // Names are wider than they are high.
                    let apart = hypot(dx / 150, dy / 84)
                    guard apart < 1 else { continue }
                    let push = (1 - apart) * 14, down: CGFloat = dy >= 0 ? 1 : -1, across: CGFloat = dx >= 0 ? 1 : -1
                    places[a].y -= push * down; places[b].y += push * down
                    places[a].x -= push * across * 0.25; places[b].x += push * across * 0.25
                }
            }
            for index in places.indices {
                places[index].x += (homes[index] - places[index].x) * 0.08
                places[index].y = min(Self.size.height - 60, max(60, places[index].y))
            }
        }
        for (entry, place) in zip(entries, places) { points[entry.id] = place }
    }

    static func x(of year: Int) -> CGFloat {
        let year = CGFloat(year)
        guard let next = scaleOfTime.firstIndex(where: { $0.year >= year }), next > 0 else { return year < 0 ? scaleOfTime[0].x : scaleOfTime.last!.x }
        let (a, b) = (scaleOfTime[next - 1], scaleOfTime[next])
        return a.x + (b.x - a.x) * (year - a.year) / (b.year - a.year)
    }
}

/// Draws the sheet. It is worked out again for every step of a movement, so points and names stay sharp at any size.
private struct AtlasSheet: View, Animatable {
    let chart: AtlasChart
    var camera: AtlasCamera
    let chosen: AtlasEntry?
    let kind: AtlasEntry.Kind?
    let top: CGFloat
    let choose: (AtlasEntry) -> Void

    nonisolated var animatableData: AnimatablePair<CGFloat, AnimatablePair<CGFloat, CGFloat>> {
        get { AnimatablePair(camera.x, AnimatablePair(camera.y, camera.scale)) }
        set { camera = AtlasCamera(x: newValue.first, y: newValue.second.first, scale: newValue.second.second) }
    }

    private var near: Set<String> {
        guard let chosen else { return [] }
        return Set(chart.lines.filter { $0.from == chosen.id || $0.to == chosen.id }.flatMap { [$0.from, $0.to] }).union([chosen.id])
    }

    var body: some View {
        GeometryReader { space in
            let near = near
            ZStack {
                Canvas { context, size in draw(context, size) }.accessibilityHidden(true)
                ForEach(chart.entries) { entry in
                    if let point = chart.points[entry.id] {
                        let place = onScreen(point, space.size)
                        if CGRect(origin: .zero, size: space.size).insetBy(dx: -90, dy: -60).contains(place) {
                            mark(entry, isQuiet: chosen != nil ? !near.contains(entry.id) : kind != nil && entry.kind != kind).position(place)
                        }
                    }
                }
            }
        }
    }

    private func onScreen(_ point: CGPoint, _ size: CGSize) -> CGPoint {
        CGPoint(x: (point.x - camera.x) * camera.scale + size.width / 2, y: (point.y - camera.y) * camera.scale + size.height / 2)
    }

    private func draw(_ context: GraphicsContext, _ size: CGSize) {
        var lastLabel = -CGFloat.infinity
        for year in AtlasChart.meridians {
            let x = onScreen(CGPoint(x: AtlasChart.x(of: year), y: 0), size).x
            guard x > -60, x < size.width + 60 else { continue }
            var line = Path()
            line.move(to: CGPoint(x: x, y: 0))
            line.addLine(to: CGPoint(x: x, y: size.height))
            context.stroke(line, with: .color(.line), lineWidth: 0.5)
            guard x - lastLabel > 64 else { continue }
            lastLabel = x
            context.draw(Text(year < 0 ? "\(-year) BC" : year == 0 ? "1" : "\(year)").font(.system(size: 12)).foregroundStyle(Color.quiet), at: CGPoint(x: x + 5, y: top + 12), anchor: .leading)
        }
        for line in chart.lines {
            guard let from = chart.points[line.from], let to = chart.points[line.to] else { continue }
            let isChosen = chosen.map { $0.id == line.from || $0.id == line.to } ?? false
            var path = Path()
            path.move(to: onScreen(from, size))
            path.addLine(to: onScreen(to, size))
            context.stroke(path, with: .color(isChosen ? .ink : .ink.opacity(chosen == nil ? 0.16 : 0.05)), lineWidth: isChosen ? 1 : 0.5)
        }
    }

    private func mark(_ entry: AtlasEntry, isQuiet: Bool) -> some View {
        let links = CGFloat(min(chart.links[entry.id] ?? 0, 8))
        let isChosen = chosen?.id == entry.id
        let size = (9 + links * 1.8) * min(1.3, max(0.6, camera.scale))
        // From far away only the best connected keep their names.
        let isNamed = isChosen || camera.scale > 0.62 || (camera.scale > 0.34 && links >= 5)
        return Circle().fill(entry.kind.colour)
            .frame(width: size, height: size)
            .overlay { if isChosen { Circle().stroke(Color.ink, lineWidth: 1.5).padding(-4) } }
            .frame(width: 44, height: 44).contentShape(.rect)
            .overlay(alignment: .top) {
                if isNamed {
                    Text(entry.title).font(.system(size: 13, weight: isChosen ? .semibold : .regular)).foregroundStyle(Color.ink)
                        .lineLimit(2).multilineTextAlignment(.center).frame(width: 124).fixedSize(horizontal: false, vertical: true)
                        .offset(y: 26 + size / 2)
                }
            }
            .opacity(isQuiet ? 0.18 : 1)
            .onTapGesture { choose(entry) }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel([entry.title, entry.kind.name, entry.eraLabel].compactMap { $0 }.joined(separator: ", "))
            .accessibilityAddTraits(isChosen ? [.isButton, .isSelected] : .isButton)
            .accessibilityAction { choose(entry) }
    }
}

private struct EntryView: View {
    @Environment(Account.self) private var account
    @Environment(\.dismiss) private var dismiss
    let entry: AtlasEntry
    let choose: (AtlasEntry) -> Void

    private var links: [AtlasMedia] { entry.media.filter { $0.link != nil } }
    private var article: URL {
        URL(string: "https://en.wikipedia.org/wiki")!.appending(path: entry.article.replacingOccurrences(of: " ", with: "_"))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(entry.title).font(.title2.weight(.semibold)).padding(.trailing, 44)
                    Text([entry.kind.name, entry.eraLabel, entry.domain].compactMap { $0 }.joined(separator: ", ")).font(.subheadline).foregroundStyle(Color.quiet)
                }
                if let picture = account.atlas.pictures[entry.id].flatMap(URL.init(string:)) {
                    // The whole picture, never cropped: it is there to be looked at.
                    AsyncImage(url: picture) { $0.resizable().scaledToFit() } placeholder: { Color.panel.aspectRatio(1.4, contentMode: .fit) }
                        .frame(maxHeight: 420).frame(maxWidth: .infinity).padding(.horizontal, -16).accessibilityLabel("Picture of \(entry.title)")
                }
                if let summary = entry.summary { Text(summary).lineSpacing(4).textSelection(.enabled) }
                let others = entry.connections.compactMap { link in account.atlas.entry(titled: link.title).map { (link, $0) } }
                if !others.isEmpty {
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach(others, id: \.1.id) { link, other in
                            Button { choose(other) } label: { row(link.relationship ?? other.kind.name, other.title, "arrow.right") }
                        }
                    }
                }
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(links) { media in if let link = media.link { Link(destination: link) { row(media.mediaType, media.title, "arrow.up.right") } } }
                    Link(destination: article) { row("Wikipedia, also the source of the picture", entry.article, "arrow.up.right") }
                }
            }
            .buttonStyle(Pressable()).foregroundStyle(Color.ink).padding(16)
        }
        .overlay(alignment: .topTrailing) { IconButton("Close", systemImage: "xmark") { dismiss() }.background(Color.paper).padding(4) }
        .background(Color.paper).presentationDragIndicator(.hidden)
    }

    private func row(_ detail: String, _ title: String, _ symbol: String) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(detail).font(.footnote).foregroundStyle(Color.quiet)
                Text(title).foregroundStyle(Color.ink)
            }
            Spacer(minLength: 12)
            Image(systemName: symbol).foregroundStyle(Color.quiet)
        }
        .multilineTextAlignment(.leading).padding(.vertical, 10).frame(minHeight: 44).contentShape(.rect)
        .overlay(alignment: .bottom) { Color.line.frame(height: 1) }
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
