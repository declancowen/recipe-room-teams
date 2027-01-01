import SwiftUI

public enum Icon: String, CaseIterable, Sendable {
  case task, projects, chat, search, more, bell, person, people, settings, plus, close, back, next,
    send, attachment, calendar, doc, board, timeline, reports, check, statusBacklog, priority,
    label, clock, thread, emoji, globe, link, warning, archive, folder, expand, collapse, filter,
    compose, image, play
  case bellOff, choose, down, list, statusOpen, statusStarted, statusDoing, statusReview,
    statusStopped, blocked, history, comment, at, format, sort, group, announce, channel, cycle,
    spark, lock, eye, pin, trash, download, code, quote, sun, moon, contrast, copy
  // A project's own mark is one of these, as on the web.
  case rocket, briefcase, palette, target, bolt, camera, book, star, heart, home, bag, leaf, music

  /// Apple's nearest drawing, for a system menu or swipe action, which draw
  /// their own symbols. Everything Recipe Room draws uses `web`.
  public var symbol: String {
    switch self {
    case .task: "checkmark.circle"
    case .projects, .folder: "folder"
    case .chat: "bubble.left.and.bubble.right"
    case .search: "magnifyingglass"
    case .more: "ellipsis"
    case .bell: "bell"
    case .bellOff: "bell.slash"
    case .person: "person"
    case .people: "person.2"
    case .settings: "gearshape"
    case .plus: "plus"
    case .close: "xmark"
    case .back: "chevron.left"
    case .next: "chevron.right"
    case .down: "chevron.down"
    case .choose: "chevron.up.chevron.down"
    case .send: "paperplane"
    case .attachment: "paperclip"
    case .calendar: "calendar"
    case .doc: "doc.text"
    case .list: "list.bullet"
    case .board: "rectangle.split.3x1"
    case .timeline: "chart.bar.xaxis"
    case .reports: "chart.bar"
    case .check: "checkmark"
    case .statusBacklog: "circle.dashed"
    case .statusOpen: "circle"
    case .statusStarted, .statusDoing, .statusReview: "circle.lefthalf.filled"
    case .statusStopped: "xmark.circle"
    case .priority: "flag"
    case .label: "tag"
    case .clock: "clock"
    case .blocked: "hourglass"
    case .history: "clock.arrow.circlepath"
    case .thread: "arrowshape.turn.up.left"
    case .comment: "text.bubble"
    case .emoji: "face.smiling"
    case .at: "at"
    case .format: "textformat"
    case .globe: "globe"
    case .link: "link"
    case .warning: "exclamationmark.triangle"
    case .archive: "archivebox"
    case .expand: "arrow.up.left.and.arrow.down.right"
    case .collapse: "sidebar.right"
    case .filter: "slider.horizontal.3"
    case .sort: "arrow.up.arrow.down"
    case .group: "square.split.1x2"
    case .compose: "square.and.pencil"
    case .image: "photo"
    case .play: "play.circle"
    case .announce: "megaphone"
    case .channel: "number"
    case .cycle: "arrow.triangle.2.circlepath"
    case .spark: "sparkles"
    case .lock: "lock"
    case .eye: "eye"
    case .pin: "pin"
    case .trash: "trash"
    case .download: "square.and.arrow.down"
    case .code: "chevron.left.forwardslash.chevron.right"
    case .quote: "text.quote"
    case .sun: "sun.max"
    case .moon: "moon"
    case .contrast: "circle.lefthalf.filled"
    case .copy: "doc.on.doc"
    case .rocket, .briefcase, .palette, .target, .bolt, .camera, .book, .star, .heart, .home, .bag,
      .leaf, .music:
      "square.dashed"
    }
  }
}

