import Foundation
import Testing

@testable import RecipeRoomCore
@testable import RecipeRoomUI

private func recorded(_ name: String) throws -> Data {
  let url = try #require(
    Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures/Recorded"))
  return try Data(contentsOf: url)
}

@Test @MainActor func aKnownListRowNavigatesBeforeItsDetailRequest() async throws {
  let detail = try JSONDecoder().decode(API.TaskRead.self, from: recorded("task"))
  let detailBytes = try recorded("task")
  let transport = TestTransport { request, _ in
    let bytes: Data
    if request.url?.path == "/api/tasks/\(detail.task.id)" { bytes = detailBytes }
    else if request.url?.path.hasSuffix("/cycles") == true { bytes = Data(#"{"cycles":[]}"#.utf8) }
    else if request.url?.path.hasSuffix("/lists") == true { bytes = try recorded("lists") }
    else { bytes = try recorded("tasks") }
    return HTTPResponse(data: bytes, status: 200)
  }
  let runtime = RoomRuntime(
    server: URL(string: "https://fixture.invalid")!,
    context: .init(device: .init(id: "device", key: "key")), secrets: MemorySecrets(),
    cacheRoot: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString),
    transport: transport)
  try await runtime.session.replace(.init(accessToken: "a", actorID: "actor", expiresIn: 900, refreshToken: "r", workspaceID: "w", nowhere: nil))
  let projects = try JSONDecoder().decode(API.ProjectPage.self, from: recorded("projects"))
  let project = try #require(projects.projects.first { $0.id == detail.task.projectID })
  try runtime.answers.seed("/api/projects", value: projects)
  try runtime.answers.seed(RecipeRoomCore.Path("/api/projects/\(project.id)/tasks"), value: ["tasks": [detail.task]])
  let window = WindowModel(runtime: runtime, address: .project(.init(workspace: "studio", slug: project.slug, tool: "tasks")))
  await window.openTask(detail.task.id)
  #expect(window.screen == .task)
  #expect(await transport.requests.isEmpty)
  await window.load()
  #expect(await transport.requests.filter { $0.url?.path == "/api/tasks/\(detail.task.id)" }.count == 1)
  #expect(window.snapshot.subtitle == detail.task.title)
  let loaded = window.requestedPath
  window.go(window.address)
  #expect(window.requestedPath == loaded)
  #expect(window.snapshot.subtitle == detail.task.title)
}
@Test @MainActor func numberedTaskOpensItsRealProjectAndBody() async throws {
  let files = try ["at-number", "task", "tasks", "lists"].reduce(into: [String: Data]()) {
    $0[$1] = try recorded($1)
  }
  let transport = TestTransport { request, _ in
    let path = request.url?.path ?? ""
    if path.hasSuffix("/cycles") {
      return HTTPResponse(data: Data(#"{"cycles":[]}"#.utf8), status: 200)
    }
    let name =
      path.contains("/at/")
      ? "at-number"
      : path.hasSuffix("/lists") ? "lists" : path.hasSuffix("/tasks") ? "tasks" : "task"
    return HTTPResponse(data: files[name] ?? Data(), status: 200)
  }
  let base = try #require(URL(string: "https://fixture.invalid"))
  let runtime = RoomRuntime(
    server: base, context: .init(device: .init(id: "d", key: "k")), secrets: MemorySecrets(),
    cacheRoot: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString),
    transport: transport)
  try await runtime.session.replace(
    .init(
      accessToken: "a", actorID: "actor", expiresIn: 900, refreshToken: "r", workspaceID: "w",
      nowhere: nil))
  let projects = try JSONDecoder().decode(API.ProjectPage.self, from: recorded("projects"))
  let detail = try JSONDecoder().decode(API.TaskRead.self, from: recorded("task"))
  let task = detail.task
  let project = try #require(projects.projects.first(where: { $0.id == task.projectID }))
  try runtime.answers.seed("/api/projects", value: projects)
  let window = WindowModel(
    runtime: runtime,
    address: .project(
      .init(workspace: "studio", slug: project.slug, tool: "tasks", object: String(task.number))))
  await window.load()
  #expect(window.screen == .task)
  #expect(window.objectID == task.id)
  #expect(window.snapshot.subtitle == task.title)
  #expect(window.snapshot.title == project.key + "-" + String(task.number))
  #expect(window.snapshot.messages.count == (detail.comments?.count ?? 0))
  #expect(
    await transport.requests.allSatisfy { $0.value(forHTTPHeaderField: "x-tab") == window.tabID })
}
@Test @MainActor func threadUsesTheServerQueryContract() async throws {
  let page = try recorded("messages")
  let transport = TestTransport { _, _ in HTTPResponse(data: page, status: 200) }
  let runtime = RoomRuntime(
    server: try #require(URL(string: "https://fixture.invalid")),
    context: .init(device: .init(id: "d", key: "k")), secrets: MemorySecrets(),
    cacheRoot: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString),
    transport: transport)
  try await runtime.session.replace(
    .init(
      accessToken: "a", actorID: "actor", expiresIn: 900, refreshToken: "r", workspaceID: "w",
      nowhere: nil))
  let room = "11111111-1111-4111-8111-111111111111"
  let parent = "22222222-2222-4222-8222-222222222222"
  let window = WindowModel(
    runtime: runtime,
    address: .chat(.init(workspace: "studio", room: room, message: parent, thread: parent)))
  await window.load()
  let request = try #require(
    await transport.requests.first(where: { $0.url?.path.hasSuffix("/messages") == true }))
  let url = try #require(request.url)
  #expect(
    URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.contains(
      URLQueryItem(name: "thread", value: parent)) == true)
  #expect(!url.absoluteString.contains("at="))
  #expect(window.screen == .thread)
}

@Test @MainActor func anchoredConversationDoesNotMarkUnseenNewerMessagesRead() async throws {
  let transport = TestTransport { _, _ in
    HTTPResponse(data: Data(#"{"ok":true}"#.utf8), status: 200)
  }
  let runtime = RoomRuntime(
    server: try #require(URL(string: "https://fixture.invalid")),
    context: .init(device: .init(id: "d", key: "k")), secrets: MemorySecrets(),
    cacheRoot: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString),
    transport: transport)
  let json = Data(
    #"{"messages":[{"id":"last-known","author_name":"A","created_at":"2027-01-01T11:00:00Z","origin":"human","body":{"type":"doc","content":[]}}]}"#
      .utf8)
  try runtime.answers.seed(
    "/api/conversations/room/messages?limit=30",
    value: JSONDecoder().decode(API.MessagePage.self, from: json))
  let window = WindowModel(
    runtime: runtime,
    address: .chat(.init(workspace: "studio", room: "room", message: "older-anchor")))
  await window.readRoom()
  #expect(await transport.requests.isEmpty)
}
