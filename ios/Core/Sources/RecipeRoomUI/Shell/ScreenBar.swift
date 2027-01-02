import SwiftUI

#if os(iOS)
  import UIKit
#endif

// What stands in the system's bars. The bar itself is Apple's: nothing here
// fills, flattens or redraws it. Gallery draws the same items in its stand-in.

public enum ScreenBar {
  /// The one thing a screen makes, as a plus at the end of its bar.
  public static func creates(_ screen: ScreenID, _ data: ScreenData) -> ScreenID? {
    guard data.canCreate else { return nil }
    return switch screen {
    case .myTasks, .taskList, .board: .newTask
    case .projects: .newProject
    case .conversations: .newConversation
    default: nil
    }
  }
  /// Tools of one project, behind its name.
  static let tools: [ScreenID] = [.taskList, .conversation, .files, .announcements]
  public static func isTool(_ screen: ScreenID) -> Bool {
    [.taskList, .board, .timeline, .files, .announcements].contains(screen)
  }
  /// A phone gives one thing the whole screen: no tab bar under it.
  public static func isObject(_ screen: ScreenID) -> Bool {
    [.task, .taskOver, .conversation, .thread, .document, .version, .announcement].contains(screen)
  }
  /// What a name may take between the way back and the actions of a bar this
  /// wide. Left to itself a long one is drawn whole and the actions fold away.
  /// A wide window's own tabs stand in the middle of the same row.
  static func room(
    in width: CGFloat, _ screen: ScreenID, _ data: ScreenData, wide: Bool = false, tabs: Bool = false
  ) -> CGFloat {
    if wide {
      let back: CGFloat = screen.isRoot ? 0 : 56
      return min(420, max(80, (tabs ? (width - 500) / 2 - 24 : width * 0.4) - back))
    }
    var actions = screen == .taskList || screen == .board ? 2 : 0
    if isObject(screen) || [.files, .announcements].contains(screen) { actions += 1 }
    if creates(screen, data) != nil { actions += 1 }
    let count: CGFloat = data.tasks.activeFilters > 0 ? 28 : 0
    return min(420, max(80, width - 96 - 54 * CGFloat(actions) - count))
  }
}
/// The trailing end: how this is looked at, then the one thing it makes.
public struct ScreenBarItems: View {
  let screen: ScreenID
  let data: ScreenData
  let actions: ScreenActions
  @Environment(\.form) private var form
  public init(screen: ScreenID, data: ScreenData, actions: ScreenActions) {
    self.screen = screen
    self.data = data
    self.actions = actions
  }
  public var body: some View {
    if screen == .taskList || screen == .board {
      TaskControls(choices: data.tasks, actions: actions)
    }
    if [.task, .taskOver].contains(screen), form != .compact, data.canComplete {
      Button(action: actions.complete) {
        BarGlyph(icon: data.completed ? .task : .check)
      }.accessibilityLabel(data.completed ? NativeWords.reopen : NativeWords.markDone)
        .sensoryFeedback(.success, trigger: data.completed) { _, done in done }
    }
    if screen.isRoot {
      Button {
        actions.open(.inbox, nil)
      } label: {
        BarGlyph(icon: .bell).overlay(alignment: .topTrailing) {
          if data.unreadInbox > 0 {
            Circle().fill(Tokens.danger.color).frame(width: 8, height: 8).offset(x: 1, y: -1)
          }
        }
      }.accessibilityLabel(ScreenID.inbox.title)
        .accessibilityValue(data.unreadInbox > 0 ? String(data.unreadInbox) : "")
    }
    if ScreenBar.isObject(screen) || [.files, .announcements].contains(screen) {
      Menu {
        if let edit = actions.editWords {
          if actions.canEditWords(true) { Button(NativeWords.title) { edit(true) } }
          if actions.canEditWords(false) { Button(NativeWords.description) { edit(false) } }
        }
        Button(action: actions.future) {
          IconLabel(title: NativeWords.openWeb, icon: .globe)
        }
      } label: {
        BarGlyph(icon: .more)
      }.menuIndicator(.hidden).accessibilityLabel(ScreenID.more.title)
    }
    if let make = ScreenBar.creates(screen, data) {
      Button {
        actions.open(make, nil)
      } label: {
        BarGlyph(icon: .plus)
      }.accessibilityLabel(make.title)
    }
  }
}
struct BarGlyph: View {
  let icon: Icon
  var body: some View {
    Glyph(icon, size: 21, color: Tokens.ink.color).frame(minWidth: 26, minHeight: 26)
      .contentShape(Rectangle())
  }
}
/// The name of a page, beside the way back: two short lines in the actions' own
/// row. A project's tools stand behind it, and the one shown is under it.
public struct PageTitle: View {
  let screen: ScreenID
  let data: ScreenData
  let actions: ScreenActions
  var width: CGFloat?
  public init(
    screen: ScreenID, data: ScreenData, actions: ScreenActions, width: CGFloat? = nil
  ) {
    self.screen = screen
    self.data = data
    self.actions = actions
    self.width = width
  }
  public var body: some View {
    if ScreenBar.isTool(screen) {
      Menu {
        ToolMenu(screen: screen, actions: actions)
      } label: {
        words(under: screen.title, opens: true)
      }.menuIndicator(.hidden).buttonStyle(.plain)
    } else {
      words(under: data.summary, opens: false).accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
  }
  private func words(under: String, opens: Bool) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(spacing: 4) {
        Text(data.title).roomType(screen.isRoot ? .title : .bar).fontWeight(.semibold)
          .lineLimit(1)
        if opens { Glyph(.down, size: 12) }
      }
      if !under.isEmpty {
        Text(under).roomType(.caption).foregroundStyle(Tokens.ink3.color).lineLimit(1)
      }
    }.foregroundStyle(Tokens.ink.color).dynamicTypeSize(...DynamicTypeSize.accessibility1)
      .frame(maxWidth: width, minHeight: Metrics.touch, alignment: .leading)
      .contentShape(Rectangle())
  }
}
/// As wide as its words, up to this much. A bar offers what stands at its edge
/// next to nothing, and words cut themselves down to fit what they are offered.
struct UpTo: Layout {
  let most: CGFloat
  func sizeThatFits(proposal _: ProposedViewSize, subviews: Subviews, cache _: inout ()) -> CGSize {
    guard let words = subviews.first else { return .zero }
    let width = min(most, words.sizeThatFits(.unspecified).width)
    return CGSize(width: width, height: words.sizeThatFits(.init(width: width, height: nil)).height)
  }
  func placeSubviews(
    in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache _: inout ()
  ) {
    subviews.first?.place(at: bounds.origin, proposal: .init(bounds.size))
  }
}
/// Who is being talked to, and the way to everything else the room holds.
public struct RoomTitle: View {
  let data: ScreenData
  var width: CGFloat?
  let open: () -> Void
  public init(data: ScreenData, width: CGFloat? = nil, open: @escaping () -> Void) {
    self.data = data
    self.width = width
    self.open = open
  }
  public var body: some View {
    Button(action: open) {
      HStack(spacing: Metrics.small) {
        if let room = data.room, !room.isChannel { Faces(faces: room.faces, size: 24) }
        VStack(alignment: .leading, spacing: 0) {
          HStack(spacing: 4) {
            Text((data.room?.isChannel == true ? "#" : "") + data.title).roomType(.bar)
              .fontWeight(.semibold).lineLimit(1)
            Glyph(.next, size: 12)
          }
          if let count = data.room?.count, count > 1 {
            Text(NativeWords.people(count)).roomType(.caption).foregroundStyle(Tokens.ink3.color)
          }
        }
      }.dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .frame(maxWidth: width, minHeight: Metrics.touch, alignment: .leading)
        .contentShape(Rectangle())
    }.buttonStyle(SoftPress()).foregroundStyle(Tokens.ink.color)
      .accessibilityHint(NativeWords.roomDetails)
  }
}
/// The tools of a project, for the menu behind its name.
struct ToolMenu: View {
  let screen: ScreenID
  let actions: ScreenActions
  var body: some View {
    ForEach(ScreenBar.tools.filter { $0 != .conversation }) { tool in
      Button {
        actions.open(tool, nil)
      } label: {
        IconLabel(title: tool.title, icon: tool.glyph)
      }.disabled(tool == screen || (tool == .taskList && screen == .board))
    }
  }
}
extension ScreenID {
  /// What a tab opens on. Its title is large and folds into the bar.
  public var isRoot: Bool { self == tab.screen }
  /// A screen's own mark, where `icon` gives its tab's.
  public var glyph: Icon {
    switch self {
    case .taskList, .myTasks, .newTask: .task
    case .board: .board
    case .timeline: .timeline
    case .calendar, .myCalendar, .event: .calendar
    case .files, .document, .deletedFiles: .doc
    case .announcements, .announcement: .announce
    case .activity: .history
    case .projectSettings, .settings, .preferences: .settings
    case .people, .roomPeople: .people
    case .person, .profile, .personCard: .person
    case .reports: .reports
    case .inbox, .notifications, .notify: .bell
    case .search, .findRoom: .search
    case .shared: .image
    case .hours, .quietHours, .scheduled, .reminder: .clock
    case .agents, .runs: .spark
    case .sessions, .device: .lock
    case .about, .diagnostics: .doc
    default: icon
    }
  }
}
extension MainTab {
  /// iOS supplies selection and tint; the drawing stays the web's Lucide icon.
  public func image(selected _: Bool) -> Image {
    icon.image()
  }
}
extension View {
  /// The name stands in the actions' row, never under it. Only a phone's tabs
  /// have room for the system's own; every other page draws `PageTitle`.
  @ViewBuilder func roomBar(_ screen: ScreenID, data: ScreenData, form: Form) -> some View {
    #if os(iOS)
      let system = form == .compact && screen.isRoot
      self.navigationTitle(data.title).navigationSubtitle(system ? data.summary : "")
        .toolbarTitleDisplayMode(system ? .inlineLarge : .inline)
        // A phone's `PageTitle` stands in the title's own place, and goes with it.
        .toolbar(removing: form == .compact ? nil : .title)
        .toolbarVisibility(
          form == .compact && ScreenBar.isObject(screen) ? .hidden : .automatic, for: .tabBar)
    #else
      self.navigationTitle(data.title)
    #endif
  }
}
enum RoomLooks {
  /// Geist in the system's own titles and tab labels, which take no SwiftUI
  /// font. Only the letters: the bars' ground and shape stay Apple's.
  static func apply() {
    #if os(iOS)
      // A bar's row does not grow with the letters, so they stop where it does.
      func words(
        _ name: String, _ size: CGFloat, most: CGFloat, _ style: UIFont.TextStyle, _ color: Color
      ) -> [NSAttributedString.Key: Any] {
        guard let font = UIFont(name: name, size: size) else { return [:] }
        return [
          .font: UIFontMetrics(forTextStyle: style).scaledFont(for: font, maximumPointSize: most),
          .foregroundColor: UIColor(color),
        ]
      }
      func dressed(_ bar: UINavigationBarAppearance) -> UINavigationBarAppearance {
        let ink = Tokens.ink.color, under = Tokens.ink3.color
        bar.largeTitleTextAttributes = words("Geist-SemiBold", Tokens.textTitle, most: 30, .title2, ink)
        bar.largeSubtitleTextAttributes = words("Geist-Regular", Tokens.textSm, most: 17, .footnote, under)
        bar.titleTextAttributes = words("Geist-SemiBold", Tokens.textLg, most: 24, .headline, ink)
        bar.subtitleTextAttributes = words("Geist-Regular", Tokens.textXs, most: 16, .footnote, under)
        return bar
      }
      let clear = UINavigationBarAppearance()
      clear.configureWithTransparentBackground()
      UINavigationBar.appearance().standardAppearance = dressed(UINavigationBarAppearance())
      UINavigationBar.appearance().scrollEdgeAppearance = dressed(clear)
      UITabBar.appearance().unselectedItemTintColor = UIColor(Tokens.ink3.color)
    #endif
  }
}
