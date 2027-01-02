import Foundation
import Observation
import RecipeRoomCore

@MainActor @Observable public final class WindowModel {
  public let tabID = String(UUID().uuidString.prefix(24))
  public let runtime: RoomRuntime
  public var address: Address
  public private(set) var projectID: String?
  public private(set) var objectID: String?
  public private(set) var requestedPath: RecipeRoomCore.Path?
  public var web: URL?
  public var sheet: ScreenID?
  var writing: WritingPresentation?
  var writingGeneration = 0
  var boardMoves = [BoardMove]()
  public var preview: URL?
  public private(set) var notHere = false
  public var notice: String?
  public var searchText = ""
  var lastReadMessage: String?
  var readingRoom = false
  var pendingMessages = Set<String>()
  var paging = false
  private var history = [Address]()
  private var generation = 0
  public init(runtime: RoomRuntime, address: Address? = nil) {
    self.runtime = runtime
    self.address =
      address ?? .my(workspace: runtime.me?.workspace.slug ?? "", tab: nil, calendar: false)
  }
  public var screen: ScreenID {
    if notHere { return .notThere }
    return switch address {
    case .my(_, _, let calendar): calendar ? .myCalendar : .myTasks
    case .projects: .projects
    case .search: .search
    case .inbox: .inbox
    case .more: .more
    case .settings(_, let section): section == "about" ? .about : .settings
    case .people(_, let person): person == nil ? .people : .person
    case .reports: .reports
    case .chat(let c):
      c.task != nil
        ? .taskOver : c.thread != nil ? .thread : c.room == nil ? .conversations : .conversation
    case .project(let p):
      switch p.tool {
      case "tasks": p.object != nil ? .task : p.query["view"] == "board" ? .board : .taskList
      case "files":
        p.object != nil && !(p.object?.hasPrefix("folder/") ?? false) ? .document : .files
      case "posts": p.object == nil ? .announcements : .announcement
      default: .projectHome
      }
    case .web: .notThere
    }
  }
  public var tab: MainTab { screen.tab }
  public var workspace: String { runtime.me?.workspace.slug ?? address.workspace }
  public func go(_ next: Address) {
    guard address != next || notHere else { return }
    if address != next { writing = nil; writingGeneration += 1 }
    if address != next { history.append(address) }
    address = next
    projectID = nil
    objectID = nil
    requestedPath = nil
    notHere = false
    generation += 1
  }
  public func back() {
    if let previous = history.popLast() {
      address = previous
      notHere = false
      generation += 1
    } else {
      go(.projects(workspace: workspace))
    }
  }
  public func choose(_ tab: MainTab) {
    switch tab {
    case .tasks: go(.my(workspace: workspace, tab: nil, calendar: false))
    case .projects: go(.projects(workspace: workspace))
    case .chat: go(.chat(.init(workspace: workspace)))
    case .search: go(.search(workspace: workspace, query: nil))
    case .more: go(.more(workspace: workspace))
    }
  }
  public func open(_ target: ScreenID, _ id: String?) {
    let w = workspace
    if let id, let next = resultAddress(id) {
      go(next)
      return
    }
    switch target {
    case .projects: go(.projects(workspace: w))
    case .myTasks: choose(.tasks)
    case .conversations: choose(.chat)
    case .search: choose(.search)
    case .people: go(.people(workspace: w, person: nil))
    case .reports: go(.reports(workspace: w, query: [:]))
    case .inbox: go(.inbox(workspace: w))
    case .settings, .about: go(.settings(workspace: w, section: target == .about ? "about" : nil))
    case .workspace: sheet = .workspace
    case .diagnostics: sheet = .diagnostics
    case .filters: sheet = .filters
    case .filePreview: if let id { Task { await previewFile(id) } }
    case .board:
      if case .project(var p) = address {
        p.query["view"] = "board"
        go(.project(p))
      }
    case .taskList, .projectHome:
      guard
        let project = runtime.allProjects.first(where: { $0.id == id })
          ?? runtime.allProjects.first(where: { $0.id == projectID })
      else { return }
      go(.project(.init(workspace: w, slug: project.slug, tool: "tasks")))
    case .task, .taskOver:
      guard let id else { return }
      if case .chat(var c) = address {
        c.task = id
        go(.chat(c))
        return
      }
      if case .project = address {
        Task { await openTask(id) }
        return
      }
      let task = runtime.answers.answer(
        RecipeRoomCore.Path("/api/tasks/\(id)"), as: API.TaskRead.self
      ).value?.task
      let mine = requestedPath.flatMap {
        runtime.answers.answer($0, as: API.MyTaskList.self).value?.tasks.first(where: {
          $0.id == id
        })
      }
      if let project = runtime.allProjects.first(where: {
        $0.id == (task?.projectID ?? mine?.projectID)
      }) {
        go(.project(.init(workspace: w, slug: project.slug, tool: "tasks", object: id)))
      } else {
        Task { await openTask(id) }
      }
    case .conversation:
      guard let id else { return }
      go(.chat(.init(workspace: w, room: id)))
    case .thread:
      guard let id, case .chat(var c) = address else { return }
      c.thread = id
      c.message = id
      go(.chat(c))
    case .document, .announcement, .files, .announcements:
      guard case .project(var p) = address else { return }
      p.tool = target == .document || target == .files ? "files" : "posts"
      p.object = target == .files ? id.map { "folder/" + $0 } : id
      go(.project(p))
    default: showWeb()
    }
  }
  public func taskControl(_ key: String, _ value: String?) {
    guard case .project(var p) = address else { return }
    if key == "clearFilters" {
      for item in ["who", "labels", "status", "list"] { p.query[item] = nil }
    } else if key == "resetView" {
      for item in ["view", "group", "sort", "dir"] { p.query[item] = nil }
    } else {
      p.query[key] = value
    }
    go(.project(p))
  }
  public func showWeb() { web = address.url(server: runtime.server) }
  public func complete() async {
    guard let objectID else { return }
    let task = runtime.answers.answer(
      RecipeRoomCore.Path("/api/tasks/\(objectID)"), as: API.TaskRead.self
    ).value?.task
    do {
      try await runtime.answers.complete(
        taskID: objectID, completed: task?.completedAt == nil, tab: tabID)
    } catch { notice = (error as? Failure)?.message ?? NativeWords.error }
  }
  public func load() async {
    guard !Task.isCancelled, await runtime.session.current() != nil else { return }
    let version = generation
    func readVisible<T: Decodable & Sendable>(_ path: RecipeRoomCore.Path, _ type: T.Type) async {
      guard version == generation, !Task.isCancelled else { return }
      await self.read(path, type)
    }
    if address.workspace.isEmpty, let slug = runtime.me?.workspace.slug {
      if case .my(_, let tab, let calendar) = address {
        address = .my(workspace: slug, tab: tab, calendar: calendar)
      }
    }
    switch address {
    case .my(_, let tab, _):
      await readVisible(
        RecipeRoomCore.Path("/api/my/tasks?tab=\(tab ?? "assigned")"), API.MyTaskList.self)
    case .projects: await runtime.loadShell(tab: tabID)
    case .chat(let c):
      if let id = c.task {
        objectID = id
        await readVisible(RecipeRoomCore.Path("/api/tasks/\(id)"), API.TaskRead.self)
      }
      if let room = c.room {
        if let parent = c.thread {
          await runtime.answers.read(
            RecipeRoomCore.Path("/api/messages/\(parent)"), as: API.MessageRead.self, tab: tabID)
        }
        let path = RecipeRoomCore.Path(
          "/api/conversations/\(room)/messages?limit=30" + (c.thread.map { "&thread=\($0)" } ?? "")
            + (c.thread == nil ? (c.message.map { "&at=\($0)" } ?? "") : ""))
        if c.task == nil {
          await readVisible(path, API.MessagePage.self)
        } else {
          await runtime.answers.read(path, as: API.MessagePage.self, tab: tabID)
        }
        guard version == generation else { return }
        if let task = runtime.answers.answer(
          RecipeRoomCore.Path("/api/tasks/\(c.task ?? "")"), as: API.TaskRead.self
        ).value?.task {
          projectID = task.projectID
        } else {
          projectID = runtime.rooms.first(where: { $0.id == room })?.projectID
        }
      }
    case .project(let place):
      guard let project = runtime.allProjects.first(where: { $0.slug == place.slug }) else {
        notHere = true
        return
      }
      if !["tasks", "files", "posts"].contains(place.tool ?? "") {
        showWeb()
        return
      }
      projectID = project.id
      if let object = place.object?.split(separator: "/").last.map(String.init), Int(object) != nil
      {
        let lookup = RecipeRoomCore.Path(
          "/api/projects/\(project.id)/at/\(object)" + (place.tool == "tasks" ? "?kind=task" : ""))
        await runtime.answers.read(lookup, as: API.AtNumber.self, tab: tabID)
        guard version == generation else { return }
        objectID = runtime.answers.answer(lookup, as: API.AtNumber.self).value?.id
        if objectID == nil {
          notHere = true
          return
        }
      } else {
        objectID =
          place.object?.hasPrefix("folder/") == true
          ? place.object?.split(separator: "/").last.map(String.init) : place.object
      }
      guard version == generation else { return }
      if place.tool == "tasks" {
        async let cycles: Void = runtime.answers.read(
          RecipeRoomCore.Path("/api/projects/\(project.id)/cycles"), as: API.CyclesInProject.self,
          tab: tabID)
        async let lists: Void = runtime.answers.read(
          RecipeRoomCore.Path("/api/projects/\(project.id)/lists"), as: API.ListsInProject.self,
          tab: tabID)
        if let objectID {
          async let page: Void = runtime.answers.read(
            RecipeRoomCore.Path("/api/projects/\(project.id)/tasks"), as: API.TaskPage.self,
            tab: tabID)
          await readVisible(RecipeRoomCore.Path("/api/tasks/\(objectID)"), API.TaskRead.self)
          await page
        } else {
          await readVisible(
            RecipeRoomCore.Path("/api/projects/\(project.id)/tasks"), API.TaskPage.self)
        }
        _ = await (lists, cycles)
      } else if place.tool == "files" {
        if place.object?.hasPrefix("folder/") == true, let objectID {
          await readVisible(
            .query("/api/projects/\(project.id)/files", ["folder": objectID]),
            API.FilesInProject.self)
        } else if let objectID {
          await readVisible(RecipeRoomCore.Path("/api/files/\(objectID)"), API.FileRead.self)
        } else {
          await readVisible(
            RecipeRoomCore.Path.query("/api/projects/\(project.id)/files", ["folder": "top"]),
            API.FilesInProject.self)
        }
      } else if place.tool == "posts" {
        if let objectID {
          await readVisible(RecipeRoomCore.Path("/api/posts/\(objectID)"), API.PostRead.self)
        } else {
          await readVisible(
            RecipeRoomCore.Path("/api/projects/\(project.id)/posts"), API.PostPage.self)
        }
      }
    case .inbox: await readVisible("/api/inbox", API.Inbox.self)
    case .settings(_, let section):
      if section == "about" { await readVisible("/health", ServerHealth.self) }
    case .search(_, let query):
      if let query, !query.isEmpty { await search(query) }
    default: break
    }
  }
  public func loadEarlier() async {
    guard let path = requestedPath,
      let page = runtime.answers.answer(path, as: API.MessagePage.self).value,
      let cursor = page.nextCursor,
      var url = URLComponents(string: path.value)
    else { return }
    let original = address
    url.queryItems =
      (url.queryItems ?? []).filter { !["cursor", "at", "after", "from"].contains($0.name) } + [
        URLQueryItem(name: "cursor", value: cursor)
      ]
    guard let value = url.string else { return }
    do {
      let older: API.MessagePage = try await runtime.client.read(
        RecipeRoomCore.Path(value.replacingOccurrences(of: "+", with: "%2B")),
        as: API.MessagePage.self, tab: tabID)
      guard original == address else { return }
      try await runtime.answers.mergeMessages(older, into: path)
    } catch { notice = (error as? Failure)?.message ?? NativeWords.error }
  }
  public func search(_ query: String) async {
    guard case .search(_, let current) = address, !Task.isCancelled else { return }
    searchText = query
    if (current ?? "") != query {
      go(.search(workspace: workspace, query: query.isEmpty ? nil : query))
      return
    }
    if query.isEmpty {
      requestedPath = nil
      return
    }
    await read(
      .query("/api/search", ["q": query, "type": "task,file,post,message"]), API.SearchResults.self)
  }
  public func showRecent() {
    guard case .chat(var chat) = address else { return }
    let previous = requestedPath.flatMap {
      runtime.answers.answer($0, as: API.MessagePage.self).value
    }
    chat.message = nil
    chat.thread = nil
    let path = RecipeRoomCore.Path("/api/conversations/\(chat.room ?? "")/messages?limit=30")
    go(.chat(chat))
    requestedPath = path
    if let previous { try? runtime.answers.seed(path, value: previous) }
  }
  private func read<T: Decodable & Sendable>(_ path: RecipeRoomCore.Path, _ type: T.Type) async {
    let expected = generation
    requestedPath = path
    await runtime.answers.read(path, as: type, tab: tabID)
    guard expected == generation else { return }
    if case .refused(.refused(let status, _, _)) = runtime.answers.answer(path, as: type).state,
      status == 403 || status == 404
    {
      notHere = true
    }
    await runtime.handle(runtime.answers.answer(path, as: type).state)
  }
}
