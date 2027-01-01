import SwiftUI
import RecipeRoomCore

public struct ScreenActions {
  public var writesOnWeb: Bool
  public var open: (ScreenID, String?) -> Void
  public var complete: () -> Void
  public var newer: () -> Void
  public var recent: () -> Void
  public var more: () -> Void
  public var readLatest: () -> Void
  public var earlier: () -> Void
  public var myTab: (String) -> Void
  public var future: () -> Void
  public var taskControl: (String, String?) -> Void
  /// Swipes and held menus. Only what `offers` names is drawn.
  public var offers: Set<RowAction> = []
  public var canOffer: (RowAction, String) -> Bool = { _, _ in true }
  public var row: (RowAction, String) -> Void = { _, _ in }
  /// One emoji on one message, put on or taken back.
  public var react: (String, String) -> Void = { _, _ in }
  /// A fact pressed on a task's page. Nil until a fact can be changed here, and
  /// then no fact that is not set is offered.
  public var field: ((TaskField.Kind) -> Void)?
  public var canField: (TaskField.Kind) -> Bool = { _ in true }
  /// The title (true) or the description, to be written on a sheet.
  public var editWords: ((Bool) -> Void)?
  public var canEditWords: (Bool) -> Bool = { _ in true }
  public var createStep: (() -> Void)?
  public var boardRows: [BoardOrder.Row] = []
  public var moveTask: ((BoardMove) -> Void)?
  /// The app's own composer, in place of the one that stands for it.
  public var composer: AnyView?
  public var signOut: (() -> Void)?
  public var refresh: (() async -> Void)?
  public init(
    open: @escaping (ScreenID, String?) -> Void = { _, _ in }, complete: @escaping () -> Void = {},
    future: @escaping () -> Void = {}, earlier: @escaping () -> Void = {},
    myTab: @escaping (String) -> Void = { _ in }, readLatest: @escaping () -> Void = {},
    more: @escaping () -> Void = {}, newer: @escaping () -> Void = {},
    recent: @escaping () -> Void = {}, writesOnWeb: Bool = false,
    taskControl: @escaping (String, String?) -> Void = { _, _ in }
  ) {
    self.taskControl = taskControl
    self.writesOnWeb = writesOnWeb
    self.open = open
    self.complete = complete
    self.future = future
    self.earlier = earlier
    self.myTab = myTab
    self.readLatest = readLatest
    self.more = more
    self.newer = newer
    self.recent = recent
  }
}

// MARK: Ground

struct Panel<Content: View>: View {
  @ViewBuilder var content: Content
  var body: some View {
    VStack(alignment: .leading, spacing: 0) { content }
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(Tokens.surface.color)
      .clipShape(RoundedRectangle(cornerRadius: Tokens.rPanel))
      .overlay(
        RoundedRectangle(cornerRadius: Tokens.rPanel).strokeBorder(
          Tokens.line.color, lineWidth: Metrics.line))
  }
}
struct Rule: View {
  var inset: CGFloat = 0
  var body: some View {
    Rectangle().fill(Tokens.line.color).frame(height: Metrics.line).padding(.leading, inset)
  }
}
/// A small head over a group, in the web's side-heading voice.
struct SectionLabel: View {
  let text: String
  var count: Int?
  var body: some View {
    HStack(spacing: Metrics.small) {
      Text(text).roomType(.meta).fontWeight(.semibold).foregroundStyle(Tokens.ink.color)
      if let count {
        Text(String(count)).roomType(.meta).monospacedDigit().foregroundStyle(Tokens.ink3.color)
      }
    }.frame(maxWidth: .infinity, alignment: .leading).accessibilityAddTraits(.isHeader)
  }
}

// MARK: Pressing