/// The web's name for each (`web/src/ui/glyphs.tsx`). `drawings.mjs` reads this
/// list to generate `Drawings`, so keep each answer on its `case` line.
extension Icon {
  var web: String {
    switch self {
    case .task: "tasks"
    case .projects, .folder, .archive: "folder"
    case .chat: "chat"
    case .search: "search"
    case .more: "ellipsis"
    case .bell: "bell"
    case .bellOff: "bellOff"
    case .person: "person"
    case .people: "people"
    case .settings: "gear"
    case .plus: "plus"
    case .close: "close"
    case .back: "chevL"
    case .next: "chevR"
    case .down: "chevR"
    case .choose: "updown"
    case .send: "send"
    case .attachment: "clip"
    case .calendar: "cal"
    case .doc: "doc"
    case .list: "listView"
    case .board: "board"
    case .timeline: "timeline"
    case .reports: "chart"
    case .check: "check"
    case .statusBacklog: "statusBacklog"
    case .statusOpen: "statusOpen"
    case .statusStarted: "statusStarted"
    case .statusDoing: "statusDoing"
    case .statusReview: "statusReview"
    case .statusStopped: "statusStopped"
    case .priority: "flag"
    case .label: "tag"
    case .clock: "clock"
    case .blocked: "wait"
    case .history: "history"
    case .thread: "reply"
    case .comment: "bubble"
    case .emoji: "smile"
    case .at: "at"
    case .format: "type"
    case .globe: "globe"
    case .link: "link"
    case .warning: "offline"
    case .expand: "grow"
    case .collapse: "peekSide"
    case .filter: "sliders"
    case .sort: "sort"
    case .group: "group"
    case .compose: "compose"
    case .image: "image"
    case .play: "chevR"
    case .announce: "megaphone"
    case .channel: "hash"
    case .cycle: "cycle"
    case .spark: "spark"
    case .lock: "lock"
    case .eye: "eye"
    case .pin: "pin"
    case .trash: "trash"
    case .download: "download"
    case .code: "code"
    case .quote: "quote"
    case .sun: "sun"
    case .moon: "moon"
    case .contrast: "contrast"
    case .copy: "copy"
    case .rocket: "rocket"
    case .briefcase: "briefcase"
    case .palette: "palette"
    case .target: "target"
    case .bolt: "bolt"
    case .camera: "camera"
    case .book: "book"
    case .star: "star"
    case .heart: "heart"
    case .home: "home"
    case .bag: "bag"
    case .leaf: "leaf"
    case .music: "music"
    }
  }
}

/// A generated drawing, read once: marks of one style are one path.
struct Drawn {
  struct Part {
    let style: String
    let path: Path
  }
  let box: CGRect
  let parts: [Part]
  private static var kept = [String: Drawn]()
  static func glyph(_ name: String) -> Drawn { read("g/" + name, Drawings.glyphs[name]) }
  static func art(_ name: String) -> Drawn { read("a/" + name, Drawings.art[name], merge: false) }
  private static func read(
    _ key: String, _ source: (box: CGRect, marks: [Drawings.Mark])?, merge: Bool = true
  ) -> Drawn {
    if let found = kept[key] { return found }
    var parts = [Part]()
    for mark in source?.marks ?? [] {
      var path = outline(mark.path)
      if merge, let last = parts.last, last.style == mark.style {
        path = last.path
        path.addPath(outline(mark.path))
        parts.removeLast()
      }
      parts.append(.init(style: mark.style, path: path))
    }
    let drawn = Drawn(box: source?.box ?? CGRect(x: 0, y: 0, width: 24, height: 24), parts: parts)
    kept[key] = drawn
    return drawn
  }
  /// Only the four absolute commands `drawings.mjs` writes.
  nonisolated static func outline(_ text: String) -> Path {
    var path = Path()
    var numbers = [CGFloat]()
    var command: Character = " "
    var word = ""
    func finish() {
      if let value = Double(word) { numbers.append(value) }
      word = ""
      let n = numbers
      switch command {
      case "M" where n.count == 2: path.move(to: .init(x: n[0], y: n[1]))
      case "L" where n.count == 2: path.addLine(to: .init(x: n[0], y: n[1]))
      case "C" where n.count == 6:
        path.addCurve(
          to: .init(x: n[4], y: n[5]), control1: .init(x: n[0], y: n[1]),
          control2: .init(x: n[2], y: n[3]))
      case "Z": path.closeSubpath()
      default: break
      }
      numbers = []
    }
    for character in text {
      if "MLCZ".contains(character) {
        finish()
        command = character
      } else if character == " " {
        if let value = Double(word) { numbers.append(value) }
        word = ""
      } else {
        word.append(character)
      }
    }
    finish()
    return path
  }
  /// Fitted in the middle of a square, as the web fits a shape that is not one.
  nonisolated static func fit(_ box: CGRect, in size: CGSize) -> CGAffineTransform {
    let scale = min(size.width / box.width, size.height / box.height)
    return CGAffineTransform(
      a: scale, b: 0, c: 0, d: scale,
      tx: (size.width - box.width * scale) / 2 - box.minX * scale,
      ty: (size.height - box.height * scale) / 2 - box.minY * scale)
  }
  static func stroke(_ style: String) -> StrokeStyle {
    let values = style.split(separator: " ").compactMap { Double($0) }
    return StrokeStyle(
      lineWidth: values.first ?? 1.8, lineCap: .round, lineJoin: .round,
      dash: values.dropFirst().map { CGFloat($0) })
  }
}

