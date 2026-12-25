import SwiftUI

/// Folio, Neptino's design system: warm paper and ink, by day and by night, with the values of the site's `globals.css`.
/// Ink says something, grey says it more quietly, and the one colour has one meaning: this is where you are.
extension Color {
    static let paper = Color(day: "#faf8f3", night: "#151412")
    static let ink = Color(day: "#1c1a17", night: "#e9e4d8")
    static let quiet = Color(day: "#746e64", night: "#948c7f")
    static let line = Color(day: "#d9d4ca", night: "#322f2a")
    static let panel = Color(day: "#f2eee6", night: "#1b1a17")
    /// The night's blue is lighter, or it could not be read on dark paper.
    static let here = Color(day: "#2467d4", night: "#7da9f0")
    static let wrong = Color(day: "#a33a2a", night: "#e08a7a")

    init(day: String, night: String) {
        let (day, night) = (UIColor(Color(hex: day)), UIColor(Color(hex: night)))
        self.init(uiColor: UIColor { $0.userInterfaceStyle == .dark ? night : day })
    }
}

extension Text {
    /// What a field is for, while it is empty. The system's own grey is too faint on this paper.
    static func prompt(_ words: String) -> Text { Text(words).foregroundStyle(Color.quiet) }
}

extension CGFloat {
    /// Fields and quiet grounds are almost square, as on the site.
    static let corner: CGFloat = 4
}

extension View {
    /// What a person reads is set in the serif. Labels and controls stay in the sans.
    func reads() -> some View { fontDesign(.serif) }

    /// For the whole of a list: its rows are the paper too, not the system's black or white.
    func onPaper() -> some View { listRowBackground(Color.paper).listRowSeparatorTint(Color.line).foregroundStyle(Color.ink) }

    /// One thing after another down a page: a rule and space keep them apart, not a box.
    func ruled() -> some View {
        padding(.top, 14).padding(.bottom, 18).frame(maxWidth: .infinity, alignment: .leading)
            .overlay(alignment: .top) { Color.line.frame(height: 1) }.contentShape(.rect)
    }

    /// Says what the words under it are, and no more: small, in capitals, grey.
    func label() -> some View {
        font(.caption).fontDesign(.default).fontWeight(.regular).textCase(.uppercase).tracking(0.9).foregroundStyle(Color.quiet)
    }
}

/// Where a piece of content is: lesson 2, part 1 is 2.1.
struct Address: Equatable {
    let order: Int
    var part = 0
    /// Going to the same place twice is still going there.
    var id = UUID()

    var text: String { "\(order).\(part + 1)" }
}

/// The one thing to do on a screen.
struct SolidButton: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body).fontDesign(.default).foregroundStyle(Color.paper)
            .padding(.horizontal, 20).padding(.vertical, 6).frame(minHeight: 48)
            .background(Color.ink.opacity(!isEnabled ? 0.3 : configuration.isPressed ? 0.7 : 1), in: .capsule)
    }
}

/// Another thing that can be done there. The same shape, only its outline.
struct OutlineButton: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body).fontDesign(.default).foregroundStyle(Color.ink)
            .padding(.horizontal, 20).padding(.vertical, 6).frame(minHeight: 48)
            .overlay { Capsule().strokeBorder(Color.ink, lineWidth: 1) }
            .contentShape(.rect).opacity(!isEnabled ? 0.3 : configuration.isPressed ? 0.5 : 1)
    }
}

struct Pressable: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View { configuration.label.contentShape(.rect).opacity(configuration.isPressed ? 0.5 : 1) }
}

struct IconButton: View {
    let title: String
    let symbol: String
    let action: () -> Void

    init(_ title: String, systemImage: String, action: @escaping () -> Void) { (self.title, symbol, self.action) = (title, systemImage, action) }

    var body: some View {
        Button(action: action) { Image(systemName: symbol).font(.system(size: 18)).foregroundStyle(Color.ink).frame(width: 44, height: 44).contentShape(.rect) }
            .buttonStyle(Pressable()).accessibilityLabel(title)
    }
}

/// How far a part is: a ring to begin with, a full dot when its tasks are handed in.
struct PartDot: View {
    let part: LessonPart
    var isHere = false
    var size: CGFloat = 9

    var body: some View {
        let share = part.tasks == 0 ? 0 : min(1, Double(part.handedIn) / Double(part.tasks))
        let colour = isHere ? Color.here : .ink
        Circle().strokeBorder(colour.opacity(part.tasks == 0 && !isHere ? 0.35 : 1), lineWidth: 1)
            .background { Circle().fill(colour).scaleEffect(share) }
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}

/// A course as it is: a column for each lesson, a dot for each of its parts.
struct Anatomy: View {
    let lessons: [Lesson]
    var next: Int?

    var body: some View {
        HStack(alignment: .top, spacing: 0) {
            ForEach(lessons) { lesson in
                VStack(spacing: 6) {
                    ForEach(lesson.parts.indices, id: \.self) { PartDot(part: lesson.parts[$0], isHere: lesson.order == next) }
                    if lesson.parts.isEmpty { Rectangle().fill(Color.line).frame(width: 9, height: 1).frame(height: 9) }
                }
                .frame(maxWidth: 26, alignment: .leading)
            }
        }
        .accessibilityHidden(true)
    }
}

/// A course under its rule: what it is called, how it is built, and one line on where things stand.
struct CourseBox<Foot: View>: View {
    let name: String
    let lessons: [Lesson]
    var next: Int?
    @ViewBuilder let foot: Foot

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(name).font(.title.weight(.semibold)).reads().foregroundStyle(Color.ink)
            Anatomy(lessons: lessons, next: next).padding(.top, 20).padding(.bottom, 24)
            foot.font(.body)
        }
        .multilineTextAlignment(.leading)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, 16).padding(.bottom, 24)
        .overlay(alignment: .top) { Color.ink.frame(height: 1) }
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
    }
}