extension View {
  /// What is drawn stays modest; what a finger can press is at least 44 points.
  func pressable(_ drawn: CGFloat = Metrics.control) -> some View {
    contentShape(Rectangle().inset(by: min(0, (drawn - Metrics.touch) / 2)))
  }
}
/// A row lights under the finger and goes back, as the web's does.
struct RowPress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.background(configuration.isPressed ? Tokens.hover.color : .clear)
  }
}
struct SoftPress: ButtonStyle {
  @Environment(\.isEnabled) private var enabled
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.opacity(!enabled ? 0.45 : configuration.isPressed ? 0.6 : 1)
  }
}
struct IconButton: View {
  let icon: Icon
  let label: String
  var size: CGFloat = Metrics.glyph + 2
  var color: Color = Tokens.ink2.color
  var action: () -> Void = {}
  var body: some View {
    Button(action: action) {
      Glyph(icon, size: size, color: color)
        .frame(minWidth: Metrics.touch, minHeight: Metrics.touch).contentShape(Rectangle())
    }
    .buttonStyle(SoftPress()).accessibilityLabel(label)
  }
}
struct RoomButton: View {
  let title: String
  var icon: Icon? = nil
  var primary = false
  /// The one thing a form does: as wide as it, and as tall as a finger.
  var wide = false
  var action: () -> Void = {}
  var body: some View {
    Button(action: action) {
      HStack(spacing: 6) {
        if let icon { Glyph(icon, size: 16, color: nil) }
        Text(title).roomType(wide ? .body : .row).fontWeight(.medium)
          .fixedSize(horizontal: false, vertical: true)
      }
      .padding(.horizontal, Metrics.medium)
      .frame(
        maxWidth: wide ? .infinity : nil, minHeight: wide ? Metrics.field : Metrics.control
      )
      .foregroundStyle(primary ? Tokens.onAccent.color : Tokens.ink.color)
      .background(
        primary ? Tokens.accent.color : Tokens.control.color,
        in: RoundedRectangle(cornerRadius: wide ? Tokens.rPanel : Tokens.rField)
      )
      .overlay {
        if !primary {
          RoundedRectangle(cornerRadius: wide ? Tokens.rPanel : Tokens.rField).strokeBorder(
            Tokens.lineStrong.color, lineWidth: Metrics.line)
        }
      }
      .pressable(wide ? Metrics.field : Metrics.control)
    }.buttonStyle(SoftPress())
  }
}
/// Words that do something, with no box round them.
struct QuietButton: View {
  let title: String
  var icon: Icon? = nil
  var color: Color = Tokens.ink2.color
  var action: () -> Void = {}
  var body: some View {
    Button(action: action) {
      HStack(spacing: 6) {
        if let icon { Glyph(icon, size: 16, color: nil) }
        Text(title).roomType(.small).multilineTextAlignment(.leading)
      }.foregroundStyle(color).frame(minHeight: Metrics.control).pressable()
    }.buttonStyle(SoftPress())
  }
}
/// One answer, as the web draws a fact: its mark and its words on a quiet wash.
struct Chip<Mark: View>: View {
  let text: String
  var late = false
  @ViewBuilder var mark: Mark
  var body: some View {
    HStack(spacing: 6) {
      mark
      Text(text).roomType(.row).foregroundStyle(late ? Tokens.due.color : Tokens.ink.color)
        .multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
    }
    .padding(.leading, 9).padding(.trailing, 11).padding(.vertical, 6)
    .frame(minHeight: Metrics.control)
    .background(Tokens.track.color, in: RoundedRectangle(cornerRadius: Tokens.rField))
    .pressable()
  }
}
extension Chip where Mark == Glyph {
  init(text: String, icon: Icon = .label) {
    self.init(text: text) { Glyph(icon, size: 16) }
  }
}
/// The web's segmented switch. Apple's sits beside it in system sheets; this one
/// is for choosing between views of the same content.
struct Segments<Value: Hashable>: View {
  let options: [(value: Value, title: String, icon: Icon?)]
  @Binding var selection: Value
  var fills = false
  @Namespace private var lit
  @Environment(\.accessibilityReduceMotion) private var still
  var body: some View {
    HStack(spacing: 0) {
      ForEach(options.indices, id: \.self) { index in
        let option = options[index]
        let on = option.value == selection
        Button {
          withAnimation(still ? nil : .snappy(duration: 0.2)) { selection = option.value }
        } label: {
          HStack(spacing: 6) {
            if let icon = option.icon {
              Glyph(icon, size: 15, color: on ? Tokens.ink.color : Tokens.ink3.color)
            }
            Text(option.title).roomType(.small).fontWeight(.medium).lineLimit(1)
              .minimumScaleFactor(0.8)
          }
          .foregroundStyle(on ? Tokens.ink.color : Tokens.ink2.color)
          .padding(.horizontal, Metrics.medium)
          .frame(maxWidth: fills ? .infinity : nil, minHeight: Metrics.control - 4)
          .background {
            if on {
              RoundedRectangle(cornerRadius: Tokens.rRow).fill(Tokens.trackOn.color)
                .shadow(color: .black.opacity(0.08), radius: 1, y: 1)
                .matchedGeometryEffect(id: "lit", in: lit)
            }
          }
          .pressable(Metrics.control - 4)
        }
        .buttonStyle(.plain).accessibilityAddTraits(on ? .isSelected : [])
      }
    }
    .padding(2).background(Tokens.track.color, in: RoundedRectangle(cornerRadius: Tokens.rField))
  }
}

