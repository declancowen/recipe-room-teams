import SwiftUI

extension Tokens {
  static func tintOf(_ n: Int) -> ThemeColor {
    [tint0, tint1, tint2, tint3, tint4, tint5, tint6, tint7, tint8, tint9][((n % 10) + 10) % 10]
  }
  /// The same tint, dark or light enough to read on a wash of itself.
  static func inkOf(_ n: Int) -> ThemeColor {
    [
      tint0Ink, tint1Ink, tint2Ink, tint3Ink, tint4Ink, tint5Ink, tint6Ink, tint7Ink, tint8Ink,
      tint9Ink,
    ][((n % 10) + 10) % 10]
  }
}
/// How much of a tint a mark stands on: 16% on light, 20% on dark, as the web.
struct Wash: ShapeStyle {
  let color: Color
  func resolve(in environment: EnvironmentValues) -> some ShapeStyle {
    color.opacity(environment.colorScheme == .dark ? 0.2 : 0.16)
  }
}

struct Avatar: View {
  let face: DisplayFace
  let size: CGFloat
  @ScaledMetric(relativeTo: .body) private var unit: CGFloat = 1
  init(face: DisplayFace, size: CGFloat = Metrics.face) {
    self.face = face
    self.size = size
  }
  init(initials: String, tint: Int = 9, large: Bool = false) {
    self.init(
      face: .init(id: initials, name: initials, tint: tint),
      size: large ? Metrics.avatar * 2 : Metrics.avatar)
  }
  var body: some View {
    // Faces grow with the text, but not past half as much again: at the largest
    // sizes the words beside them need the room.
    let side = size * min(unit, 1.5)
    ZStack {
      Circle().fill(Tokens.surface.color)
      Circle().fill(Tokens.tintOf(face.tint).color.opacity(0.17))
      Text(face.initials).font(.custom("Geist-SemiBold", fixedSize: side * 0.4))
        .foregroundStyle(Tokens.inkOf(face.tint).color).lineLimit(1).minimumScaleFactor(0.6)
      if let picture = face.picture {
        AsyncImage(url: picture) { $0.resizable().scaledToFill() } placeholder: { Color.clear }
      }
    }
    .frame(width: side, height: side).clipShape(Circle())
    .accessibilityElement().accessibilityLabel(face.name)
  }
}
/// Several people in the room of one and a bit, and how many more there are.
struct Faces: View {
  let faces: [DisplayFace]
  var size: CGFloat = Metrics.face
  var limit = 3
  var body: some View {
    if !faces.isEmpty {
      let shown = Array(faces.prefix(faces.count > limit ? limit - 1 : limit))
      HStack(spacing: -size * 0.28) {
        ForEach(shown) { face in
          Avatar(face: face, size: size).padding(1.5).background(
            Tokens.surface.color, in: Circle())
        }
        if faces.count > shown.count {
          Text("+\(faces.count - shown.count)").roomType(.badge).fontWeight(.medium)
            .foregroundStyle(Tokens.ink2.color).fixedSize().padding(.horizontal, 5)
            .frame(minWidth: size, minHeight: size)
            .background(Tokens.sunken.color, in: Capsule()).padding(1.5)
            .background(Tokens.surface.color, in: Capsule())
        }
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(faces.map(\.name).joined(separator: ", "))
    }
  }
}
/// A project's mark: a glyph in its own colour on a wash of it.
struct Tile: View {
  let icon: Icon
  var tint: Int?
  var size: CGFloat = Metrics.tile
  @ScaledMetric(relativeTo: .body) private var unit: CGFloat = 1
  var body: some View {
    let side = size * min(unit, 1.5)
    Glyph(icon, size: size * 0.6, color: tint.map { Tokens.inkOf($0).color } ?? Tokens.ink2.color)
      .frame(width: side, height: side)
      .background(
        Wash(color: tint.map { Tokens.tintOf($0).color } ?? Tokens.ink3.color),
        in: RoundedRectangle(cornerRadius: size >= 32 ? Tokens.rCard : Tokens.rField))
      .accessibilityHidden(true)
  }
}
struct StatusMark: View {
  let status: DisplayStatus
  var size: CGFloat = Metrics.glyph
  var body: some View {
    Glyph(
      status.icon, size: size,
      color: status.tint == 9 ? Tokens.ink3.color : Tokens.tintOf(status.tint).color
    ).accessibilityHidden(false).accessibilityLabel(status.name)
  }
}
/// Three bands that fill from the foot; urgent is the whole shape in the one
/// warm colour, with the mark cut out (`web/src/ui/kit/priority.tsx`).
struct PriorityMark: View {
  let priority: DisplayPriority?
  var size: CGFloat = 16
  @ScaledMetric(relativeTo: .body) private var unit: CGFloat = 1
  var body: some View {
    Canvas { context, canvas in
      let fit = CGAffineTransform(scaleX: canvas.width / 16, y: canvas.height / 16)
      func part(_ text: String) -> Path { Drawn.outline(text).applying(fit) }
      if priority == .urgent {
        let shape = part("M8 1.5L13.63 4.75L13.63 11.25L8 14.5L2.37 11.25L2.37 4.75Z")
        context.fill(shape, with: .color(Tokens.due.color))
        context.stroke(
          shape, with: .color(Tokens.due.color),
          style: .init(lineWidth: canvas.width * 0.075, lineJoin: .round))
        context.blendMode = .destinationOut
        context.fill(
          Path(
            roundedRect: CGRect(x: 7.1, y: 3.9, width: 1.8, height: 5.1).applying(fit),
            cornerRadius: canvas.width * 0.056), with: .color(.black))
        context.fill(
          Path(ellipseIn: CGRect(x: 6.95, y: 10.3, width: 2.1, height: 2.1).applying(fit)),
          with: .color(.black))
      } else {
        let lit = priority == .high ? 3 : priority == .medium ? 2 : priority == .low ? 1 : 0
        let bands = [
          "M2.37 10.25L13.63 10.25L13.63 11.25L8 14.5L2.37 11.25Z",
          "M2.37 6.75L13.63 6.75L13.63 9.25L2.37 9.25Z",
          "M8 1.5L13.63 4.75L13.63 5.75L2.37 5.75L2.37 4.75Z",
        ]
        for (index, band) in bands.enumerated() {
          context.fill(
            part(band), with: .color(Tokens.ink2.color.opacity(index < lit ? 1 : 0.3)))
        }
      }
    }
    .frame(width: size * unit, height: size * unit).compositingGroup()
    .accessibilityElement().accessibilityLabel(priority?.title ?? NativeWords.noPriority)
  }
}
/// A label is whole or it is not drawn. It wraps before it is ever cut.
struct LabelPill: View {
  let label: DisplayLabel
  var body: some View {
    Text(label.name).roomType(.caption).fontWeight(.medium)
      .foregroundStyle(Tokens.inkOf(label.tint).color)
      .padding(.horizontal, 7).padding(.vertical, 2)
      .background(
        Wash(color: Tokens.tintOf(label.tint).color), in: RoundedRectangle(cornerRadius: Tokens.rPill))
  }
}
struct CountPill: View {
  let count: Int
  var loud = false
  var body: some View {
    Text(count > 99 ? "99+" : String(count)).roomType(.badge).fontWeight(.semibold).monospacedDigit()
      .foregroundStyle(loud ? Tokens.onAccent.color : Tokens.ink.color).fixedSize()
      .padding(.horizontal, 6).frame(minWidth: 20, minHeight: 20)
      .background(loud ? Tokens.accent.color : Tokens.track.color, in: Capsule())
  }
}
struct ProgressLine: View {
  let share: Double
  var body: some View {
    Capsule().fill(Tokens.track.color).frame(height: 4).overlay(alignment: .leading) {
      GeometryReader { room in
        Capsule().fill(Tokens.accent.color)
          .frame(width: share <= 0 ? 0 : max(4, room.size.width * min(share, 1)))
      }
    }.accessibilityHidden(true)
  }
}
/// Lays words and chips along a line and starts another when one is full, so
/// nothing in it has to be cut. SwiftUI has no flowing stack of its own.
struct Flow: Layout {
  let spacing: CGFloat
  let line: CGFloat
  @MainActor init(spacing: CGFloat = Metrics.small, line: CGFloat = Metrics.small) {
    self.spacing = spacing
    self.line = line
  }
  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    place(subviews, width: proposal.width ?? .infinity).size
  }
  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    for (view, frame) in zip(subviews, place(subviews, width: bounds.width).frames) {
      view.place(
        at: .init(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY),
        proposal: .init(width: frame.width, height: frame.height))
    }
  }
  private func place(_ subviews: Subviews, width: CGFloat) -> (size: CGSize, frames: [CGRect]) {
    var rows = [[(Int, CGSize)]]()
    var x: CGFloat = 0
    for (index, view) in subviews.enumerated() {
      var size = view.sizeThatFits(.unspecified)
      if size.width > width { size = view.sizeThatFits(.init(width: width, height: nil)) }
      if rows.isEmpty || x + size.width > width + 0.5 {
        rows.append([])
        x = 0
      }
      rows[rows.count - 1].append((index, size))
      x += size.width + spacing
    }
    var frames = Array(repeating: CGRect.zero, count: subviews.count)
    var y: CGFloat = 0
    var widest: CGFloat = 0
    for row in rows {
      let height = row.map(\.1.height).max() ?? 0
      var x: CGFloat = 0
      for (index, size) in row {
        frames[index] = .init(
          x: x, y: y + (height - size.height) / 2, width: size.width, height: size.height)
        x += size.width + spacing
      }
      widest = max(widest, x - spacing)
      y += height + line
    }
    return (.init(width: max(0, widest), height: max(0, y - line)), frames)
  }
}
