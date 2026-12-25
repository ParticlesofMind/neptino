import SwiftUI

/// Everything in the Atlas on one sheet. Time runs from left to right between meridians, a point is an entry,
/// a larger point is connected to more, and a line is a connection.
struct AtlasView: View {
    @Environment(Account.self) private var account
    @Environment(Route.self) private var route
    @Environment(\.accessibilityReduceMotion) private var isStill
    @State private var chart = AtlasChart(entries: [])
    @State private var camera = AtlasCamera(x: AtlasChart.size.width / 2, y: AtlasChart.size.height / 2, scale: 0.4)
    @State private var hasOpened = false
    @State private var chosen: AtlasEntry?
    @State private var kind: AtlasEntry.Kind?
    @State private var text = ""
    @State private var reading: AtlasEntry?
    @State private var showsSources = false
    @State private var showsReview = false
    @State private var dragStart: AtlasCamera?
    @State private var pinchStart: AtlasCamera?
    @FocusState private var isSearching: Bool

    private var atlas: Atlas { account.atlas }

    var body: some View {
        NavigationStack {
            GeometryReader { space in
                let insets = space.safeAreaInsets
                // The middle of what can be seen, not of what lies under the foot.
                let middle = CGPoint(x: insets.leading + space.size.width / 2, y: insets.top + space.size.height / 2)
                ChartSheet(chart: chart, camera: camera, middle: middle, chosen: chosen, kind: kind, top: insets.top) { choose($0) }
                    .contentShape(.rect)
                    .onTapGesture { tap(at: $0, middle) }
                    .gesture(drag).simultaneousGesture(pinch(around: middle))
                    .ignoresSafeArea()
                    .onChange(of: atlas.entries.isEmpty, initial: true) { _, isEmpty in
                        if !isEmpty, !hasOpened { hasOpened = true; camera = .whole(in: space.size) }
                    }
            }
            .background(Color.paper)
            .overlay { if atlas.entries.isEmpty { empty } }
            .safeAreaInset(edge: .bottom, spacing: 0) { if !atlas.entries.isEmpty { foot } }
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(isPresented: $showsSources) { SourcesView() }
            .navigationDestination(isPresented: $showsReview) { SourceReviewView() }
        }
        .sheet(item: $reading) { entry in EntryView(entry: entry) { other in reading = nil; choose(other) }.atlasComesHere() }
        .task { await atlas.refresh() }
        .onChange(of: atlas.entries, initial: true) { _, entries in chart = AtlasChart(entries: entries); goToAsked() }
        .sensoryFeedback(.selection, trigger: chosen)
        .onChange(of: chosen) { route.looking = chosen?.title }
        .onChange(of: route.entry, initial: true) { goToAsked() }
        .onAppear { route.looking = chosen?.title }
        .onDisappear { route.looking = nil }
    }