// MARK: Rows

/// Any one thing in a list: its mark, its name, what is known about it.
struct DisplayRowContent: View {
  let row: DisplayRow
  var inset: CGFloat = Metrics.gutter
  var action: () -> Void = {}
  var body: some View {
    Button(action: action) {
      HStack(alignment: .center, spacing: Metrics.medium) {
        RowMark(row: row).frame(minWidth: Metrics.tile)
        VStack(alignment: .leading, spacing: 2) {
          Text(row.title).roomType(.row).fontWeight(row.unread > 0 || row.isNew ? .semibold : .regular)
            .foregroundStyle(row.completed ? Tokens.ink3.color : Tokens.ink.color)
            .fixedSize(horizontal: false, vertical: true)
          if !row.detail.isEmpty {
            Text(row.detail).roomType(.meta).foregroundStyle(Tokens.ink3.color)
              .fixedSize(horizontal: false, vertical: true)
          }
          if !row.excerpt.isEmpty {
            Text(row.excerpt).roomType(.small).foregroundStyle(Tokens.ink2.color).lineLimit(2)
          }
        }
        Spacer(minLength: 0)
        if !row.time.isEmpty {
          Text(row.time).roomType(.meta).foregroundStyle(Tokens.ink3.color).fixedSize()
        }
        if row.unread > 0 {
          CountPill(count: row.unread)
        } else if row.isNew {
          Circle().fill(Tokens.tint6.color).frame(width: 8, height: 8)
            .accessibilityElement().accessibilityLabel(Words.Chats.CHATS.unread)
        } else if !row.badge.isEmpty {
          Text(row.badge).roomType(.meta).foregroundStyle(Tokens.ink3.color).fixedSize()
        }
        // A list of things to open needs no arrow on each; a row that leads on
        // from a group of settings does.
        if row.destination != nil && inset != Metrics.gutter {
          Glyph(.next, size: 14)
        }
      }
      .padding(.horizontal, inset).padding(.vertical, 10)
      .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
      .contentShape(Rectangle())
    }.buttonStyle(RowPress()).accessibilityElement(children: .combine)
  }
}
/// What stands at the head of a row: a face, a status, a coloured tile, a glyph.
struct RowMark: View {
  let row: DisplayRow
  var body: some View {
    if let face = row.faces.first, row.icon == .person || row.icon == .chat {
      Avatar(face: face, size: Metrics.tile)
    } else if row.icon == .person {
      Avatar(face: .init(id: row.id, name: row.title, tint: row.tint == 9 ? nil : row.tint), size: Metrics.tile)
    } else if let status = row.status {
      StatusMark(status: status)
    } else if let mark = row.mark {
      Tile(icon: mark, tint: row.tint)
    } else if row.icon == .folder {
      Glyph(.folder, size: 22, color: Tokens.tint2.color)
    } else {
      Glyph(row.completed ? .task : row.icon, size: 20, color: Tokens.ink2.color)
    }
  }
}
/// A group of rows in its own box, or, with `boxed` off, a list that is the
/// screen itself and runs from edge to edge.
struct RecordRows: View {
  let rows: [DisplayRow]
  var actions: ScreenActions
  var boxed = true
  var leading: [RowAction] = []
  var trailing: [RowAction] = []
  var menu: [RowAction] = []
  var body: some View {
    if boxed { Panel { list } } else { LazyVStack(spacing: 0) { list } }
  }
  private var list: some View {
    ForEach(rows) { row in
      DisplayRowContent(row: row, inset: boxed ? Metrics.medium : Metrics.gutter) {
        if let target = row.destination { actions.open(target, row.id) }
      }.rowActions(
        row.id, leading: wanted(leading, row), trailing: trailing, menu: wanted(menu, row), actions)
      if row.id != rows.last?.id {
        Rule(inset: (boxed ? Metrics.medium : Metrics.gutter) + Metrics.tile + Metrics.medium)
      }
    }
  }
  /// A row is marked read or unread, whichever it is not.
  private func wanted(_ actions: [RowAction], _ row: DisplayRow) -> [RowAction] {
    let waiting = row.unread > 0 || row.isNew
    return actions.filter { $0 != (waiting ? .markUnread : .markRead) }
  }
}
/// Swipes and the held menu, from what the screen says it can do.
struct RowActions: ViewModifier {
  let id: String
  let leading: [RowAction]
  let trailing: [RowAction]
  let menu: [RowAction]
  let offers: Set<RowAction>
  let actions: ScreenActions
  func body(content: Content) -> some View {
    content
      .swipeActions(edge: .leading, allowsFullSwipe: true) { buttons(leading, swiped: true) }
      .swipeActions(edge: .trailing, allowsFullSwipe: false) { buttons(trailing, swiped: true) }
      .contextMenu { buttons(menu, swiped: false) }
  }
  private func buttons(_ wanted: [RowAction], swiped: Bool) -> some View {
    ForEach(wanted.filter { offers.contains($0) && actions.canOffer($0, id) }, id: \.self) { action in
      Button(role: [.delete, .discard].contains(action) ? .destructive : nil) {
        actions.row(action, id)
      } label: {
        IconLabel(title: action.title, icon: action.icon)
      }.tint(swiped ? tint(action) : nil)
    }
  }
  private func tint(_ action: RowAction) -> Color {
    switch action {
    case .complete: Tokens.tint3.color
    case .due: Tokens.tint5.color
    case .delete, .discard: Tokens.danger.color
    case .markRead, .markUnread: Tokens.tint6.color
    default: Tokens.tint9.color
    }
  }
}
extension View {
  func rowActions(
    _ id: String, leading: [RowAction] = [], trailing: [RowAction] = [], menu: [RowAction] = [],
    offers: Set<RowAction>? = nil, _ actions: ScreenActions
  ) -> some View {
    modifier(
      RowActions(
        id: id, leading: leading, trailing: trailing, menu: menu,
        offers: offers ?? actions.offers, actions: actions))
  }
}

