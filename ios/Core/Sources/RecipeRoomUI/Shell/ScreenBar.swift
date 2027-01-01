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
/// Who is being talked to, and the way to everything else the room holds.
public struct RoomTitle: View {
  let data: ScreenData
  let open: () -> Void
  public init(data: ScreenData, open: @escaping () -> Void) {
    self.data = data
    self.open = open
  }
  public var body: some View {
    Button(action: open) {
      HStack(spacing: Metrics.small) {
        if let room = data.room, !room.isChannel { Faces(faces: room.faces, size: 24) }
        VStack(spacing: 0) {
          HStack(spacing: 4) {
            Text((data.room?.isChannel == true ? "#" : "") + data.title).roomType(.bar)
              .fontWeight(.semibold).lineLimit(1)
            Glyph(.next, size: 12)
          }
          if let count = data.room?.count, count > 1 {
            Text(NativeWords.people(count)).roomType(.caption).foregroundStyle(Tokens.ink3.color)
          }
        }
      }.frame(minHeight: Metrics.touch).contentShape(Rectangle())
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
  /// Large on a tab's own screen, small on everything opened from it. A
  /// project's tools stand behind its name, and the one shown is under it.
  @ViewBuilder func roomBar(
    _ screen: ScreenID, data: ScreenData, form: Form, actions: ScreenActions
  ) -> some View {
    #if os(iOS)
      let bar = self.navigationTitle(data.title)
        .navigationSubtitle(ScreenBar.isTool(screen) ? screen.title : data.summary)
        .navigationBarTitleDisplayMode(screen.isRoot && form == .compact ? .large : .inline)
        .toolbarVisibility(
          form == .compact && ScreenBar.isObject(screen) ? .hidden : .automatic, for: .tabBar)
      if ScreenBar.isTool(screen) {
        bar.toolbarTitleMenu { ToolMenu(screen: screen, actions: actions) }
      } else {
        bar
      }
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
      func face(_ name: String, _ size: CGFloat, _ style: UIFont.TextStyle) -> UIFont? {
        UIFont(name: name, size: size).map {
          UIFontMetrics(forTextStyle: style).scaledFont(for: $0)
        }
      }
      let bar = UINavigationBar.appearance()
      if let large = face("Geist-SemiBold", Tokens.textDisplay, .largeTitle) {
        bar.largeTitleTextAttributes = [.font: large, .foregroundColor: UIColor(Tokens.ink.color)]
      }
      if let small = face("Geist-SemiBold", Tokens.textLg, .headline) {
        bar.titleTextAttributes = [.font: small, .foregroundColor: UIColor(Tokens.ink.color)]
      }
      UITabBar.appearance().unselectedItemTintColor = UIColor(Tokens.ink3.color)
    #endif
  }
}