private struct DrawnShape: Shape {
  let part: Path
  let box: CGRect
  /// Nil for a shape that is filled.
  let stroke: StrokeStyle?
  init(drawn: Drawn, part index: Int) {
    let found = drawn.parts[index]
    part = found.path
    box = drawn.box
    stroke = found.style == "f" ? nil : Drawn.stroke(found.style)
  }
  nonisolated func path(in rect: CGRect) -> Path {
    let fit = Drawn.fit(box, in: rect.size)
    return (stroke.map { part.strokedPath($0) } ?? part).applying(fit)
  }
}

public struct Glyph: View {
  let icon: Icon
  let color: Color?
  @ScaledMetric private var size: CGFloat
  @Environment(\.roomTextScale) private var scale
  /// `color: nil` takes the colour of what it stands in.
  public init(_ icon: Icon, size: CGFloat = Metrics.glyph, color: Color? = Tokens.ink3.color) {
    self.icon = icon
    self.color = color
    _size = ScaledMetric(wrappedValue: size, relativeTo: .body)
  }
  public var body: some View {
    let drawn = Drawn.glyph(icon.web)
    ZStack {
      ForEach(drawn.parts.indices, id: \.self) { index in
        if let color {
          DrawnShape(drawn: drawn, part: index).fill(color)
        } else {
          DrawnShape(drawn: drawn, part: index)
        }
      }
    }
    .frame(width: size * scale, height: size * scale)
    .rotationEffect(icon == .down ? .degrees(90) : .zero)
    .accessibilityHidden(true)
  }
}

/// A template image lets native menus and swipe actions keep the same drawing
/// as the screen instead of substituting an SF Symbol.
struct IconLabel: View {
  let title: String
  let icon: Icon
  var body: some View {
    Label { Text(title) } icon: { icon.image(size: 18) }
  }
}

extension Icon {
  private static var kept = [String: Image]()
  /// The same drawing as a template picture, for a system tab, which takes an
  /// image and not a view.
  public func image(size: CGFloat = 24) -> Image {
    let key = rawValue + String(Double(size))
    if let found = Self.kept[key] { return found }
    let pixels: CGFloat = 3
    let side = Int(size * pixels)
    guard
      let context = CGContext(
        data: nil, width: side, height: side, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
    else { return Image(systemName: symbol) }
    context.translateBy(x: 0, y: CGFloat(side))
    context.scaleBy(x: pixels, y: -pixels)
    let drawn = Drawn.glyph(web)
    let fit = Drawn.fit(drawn.box, in: .init(width: size, height: size))
    for part in drawn.parts {
      let path = part.style == "f" ? part.path : part.path.strokedPath(Drawn.stroke(part.style))
      context.addPath(path.applying(fit).cgPath)
      context.fillPath()
    }
    guard let drawing = context.makeImage() else { return Image(systemName: symbol) }
    let image = Image(decorative: drawing, scale: pixels).renderingMode(.template)
    Self.kept[key] = image
    return image
  }
}

/// The line drawings the web puts over an empty screen.
public enum ArtName: String, CaseIterable, Sendable {
  case abacus, inbox, crate, plinth, cubbies, talk, holder, pinboard, desk, board, loupe
}
struct Art: View {
  let name: ArtName
  var ground: Color = Tokens.chrome.color
  var body: some View {
    let drawn = Drawn.art(name.rawValue)
    let scale: CGFloat = 1.4
    Canvas { context, size in
      let fit = Drawn.fit(drawn.box, in: size)
      for part in drawn.parts {
        let path = part.path.applying(fit)
        let even = part.style.hasPrefix("ring")
        switch part.style {
        case "dot": context.fill(path, with: .color(Tokens.accent.color))
        case "dot-lo": context.fill(path, with: .color(Tokens.artMid.color))
        default:
          if ["sil", "hi", "ring", "ring-hi", "back"].contains(part.style) {
            context.fill(path, with: .color(ground), style: FillStyle(eoFill: even))
          }
          let ink: ThemeColor =
            switch part.style {
            case "sil", "ring": Tokens.artEdge
            case "hi", "hi-line", "hi-dash", "ring-hi": Tokens.accent
            case "line", "dash": Tokens.artMid
            default: Tokens.artLo
            }
          context.stroke(
            path, with: .color(ink.color),
            style: StrokeStyle(
              lineWidth: 1, lineCap: .round, lineJoin: .round,
              dash: part.style.hasSuffix("dash") ? [1.6, 2.4] : []))
        }
      }
    }
    .frame(width: drawn.box.width * scale, height: drawn.box.height * scale)
    .frame(height: 120).accessibilityHidden(true)
  }
}
