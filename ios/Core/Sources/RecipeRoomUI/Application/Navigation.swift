import Foundation
import RecipeRoomCore

extension WindowModel {
  var workspaces: [API.WorkspaceInList] {
    runtime.answers.answer("/api/workspaces", as: API.WorkspaceList.self).value?.workspaces ?? []
  }
  func switchWorkspace(_ id: String) async {
    guard let next = workspaces.first(where: { $0.id == id }) else { return }
    do {
      try await runtime.enter(id, tab: tabID)
      sheet = nil
      go(.my(workspace: next.slug, tab: nil, calendar: false))
    } catch { notice = (error as? Failure)?.message ?? NativeWords.error }
  }
  func follow(_ url: URL) async {
    if url.scheme == "reciperoom-task" {
      await openTask(url.path)
      return
    }
    if url.scheme == "reciperoom-doc" {
      await openFile(url.path)
      return
    }
    guard ["http", "https"].contains(url.scheme ?? ""),
      let target = Address(url: url, server: runtime.server)
    else { return }
    if case .web(let external) = target {
      web = external
      return
    }
    if !target.workspace.isEmpty, target.workspace != workspace {
      guard let next = workspaces.first(where: { $0.slug == target.workspace }) else {
        notice = NativeWords.notHere
        return
      }
      do { try await runtime.enter(next.id, tab: tabID) } catch {
        notice = (error as? Failure)?.message ?? NativeWords.error
        return
      }
    }
    go(target)
  }
  func openTask(_ id: String) async {
    let original = address
    let path = RecipeRoomCore.Path("/api/tasks/\(id)")
    // The row already tells us where it lives. Navigate now; the destination
    // reads its body once, instead of waiting here and reading it again there.
    if case .chat(var chat) = address, chat.room != nil {
      chat.task = id
      go(.chat(chat))
      return
    }
    var knownProject = runtime.answers.answer(path, as: API.TaskRead.self).value?.task.projectID
    if knownProject == nil, case .project(let place) = address {
      if let project = runtime.allProjects.first(where: { $0.slug == place.slug }),
        runtime.answers.answer(
          RecipeRoomCore.Path("/api/projects/\(project.id)/tasks"), as: API.TaskPage.self
        ).value?.tasks.contains(where: { $0.id == id }) == true {
        knownProject = project.id
      }
    }
    if knownProject == nil {
      for tab in ["assigned", "created", "subscribed"] {
        if let row = runtime.answers.answer(
          RecipeRoomCore.Path("/api/my/tasks?tab=\(tab)"), as: API.MyTaskList.self
        ).value?.tasks.first(where: { $0.id == id }) {
          knownProject = row.projectID
          break
        }
      }
    }
    if let project = runtime.allProjects.first(where: { $0.id == knownProject }) {
      go(.project(.init(workspace: workspace, slug: project.slug, tool: "tasks", object: id)))
      return
    }
    await runtime.answers.read(path, as: API.TaskRead.self, tab: tabID)
    guard original == address else { return }
    if let task = runtime.answers.answer(path, as: API.TaskRead.self).value?.task,
      let project = runtime.allProjects.first(where: { $0.id == task.projectID })
    {
      if case .chat(var chat) = address {
        chat.task = id
        go(.chat(chat))
      } else {
        go(.project(.init(workspace: workspace, slug: project.slug, tool: "tasks", object: id)))
      }
    } else {
      notice = NativeWords.notHere
    }
  }
  func openFile(_ id: String) async {
    let original = address
    let path = RecipeRoomCore.Path("/api/files/\(id)")
    await runtime.answers.read(path, as: API.FileRead.self, tab: tabID)
    guard original == address else { return }
    if let file = runtime.answers.answer(path, as: API.FileRead.self).value?.file,
      let project = runtime.allProjects.first(where: { $0.id == file.projectID })
    {
      go(.project(.init(workspace: workspace, slug: project.slug, tool: "files", object: id)))
    } else {
      notice = NativeWords.notHere
    }
  }
  func previewFile(_ id: String) async {
    let original = address
    do {
      let file = try await runtime.previews.open(id, tab: tabID)
      guard original == address else { return }
      preview = file
    } catch is CancellationError {
    } catch {
      if original == address { notice = (error as? Failure)?.message ?? NativeWords.error }
    }
  }
  // Search and inbox rows carry different IDs from the object they open.
  // Resolve them here, once, before the ordinary object navigation path.
  func resultAddress(_ id: String) -> Address? {
    guard let path = requestedPath else { return nil }
    if screen == .search,
      let hit = runtime.answers.answer(path, as: API.SearchResults.self).value?.results.first(
        where: { $0.id == id })
    {
      if hit.type == "message", let room = hit.conversationID {
        return .chat(.init(workspace: workspace, room: room, message: id, thread: hit.parentID))
      }
      if let project = runtime.allProjects.first(where: { $0.id == hit.projectID }) {
        let tool = hit.type == "task" ? "tasks" : hit.type == "post" ? "posts" : "files"
        return .project(
          .init(
            workspace: workspace, slug: project.slug, tool: tool,
            object: (hit.isFolder == true ? "folder/" : "") + id))
      }
    }
    if screen == .inbox,
      let note = runtime.answers.answer(path, as: API.Inbox.self).value?.notifications.first(
        where: { $0.id == id })
    {
      if note.mayRead != false { Task { await markNotification(id) } }
      if let room = note.conversationID ?? (note.objectType == "conversation" ? note.objectID : nil)
      {
        return .chat(
          .init(
            workspace: workspace, room: room, message: note.saidID,
            thread: note.saidThread != note.saidID ? note.saidThread : nil))
      }
      if let slug = note.projectSlug {
        return .project(
          .init(
            workspace: workspace, slug: slug,
            tool: note.objectType == "task"
              ? "tasks" : note.objectType == "post" ? "posts" : "files", object: note.objectID))
      }
    }
    return nil
  }
  func markNotification(_ id: String) async {
    do {
      let _: Acknowledgement = try await runtime.client.send(
        .post, "/api/inbox/read", ReadInboxRequest(id: id), as: Acknowledgement.self, tab: tabID)
      await runtime.answers.read("/api/inbox", as: API.Inbox.self, tab: tabID)
    } catch { notice = (error as? Failure)?.message ?? NativeWords.error }
  }
  func readRoom(allowTaskOverlay: Bool = false) async {
    guard case .chat(let chat) = address, let room = chat.room,
      chat.task == nil || allowTaskOverlay, chat.thread == nil, chat.message == nil
    else { return }
    let path = RecipeRoomCore.Path("/api/conversations/\(room)/messages?limit=30")
    guard !readingRoom,
      let page = runtime.answers.answer(path, as: API.MessagePage.self).value,
      page.newerCursor == nil, let latest = page.messages.last?.id,
      latest != lastReadMessage
    else { return }
    readingRoom = true
    defer { readingRoom = false }
    // The server currently marks through 'now', not through a message ID.
    // Call this only when the latest message is visible in the active app.
    do {
      let _: Acknowledgement = try await runtime.client.send(
        .post, RecipeRoomCore.Path("/api/conversations/\(room)/read"), EmptyBody(),
        as: Acknowledgement.self, tab: tabID)
      lastReadMessage = latest
      await runtime.answers.read("/api/conversations", as: API.ConversationList.self, tab: tabID)
      await runtime.answers.read("/api/inbox", as: API.Inbox.self, tab: tabID)
    } catch { notice = (error as? Failure)?.message ?? NativeWords.error }
  }
}
