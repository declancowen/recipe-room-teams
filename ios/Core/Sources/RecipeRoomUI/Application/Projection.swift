import Foundation
import RecipeRoomCore
import SwiftUI

extension WindowModel {
  public var snapshot: ScreenData {
    var d = ScreenData()
    if screen == .projects { d.archived = runtime.archivedProjects.map(Self.projectRow) }
    d.title = screen.title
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
        d.rows = runtime.projects.map(Self.projectRow)
        d.hasMore =
          runtime.answers.answer("/api/projects", as: API.ProjectPage.self).value?.nextCursor != nil
        d.canCreate = Can(runtime.me?.can ?? []).allows("project.create")
      } else if screen == .conversations {
        d.rows = runtime.rooms.filter { $0.othersGone != true }.map(Self.roomRow)
      } else if screen == .more {
        d.subtitle = runtime.me?.workspace.name ?? ""
      } else if screen == .search {
        d.rows = runtime.projects.map(Self.projectRow)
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
          .init(
            id: $0.id, title: $0.title,
            detail: "\($0.projectKey)-\($0.number)" + ($0.dueOn.map { " · " + $0 } ?? ""),
            icon: .statusBacklog, completed: $0.completedAt != nil, destination: .task,
            group: Self.dueGroup($0.dueOn))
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
          me: runtime.me?.actor.id ?? "", to: &d)
        d.canCreate = Can(runtime.allProjects.first(where: { $0.id == projectID })?.can ?? [])
          .allows(
            "task.create")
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
        let blockers: [DisplayRow] = (task.blockedBy ?? []).map {
          Self.relatedRow($0, blocked: true)
        }
        let blocked: [DisplayRow] = (task.blocks ?? []).map { Self.relatedRow($0, blocked: false) }
        d.related = blockers + blocked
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
        d.messages = (value.comments ?? []).map(Self.comment)
        d.steps = (value.steps ?? []).map {
          .init(
            id: $0.id, title: $0.title, detail: $0.dueOn ?? "", icon: .statusBacklog,
            completed: $0.doneAt != nil, destination: .task)
        }
      }
    case .conversation, .thread:
      if let value = runtime.answers.answer(path, as: API.MessagePage.self).value {
        d.title = roomTitle
        d.messages = value.messages.map(Self.message)
        d.hasNewer = value.newerCursor != nil
        if case .chat(let chat) = address, let parent = chat.thread,
          let item = runtime.answers.answer(
            RecipeRoomCore.Path("/api/messages/\(parent)"), as: API.MessageRead.self
          ).value?.message
        {
          let people =
            runtime.answers.answer("/api/people", as: API.PeopleList.self).value?.people ?? []
          let name = people.first(where: { $0.actorID == item.authorID })?.name ?? ""
          var header = DisplayMessage(
            id: item.id, name: name, initials: String(name.prefix(2)),
            time: Self.time(item.createdAt), text: RichProjection.plain(item.body))
          header.blocks = RichProjection.blocks(item.body)
          d.messages.insert(header, at: 0)
        }
      }
    case .files:
      if let value = runtime.answers.answer(path, as: API.FilesInProject.self).value {
        d.rows = value.files.map {
          .init(
            id: $0.id, title: $0.name, detail: $0.authorName ?? "", icon: .doc,
            destination: $0.kind == "folder" ? .files : .document)
        }
      }
    case .document:
      if let value = runtime.answers.answer(path, as: API.FileRead.self).value {
        d.title = value.file.name
        d.subtitle = value.file.authorName ?? ""
        d.blocks = RichProjection.blocks(value.file.body)
        d.messages = (value.comments ?? []).map(Self.comment)
        if value.file.upload == true {
          d.blocks.append(.attachment(value.file.id, value.file.name))
        }
      }
    case .announcements:
      if let value = runtime.answers.answer(path, as: API.PostPage.self).value {
        d.rows = value.posts.map {
          .init(
            id: $0.id, title: $0.title, detail: $0.authorName ?? "", icon: .bell,
            destination: .announcement)
        }
      }
    case .announcement:
      if let value = runtime.answers.answer(path, as: API.PostRead.self).value {
        d.title = value.post.title
        d.subtitle = value.post.authorName ?? ""
        d.blocks = RichProjection.blocks(value.post.body)
        d.messages = (value.comments ?? []).map(Self.comment)
      }
    case .inbox:
      if let value = runtime.answers.answer(path, as: API.Inbox.self).value {
        d.rows = value.notifications.map {
          .init(
            id: $0.id, title: $0.what ?? $0.title ?? "", detail: $0.title ?? $0.excerpt ?? "",
            icon: .bell, badge: $0.readAt == nil ? "•" : "",
            destination: $0.objectType == "conversation"
              ? .conversation : $0.objectType == "task" ? .task : .document)
        }
      }
    case .search:
      if let value = runtime.answers.answer(path, as: API.SearchResults.self).value {
        d.rows = value.results.map {
          .init(
            id: $0.id, title: $0.title ?? "", detail: $0.snippet ?? "",
            icon: $0.type == "task" ? .task : .doc,
            destination: $0.type == "task"
              ? .task : $0.type == "message" ? .conversation : .document)
        }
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
      d.rows = runtime.projects.map(Self.projectRow)
      d.canCreate = Can(runtime.me?.can ?? []).allows("project.create")
    case .conversations: d.rows = runtime.rooms.filter { $0.othersGone != true }.map(Self.roomRow)
    default: break
    }
    if d.rows.isEmpty && d.messages.isEmpty && d.blocks.isEmpty && d.subtitle.isEmpty
      && d.state == .ready && ![ScreenID.more, .settings, .about].contains(screen)
    {
      d.state = .empty
    }
    return d
  }
  private static func dueGroup(_ day: String?) -> String {
    guard let day else { return "undated" }
    let components = Calendar.current.dateComponents([.year, .month, .day], from: Date())
    let today = String(
      format: "%04d-%02d-%02d", components.year ?? 0, components.month ?? 0, components.day ?? 0)
    return day < today ? "overdue" : day == today ? "today" : "upcoming"
  }
  private static func relatedRow(_ task: API.TaskRelated, blocked: Bool) -> DisplayRow {
    let handle = task.projectKey + "-" + String(task.number)
    let detail =
      blocked ? Words.TaskDetail.TASK_DETAIL.blockedBy : Words.TaskDetail.TASK_DETAIL.blocks
    return DisplayRow(
      id: task.id, title: task.title, detail: detail + " · " + handle,
      completed: task.completedAt != nil, destination: .task)
  }
  static func message(_ m: API.MessageInRoom) -> DisplayMessage {
    var result = DisplayMessage(
      id: m.id, name: m.authorName, initials: String(m.authorName.prefix(2)).uppercased(),
      time: time(m.createdAt), text: RichProjection.plain(m.body), replies: count(m.replies),
      deleted: m.deleted == true)
    result.blocks = RichProjection.blocks(m.body)
    result.reactions = (m.reactions ?? []).map { $0.emoji + " " + String($0.actors.count) }
    return result
  }
  static func comment(_ c: API.CommentOnObject) -> DisplayMessage {
    var result = DisplayMessage(
      id: c.id, name: c.authorName, initials: String(c.authorName.prefix(2)).uppercased(),
      time: time(c.createdAt), text: RichProjection.plain(c.body))
    result.blocks = RichProjection.blocks(c.body)
    result.reactions = (c.reactions ?? []).map { $0.emoji + " " + String($0.actors.count) }
    return result
  }
  private var roomTitle: String {
    if case .chat(let c) = address {
      return runtime.rooms.first(where: { $0.id == c.room })?.name ?? NativeWords.chat
    }
    return NativeWords.chat
  }
  private static func projectRow(_ p: API.ProjectInList) -> DisplayRow {
    .init(
      id: p.id, title: p.name, icon: .projects, badge: p.key, destination: .taskList,
      tint: p.markTint ?? 9)
  }
  private static func roomRow(_ r: API.ConversationInList) -> DisplayRow {
    .init(
      id: r.id, title: r.name ?? r.others ?? "", icon: .chat,
      badge: count(r.unread) > 0 ? String(count(r.unread)) : "", destination: .conversation)
  }
  private static func count(_ count: API.Count?) -> Int { count?.integer ?? 0 }
  private static func time(_ value: String) -> String {
    guard let date = Moments.parse(value) else { return value }
    let f = DateFormatter()
    f.locale = Locale(identifier: "en")
    f.dateStyle = .none
    f.timeStyle = .short
    return f.string(from: date)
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
      case "blockquote": return [.quote(id, text)]
      case "codeBlock": return [.code(id, text)]
      case "horizontalRule": return [.paragraph(id, "—")]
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
