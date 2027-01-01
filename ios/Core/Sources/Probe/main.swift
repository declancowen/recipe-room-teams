import Foundation
import RecipeRoomCore

actor Heard {
  var events = [String]()
  func append(_ change: Change) { if let kind = change.event?.kind { events.append(kind) } }
  func count() -> Int { events.count }
}
@main struct Probe {
  static func main() async throws {
    let env = ProcessInfo.processInfo.environment
    if CommandLine.arguments.contains("--offline"), let folder = env["PROBE_KEPT"] {
      try await OfflineProbe.reopen(root: URL(fileURLWithPath: folder))
      return
    }
    guard let base = URL(string: env["PROBE_SERVER_URL"] ?? "http://127.0.0.1:8821"),
      ["127.0.0.1", "localhost"].contains(base.host ?? ""), base.port == 8821
    else { throw Failure.invalidAddress }
    let secrets = MemorySecrets()
    let session = Session(secrets: secrets)
    let device = try await DeviceIdentity.load(from: secrets)
    let context = RequestContext(device: device, tab: "native-probe")
    let client = Client(base: base, context: context, session: session)
    do {
      try await client.login(
        email: env["PROBE_EMAIL"] ?? "dev@example.com", password: "intentionally-wrong")
      throw ProbeFailure.failed("Wrong password was accepted")
    } catch Failure.refused(let status, _, _) where status == 401 {
      say("Wrong password: refused as expected.")
    }
    try await client.login(
      email: env["PROBE_EMAIL"] ?? "dev@example.com",
      password: env["PROBE_PASSWORD"] ?? "correct-horse-battery-staple")
    if CommandLine.arguments.contains("--task-writes") {
      do { try await TaskWriteProbe.run(base: base, session: session, context: context) }
      catch { await client.logout(); throw error }
      await client.logout()
      say("Task-write probe signed out.")
      return
    }
    let restored = Session(secrets: secrets)
    try await restored.restore()
    guard await restored.current()?.value.actorID == session.current()?.value.actorID else {
      throw ProbeFailure.failed("Session restoration disagrees")
    }
    let health = try await client.read("/health", as: ServerHealth.self)
    try capture(health, "health")
    let me = try await client.read("/api/me", as: API.Me.self)
    let projects = try await client.read("/api/projects", as: API.ProjectPage.self)
    let people = try await client.read("/api/people", as: API.PeopleList.self)
    let rooms = try await client.read("/api/conversations", as: API.ConversationList.self)
    let inbox = try await client.read("/api/inbox", as: API.Inbox.self)
    let workspaces = try await client.read("/api/workspaces", as: API.WorkspaceList.self)
    let mine = try await client.read("/api/my/tasks?tab=assigned", as: API.MyTaskList.self)
    try capture(me, "me")
    try capture(projects, "projects")
    try capture(people, "people")
    try capture(rooms, "conversations")
    try capture(inbox, "inbox")
    try capture(workspaces, "workspaces")
    try capture(mine, "my-tasks")
    say(
      "Signed in. Decoded \(projects.projects.count) projects, \(people.people.count) people, \(rooms.conversations.count) conversations and \(mine.tasks.count) assigned tasks."
    )
    guard let project = projects.projects.first else {
      throw ProbeFailure.failed("The local seed has no projects")
    }
    let archived = try await client.read("/api/projects?archived=true", as: API.ProjectPage.self)
    try capture(archived, "archived-projects")
    let cycles = try await client.read(
      Path("/api/projects/\(project.id)/cycles"), as: API.CyclesInProject.self)
    try capture(cycles, "cycles")
    let labels = try await client.read(
      Path("/api/projects/\(project.id)/labels"), as: API.LabelsInProject.self)
    try capture(labels, "labels")
    let lists = try await client.read(
      Path("/api/projects/\(project.id)/lists"), as: API.ListsInProject.self)
    let tasks = try await client.read(
      Path("/api/projects/\(project.id)/tasks"), as: API.TaskPage.self)
    let files = try await client.read(
      Path("/api/projects/\(project.id)/files"), as: API.FilesInProject.self)
    let posts = try await client.read(
      Path("/api/projects/\(project.id)/posts"), as: API.PostPage.self)
    let search = try await client.read("/api/search?q=menu", as: API.SearchResults.self)
    try capture(lists, "lists")
    try capture(tasks, "tasks")
    try capture(files, "files")
    try capture(posts, "posts")
    try capture(search, "search")
    if let room = rooms.conversations.first {
      let messages = try await client.read(
        Path("/api/conversations/\(room.id)/messages?limit=30"), as: API.MessagePage.self)
      try capture(messages, "messages")
    }
    if let file = files.files.first(where: { $0.kind == "document" }) {
      let document = try await client.read(Path("/api/files/\(file.id)"), as: API.FileRead.self)
      try capture(document, "document")
    }
    if let post = posts.posts.first {
      let value = try await client.read(Path("/api/posts/\(post.id)"), as: API.PostRead.self)
      try capture(value, "post")
    }
    guard let task = tasks.tasks.first else {
      throw ProbeFailure.failed("The local seed has no tasks")
    }
    if let folder = env["PROBE_KEPT"] {
      let workspace = me.workspace.id
      let root = URL(fileURLWithPath: folder)
      try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
      try await OfflineProbe.warm(
        client: client,
        scope: .init(actor: me.actor.id, workspace: workspace, project: project.id, task: task.id),
        root: root)
    }
    let docs = files.files.filter { $0.kind == "document" }
    if !docs.isEmpty {
      for index in 0..<20 {
        let id = docs[index % docs.count].id
        let value = try await client.read(Path("/api/files/\(id)"), as: API.FileRead.self)
        if let body = value.file.body {
          let doc = try RichDoc(data: JSONEncoder().encode(body))
          guard doc.encodedUnchanged() == doc.original else {
            throw ProbeFailure.failed("Document bytes changed during reading")
          }
        }
      }
      say(
        "Read 20 document responses across \(docs.count) distinct seeded documents without a decode failure; retained original rich JSON. Native reader interactions remain to be checked."
      )
    }
    let full = try await client.read(Path("/api/tasks/\(task.id)"), as: API.TaskRead.self)
    try capture(full, "task")
    let at = try await client.read(
      Path("/api/projects/\(project.id)/at/\(task.number)?kind=task"), as: API.AtNumber.self)
    guard at.id == task.id else { throw ProbeFailure.failed("Task number lookup disagrees") }
    try capture(at, "at-number")
    let live = LiveHub(client: client)
    let heard = Heard()
    await live.setActive(true)
    let stream = await live.listen(
      paths: [Path("/ws/projects/\(project.id)")], tab: "another-window")
    let listener = Task { for await change in stream { await heard.append(change) } }
    // Give the local socket its handshake and membership query, then make
    // the same API change a web window makes. Never points at a live host.
    try await Task.sleep(for: .milliseconds(500))
    let start = Date()
    let changed: API.TaskChanged = try await client.send(
      .patch, Path("/api/tasks/\(task.id)"), CompletionRequest(completed: task.completedAt == nil),
      as: API.TaskChanged.self)
    try capture(changed, "task-changed")
    _ = try await client.send(
      .patch, Path("/api/tasks/\(task.id)"), CompletionRequest(completed: task.completedAt != nil),
      as: API.TaskChanged.self)
    for _ in 0..<30 {
      if await heard.count() > 0 { break }
      try await Task.sleep(for: .milliseconds(100))
    }
    let original = full.task.title
    let renamed = "Native proof · " + String(original.prefix(170))
    let _: API.TaskChanged = try await client.send(
      .patch, Path("/api/tasks/\(task.id)"), Rename(title: renamed), as: API.TaskChanged.self)
    let reread = try await client.read(Path("/api/tasks/\(task.id)"), as: API.TaskRead.self)
    guard reread.task.title == renamed else {
      throw ProbeFailure.failed("The title change was not visible through REST")
    }
    let _: API.TaskChanged = try await client.send(
      .patch, Path("/api/tasks/\(task.id)"), Rename(title: original), as: API.TaskChanged.self)
    let elapsed = Date().timeIntervalSince(start)
    let count = await heard.count()
    await live.close()
    listener.cancel()
    guard count > 0 else {
      throw ProbeFailure.failed("No project change arrived on the local websocket")
    }
    say(
      "Task detail and number lookup agree. Completion and title changed and were restored. Project websocket delivered \(count) change(s) within \(String(format:"%.2f",elapsed)) seconds."
    )
    await client.logout()
    guard await session.current() == nil else {
      throw ProbeFailure.failed("Sign out kept a session")
    }
    say("Signed out and closed the probe sockets.")
  }
  private struct Rename: Encodable, Sendable { let title: String }
  static func capture<T: Encodable>(_ value: T, _ name: String) throws {
    guard let folder = ProcessInfo.processInfo.environment["PROBE_FIXTURES"] else { return }
    let directory = URL(fileURLWithPath: folder)
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
    try encoder.encode(value).write(
      to: directory.appendingPathComponent(name + ".json"), options: .atomic)
  }
  static func say(_ message: String) {
    FileHandle.standardOutput.write(Data((message + "\n").utf8))
  }
  enum ProbeFailure: Error { case failed(String) }
}
