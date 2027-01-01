import Foundation
import RecipeRoomCore

// Server answers as the presentation types draw them. Only what was sent is
// said: a value the server leaves out stays empty, and the view leaves it out.
@MainActor struct DisplayMapping {
  let window: WindowModel
  /// The workspace's people, each in the colour the web deals them. Read once
  /// for a whole screen, which asks for them on every row.
  let faces: [String: DisplayFace]
  init(_ window: WindowModel) {
    self.window = window
    let server = window.runtime.server
    let people =
      window.runtime.answers.answer("/api/people", as: API.PeopleList.self).value?.people ?? []
    let dealt = DisplayFace.deal(people.map(\.actorID))
    faces = Dictionary(
      people.map {
        (
          $0.actorID,
          DisplayFace(
            id: $0.actorID, name: $0.name, tint: dealt[$0.actorID],
            picture: Self.picture($0.avatarURL, server))
        )
      }, uniquingKeysWith: { first, _ in first })
  }
  private var runtime: RoomRuntime { window.runtime }
  private static func picture(_ address: String?, _ server: URL) -> URL? {
    address.flatMap { URL(string: $0, relativeTo: server)?.absoluteURL }
  }
  /// Somebody who has left is still named, by what the answer itself carries.
  func face(_ id: String?, _ name: String?, _ picture: String? = nil) -> DisplayFace? {
    if let id, let known = faces[id] { return known }
    guard let name, !name.isEmpty else { return nil }
    return .init(id: id ?? name, name: name, picture: Self.picture(picture, runtime.server))
  }
  func status(_ name: String?, _ mark: String?, _ color: String?) -> DisplayStatus? {
    guard name != nil || mark != nil else { return nil }
    return .init(name: name ?? "", mark: mark, color: color)
  }

  func projectRow(_ p: API.ProjectInList) -> DisplayRow {
    var row = DisplayRow(
      id: p.id, title: p.name, icon: .projects, badge: p.key, destination: .taskList,
      tint: p.markTint ?? Hashed.tint(p.id))
    row.mark = Icon.called(p.markIcon) ?? Hashed.mark(p.id)
    return row
  }
  /// A channel is "slug-name", as the web's rows say it.
  func roomName(_ r: API.ConversationInList) -> String {
    guard r.channel == true, let name = r.name else { return r.name ?? r.others ?? "" }
    return r.projectSlug.map { $0 + "-" + name } ?? name
  }
  func roomRow(_ r: API.ConversationInList) -> DisplayRow {
    let unread = r.unread?.integer ?? 0
    var row = DisplayRow(
      id: r.id, title: roomName(r), icon: r.channel == true ? .channel : .chat,
      destination: .conversation)
    row.unread = unread
    if r.channel != true, let other = face(r.otherID, r.others, r.otherAvatarURL) {
      row.faces = [other]
    }
    return row
  }
  /// The bar over a conversation. How many are in a channel is not in the
  /// list's answer, so it is not said.
  var room: DisplayRoom? {
    guard case .chat(let chat) = window.address,
      let room = runtime.rooms.first(where: { $0.id == chat.room })
    else { return nil }
    let faces = room.channel == true ? [] : roomRow(room).faces
    return .init(isChannel: room.channel == true, faces: faces)
  }

  func message(_ m: API.MessageInRoom) -> DisplayMessage {
    var result = DisplayMessage(
      id: m.id, name: m.authorName, initials: String(m.authorName.prefix(2)).uppercased(),
      time: DisplayDate.time(m.createdAt), text: RichProjection.plain(m.body),
      replies: m.replies?.integer ?? 0, deleted: m.deleted == true)
    result.blocks = RichProjection.blocks(m.body)
    result.at = Moments.parse(m.createdAt)
    result.face = face(m.authorID, m.authorName, m.authorAvatarURL)
    result.mine = m.authorID != nil && m.authorID == runtime.me?.actor.id
    result.edited = m.editedAt != nil
    result.marks = (m.reactions ?? []).map { mark($0.emoji, $0.actors) }
    result.repliers = (m.repliers ?? []).compactMap { face($0.id, $0.name, $0.avatarURL) }
    return result
  }
  func comment(_ c: API.CommentOnObject) -> DisplayMessage {
    var result = DisplayMessage(
      id: c.id, name: c.authorName, initials: String(c.authorName.prefix(2)).uppercased(),
      time: DisplayDate.ago(c.createdAt), text: RichProjection.plain(c.body),
      deleted: c.deletedAt != nil)
    result.blocks = RichProjection.blocks(c.body)
    result.at = Moments.parse(c.createdAt)
    result.face = face(c.authorID, c.authorName, c.authorAvatarURL)
    result.mine = c.authorID == runtime.me?.actor.id
    result.edited = c.editedAt != nil
    result.parent = c.parentID
    result.marks = (c.reactions ?? []).map { mark($0.emoji, $0.actors) }
    return result
  }
  private func mark(_ emoji: String, _ actors: [String]) -> DisplayReaction {
    .init(
      emoji: emoji, count: actors.count,
      mine: runtime.me.map { actors.contains($0.actor.id) } ?? false)
  }
  /// The first message of somebody else's after the moment this was read to.
  func markUnread(_ messages: [DisplayMessage]) -> [DisplayMessage] {
    guard case .chat(let chat) = window.address, chat.thread == nil,
      let through = runtime.rooms.first(where: { $0.id == chat.room })?.readThrough.flatMap(
        Moments.parse),
      let first = messages.firstIndex(where: { !$0.mine && ($0.at.map { $0 > through } ?? false) }),
      first > 0
    else { return messages }
    var marked = messages
    marked[first].startsUnread = true
    return marked
  }

