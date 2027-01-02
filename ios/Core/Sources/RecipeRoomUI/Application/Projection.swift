import Foundation
import RecipeRoomCore
import SwiftUI

extension WindowModel {
  public var snapshot: ScreenData {
    var d = ScreenData()
    let show = DisplayMapping(self)
    if screen == .projects { d.archived = runtime.archivedProjects.map(show.projectRow) }
    d.title = screen.title
    if screen.isRoot {
      d.unreadInbox =
        runtime.answers.answer("/api/inbox", as: API.Inbox.self).value?.notifications.filter {
          $0.readAt == nil
        }.count ?? 0
    }
    if case .search(_, let q) = address { d.query = q ?? "" }
    if case .chat(let c) = address { d.anchor = c.message }
    if notHere {
      d.title = NativeWords.notHere
      return d
    }
    if case .my(_, let tab, _) = address { d.selectedTab = tab ?? "assigned" }
    if case .project(let place) = address {
      d.title =
        runtime.allProjects.first(where: { $0.slug == place.slug })?.name ?? NativeWords.notHere
    }
    if [.task, .taskOver].contains(screen) { d.title = Words.Common.HEADS.tasks }
    let shellPath: RecipeRoomCore.Path? =
      screen == .projects ? "/api/projects" : screen == .conversations ? "/api/conversations" : nil
    guard let path = requestedPath ?? shellPath else {
      if screen == .projects {
        d.rows = runtime.projects.map(show.projectRow)
        d.hasMore =
          runtime.answers.answer("/api/projects", as: API.ProjectPage.self).value?.nextCursor != nil
        d.canCreate = Can(runtime.me?.can ?? []).allows("project.create")
      } else if screen == .conversations {
        d.rows = runtime.rooms.filter { $0.othersGone != true }.map(show.roomRow)
      } else if screen == .more {
        d.subtitle = runtime.me?.workspace.name ?? ""
      } else if screen == .search {
        d.rows = runtime.projects.map(show.projectRow)
      }
      if [.task, .taskOver, .taskList, .document, .announcement, .files].contains(screen) {
        d.available = false
        d.state = .loading
      }
      return d
    }
    let json = runtime.answers.answer(path, as: JSONValue.self).value
    d.available = json != nil
    d.hasMore = json?["next_cursor"].string != nil || json?["comments_earlier"].string != nil
    if screen == .projects {
      d.hasMore =
        d.hasMore
        || runtime.answers.answer("/api/projects?archived=true", as: API.ProjectPage.self).value?
          .nextCursor != nil
    }
    let state = runtime.answers.answer(path, as: JSONValue.self).state
    switch state {
    case .reading: d.state = .loading
    case .refused(let error):
      d.state = error == .unreachable ? .offline : .error
      d.errorMessage = error.message
    default: break
    }
    switch screen {
    case .myTasks:
      if let value = runtime.answers.answer(path, as: API.MyTaskList.self).value {
        d.rows = value.tasks.map {
          var row = show.myTask($0)
          row.group = Self.dueGroup($0.dueOn)
          return row
        }
        d.groups = [
          DisplayRow(id: "overdue", title: Words.Stats.STATS.overdue, icon: .clock),
          .init(id: "today", title: Words.MyTasks.MY_TASKS.dueToday, icon: .calendar),
          .init(id: "upcoming", title: Words.Reports.REPORTS.listUpcoming, icon: .calendar),
          .init(id: "undated", title: Words.Tasks.TASKS.noDueDate, icon: .statusBacklog),
        ].filter { group in d.rows.contains { $0.group == group.id } }
        if d.selectedTab == "created" {
          d.groups = [.init(id: "all", title: "")]
          for i in d.rows.indices { d.rows[i].group = "all" }
        }
        d.subtitle = Words.MyTasks.MY_TASKS.nToday(
          String(d.rows.filter { $0.group == "today" }.count))
        d.canCreate = runtime.projects.contains { Can($0.can ?? []).allows("task.create") }
      }
    case .taskList, .board:
      if let value = runtime.answers.answer(path, as: API.TaskPage.self).value {
        list(value, show, to: &d)
      }
    case .task, .taskOver:
      if let value = runtime.answers.answer(path, as: API.TaskRead.self).value {
        let task = value.task
        let project = runtime.allProjects.first(where: { $0.id == task.projectID })
        d.title = "\(project?.key ?? "")-\(task.number)"
        d.subtitle = task.title
        d.completed = task.completedAt != nil
        let rights = Can(project?.can ?? [])
        d.canComplete =
          rights.allows("content.edit.any")
          || (task.authorID == runtime.me?.actor.id && rights.allows("content.edit.own"))
        let lists =
          runtime.answers.answer(
            RecipeRoomCore.Path("/api/projects/\(task.projectID)/lists"),
            as: API.ListsInProject.self
          ).value?.lists ?? []
        d.facts = [
          lists.first(where: { $0.id == task.listID })?.name
            ?? (d.completed ? NativeWords.done : NativeWords.backlog),
          task.assigneeIDS.isEmpty
            ? Words.Common.MORE.assigned
            : task.assigneeIDS.compactMap { id in
              runtime.answers.answer("/api/people", as: API.PeopleList.self).value?.people.first(
                where: { $0.actorID == id })?.name
            }.joined(separator: ", "),
          task.labels?.map(\.name).joined(separator: ", ") ?? Words.Common.FACTS.labels,
          task.priority ?? Words.Common.FACTS.priority, task.dueOn ?? Words.Common.FACTS.due,
        ]
        d.fields = show.fields(task, list: lists.first { $0.id == task.listID })
        d.related =
          (task.blockedBy ?? []).map { show.related($0, blocked: true) }
          + (task.blocks ?? []).map { show.related($0, blocked: false) }
        if task.subscribed == true {
          d.details.append(
            .init(id: "subscription", title: Words.Common.MORE.subscribed, icon: .bell))
        }
        if let at = task.myReminder?.at {
          d.details.append(
            .init(id: "reminder", title: NativeWords.reminder, detail: at, icon: .clock))
        }
        d.details += (task.reactions ?? []).map {
          .init(
            id: "reaction-" + $0.emoji, title: $0.emoji + " " + String($0.actors.count),
            detail: ($0.names ?? []).joined(separator: ", "), icon: .emoji)
        }
        d.details += (value.time ?? []).map {
          .init(
            id: $0.id, title: String($0.minutes) + " min · " + ($0.actorName ?? ""),
            detail: $0.spentOn + ($0.note.map { " · " + $0 } ?? ""), icon: .clock)
        }
        d.blocks = RichProjection.blocks(task.body)
        d.messages = (value.comments ?? []).map(show.comment)
        d.steps = (value.steps ?? []).map(show.step)
      }
    case .conversation, .thread:
      if let value = runtime.answers.answer(path, as: API.MessagePage.self).value {
        d.title = roomTitle(show)
        d.room = show.room
        d.messages = show.markUnread(value.messages.map(show.message))
        d.hasNewer = value.newerCursor != nil
        if case .chat(let chat) = address, let parent = chat.thread,
          let item = runtime.answers.answer(
            RecipeRoomCore.Path("/api/messages/\(parent)"), as: API.MessageRead.self
          ).value?.message
        {
          let by = item.authorID.flatMap { show.faces[$0] }
          var header = DisplayMessage(
            id: item.id, name: by?.name ?? "", initials: by?.initials ?? "",
            time: DisplayDate.time(item.createdAt), text: RichProjection.plain(item.body))
          header.blocks = RichProjection.blocks(item.body)
          header.face = by
          header.at = Moments.parse(item.createdAt)
          d.messages.insert(header, at: 0)
        }
      }
    case .files:
      if let value = runtime.answers.answer(path, as: API.FilesInProject.self).value {
        d.rows = value.files.map(show.file)
      }
    case .document:
      if let value = runtime.answers.answer(path, as: API.FileRead.self).value {
        d.title = value.file.name
        d.subtitle = value.file.authorName ?? ""
        d.author = show.face(value.file.authorID, value.file.authorName)
        d.writtenAt = DisplayDate.ago(value.file.updatedAt)
        d.blocks = RichProjection.blocks(value.file.body)
        d.messages = (value.comments ?? []).map(show.comment)
        if value.file.upload == true {
          d.blocks.append(.attachment(value.file.id, value.file.name))
        }
      }
    case .announcements:
      if let value = runtime.answers.answer(path, as: API.PostPage.self).value {
        d.rows = value.posts.map(show.post)
      }
    case .announcement:
      if let value = runtime.answers.answer(path, as: API.PostRead.self).value {
        d.title = value.post.title
        d.subtitle = value.post.authorName ?? ""
        d.author = show.face(
          value.post.authorID, value.post.authorName, value.post.authorAvatarURL)
        d.writtenAt = DisplayDate.ago(value.post.publishedAt ?? value.post.createdAt)
        d.blocks = RichProjection.blocks(value.post.body)
        d.messages = (value.comments ?? []).map(show.comment)
      }
    case .inbox:
      if let value = runtime.answers.answer(path, as: API.Inbox.self).value {
        d.rows = value.notifications.map(show.note)
      }
    case .search:
      if let value = runtime.answers.answer(path, as: API.SearchResults.self).value {
        d.rows = value.results.map(show.hit)
      }
    case .about:
      if let health = runtime.answers.answer(path, as: ServerHealth.self).value {
        d.rows = [
          .init(
            id: "app", title: NativeWords.product, detail: NativeWords.buildDescription, icon: .doc),
          .init(
            id: "server", title: NativeWords.serverVersion,
            detail: health.version + " · " + health.commit, icon: .globe),
          .init(
            id: "api", title: NativeWords.apiVersion, detail: String(health.api_version),
            icon: .link),
        ]
      }
    case .projects:
      d.rows = runtime.projects.map(show.projectRow)
      d.canCreate = Can(runtime.me?.can ?? []).allows("project.create")
    case .conversations: d.rows = runtime.rooms.filter { $0.othersGone != true }.map(show.roomRow)
    default: break
    }
    d.summary = summary(d)
    if d.rows.isEmpty && d.messages.isEmpty && d.blocks.isEmpty && d.subtitle.isEmpty
      && d.state == .ready && ![ScreenID.more, .settings, .about].contains(screen)
    {
      d.state = .empty
    }
    return d
  }
  /// A project's tasks as the list, the board and the list beside a task show
  /// them: the same rows, narrowed the same way.
  func list(_ value: API.TaskPage, _ show: DisplayMapping, to d: inout ScreenData) {
    let lists =
      runtime.answers.answer(
        RecipeRoomCore.Path("/api/projects/\(projectID ?? "")/lists"),
        as: API.ListsInProject.self
      ).value?.lists ?? []
    let query: [String: String] = if case .project(let p) = address { p.query } else { [:] }
    let people =
      runtime.answers.answer("/api/people", as: API.PeopleList.self).value?.people ?? []
    let cycles =
      runtime.answers.answer(
        RecipeRoomCore.Path("/api/projects/\(projectID ?? "")/cycles"),
        as: API.CyclesInProject.self
      ).value?.cycles ?? []
    TaskReading.apply(
      value.tasks, lists: lists, people: people, cycles: cycles, query: query,
      me: runtime.me?.actor.id ?? "",
      key: runtime.allProjects.first(where: { $0.id == projectID })?.key ?? "",
      faces: show.faces, to: &d)
    if !boardMoves.isEmpty, (query["group"] ?? "list") == "list", (query["sort"] ?? "manual") == "manual", (query["dir"] ?? "asc") == "asc" {
      let rows = value.tasks.map { BoardOrder.Row(id: $0.id, list: $0.listID, key: $0.sortKey ?? "") }
      let order = BoardOrder.columns(rows, pending: boardMoves)
      for index in d.rows.indices {
        if let move = boardMoves.last(where: { $0.task == d.rows[index].id }) { d.rows[index].group = move.list ?? "none" }
      }
      d.rows.sort { left, right in
        guard left.group == right.group else { return left.group < right.group }
        let ids = order[left.group == "none" ? "" : left.group] ?? []
        return (ids.firstIndex(of: left.id) ?? Int.max) < (ids.firstIndex(of: right.id) ?? Int.max)
      }
    }
    if screen == .board, (query["group"] ?? "list") == "list" {
      d.groups = lists.map { list in
        var row = DisplayRow(id: list.id, title: list.name, icon: .statusBacklog)
        row.status = .init(name: list.name, mark: list.icon, color: list.color)
        return row
      }
      d.groups.append(.init(id: "none", title: Words.Tasks.TASKS.noList, icon: .statusBacklog))
    }
    d.canCreate = Can(runtime.allProjects.first(where: { $0.id == projectID })?.can ?? [])
      .allows(
        "task.create")
  }
  /// What stands under a page's name.
  private func summary(_ d: ScreenData) -> String {
    switch screen {
    case .myTasks: d.subtitle
    case .projects: d.hasMore ? "" : Words.App.APP.nProjects(String(d.rows.count))
    case .conversations:
      runtime.unreadMessages > 0
        ? Words.Chats.CHATS.nUnread(String(runtime.unreadMessages))
        : Words.Chats.CHATS.nChats(String(d.rows.count))
    // Which project it is in: the page says it nowhere else.
    case .task, .document, .announcement:
      runtime.allProjects.first { $0.id == projectID }?.name ?? ""
    default: ""
    }
  }
  private static func dueGroup(_ day: String?) -> String {
    guard let day else { return "undated" }
    let components = Calendar.current.dateComponents([.year, .month, .day], from: Date())
    let today = String(
      format: "%04d-%02d-%02d", components.year ?? 0, components.month ?? 0, components.day ?? 0)
    return day < today ? "overdue" : day == today ? "today" : "upcoming"
  }
  private func roomTitle(_ show: DisplayMapping) -> String {
    guard case .chat(let c) = address, let room = runtime.rooms.first(where: { $0.id == c.room })
    else { return NativeWords.chat }
    return show.roomName(room)
  }
}
@MainActor enum RichProjection {
  static func json(_ body: [String: API.JSONAny]?) -> JSONValue? {
    guard let body, let data = try? JSONEncoder().encode(body) else { return nil }
    return try? JSONDecoder().decode(JSONValue.self, from: data)
  }
  static func plain(_ body: [String: API.JSONAny]?) -> String {
    json(body).map(RichDoc.plain) ?? ""
  }
  static func blocks(_ body: [String: API.JSONAny]?) -> [ReadBlock] {
    guard let root = json(body) else { return [] }
    return blocks(root, prefix: "body")
  }
  private static func inline(_ node: JSONValue) -> AttributedString {
    var result = AttributedString()
    for child in node["content"].array {
      let type = child["type"].string ?? "unknown"
      var part = AttributedString(child["text"].string ?? "")
      switch type {
      case "text": break
      case "hardBreak": part = AttributedString("\n")
      case "mention":
        part = AttributedString("@" + (child["attrs"]["label"].string ?? ""))
        part.foregroundColor = Tokens.accent.color
      case "taskref", "docref":
        let attrs = child["attrs"]
        let id = attrs["taskId"].string ?? attrs["fileId"].string ?? attrs["id"].string ?? ""
        part = AttributedString(
          attrs["label"].string ?? attrs["title"].string ?? NativeWords.openWeb)
        if UUID(uuidString: id) != nil {
          part.link = URL(string: (type == "taskref" ? "reciperoom-task:" : "reciperoom-doc:") + id)
        }
        part.foregroundColor = Tokens.accent.color
      default: part = AttributedString("[" + NativeWords.webEditor + ": " + type + "]")
      }
      for mark in child["marks"].array {
        switch mark["type"].string {
        case "bold":
          part.inlinePresentationIntent = (part.inlinePresentationIntent ?? []).union(
            .stronglyEmphasized)
        case "italic":
          part.inlinePresentationIntent = (part.inlinePresentationIntent ?? []).union(.emphasized)
        case "strike": part.strikethroughStyle = .single
        case "underline": part.underlineStyle = .single
        case "code": part.font = .system(.body, design: .monospaced)
        case "link":
          if let value = mark["attrs"]["href"].string, RichDoc.safeLink(value) {
            part.link = URL(string: value)
          }
        default: part.append(AttributedString(" [" + NativeWords.webEditor + "]"))
        }
      }
      result.append(part)
    }
    return result
  }
  private static func blocks(_ root: JSONValue, prefix: String) -> [ReadBlock] {
    root["content"].array.enumerated().flatMap { offset, node -> [ReadBlock] in
      let id = node["attrs"]["blockId"].string ?? "\(prefix)-\(offset)"
      let text = RichDoc.plain(node)
      switch node["type"].string {
      case "paragraph": return [.styled(id, inline(node))]
      case "heading": return [.heading(id, text)]
      case "bulletList", "orderedList":
        return node["content"].array.enumerated().map {
          .bullet("\(id)-\($0.offset)", RichDoc.plain($0.element))
        }
      case "blockquote", "callout": return [.quote(id, text)]
      case "codeBlock": return [.code(id, text)]
      case "horizontalRule": return [.paragraph(id, "—")]
      case "table":
        let simple = node["content"].array.allSatisfy { row in
          row["content"].array.allSatisfy { cell in
            (cell["attrs"]["colspan"].int ?? 1) <= 1 &&
            (cell["attrs"]["rowspan"].int ?? 1) <= 1 &&
            cell["content"].array.allSatisfy { ["paragraph", "heading"].contains($0["type"].string ?? "") }
          }
        }
        guard simple else { return [.unknown(id, "table")] }
        return [.table(id, node["content"].array.map { row in
          row["content"].array.map { cell in
            cell["content"].array.reduce(into: AttributedString()) { text, paragraph in
              if !text.characters.isEmpty { text.append(AttributedString("\n")) }
              text.append(inline(paragraph))
            }
          }
        })]
      case "attachment":
        return [
          .attachment(
            node["attrs"]["fileId"].string ?? id, node["attrs"]["name"].string ?? NativeWords.files)
        ]
      default: return [.unknown(id, node["type"].string ?? "unknown")]
      }
    }
  }
}
