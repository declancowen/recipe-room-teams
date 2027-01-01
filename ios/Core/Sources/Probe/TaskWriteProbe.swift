import Foundation
import RecipeRoomCore

/// Drops an already-committed response to model a connection cut at the hard edge.
private actor DropWriteResponse: HTTPTransport {
  private let transport = URLTransport()
  private var armed: String?
  private var counts = [String: Int]()
  func arm(_ method: String, _ path: String) { armed = method + " " + path }
  func count(_ method: String, _ path: String) -> Int { counts[method + " " + path, default: 0] }
  func send(_ request: URLRequest) async throws -> HTTPResponse {
    let key = (request.httpMethod ?? "") + " " + (request.url?.path ?? "")
    counts[key, default: 0] += 1
    let shouldDrop = armed == key
    if shouldDrop { armed = nil }
    let result = try await transport.send(request)
    if shouldDrop, (200..<300).contains(result.status) { throw URLError(.networkConnectionLost) }
    return result
  }
}

@MainActor enum TaskWriteProbe {
  static func run(base: URL, session: Session, context: RequestContext) async throws {
    guard ["localhost", "127.0.0.1"].contains(base.host ?? ""), base.port == 8821 else { throw Failure.invalidAddress }
    let transport = DropWriteResponse()
    let client = Client(base: base, context: context, session: session, transport: transport)
    let answers = Answers(client: client)
    let writer = TaskWriter(client: client, answers: answers)
    let me = try await client.read("/api/me", as: API.Me.self)
    let projects = try await client.read("/api/projects", as: API.ProjectPage.self)
    guard let project = projects.projects.first else { throw Proof.failed("No local project") }
    let rights = TaskRights(actions: project.can ?? [], actor: me.actor.id, author: me.actor.id)
    let lists = try await client.read(Path("/api/projects/\(project.id)/lists"), as: API.ListsInProject.self)
    let columns = lists.lists.filter { $0.finishes != true }
    guard columns.count >= 2 else { throw Proof.failed("Two non-finishing columns are required") }
    let labels = try await client.read(Path("/api/projects/\(project.id)/labels"), as: API.LabelsInProject.self)
    let prefix = "Native write proof " + UUID().uuidString
    var created = [String]()
    do {
      for index in 0..<3 {
        let made = try await writer.create(project: project.id,
          request: CreateTaskRequest(title: prefix + " \(index)", body: TaskInput.plainBody("Original description"), list: columns[0].id),
          rights: rights, tab: context.tab)
        created.append(made.id)
      }
      guard let id = created.first else { throw Proof.failed("Creation returned no task") }
      var full = try await readTask(id, client, answers)
      try check(full.task.title.hasPrefix(prefix), "Created title was not stored")
      try await refused("create") {
        let _: API.Created = try await client.send(.post, Path("/api/projects/\(project.id)/tasks"),
          JSONValue.object(["title": .string("")]), as: API.Created.self)
      }

      let title = prefix + " edited"
      try await writer.patch(id, TaskPatch.title(title), rights: rights, tab: context.tab)
      full = try await readTask(id, client, answers)
      try check(full.task.title == title, "Title did not persist")
      try await refused("title") { let _: API.TaskChanged = try await client.send(.patch, Path("/api/tasks/\(id)"), JSONValue.object(["title": .string("")]), as: API.TaskChanged.self) }
      try await writer.patch(id, .due("2027-03-14"), rights: rights, tab: context.tab)
      try await refused("due date") { let _: API.TaskChanged = try await client.send(.patch, Path("/api/tasks/\(id)"), JSONValue.object(["due_on": .string("2027-02-30")]), as: API.TaskChanged.self) }
      try await writer.patch(id, .priority("high"), rights: rights, tab: context.tab)
      try await refused("priority") { let _: API.TaskChanged = try await client.send(.patch, Path("/api/tasks/\(id)"), JSONValue.object(["priority": .string("not-a-priority")]), as: API.TaskChanged.self) }
      try await writer.patch(id, .assign([me.actor.id], firstName: me.actor.name), rights: rights, tab: context.tab)
      try await refused("assignee") { let _: API.TaskChanged = try await client.send(.patch, Path("/api/tasks/\(id)"), JSONValue.object(["assignee_ids": .array([.string(UUID().uuidString)])]), as: API.TaskChanged.self) }
      if let label = labels.labels.first {
        try await writer.patch(id, .labels([.init(color: label.color, id: label.id, name: label.name)]), rights: rights, tab: context.tab)
      }
      try await refused("label") { let _: API.TaskChanged = try await client.send(.patch, Path("/api/tasks/\(id)"), JSONValue.object(["labels": .array([.string(UUID().uuidString)])]), as: API.TaskChanged.self) }
      full = try await readTask(id, client, answers)
      try check(full.task.title == title && full.task.dueOn == "2027-03-14" && full.task.priority == "high", "A refused field changed committed facts")

      // Both editors start from the same server version. The second must lose
      // neither its input nor the first editor's committed description.
      guard let stamp = full.task.updatedAt else { throw Proof.failed("Task has no update stamp") }
      let original = try RichDoc(value: try json(full)["task"]["body"])
      try await writer.patch(id, TaskPatch.body(original: original, replacement: TaskInput.plainBody("First editor"), updatedAt: stamp), rights: rights, tab: context.tab)
      try await refused("stale description", status: 409) {
        try await writer.patch(id, TaskPatch.body(original: original, replacement: TaskInput.plainBody("Second editor keeps these words"), updatedAt: stamp), rights: rights, tab: context.tab)
      }
      let afterStale = try await readTask(id, client, answers)
      try check(RichDoc.plain(try json(afterStale)["task"]["body"]) == "First editor", "Stale edit overwrote the first editor")
      let table: JSONValue = .object(["type": .string("doc"), "content": .array([
        .object(["type": .string("table"), "content": .array([])])
      ])])
      let _: API.TaskChanged = try await client.send(.patch, Path("/api/tasks/\(id)"),
        JSONValue.object(["body": table, "base_updated_at": afterStale.task.updatedAt.map(JSONValue.string) ?? .null]), as: API.TaskChanged.self)
      let locked = try await readTask(id, client, answers)
      let lockedBody = try json(locked)["task"]["body"]
      let lockedDoc = try RichDoc(value: lockedBody)
      let bytes = lockedDoc.encodedUnchanged()
      try check(!lockedDoc.mayEditNatively, "A table was editable")
      do {
        _ = try TaskPatch.body(original: lockedDoc, replacement: TaskInput.plainBody("Must not flatten a table"), updatedAt: locked.task.updatedAt ?? "")
        throw Proof.failed("Locked original was accepted for saving")
      } catch is RichDoc.RichFailure {}
      try check(lockedDoc.encodedUnchanged() == bytes, "Opening a locked body changed its bytes")
      try check(try json(await readTask(id, client, answers))["task"]["body"] == lockedBody, "Locked server body changed")

      let comment = try await writer.comment(task: id, request: CommentRequest(body: TaskInput.plainBody("A local comment")), rights: rights, tab: context.tab)
      let reply = try await writer.comment(task: id, request: CommentRequest(body: TaskInput.plainBody("A local reply"), parent: comment.id), rights: rights, tab: context.tab)
      let secondReply = try await writer.comment(task: id, request: CommentRequest(body: TaskInput.plainBody("A reply to a reply"), parent: reply.id), rights: rights, tab: context.tab)
      let commented = try await readTask(id, client, answers)
      try check(commented.comments?.first(where: { $0.id == secondReply.id })?.parentID == comment.id, "Reply did not flatten to one level")
      try await refused("comment") { let _: API.Created = try await client.send(.post, Path("/api/tasks/\(id)/comments"), JSONValue.object(["body": .string("not a rich body")]), as: API.Created.self) }
      let part = try await writer.step(parent: id, request: CreateTaskRequest(title: "Local step"), rights: rights, tab: context.tab)
      created.append(part.id)
      try await refused("nested step") { _ = try await writer.step(parent: part.id, request: CreateTaskRequest(title: "Must not be nested"), rights: rights, tab: context.tab) }
      _ = try await readTask(part.id, client, answers)
      try await answers.complete(taskID: part.id, completed: true, tab: context.tab)
      try check(try await readTask(part.id, client, answers).task.completedAt != nil, "Step completion was not stored")

      try await boardMoves(created: Array(created.prefix(3)), project: project.id, columns: columns.map(\.id), client: client, writer: writer, answers: answers, rights: rights, tab: context.tab)
      try await refused("move") { let _: API.TaskChanged = try await client.send(.patch, Path("/api/tasks/\(id)"), JSONValue.object(["list_id": .string(UUID().uuidString), "after": .null]), as: API.TaskChanged.self) }

      // A successful transaction with no response must never cause Client to
      // issue an automatic second create. Its unique title lets this proof find
      // the committed row without pretending the API has a creation key.
      let path = "/api/projects/\(project.id)/tasks"
      let before = await transport.count("POST", path)
      await transport.arm("POST", path)
      let droppedTitle = prefix + " dropped create"
      do {
        _ = try await writer.create(project: project.id, request: CreateTaskRequest(title: droppedTitle), rights: rights, tab: context.tab)
        throw Proof.failed("Dropped response was delivered")
      } catch Failure.unreachable {}
      let page = try await client.read(Path(path + "?limit=1000"), as: API.TaskPage.self)
      let matches = page.tasks.filter { $0.title == droppedTitle }
      try check(matches.count == 1, "Cut connection duplicated or lost the create")
      created += matches.map(\.id)
      try check(await transport.count("POST", path) == before + 1, "Create was blindly retried")

      let patchPath = "/api/tasks/\(id)"
      let beforePatch = await transport.count("PATCH", patchPath)
      await transport.arm("PATCH", patchPath)
      do {
        try await writer.patch(id, TaskPatch.title(prefix + " dropped patch"), rights: rights, tab: context.tab)
        throw Proof.failed("Dropped patch response was delivered")
      } catch Failure.unreachable {}
      try check(await transport.count("PATCH", patchPath) == beforePatch + 1, "Patch was blindly retried")
      try check(try await readTask(id, client, answers).task.title == prefix + " dropped patch", "Committed patch was not recoverable")
      Probe.say("Task writes: create/title/date/priority/assign/labels/body/comment/reply/step/completion verified; refusal and stale variants passed. Twenty mixed moves match REST order. Dropped create/patch responses were sent once and reconciled.")
    } catch {
      await clean(created, client)
      throw error
    }
    await clean(created, client)
  }
  private static func boardMoves(created: [String], project: String, columns: [String], client: Client,
    writer: TaskWriter, answers: Answers, rights: TaskRights, tab: String) async throws {
    for index in 0..<20 {
      let path = Path("/api/projects/\(project)/tasks?limit=1000")
      let page = try await client.read(path, as: API.TaskPage.self)
      try answers.seed(path, value: page)
      let rows = page.tasks.filter { $0.parentID == nil }.map { BoardOrder.Row(id: $0.id, list: $0.listID, key: $0.sortKey ?? "") }
      let id = created[index % created.count], column = columns[index % 2]
      let ids = (BoardOrder.columns(rows)[column] ?? []).filter { $0 != id }
      let before = index % 3 == 0 ? nil : ids.first
      guard let move = BoardOrder.move(task: id, list: column, before: before, rows: rows) else { throw Proof.failed("Invalid move fixture") }
      let expected = BoardOrder.columns(rows, pending: [move])[column] ?? []
      try await writer.patch(id, move.request, rights: rights, tab: tab)
      let next = try await client.read(path, as: API.TaskPage.self)
      let actualRows = next.tasks.filter { $0.parentID == nil }.map { BoardOrder.Row(id: $0.id, list: $0.listID, key: $0.sortKey ?? "") }
      try check(BoardOrder.columns(actualRows)[column] == expected, "Server board order disagrees after move \(index + 1)")
    }
  }
  private static func readTask(_ id: String, _ client: Client, _ answers: Answers) async throws -> API.TaskRead {
    let path = Path("/api/tasks/\(id)")
    let value = try await client.read(path, as: API.TaskRead.self)
    try answers.seed(path, value: value)
    return value
  }
  private static func clean(_ ids: [String], _ client: Client) async {
    for id in ids.reversed() {
      let _: API.TaskDeleted? = try? await client.send(.delete, Path("/api/tasks/\(id)"), EmptyBody(), as: API.TaskDeleted.self)
    }
  }
  private static func json<T: Encodable>(_ value: T) throws -> JSONValue {
    try JSONDecoder().decode(JSONValue.self, from: JSONEncoder().encode(value))
  }
  private static func refused(_ label: String, status expected: Int? = nil, _ operation: () async throws -> Void) async throws {
    do { try await operation(); throw Proof.failed("Expected refusal: " + label) }
    catch Failure.refused(let status, _, _) where (400..<500).contains(status) && (expected == nil || status == expected) {
      Probe.say("Refusal verified: " + label)
    }
  }
  private static func check(_ value: Bool, _ message: String) throws { if !value { throw Proof.failed(message) } }
  enum Proof: Error { case failed(String) }
}