  func fields(_ task: API.TaskInDetail, list: API.ListInProject?) -> [TaskField] {
    let due = DisplayDate.day(task.dueOn, done: task.completedAt != nil)
    return [
      .init(.status, status: list.flatMap { status($0.name, $0.icon, $0.color) }),
      .init(.assignee, faces: task.assigneeIDS.compactMap { faces[$0] }),
      .init(.priority, priority: task.priority.flatMap(DisplayPriority.init)),
      .init(.start, text: DisplayDate.day(task.startsOn)?.text ?? ""),
      .init(.due, text: due?.text ?? "", isLate: due?.isLate ?? false),
      .init(
        .labels,
        labels: DisplayLabel.readable(
          (task.labels ?? []).map { .init(id: $0.id, name: $0.name, color: $0.color) })),
    ]
  }
  func step(_ s: API.Step) -> DisplayRow {
    var row = DisplayRow(
      id: s.id, title: s.title, icon: .statusBacklog, completed: s.doneAt != nil,
      destination: .task)
    row.status = status(nil, s.icon, s.color)
    row.due = .day(s.dueOn, done: s.doneAt != nil)
    row.faces = (s.assigneeIDS ?? []).compactMap { faces[$0] }
    return row
  }
  func myTask(_ t: API.MyTask) -> DisplayRow {
    var row = DisplayRow(
      id: t.id, title: t.title, icon: .statusBacklog, completed: t.completedAt != nil,
      destination: .task)
    row.handle = "\(t.projectKey)-\(t.number)"
    row.due = .day(t.dueOn, done: t.completedAt != nil)
    row.status = status(t.listName, t.icon, t.color)
    return row
  }
  func related(_ task: API.TaskRelated, blocked: Bool) -> DisplayRow {
    let said =
      blocked ? Words.TaskDetail.TASK_DETAIL.blockedBy : Words.TaskDetail.TASK_DETAIL.blocks
    var row = DisplayRow(
      id: task.id, title: task.title, detail: said + " · \(task.projectKey)-\(task.number)",
      completed: task.completedAt != nil, destination: .task)
    row.status = status(nil, task.listIcon, task.listColor)
    return row
  }

  func file(_ f: API.FileInList) -> DisplayRow {
    let folder = f.kind == "folder"
    var row = DisplayRow(
      id: f.id, title: f.name,
      detail: [f.authorName ?? "", DisplayDate.ago(f.updatedAt)].filter { !$0.isEmpty }.joined(
        separator: " · "), icon: folder ? .folder : .doc,
      destination: folder ? .files : .document, tint: f.markTint ?? 9)
    row.mark = Icon.called(f.markIcon)
    return row
  }
  func post(_ p: API.PostInProject) -> DisplayRow {
    var row = DisplayRow(id: p.id, title: p.title, icon: .person, destination: .announcement)
    row.excerpt = RichProjection.plain(p.body)
    row.detail = p.authorName ?? ""
    row.time = DisplayDate.ago(p.publishedAt ?? p.createdAt)
    row.faces = [face(p.authorID, p.authorName, p.authorAvatarURL)].compactMap(\.self)
    return row
  }
  func note(_ n: API.NotificationInInbox) -> DisplayRow {
    var row = DisplayRow(
      id: n.id, title: n.what ?? n.title ?? "", icon: .bell,
      destination: n.objectType == "conversation"
        ? .conversation : n.objectType == "task" ? .task : .document)
    if n.what != nil { row.detail = n.title ?? "" }
    row.excerpt = n.excerpt ?? ""
    row.time = DisplayDate.ago(n.createdAt)
    row.isNew = n.readAt == nil
    if let by = face(n.byID, n.byName, n.byAvatarURL) {
      row.faces = [by]
      row.icon = .person
    }
    return row
  }
  func hit(_ h: API.SearchResult) -> DisplayRow {
    let icon: Icon =
      switch h.type {
      case "task": .task
      case "message": .chat
      case "post": .announce
      default: h.isFolder == true ? .folder : .doc
      }
    var row = DisplayRow(
      id: h.id, title: h.title ?? "", detail: h.authorName ?? "", icon: icon,
      destination: h.type == "task"
        ? .task : h.type == "message" ? .conversation : .document)
    row.excerpt = h.snippet ?? ""
    // A message is its own title.
    if row.title.isEmpty {
      row.title = row.detail
      row.detail = ""
    }
    return row
  }
}
extension Icon {
  /// A mark somebody chose, by the web's name for it.
  static func called(_ name: String?) -> Icon? {
    name.flatMap { name in allCases.first { $0.web == name } }
  }
}
extension DisplayDate {
  static func time(_ value: String) -> String {
    guard let date = Moments.parse(value) else { return value }
    let formatter = DateFormatter()
    formatter.locale = .autoupdatingCurrent
    formatter.dateStyle = .none
    formatter.timeStyle = .short
    return formatter.string(from: date)
  }
  /// "2h ago", the web's short way, and the day once a week has passed.
  static func ago(_ value: String?, now: Date = .now) -> String {
    guard let value else { return "" }
    guard let date = Moments.parse(value) else { return value }
    let seconds = max(0, now.timeIntervalSince(date))
    if seconds < 60 { return Words.Chat.CHAT.justNow }
    if seconds < 3600 { return Words.Chat.CHAT.minutesAgo(String(Int(seconds / 60))) }
    if seconds < 86_400 { return Words.Chat.CHAT.hoursAgo(String(Int(seconds / 3600))) }
    if seconds < 604_800 { return Words.Chat.CHAT.daysAgo(String(Int(seconds / 86_400))) }
    return NativeDates.day(date, near: now)
  }
}
