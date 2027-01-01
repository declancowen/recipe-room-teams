import Foundation
import RecipeRoomCore
import RecipeRoomUI

// Fixture transport, not an alternative app store. This exercises Client,
// Answers, WindowModel and the production projections without network access.
private struct RecordedTransport: HTTPTransport {
  let folder: URL
  func send(_ request: URLRequest) async throws -> HTTPResponse {
    let path = request.url?.path ?? ""
    let name: String
    switch path {
    case "/api/me": name = "me"
    case "/api/projects":
      if request.url?.query?.contains("archived=true") == true {
        return .init(data: Data(#"{"projects":[]}"#.utf8), status: 200)
      }
      name = "projects"
    case "/api/people": name = "people"
    case "/api/workspaces": name = "workspaces"
    case "/api/conversations": name = "conversations"
    case "/api/inbox": name = "inbox"
    case "/api/my/tasks": name = "my-tasks"
    case "/api/search": name = "search"
    case "/health": name = "health"
    default:
      if path.hasSuffix("/cycles") { return .init(data: Data(#"{"cycles":[]}"#.utf8), status: 200) }
      if path.hasSuffix("/lists") {
        name = "lists"
      } else if path.hasSuffix("/tasks") {
        name = "tasks"
      } else if path.hasSuffix("/files") {
        name = "files"
      } else if path.hasSuffix("/posts") {
        name = "posts"
      } else if path.hasSuffix("/messages") {
        name = "messages"
      } else if path.hasPrefix("/api/tasks/") {
        name = "task"
      } else if path.hasPrefix("/api/files/") {
        name = "document"
      } else if path.hasPrefix("/api/posts/") {
        name = "post"
      } else {
        return .init(data: Data(#"{"error":{"code":"not_found"}}"#.utf8), status: 404)
      }
    }
    return .init(
      data: try Data(contentsOf: folder.appendingPathComponent(name + ".json")), status: 200)
  }
}
@MainActor enum RecordedGallery {
  static func prepare(_ args: [String]) async throws -> [ScreenID: ScreenData] {
    guard let flag = args.firstIndex(of: "--recorded"), args.indices.contains(flag + 1) else {
      return [:]
    }
    let folder = URL(fileURLWithPath: args[flag + 1])
    func value<T: Decodable>(_ name: String, _ type: T.Type) throws -> T {
      try JSONDecoder().decode(
        type, from: Data(contentsOf: folder.appendingPathComponent(name + ".json")))
    }
    guard let base = URL(string: "https://fixture.invalid") else { throw Failure.invalidAddress }
    let cache = FileManager.default.temporaryDirectory.appendingPathComponent(
      "recipe-room-gallery-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: cache) }
    let runtime = RoomRuntime(
      server: base, context: .init(device: .init(id: "gallery", key: "gallery")),
      secrets: MemorySecrets(), cacheRoot: cache, transport: RecordedTransport(folder: folder))
    try await runtime.session.replace(
      .init(
        accessToken: "fixture", actorID: "fixture", expiresIn: 900, refreshToken: "fixture",
        workspaceID: "fixture", nowhere: nil))
    let projects = try value("projects", API.ProjectPage.self)
    let rooms = try value("conversations", API.ConversationList.self)
    try runtime.answers.seed("/api/me", value: value("me", API.Me.self))
    try runtime.answers.seed("/api/projects", value: projects)
    try runtime.answers.seed("/api/conversations", value: rooms)
    try runtime.answers.seed("/api/people", value: value("people", API.PeopleList.self))
    guard let project = projects.projects.first, let room = rooms.conversations.first else {
      return [:]
    }
    let task = try value("task", API.TaskRead.self).task
    let document = try value("document", API.FileRead.self).file
    let post = try value("post", API.PostRead.self).post
    let w = runtime.me?.workspace.slug ?? "studio"
    let addresses: [(ScreenID, Address)] = [
      (.myTasks, .my(workspace: w, tab: nil, calendar: false)),
      (.projects, .projects(workspace: w)),
      (.taskList, .project(.init(workspace: w, slug: project.slug, tool: "tasks"))),
      (
        .board,
        .project(.init(workspace: w, slug: project.slug, tool: "tasks", query: ["view": "board"]))
      ),
      (.task, .project(.init(workspace: w, slug: project.slug, tool: "tasks", object: task.id))),
      (.conversations, .chat(.init(workspace: w))),
      (.conversation, .chat(.init(workspace: w, room: room.id))),
      (.files, .project(.init(workspace: w, slug: project.slug, tool: "files"))),
      (
        .document,
        .project(.init(workspace: w, slug: project.slug, tool: "files", object: document.id))
      ),
      (.announcements, .project(.init(workspace: w, slug: project.slug, tool: "posts"))),
      (
        .announcement,
        .project(.init(workspace: w, slug: project.slug, tool: "posts", object: post.id))
      ),
      (.search, .search(workspace: w, query: "menu")),
      (.inbox, .inbox(workspace: w)), (.more, .more(workspace: w)),
    ]
    var output = [ScreenID: ScreenData]()
    for (screen, address) in addresses {
      let window = WindowModel(runtime: runtime, address: address)
      await window.load()
      output[screen] = window.snapshot
    }
    return output
  }
}