// MARK: Nothing, waiting, wrong

struct EmptyContent: View {
  let title: String
  let bodyText: String
  var icon: Icon = .projects
  var art: ArtName? = nil
  var action: String? = nil
  var act: () -> Void = {}
  var body: some View {
    VStack(spacing: Metrics.small) {
      if let art {
        Art(name: art).padding(.bottom, Metrics.medium)
      } else {
        Glyph(icon, size: 32, color: Tokens.artEdge.color).padding(.bottom, Metrics.small)
      }
      Text(title).roomType(.bar).fontWeight(.semibold).multilineTextAlignment(.center)
      if !bodyText.isEmpty {
        Text(bodyText).roomType(.small).foregroundStyle(Tokens.ink2.color)
          .multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
          .frame(maxWidth: 320)
      }
      if let action { RoomButton(title: action, action: act).padding(.top, Metrics.medium) }
    }
    .padding(Metrics.section).frame(maxWidth: .infinity).padding(.vertical, Metrics.section)
  }
}
public struct OfflineBand: View {
  public init() {}
  public var body: some View {
    HStack(alignment: .firstTextBaseline, spacing: Metrics.small) {
      Glyph(.warning, size: 15, color: nil)
      Text(Words.OfflineBand.OFFLINE_BAND.offline).fixedSize(horizontal: false, vertical: true)
    }
    .roomType(.meta).padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.small)
    .frame(maxWidth: .infinity).background(Tokens.sunken.color)
    .overlay(alignment: .bottom) { Rule() }.foregroundStyle(Tokens.ink2.color)
    .accessibilityElement(children: .combine)
  }
}
/// The shape of what is coming, in the place it will be.
struct LoadingRows: View {
  @LocalState private var late = false
  @Environment(\.accessibilityReduceMotion) private var still
  @LocalState private var dim = false
  var body: some View {
    VStack(spacing: 0) {
      ForEach(0..<7, id: \.self) { index in
        HStack(spacing: Metrics.medium) {
          Circle().fill(Tokens.track.color).frame(width: Metrics.glyph, height: Metrics.glyph)
            .frame(width: Metrics.tile)
          VStack(alignment: .leading, spacing: 7) {
            Capsule().fill(Tokens.track.color).frame(
              width: [210, 168, 236, 142, 194, 222, 156][index], height: 10)
            Capsule().fill(Tokens.track.color).frame(width: 92, height: 8)
          }
          Spacer()
        }.padding(.horizontal, Metrics.gutter).frame(height: 56)
      }
    }
    .opacity(late ? dim ? 0.55 : 1 : 0)
    // A read that is quick never flashes its skeleton.
    .task {
      try? await Task.sleep(for: .milliseconds(150))
      late = true
      if !still {
        withAnimation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true)) { dim = true }
      }
    }
    .accessibilityElement().accessibilityLabel(NativeWords.loading)
  }
}
struct Trouble: View {
  let message: String
  let retry: () -> Void
  var body: some View {
    HStack(spacing: Metrics.medium) {
      Glyph(.warning, size: 18, color: Tokens.danger.color)
      Text(message).roomType(.small).fixedSize(horizontal: false, vertical: true)
      Spacer(minLength: 0)
      RoomButton(title: NativeWords.retry, action: retry)
    }
    .padding(.horizontal, Metrics.gutter).padding(.vertical, 10)
    .background(Tokens.danger.color.opacity(0.08))
    .overlay(alignment: .bottom) { Rule() }
  }
}
struct StateContent<Content: View>: View {
  @Environment(\.roomShowsOfflineBand) private var showsOfflineBand
  let state: ContentState
  var errorMessage: String?
  var available = true
  let emptyTitle: String
  let emptyBody: String
  var art: ArtName? = nil
  let retry: () -> Void
  @ViewBuilder var content: Content
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      if state == .offline && showsOfflineBand { OfflineBand() }
      if state == .loading {
        LoadingRows().padding(.top, Metrics.small)
      } else if state == .error && !available {
        EmptyContent(
          title: NativeWords.error, bodyText: errorMessage ?? "", icon: .warning,
          action: NativeWords.retry, act: retry
        ).frame(maxHeight: .infinity)
      } else if state == .empty || !available {
        EmptyContent(title: emptyTitle, bodyText: emptyBody, art: art).frame(maxHeight: .infinity)
      } else {
        if state == .error { Trouble(message: errorMessage ?? NativeWords.error, retry: retry) }
        content
      }
    }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }
}

// Each candidate has an intrinsic width. A pill is either whole or omitted.
// The final count always remains reachable, including at accessibility sizes.
struct WholeLabels: View {
  let labels: [DisplayLabel]
  var readable: [DisplayLabel] { DisplayLabel.readable(labels) }
  var body: some View {
    if !readable.isEmpty {
      ViewThatFits(in: .horizontal) {
        candidate(2)
        candidate(1)
        count(readable.count)
      }.accessibilityElement(children: .ignore)
        .accessibilityLabel(readable.map(\.name).joined(separator: ", "))
    }
  }
  private func candidate(_ limit: Int) -> some View {
    HStack(spacing: Metrics.tiny) {
      ForEach(Array(readable.prefix(limit))) { LabelPill(label: $0).fixedSize() }
      if readable.count > limit { count(readable.count - limit) }
    }.fixedSize()
  }
  private func count(_ value: Int) -> some View {
    Text("+\(value)").roomType(.caption).foregroundStyle(Tokens.ink3.color).fixedSize()
  }
}
