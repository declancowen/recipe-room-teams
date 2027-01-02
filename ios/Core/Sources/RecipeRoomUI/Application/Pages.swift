import Foundation
import RecipeRoomCore

extension WindowModel {
  func hear(_ change: Change) {
    if change.event?.kind == "message", let id = change.event?.payload?.id {
      pendingMessages.insert(id)
    }
    if change.event?.kind == "file.delete", change.event?.payload?.id == objectID {
      back()
      notice = NativeWords.notHere
    }
  }
  func refreshMessages() async {
    let ids = pendingMessages
    pendingMessages.removeAll()
    for id in ids { await runtime.answers.refreshMessage(id, tab: tabID) }
  }
  func loadMore() async {
    guard !paging,
      let path = requestedPath
        ?? (screen == .projects
          ? (runtime.answers.answer("/api/projects", as: API.ProjectPage.self).value?.nextCursor
            != nil
            ? RecipeRoomCore.Path("/api/projects")
            : RecipeRoomCore.Path("/api/projects?archived=true")) : nil)
    else { return }
    paging = true
    defer { paging = false }
    let original = address
    await runtime.answers.finishReading(path)
    guard original == address,
      let data = runtime.answers.answer(path, as: JSONValue.self).value else { return }
    let comments = [ScreenID.task, .taskOver, .document, .announcement].contains(screen)
    guard let cursor = data[comments ? "comments_earlier" : "next_cursor"].string else { return }
    guard var url = URLComponents(string: comments ? path.value + "/comments" : path.value) else {
      return
    }
    url.queryItems =
      (url.queryItems ?? []).filter { $0.name != "cursor" && $0.name != "before" } + [
        URLQueryItem(name: comments ? "before" : "cursor", value: cursor)
      ]
    guard let next = url.string?.replacingOccurrences(of: "+", with: "%2B") else { return }
    do {
      if comments {
        let page = try await runtime.client.read(
          RecipeRoomCore.Path(next), as: API.CommentsPage.self, tab: tabID)
        guard original == address else { return }
        try await runtime.answers.mergePage(
          page, into: path, field: "comments", cursorKey: "comments_earlier", older: true, cursor: cursor)
      } else {
        switch screen {
        case .projects: try await nextPage(next, path, API.ProjectPage.self, "projects", original, cursor)
        case .myTasks: try await nextPage(next, path, API.MyTaskList.self, "tasks", original, cursor)
        case .taskList, .board: try await nextPage(next, path, API.TaskPage.self, "tasks", original, cursor)
        case .files: try await nextPage(next, path, API.FilesInProject.self, "files", original, cursor)
        case .announcements: try await nextPage(next, path, API.PostPage.self, "posts", original, cursor)
        case .inbox: try await nextPage(next, path, API.Inbox.self, "notifications", original, cursor)
        default: break
        }
      }
    } catch is CancellationError {
    } catch {
      if original == address { notice = (error as? Failure)?.message ?? NativeWords.error }
    }
  }
  private func nextPage<T: Codable & Sendable>(
    _ next: String, _ path: RecipeRoomCore.Path, _ type: T.Type, _ field: String,
    _ original: Address, _ cursor: String
  ) async throws {
    let page = try await runtime.client.read(RecipeRoomCore.Path(next), as: type, tab: tabID)
    guard original == address else { return }
    try await runtime.answers.mergePage(page, into: path, field: field, cursor: cursor)
  }
}

extension WindowModel {
  func loadNewer() async {
    guard !paging, let path = requestedPath,
      let page = runtime.answers.answer(path, as: API.MessagePage.self).value,
      let cursor = page.newerCursor, var url = URLComponents(string: path.value)
    else { return }
    paging = true
    defer { paging = false }
    let original = address
    url.queryItems =
      (url.queryItems ?? []).filter {
        !["at", "from", "cursor", "after", "thread"].contains($0.name)
      } + [URLQueryItem(name: "after", value: cursor)]
    guard let value = url.string?.replacingOccurrences(of: "+", with: "%2B") else { return }
    do {
      let next = try await runtime.client.read(
        RecipeRoomCore.Path(value), as: API.MessagePage.self, tab: tabID)
      guard original == address else { return }
      try await runtime.answers.mergeMessages(next, into: path, edge: .newer)
      if next.newerCursor == nil { showRecent() }
    } catch is CancellationError {} catch {
      if original == address { notice = (error as? Failure)?.message ?? NativeWords.error }
    }
  }
}
