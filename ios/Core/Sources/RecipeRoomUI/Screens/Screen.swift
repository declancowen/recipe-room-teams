import Foundation
import SwiftUI

public enum ScreenID: String, CaseIterable, Identifiable, Sendable {
  case arrival, signIn, workspace, notThere, nowhere, update, myTasks, myCalendar, projects,
    projectHome, taskList, board, timeline, filters, bulk, task, comments, runs, approval, newTask,
    taskOver
  case conversations, conversation, thread, reactions, emoji, gifs, shared, roomPeople,
    newConversation, scheduled, reminder, findRoom, seenBy, notify, leaveRoom, announcements,
    announcement
  case files, deletedFiles, document, versions, version, docAccess, filePreview, calendar, event,
    inbox, search, people, person, personCard, agents, activity, reports, hours
  case more, settings, profile, preferences, notifications, quietHours, device, sessions, about,
    diagnostics, projectSettings, newProject
  public var id: String { rawValue }
  public var title: String {
    switch self {
    case .arrival: NativeWords.product
    case .signIn: Words.Common.HEADS.signIn
    case .workspace: Words.Settings.SETTINGS.workspace
    case .notThere: Words.TaskDetail.TASK_DETAIL.notFound
    case .nowhere: Words.Nowhere.NOWHERE.title
    case .update: NativeWords.update
    case .myTasks: Words.Common.PLACES.myTasks
    case .myCalendar, .calendar: Words.Settings.SETTINGS.calendar
    case .projects: Words.Common.HEADS.projects
    case .projectHome: Words.Common.HEADS.projects
    case .taskList: Words.Common.HEADS.tasks
    case .board: Words.Tasks.TASKS.board
    case .timeline: Words.Timeline.TIMELINE.timeline
    case .filters: Words.Docs.DOCS.filters
    case .bulk: NativeWords.select
    case .task, .taskOver: Words.Common.HEADS.tasks
    case .comments: Words.Common.HEADS.comments
    case .runs: NativeWords.runs
    case .approval: NativeWords.approval
    case .newTask: Words.Common.MAKE.newTask
    case .conversations: Words.Chats.CHATS.head
    case .conversation: NativeWords.chat
    case .thread: Words.Chat.CHAT.thread
    case .reactions: NativeWords.reactions
    case .emoji: NativeWords.emoji
    case .gifs: NativeWords.gif
    case .shared: NativeWords.shared
    case .roomPeople: Words.Common.HEADS.whoIsOnIt
    case .newConversation: NativeWords.newConversation
    case .scheduled: NativeWords.scheduled
    case .reminder: NativeWords.reminder
    case .findRoom: Words.Common.BAR.search
    case .seenBy: NativeWords.seenBy
    case .notify: Words.Settings.SETTINGS.notifications
    case .leaveRoom: NativeWords.leaveRoom
    case .announcements: NativeWords.announcements
    case .announcement: NativeWords.announcements
    case .files: NativeWords.files
    case .deletedFiles: Words.Docs.DOCS.recentlyDeleted
    case .document, .version: NativeWords.files
    case .versions: NativeWords.versions
    case .docAccess: NativeWords.docAccess
    case .filePreview: NativeWords.files
    case .event: Words.Settings.SETTINGS.calendar
    case .inbox: Words.Common.HEADS.notifications
    case .search: Words.Common.BAR.search
    case .people: Words.Common.PLACES.members
    case .person, .personCard: Words.Common.PLACES.members
    case .agents: NativeWords.agents
    case .activity: Words.Common.HEADS.activity
    case .reports: Words.Common.PLACES.reports
    case .hours: Words.Common.HEADS.hours
    case .more: Words.PhoneTabs.PHONE_TABS.more
    case .settings: Words.Settings.SETTINGS.title
    case .profile: Words.Settings.SETTINGS.profile
    case .preferences: Words.Settings.SETTINGS.preferences
    case .notifications: Words.Settings.SETTINGS.notifications
    case .quietHours: NativeWords.quietHours
    case .device: NativeWords.device
    case .sessions: Words.Common.HEADS.signedIn
    case .about: NativeWords.about
    case .diagnostics: NativeWords.diagnostics
    case .projectSettings: Words.Settings.SETTINGS.title
    case .newProject: Words.Common.MAKE.newProject
    }
  }
  public var tab: MainTab {
    switch self {
    case .myTasks, .myCalendar: .tasks
    case .search: .search
    case .conversations, .conversation, .thread, .reactions, .emoji, .gifs, .shared, .roomPeople,
      .newConversation, .scheduled, .reminder, .findRoom, .seenBy, .notify, .leaveRoom, .taskOver:
      .chat
    case .more, .settings, .profile, .preferences, .notifications, .quietHours, .device, .sessions,
      .about, .diagnostics, .people, .person, .personCard, .agents, .reports, .workspace:
      .more
    default: .projects
    }
  }
  public var icon: Icon {
    switch tab {
    case .tasks: .task
    case .projects: .projects
    case .chat: .chat
    case .search: .search
    case .more: .more
    }
  }
  public var isCreation: Bool { [.newTask, .newProject, .newConversation].contains(self) }
  public var isStandalone: Bool {
    [.arrival, .signIn, .notThere, .nowhere, .update].contains(self)
  }
}
public enum MainTab: String, CaseIterable, Sendable {
  case tasks, projects, chat, search, more
  public var screen: ScreenID {
    switch self {
    case .tasks: .myTasks
    case .projects: .projects
    case .chat: .conversations
    case .search: .search
    case .more: .more
    }
  }
  public var title: String { self == .tasks ? Words.PhoneTabs.PHONE_TABS.tasks : screen.title }
  public var icon: Icon {
    switch self {
    case .tasks: .task
    case .projects: .projects
    case .chat: .chat
    case .search: .search
    case .more: .more
    }
  }
}
public enum ContentState: String, CaseIterable, Sendable {
  case ready, empty, loading, offline, error, long
}
public struct DisplayRow: Identifiable, Sendable {
  public let id: String
  public var title: String
  public var detail: String
  public var icon: Icon
  public var badge: String
  public var completed: Bool
  public var destination: ScreenID?
  public var group: String
  public var tint: Int
  public var labels: [DisplayLabel]
  // Optional, each with a plain fallback: see `ios/DESIGN-HANDOFF.md`.
  public var status: DisplayStatus?
  public var priority: DisplayPriority?
  public var due: DisplayDate?
  public var faces: [DisplayFace] = []
  /// `ACM-4`, drawn in the handle's own face.
  public var handle = ""
  /// A project's own picture of itself, or a document's.
  public var mark: Icon?
  public var progress: DisplayProgress?
  /// Words of the thing itself, two lines at most.
  public var excerpt = ""
  /// When, said briefly, at the row's end.
  public var time = ""
  public var unread = 0
  /// Unread with nothing to count: a notification.
  public var isNew = false
  /// A sub-task drawn under its parent.
  public var isStep = false
  public init(
    id: String = UUID().uuidString, title: String, detail: String = "", icon: Icon = .task,
    badge: String = "", completed: Bool = false, destination: ScreenID? = nil, tint: Int = 9,
    group: String = "", labels: [DisplayLabel] = []
  ) {
    self.id = id
    self.title = title
    self.detail = detail
    self.icon = icon
    self.badge = badge
    self.completed = completed
    self.destination = destination
    self.tint = tint
    self.group = group
    self.labels = labels
  }
}
public struct DisplayLabel: Identifiable, Hashable, Sendable {
  public let id: String
  public let name: String
  public let color: String?
  public init(id: String, name: String, color: String? = nil) {
    self.id = id
    self.name = name
    self.color = color
  }
  public static let tints = [
    "red", "orange", "yellow", "green", "teal", "blue", "indigo", "purple", "pink", "grey",
  ]
  public var tint: Int {
    if let color, let chosen = Self.tints.firstIndex(of: color) { return chosen }
    return Hashed.tint(id)
  }
  public static func readable(_ labels: [DisplayLabel]) -> [DisplayLabel] {
    var seen = Set<String>()
    return labels.filter {
      !$0.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        && seen.insert($0.id).inserted
    }
  }
}
public struct TaskChoices: Sendable {
  public var values: [String: String] = [:]
  public var people: [DisplayRow] = []
  public var lists: [DisplayRow] = []
  public var labels: [DisplayRow] = []
  public init() {}
  public var activeFilters: Int {
    ["who", "labels", "status", "list"].filter {
      guard let value = values[$0], !value.isEmpty else { return false }
      return $0 != "who" || value != "all"
    }.count
  }
}
public struct DisplayMessage: Identifiable, Sendable {
  public let id: String
  public var name: String
  public var initials: String
  public var time: String
  public var text: String
  public var replies: Int
  public var reactions: [String] = []
  public var task: Bool
  public var blocks: [ReadBlock] = []
  public var deleted: Bool
  // Optional, each with a plain fallback: see `ios/DESIGN-HANDOFF.md`.
  /// With a moment, the days are separated and one person's run is grouped.
  public var at: Date?
  public var face: DisplayFace?
  public var mine = false
  public var edited = false
  /// The first message not read yet: a line is drawn above it.
  public var startsUnread = false
  /// The comment this one answers.
  public var parent: String?
  public var marks: [DisplayReaction] = []
  public var delivery = DisplayDelivery.sent
  public var card: DisplayTaskCard?
  /// Who answered, for the faces beside "3 replies".
  public var repliers: [DisplayFace] = []
  /// What the server lets this person do with it. Nil leaves it to the screen.
  public var offers: Set<RowAction>?
  var shownFace: DisplayFace { face ?? .init(id: name, name: name) }
  public init(
    id: String, name: String, initials: String, time: String, text: String, replies: Int = 0,
    task: Bool = false, deleted: Bool = false
  ) {
    self.id = id
    self.name = name
    self.initials = initials
    self.time = time
    self.text = text
    self.replies = replies
    self.task = task
    self.deleted = deleted
  }
}
public enum ReadBlock: Sendable, Identifiable {
  case styled(String, AttributedString)
  case paragraph(String, String)
  case heading(String, String)
  case bullet(String, String)
  case quote(String, String)
  case code(String, String)
  case table(String, [[AttributedString]])
  case reference(String, String, ScreenID)
  case attachment(String, String)
  case unknown(String, String)
  public var id: String {
    switch self {
    case .styled(let id, _), .paragraph(let id, _), .heading(let id, _), .bullet(let id, _),
      .quote(let id, _), .code(let id, _), .table(let id, _), .reference(let id, _, _), .attachment(let id, _),
      .unknown(let id, _):
      id
    }
  }
}
public struct ScreenData: Sendable {
  public var available = true
  public var tasks = TaskChoices()
  public var related: [DisplayRow] = []
  public var details: [DisplayRow] = []
  public var archived: [DisplayRow] = []
  public var hasMore = false
  public var hasNewer = false
  public var query = ""
  public var anchor: String?
  public var errorMessage: String?
  public var people: [DisplayRow] = []
  public var steps: [DisplayRow] = []
  public var groups: [DisplayRow] = []
  public var selectedTab = "assigned"
  public var rows: [DisplayRow] = []
  public var messages: [DisplayMessage] = []
  public var blocks: [ReadBlock] = []
  public var title: String = ""
  public var subtitle: String = ""
  public var facts: [String] = []
  public var canComplete: Bool = false
  public var canCreate: Bool = false
  public var completed: Bool = false
  // Optional, each with a plain fallback: see `ios/DESIGN-HANDOFF.md`.
  public var fields: [TaskField] = []
  public var room: DisplayRoom?
  public var author: DisplayFace?
  public var writtenAt = ""
  /// What stands under a page's name: "4 projects", "2 due today", its project.
  public var summary = ""
  public var unreadInbox = 0
  public var state: ContentState = .ready
  public init() {}
}