    /// Goes to an entry that another screen asked for.
    private func goToAsked() {
        guard let entry = route.entry.flatMap(atlas.entry(titled:)), chart.points[entry.id] != nil else { return }
        route.entry = nil
        // The sheet is set out once before it moves, or it would open on the whole again.
        hasOpened = true
        choose(entry)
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

    /// The point nearest the finger, or none when the finger is on empty paper.
    private func tap(at finger: CGPoint, _ middle: CGPoint) {
        isSearching = false
        func distance(_ entry: AtlasEntry) -> CGFloat {
            guard let point = chart.points[entry.id].map({ camera.onScreen($0, middle) }) else { return .infinity }
            return hypot(point.x - finger.x, point.y - finger.y)
        }
        if let nearest = chart.entries.min(by: { distance($0) < distance($1) }), distance(nearest) < 28 { choose(nearest) }
        else { withAnimation(.smooth(duration: 0.25)) { chosen = nil } }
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

    private func pinch(around middle: CGPoint) -> some Gesture {
        MagnifyGesture()
            .onChanged { pinch in
                let start = pinchStart ?? camera
                pinchStart = start
                let scale = min(2, max(AtlasCamera.farthest, start.scale * pinch.magnification))
                // What is between the fingers stays between them.
                let away = CGSize(width: pinch.startLocation.x - middle.x, height: pinch.startLocation.y - middle.y)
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
                TextField("Find in the Atlas", text: $text, prompt: .prompt("Find in the Atlas")).focused($isSearching).submitLabel(.search).autocorrectionDisabled()
                    .padding(.leading, 8).frame(minHeight: 44)
                    .onSubmit { if let first = found.first { choose(first) } }
                if isSearching { Button("Close") { isSearching = false; text = "" }.frame(minHeight: 44) }
                else {
                    IconButton("Review sources", systemImage: "checklist") { showsReview = true }
                    IconButton("Bring in material", systemImage: "plus") { showsSources = true }
                }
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
                        Text(entry.title).font(.headline).reads().frame(maxWidth: .infinity, alignment: .leading)
                        Image(systemName: "arrow.up").foregroundStyle(Color.ink)
                    }
                    Text([entry.kind.name, entry.eraLabel].compactMap { $0 }.joined(separator: ", ")).font(.subheadline).foregroundStyle(Color.quiet)
                    if let summary = entry.summary { Text(summary).reads().lineLimit(3) }
                }
                .foregroundStyle(Color.ink).multilineTextAlignment(.leading).padding(.top, 12).padding(.trailing, 8).contentShape(.rect)
            }
            .buttonStyle(Pressable()).accessibilityHint("Opens the whole entry")
            if account.atlasAnswers {
                Button("Ask Atlas about \(entry.title)") { route.summonAtlas(about: entry.title) }
                    .buttonStyle(Pressable()).foregroundStyle(Color.here).frame(minHeight: 44)
            }
            let others = atlas.neighbours(of: entry)
            if !others.isEmpty {
                ScrollView(.horizontal) {
                    HStack(alignment: .top, spacing: 20) {
                        ForEach(others, id: \.entry.id) { relationship, other in
                            Button { choose(other) } label: {
                                VStack(alignment: .leading, spacing: 0) {
                                    if let relationship { Text(relationship).font(.footnote).foregroundStyle(Color.quiet) }
                                    Text(other.title).font(.subheadline).reads().foregroundStyle(Color.here)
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
    /// The Atlas's own colours, one for each sort of thing, so the key never shows two sorts alike.
    var colour: Color {
        switch self {
        case .person: Color(hex: "#6b8fc4")
        case .place, .institution: Color(hex: "#8a7f9e")
        case .work: Color(hex: "#b87c5c")
        case .event: Color(hex: "#b87070")
        case .concept, .movement: Color(hex: "#a89450")
        case .technology, .process, .instance: Color(hex: "#5c9970")
        }
    }
}

/// Where the sheet is seen from.
struct AtlasCamera: Equatable {
    static let farthest: CGFloat = 0.16
    var x, y, scale: CGFloat

    /// The whole sheet at once, with room around it for the outer names and years.
    static func whole(in space: CGSize) -> AtlasCamera {
        let sheet = AtlasChart.size
        return AtlasCamera(x: sheet.width / 2, y: sheet.height / 2, scale: max(farthest, 0.88 * min(space.width / sheet.width, space.height / sheet.height)))
    }

    func onScreen(_ point: CGPoint, _ middle: CGPoint) -> CGPoint {
        CGPoint(x: (point.x - x) * scale + middle.x, y: (point.y - y) * scale + middle.y)
    }

    func moved(by drag: CGSize) -> AtlasCamera { AtlasCamera(x: x - drag.width / scale, y: y - drag.height / scale, scale: scale).kept }
    /// Never off the sheet.
    var kept: AtlasCamera {
        AtlasCamera(x: min(AtlasChart.size.width, max(0, x)), y: min(AtlasChart.size.height, max(0, y)), scale: scale)
    }
}

/// Where each entry stands, worked out once: across by its year, and down by its field, far enough apart to read.
struct AtlasChart {
    static let size = CGSize(width: 1900, height: 2700)
    /// Busy centuries get more of the sheet than quiet ones.
    private static let scaleOfTime: [(year: CGFloat, x: CGFloat)] = [
        (-3000, 80), (-800, 160), (0, 350), (500, 440), (1000, 500), (1400, 620), (1500, 800), (1600, 1100),
        (1700, 1290), (1800, 1430), (1900, 1610), (2000, 1800), (2100, 1840),
    ]
    static let meridians = [-500, 0, 500, 1000, 1400, 1500, 1600, 1700, 1800, 1900, 2000]

    private(set) var entries: [AtlasEntry] = []
    private(set) var points: [String: CGPoint] = [:]
    private(set) var lines: [(from: String, to: String)] = []
    private(set) var links: [String: Int] = [:]
    /// The best connected first.
    private(set) var ranked: [AtlasEntry] = []
    /// How long each name is when written on one line.
    private(set) var lengths: [String: CGFloat] = [:]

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

        let sans = UIFont.systemFont(ofSize: 13)
        let hand = [NSAttributedString.Key.font: sans.fontDescriptor.withDesign(.serif).map { UIFont(descriptor: $0, size: 13) } ?? sans]
        for entry in entries { lengths[entry.id] = ceil((entry.title as NSString).size(withAttributes: hand).width) }
        ranked = entries.sorted { (links[$0.id] ?? 0, $1.id) > (links[$1.id] ?? 0, $0.id) }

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
private struct ChartSheet: View, Animatable {
    let chart: AtlasChart
    var camera: AtlasCamera
    var middle: CGPoint
    let chosen: AtlasEntry?
    let kind: AtlasEntry.Kind?
    let top: CGFloat
    let choose: (AtlasEntry) -> Void

    nonisolated var animatableData: AnimatablePair<CGPoint.AnimatableData, AnimatablePair<CGFloat, CGPoint.AnimatableData>> {
        get { AnimatablePair(CGPoint(x: camera.x, y: camera.y).animatableData, AnimatablePair(camera.scale, middle.animatableData)) }
        set {
            camera = AtlasCamera(x: newValue.first.first, y: newValue.first.second, scale: newValue.second.first)
            middle.animatableData = newValue.second.second
        }
    }

    private var near: Set<String> {
        guard let chosen else { return [] }
        return Set(chart.lines.filter { $0.from == chosen.id || $0.to == chosen.id }.flatMap { [$0.from, $0.to] }).union([chosen.id])
    }

    var body: some View {
        GeometryReader { space in
            let near = near
            let names = names(near: near)
            ZStack {
                Canvas { context, size in draw(context, size) }.accessibilityHidden(true)
                ForEach(chart.entries) { entry in
                    if let point = chart.points[entry.id] {
                        let place = camera.onScreen(point, middle)
                        if CGRect(origin: .zero, size: space.size).insetBy(dx: -90, dy: -60).contains(place) {
                            mark(entry, name: names[entry.id], isQuiet: chosen != nil ? !near.contains(entry.id) : kind != nil && entry.kind != kind).position(place)
                        }
                    }
                }
                Canvas { context, size in drawYears(context, size) }.frame(height: top + 24)
                    .frame(maxHeight: .infinity, alignment: .top).accessibilityHidden(true)
            }
        }
    }

    /// Where each name stands, seen from its point. The chosen one comes first, then those of the
    /// chosen kind, then the best connected, under its point or else beside, above or at a corner of it. A name that would cover another name or a point is left out.
    /// The dark lines of the chosen one pass beside the names wherever there is a place for that.
    private func names(near: Set<String>) -> [String: CGSize] {
        let places = chart.points.mapValues { camera.onScreen($0, .zero) }
        // Points of the other kinds are faint, so a name may cross them.
        let shown = Set(chart.entries.filter { kind == nil || $0.kind == kind }.map(\.id))
        let inTheWay = places.filter { shown.contains($0.key) }
        let others = chart.ranked.filter { $0.id != chosen?.id }
        let ranked = chosen != nil ? others.filter { near.contains($0.id) } + others.filter { !near.contains($0.id) }
            : kind == nil ? others : others.filter { $0.kind == kind } + others.filter { $0.kind != kind }
        let start = chosen.flatMap { places[$0.id] }
        let ends = near.filter { $0 != chosen?.id }.compactMap { places[$0] }
        var taken: [CGRect] = [], names: [String: CGSize] = [:]
        for (rank, entry) in ((chosen.map { [$0] } ?? []) + ranked).enumerated() {
            guard let place = places[entry.id], var length = chart.lengths[entry.id] else { continue }
            // The chosen one is written bolder, and so a little wider.
            if entry.id == chosen?.id { length *= 1.08 }
            let widest = widest(entry)
            let width = length > widest ? min(widest, length * 0.66) : length, height: CGFloat = length > widest ? 34 : 18
            let ring: CGFloat = entry.id == chosen?.id ? 5 : 0
            let down = dot(entry) / 2 + ring + 3 + height / 2, across = dot(entry) / 2 + ring + 5 + width / 2
            var best: (away: CGSize, name: CGRect, crossed: Int, lines: Int)?
            for away in [CGSize(width: 0, height: down), CGSize(width: across, height: 0), CGSize(width: -across, height: 0), CGSize(width: 0, height: -down),
                         CGSize(width: across, height: down), CGSize(width: -across, height: down), CGSize(width: across, height: -down), CGSize(width: -across, height: -down)] {
                let name = CGRect(x: place.x + away.width - width / 2, y: place.y + away.height - height / 2, width: width, height: height)
                // Seen whole, a name also stays inside the screen. Closer up it may run off, as the sheet itself does.
                guard camera.scale > 0.3 || abs(place.x + away.width) + width / 2 < middle.x - 4 || entry.id == chosen?.id else { continue }
                guard entry.id == chosen?.id || !taken.contains(where: { $0.intersects(name) }) else { continue }
                let crossed = inTheWay.filter { $0.key != entry.id && name.insetBy(dx: -3, dy: -3).contains($0.value) }.count
                let lines = start.map { start in ends.filter { name.insetBy(dx: -2, dy: 0).isCrossed(from: start, to: $0) }.count } ?? 0
                if best.map({ (crossed, lines) < ($0.crossed, $0.lines) }) ?? true { best = (away, name, crossed, lines) }
                if crossed == 0, lines == 0 { break }
            }
            // The best connected are always named, over as few points as can be. The rest only where there is room.
            guard let best, best.crossed == 0 || rank < 6 else { continue }
            taken.append(best.name)
            names[entry.id] = best.away
        }
        return names
    }

    /// How wide a name may be before it takes a second line. The chosen one is bolder and is never cut short.
    private func widest(_ entry: AtlasEntry) -> CGFloat { entry.id == chosen?.id ? 156 : 124 }

    private func dot(_ entry: AtlasEntry) -> CGFloat {
        (9 + CGFloat(min(chart.links[entry.id] ?? 0, 8)) * 1.8) * min(1.3, max(0.6, camera.scale))
    }

    /// The years, on their own strip so that nothing passes behind them or the clock.
    private func drawYears(_ context: GraphicsContext, _ size: CGSize) {
        context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(.paper))
        var lastLabel = -CGFloat.infinity
        for year in AtlasChart.meridians {
            let x = camera.onScreen(CGPoint(x: AtlasChart.x(of: year), y: 0), middle).x
            guard x > -60, x < size.width + 60 else { continue }
            guard x - lastLabel > 64 else { continue }
            lastLabel = x
            context.draw(Text(year < 0 ? String(-year) + " BC" : year == 0 ? "1" : String(year)).font(.system(size: 12)).foregroundStyle(Color.quiet), at: CGPoint(x: x + 5, y: top + 12), anchor: .leading)
        }
    }

    private func draw(_ context: GraphicsContext, _ size: CGSize) {
        for year in AtlasChart.meridians {
            let x = camera.onScreen(CGPoint(x: AtlasChart.x(of: year), y: 0), middle).x
            guard x > -60, x < size.width + 60 else { continue }
            var line = Path()
            line.move(to: CGPoint(x: x, y: 0))
            line.addLine(to: CGPoint(x: x, y: size.height))
            context.stroke(line, with: .color(.line), lineWidth: 0.5)
        }
        for line in chart.lines {
            guard let from = chart.points[line.from], let to = chart.points[line.to] else { continue }
            let isChosen = chosen.map { $0.id == line.from || $0.id == line.to } ?? false
            var path = Path()
            path.move(to: camera.onScreen(from, middle))
            path.addLine(to: camera.onScreen(to, middle))
            context.stroke(path, with: .color(isChosen ? .ink : .ink.opacity(chosen == nil ? 0.16 : 0.05)), lineWidth: isChosen ? 1 : 0.5)
        }
    }

    private func mark(_ entry: AtlasEntry, name: CGSize?, isQuiet: Bool) -> some View {
        let isChosen = chosen?.id == entry.id
        let size = dot(entry)
        return Circle().fill(entry.kind.colour)
            .frame(width: size, height: size)
            .overlay { if isChosen { Circle().stroke(Color.ink, lineWidth: 1.5).padding(-4) } }
            .frame(width: 44, height: 44).contentShape(.rect)
            .overlay {
                if let name {
                    Text(entry.title).font(.system(size: 13, weight: isChosen ? .semibold : .regular, design: .serif)).foregroundStyle(Color.ink)
                        .lineLimit(2).multilineTextAlignment(.center).frame(width: widest(entry)).fixedSize(horizontal: false, vertical: true)
                        .offset(name)
                }
            }
            .opacity(isQuiet ? 0.18 : 1)
            .allowsHitTesting(false)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel([entry.title, entry.kind.name, entry.eraLabel].compactMap { $0 }.joined(separator: ", "))
            .accessibilityAddTraits(isChosen ? [.isButton, .isSelected] : .isButton)
            .accessibilityAction { choose(entry) }
    }
}

private extension CGRect {
    /// Whether a straight line passes through, found by cutting the line at each side in turn.
    func isCrossed(from a: CGPoint, to b: CGPoint) -> Bool {
        var (first, last): (CGFloat, CGFloat) = (0, 1)
        for (start, way, low, high) in [(a.x, b.x - a.x, minX, maxX), (a.y, b.y - a.y, minY, maxY)] {
            if abs(way) < 0.001 { if start < low || start > high { return false }; continue }
            let (one, other) = ((low - start) / way, (high - start) / way)
            (first, last) = (max(first, min(one, other)), min(last, max(one, other)))
        }
        return first < last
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
                    Text(entry.title).font(.title2.weight(.semibold)).reads().padding(.trailing, 44)
                    Text([entry.kind.name, entry.eraLabel, entry.domain].compactMap { $0 }.joined(separator: ", ")).font(.subheadline).foregroundStyle(Color.quiet)
                }
                if let picture = account.atlas.pictures[entry.id].flatMap(URL.init(string:)) {
                    // The whole picture, never cropped: it is there to be looked at.
                    AsyncImage(url: picture) { $0.resizable().scaledToFit() } placeholder: { Color.panel.aspectRatio(1.4, contentMode: .fit) }
                        .frame(maxHeight: 420).frame(maxWidth: .infinity).padding(.horizontal, -16).accessibilityLabel("Picture of \(entry.title)")
                }
                if let summary = entry.summary { Text(summary).reads().lineSpacing(4).textSelection(.enabled) }
                let others = account.atlas.neighbours(of: entry)
                if !others.isEmpty {
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach(others, id: \.entry.id) { relationship, other in
                            Button { choose(other) } label: { row(relationship ?? other.kind.name, other.title, "arrow.right") }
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
                Text(title).reads().foregroundStyle(Color.ink)
            }
            Spacer(minLength: 12)
            Image(systemName: symbol).foregroundStyle(Color.quiet)
        }
        .multilineTextAlignment(.leading).padding(.vertical, 10).frame(minHeight: 44).contentShape(.rect)
        .overlay(alignment: .bottom) { Color.line.frame(height: 1) }
    }
}

/// The site's source review: what was brought in, waiting to be checked and let into the Atlas.
private struct SourceReviewView: View {
    var body: some View {
        PageHost(url: Site.page("/teacher/atlas/repository")) { page in
            WebPageView(page: page, bottomSpace: 96).ignoresSafeArea(edges: .bottom).overlay { PageCover(page: page) }
        }
        .navigationTitle("Source review").navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(Color.paper, for: .navigationBar)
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
