import SwiftUI

/// Neptino starts from a blank sheet. Ink says something, grey says it more quietly,
/// and the one colour has one meaning: this is where you are.
extension Color {
    static let paper = Color.white
    static let ink = Color(hex: "#111111")
    static let quiet = Color(hex: "#6b6b6b")
    static let line = Color(hex: "#dcdcdc")
    static let panel = Color(hex: "#f3f3f3")
    static let here = Color(hex: "#2467d4")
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
            .font(.headline).foregroundStyle(Color.paper)
            .padding(.horizontal, 20).padding(.vertical, 6).frame(minHeight: 48)
            .background(Color.ink.opacity(!isEnabled ? 0.3 : configuration.isPressed ? 0.7 : 1), in: .rect(cornerRadius: 10))
    }
}

/// Another thing that can be done there. The same shape, only its outline.
struct OutlineButton: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline).foregroundStyle(Color.ink)
            .padding(.horizontal, 20).padding(.vertical, 6).frame(minHeight: 48)
            .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Color.ink, lineWidth: 1) }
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

/// A course as a box: what it is called, how it is built, and one line on where things stand.
struct CourseBox<Foot: View>: View {
    let name: String
    let lessons: [Lesson]
    var next: Int?
    @ViewBuilder let foot: Foot

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(name).font(.title2.weight(.semibold)).foregroundStyle(Color.ink)
            Anatomy(lessons: lessons, next: next).padding(.top, 20).padding(.bottom, 24)
            foot.font(.body)
        }
        .multilineTextAlignment(.leading)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(20)
        .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Color.ink, lineWidth: 1) }
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
    }
}
