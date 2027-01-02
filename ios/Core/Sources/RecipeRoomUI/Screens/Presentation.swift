import Foundation
import Synchronization
import SwiftUI

// What a screen is drawn from. Every addition here is optional and has a
// plain fallback, so a projection can fill one in when it is ready.
// `ios/DESIGN-HANDOFF.md` lists each with where its answer comes from.

/// Somebody's face: a picture when there is one, otherwise their letters.
public struct DisplayFace: Identifiable, Hashable, Sendable {
  public let id: String
  public var name: String
  public var tint: Int
  public var picture: URL?
  public init(id: String, name: String, tint: Int? = nil, picture: URL? = nil) {
    self.id = id
    self.name = name
    self.tint = tint ?? Hashed.tint(id)
    self.picture = picture
  }
  /// The web's letters: the first of the first two words, or the first two.
  public var initials: String {
    let words = name.split(separator: " ")
    return (words.count > 1
      ? words.prefix(2).compactMap(\.first).map(String.init).joined() : String(name.prefix(2)))
      .uppercased()
  }
  /// The workspace's people are dealt the ten colours in id order, so two faces
  /// share one only when all ten are worn (`web/src/data/faces.ts`).
  public static func deal(_ ids: [String]) -> [String: Int] {
    var dealt = [String: Int]()
    var worn = Set<Int>()
    for id in Set(ids).sorted() {
      if worn.count == 10 { worn = [] }
      var at = Hashed.tint(id)
      while worn.contains(at) { at = (at + 1) % 10 }
      worn.insert(at)
      dealt[id] = at
    }
    return dealt
  }
}
public enum Hashed {
  public static func value(_ id: String) -> Int {
    id.utf16.reduce(0) { ($0 * 31 + Int($1)) % 100_000 }
  }
  public static func tint(_ id: String) -> Int { value(id) % 10 }
  /// What a project looks like until somebody chooses (`hashedMark`, icons.tsx).
  public static func mark(_ id: String) -> Icon {
    let marks: [Icon] = [.globe, .rocket, .briefcase, .code, .palette, .reports, .target, .bolt]
    return marks[value(id) % marks.count]
  }
}
/// Where a task has got to: its list's name, mark and colour.
public struct DisplayStatus: Hashable, Sendable {
  public var name: String
  public var icon: Icon
  public var tint: Int
  public init(name: String, icon: Icon, tint: Int) {
    self.name = name
    self.icon = icon
    self.tint = tint
  }
  /// From a list's own `icon` and `color`, as the server sends them.
  public init(name: String, mark: String?, color: String?) {
    self.name = name
    self.icon =
      switch mark {
      case "backlog": .statusBacklog
      case "started": .statusStarted
      case "doing": .statusDoing
      case "review": .statusReview
      case "done": .task
      case "stopped": .statusStopped
      default: .statusOpen
      }
    self.tint = DisplayLabel.tints.firstIndex(of: color ?? "") ?? 9
  }
}
public enum DisplayPriority: String, CaseIterable, Sendable {
  case urgent, high, medium, low
  public var title: String {
    switch self {
    case .urgent: NativeWords.urgent
    case .high: NativeWords.high
    case .medium: NativeWords.medium
    case .low: NativeWords.low
    }
  }
}
public struct DisplayDate: Hashable, Sendable {
  /// As it is read: "3 Jan", "Tomorrow".
  public var text: String
  public var isLate: Bool
  public init(_ text: String, isLate: Bool = false) {
    self.text = text
    self.isLate = isLate
  }
  /// A server day, `2027-01-03`, said briefly. The year only when it differs.
  public static func day(_ value: String?, today: Date = .now, done: Bool = false) -> DisplayDate? {
    guard let value else { return nil }
    let parts = value.split(separator: "-").compactMap { Int($0) }
    let calendar = Calendar(identifier: .gregorian)
    guard parts.count == 3,
      let date = calendar.date(
        from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    else { return .init(value) }
    let days =
      calendar.dateComponents([.day], from: calendar.startOfDay(for: today), to: date).day ?? 0
    if days == 0 { return .init(NativeWords.today) }
    if days == 1 { return .init(NativeWords.tomorrow) }
    return .init(NativeDates.day(date, near: today), isLate: days < 0 && !done)
  }
}
enum NativeDates {
  private struct Formats {
    let day: DateFormatter
    let year: DateFormatter
    init() {
      day = DateFormatter()
      day.locale = Locale(identifier: "en_GB")
      day.dateFormat = "d MMM"
      year = DateFormatter()
      year.locale = Locale(identifier: "en_GB")
      year.dateFormat = "d MMM yyyy"
    }
  }
  private static let formats = Mutex(Formats())
  static func day(_ date: Date, near today: Date, zone: TimeZone = .current) -> String {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = zone
    let same = calendar.component(.year, from: date) == calendar.component(.year, from: today)
    return formats.withLock {
      let formatter = same ? $0.day : $0.year
      if formatter.timeZone != zone { formatter.timeZone = zone }
      return formatter.string(from: date)
    }
  }
  /// The line between two days of a conversation.
  static func separator(_ date: Date, today: Date = .now) -> String {
    let calendar = Calendar.current
    if calendar.isDate(date, inSameDayAs: today) { return NativeWords.today }
    if let before = calendar.date(byAdding: .day, value: -1, to: today),
      calendar.isDate(date, inSameDayAs: before)
    {
      return NativeWords.yesterday
    }
    return day(date, near: today)
  }
}
public struct DisplayProgress: Hashable, Sendable {
  public var done: Int
  public var total: Int
  public var late: Int
  public init(done: Int, total: Int, late: Int = 0) {
    self.done = done
    self.total = total
    self.late = late
  }
  public var share: Double { total > 0 ? Double(done) / Double(total) : 0 }
}
/// One fact of a task. `isSet` decides where the page puts it: what is known is
/// shown, what is not is offered quietly after it.
public struct TaskField: Identifiable, Hashable, Sendable {
  public enum Kind: String, CaseIterable, Sendable {
    case status, priority, assignee, due, start, labels, blockedBy, cycle
    public var title: String {
      switch self {
      case .status: Words.Tasks.TASKS.status
      case .priority: Words.Common.FACTS.priority
      case .assignee: Words.Common.MORE.assigned
      case .due: Words.Common.FACTS.due
      case .start: NativeWords.start
      case .labels: Words.Common.FACTS.labels
      case .blockedBy: Words.TaskDetail.TASK_DETAIL.blockedBy
      case .cycle: NativeWords.cycle
      }
    }
    public var icon: Icon {
      switch self {
      case .status: .statusBacklog
      case .priority: .priority
      case .assignee: .person
      case .due, .start: .calendar
      case .labels: .label
      case .blockedBy: .blocked
      case .cycle: .cycle
      }
    }
  }
  public var id: Kind { kind }
  public let kind: Kind
  public var text: String
  public var status: DisplayStatus?
  public var priority: DisplayPriority?
  public var faces: [DisplayFace]
  public var labels: [DisplayLabel]
  public var isLate: Bool
  public init(
    _ kind: Kind, text: String = "", status: DisplayStatus? = nil,
    priority: DisplayPriority? = nil, faces: [DisplayFace] = [], labels: [DisplayLabel] = [],
    isLate: Bool = false
  ) {
    self.kind = kind
    self.text = text
    self.status = status
    self.priority = priority
    self.faces = faces
    self.labels = labels
    self.isLate = isLate
  }
  public var isSet: Bool {
    !text.isEmpty || status != nil || priority != nil || !faces.isEmpty || !labels.isEmpty
  }
}
public struct DisplayReaction: Identifiable, Hashable, Sendable {
  public var id: String { emoji }
  public var emoji: String
  public var count: Int
  public var mine: Bool
  public init(emoji: String, count: Int, mine: Bool = false) {
    self.emoji = emoji
    self.count = count
    self.mine = mine
  }
}
/// A message on its way: shown at once, and kept with a way to try again.
public enum DisplayDelivery: Hashable, Sendable { case sent, sending, failed }
/// A task named in a message, drawn under it.
public struct DisplayTaskCard: Hashable, Sendable {
  public var id: String
  public var handle: String
  public var title: String
  public var status: DisplayStatus?
  public var priority: DisplayPriority?
  public var due: DisplayDate?
  public var faces: [DisplayFace]
  public init(
    id: String, handle: String, title: String, status: DisplayStatus? = nil,
    priority: DisplayPriority? = nil, due: DisplayDate? = nil, faces: [DisplayFace] = []
  ) {
    self.id = id
    self.handle = handle
    self.title = title
    self.status = status
    self.priority = priority
    self.due = due
    self.faces = faces
  }
}
/// The bar's answer to "where am I talking, and to whom".
public struct DisplayRoom: Hashable, Sendable {
  public var isChannel: Bool
  public var faces: [DisplayFace]
  public var count: Int
  public init(isChannel: Bool, faces: [DisplayFace], count: Int? = nil) {
    self.isChannel = isChannel
    self.faces = faces
    self.count = count ?? faces.count
  }
}
/// What a swipe or a held row offers. `ScreenActions.offers` says which of them
/// work here, and nothing that does not is drawn.
public enum RowAction: String, CaseIterable, Sendable {
  case complete, status, assignee, priority, due, labels, copyLink, delete
  case reply, react, edit, copyText, taskFromMessage, retry, discard
  case markRead, markUnread, markAllRead, mute
  var title: String {
    switch self {
    case .complete: NativeWords.done
    case .status: Words.Tasks.TASKS.status
    case .assignee: Words.Common.FACTS.assignee
    case .priority: Words.Common.FACTS.priority
    case .due: Words.Tasks.TASKS.dueDate
    case .labels: Words.Common.FACTS.labels
    case .copyLink: NativeWords.copyLink
    case .delete: NativeWords.delete
    case .reply: Words.Common.BAR.reply
    case .react: NativeWords.addReaction
    case .edit: NativeWords.edit
    case .copyText: NativeWords.copyText
    case .taskFromMessage: NativeWords.makeTask
    case .retry: NativeWords.retry
    case .discard: NativeWords.discard
    case .markRead: NativeWords.markRead
    case .markUnread: NativeWords.markUnread
    case .markAllRead: Words.Chats.CHATS.markAllRead
    case .mute: Words.Channels.CHANNELS.mute
    }
  }
  var icon: Icon {
    switch self {
    case .complete, .taskFromMessage: .task
    case .status: .statusDoing
    case .assignee: .person
    case .priority: .priority
    case .due: .calendar
    case .labels: .label
    case .copyLink: .link
    case .delete, .discard: .trash
    case .reply: .thread
    case .react: .emoji
    case .edit: .compose
    case .copyText: .copy
    case .retry: .cycle
    case .markRead, .markAllRead: .check
    case .markUnread: .bell
    case .mute: .bellOff
    }
  }
}
