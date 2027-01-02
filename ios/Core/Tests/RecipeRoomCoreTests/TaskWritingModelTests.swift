import Foundation
import Testing
@testable import RecipeRoomCore
@testable import RecipeRoomUI

@Test @MainActor func unchangedFieldCallbacksDoNotKeepAnAcknowledgedDraftOpen() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let store = try Drafts(root: root, actor: "actor", workspace: "workspace")
  let input = try await DraftCenter(store: store).input(.init(kind: "task-body", target: "task"))
  input.set("nullable", .null)
  #expect(input.value.object.keys.contains("nullable"))
  input.text = "Sent words"
  let attempt = try await input.begin(id: "save")
  // Ending editing may flush the same value while the request is in flight.
  input.text = "Sent words"
  input.set("nullable", .null)
  try await input.succeeded(attempt)
  #expect(input.value.object.isEmpty)
  #expect(!input.sending)
}

private actor WritingFixtureHTTP: HTTPTransport {
  let files: [String: Data]
  let session: Data
  var task: JSONValue
  var creates = 0
  var staleBody = false
  var dropping = false
  var written = [JSONValue]()
  init(files: [String: Data], session: Data, task: JSONValue) { self.files = files; self.session = session; self.task = task }
  func setStale() {
    staleBody = true
    task = task.replacing("task", with: task["task"]
      .replacing("body", with: TaskInput.plainBody("Another person changed the description"))
      .replacing("updated_at", with: .string("2027-02-01T01:02:03.000Z")))
  }
  /// The write arrives and its answer does not.
  func setDropping(_ on: Bool) { dropping = on }
  func setField(_ key: String, _ value: JSONValue) { task = task.replacing("task", with: task["task"].replacing(key, with: value)) }
  func setBody(_ body: JSONValue) { task = task.replacing("task", with: task["task"].replacing("body", with: body)) }
  func send(_ request: URLRequest) async throws -> HTTPResponse {
    let path = request.url?.path ?? ""
    if path == "/auth/login" { return .init(data: session, status: 200) }
    if request.httpMethod == "POST", path.hasSuffix("/tasks") {
      creates += 1
      if let body = request.httpBody { written.append(try JSONDecoder().decode(JSONValue.self, from: body)) }
      if dropping { throw URLError(.networkConnectionLost) }
      return .init(data: Data(#"{"id":"new-task","number":12}"#.utf8), status: 201)
    }
    if request.httpMethod == "PATCH", path.hasPrefix("/api/tasks/") {
      if let body = request.httpBody { written.append(try JSONDecoder().decode(JSONValue.self, from: body)) }
      if dropping { throw URLError(.networkConnectionLost) }
      if staleBody { return .init(data: Data(#"{"error":{"code":"stale","message":"Someone changed this description. Your words are still here."}}"#.utf8), status: 409) }
      return .init(data: files["task-changed"] ?? Data(), status: 200)
    }
    if request.httpMethod == "POST", path.hasSuffix("/comments") {
      if dropping { throw URLError(.networkConnectionLost) }
      return .init(data: Data(#"{"id":"new-comment"}"#.utf8), status: 201)
    }
    if path.hasPrefix("/api/tasks/") { return .init(data: try JSONEncoder().encode(task), status: 200) }
    let names = ["/api/me":"me", "/api/projects":"projects", "/api/people":"people", "/api/conversations":"conversations", "/api/inbox":"inbox", "/api/workspaces":"workspaces"]
    if let name = names[path], let bytes = files[name] { return .init(data: bytes, status: 200) }
    return .init(data: Data(#"{"error":{"code":"not_found"}}"#.utf8), status: 404)
  }
}
@MainActor private func writingRuntime(root: URL) async throws -> (RoomRuntime, WritingFixtureHTTP, API.TaskRead) {
  var files = [String: Data]()
  for name in ["me", "projects", "people", "conversations", "inbox", "workspaces", "task", "task-changed"] {
    let url = try #require(Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures/Recorded"))
    files[name] = try Data(contentsOf: url)
  }
  let me = try JSONDecoder().decode(API.Me.self, from: #require(files["me"]))
  let session = API.Session(accessToken: "fixture", actorID: me.actor.id, expiresIn: 900, refreshToken: "fixture", workspaceID: me.workspace.id, nowhere: nil)
  var task = try JSONDecoder().decode(JSONValue.self, from: #require(files["task"]))
  task = task.replacing("task", with: task["task"].replacing("body", with: TaskInput.plainBody("Baseline")))
  let transport = WritingFixtureHTTP(files: files, session: try JSONEncoder().encode(session), task: task)
  let runtime = RoomRuntime(server: try #require(URL(string: "https://fixture.invalid")),
    context: .init(device: .init(id: "fixture", key: "fixture")), secrets: MemorySecrets(), cacheRoot: root, transport: transport)
  await runtime.signIn(email: "fixture@example.com", password: "fixture", code: "", tab: "model-test")
  #expect(runtime.signedIn)
  return (runtime, transport, try JSONDecoder().decode(API.TaskRead.self, from: JSONEncoder().encode(task)))
}

@Test @MainActor func taskCreationModelPreservesAmbiguousInputAndDoesNotResend() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let (runtime, transport, task) = try await writingRuntime(root: root)
  let model = try await TaskCreationModel.open(runtime: runtime, project: task.task.projectID, tab: "one")
  model.draft.title = "Keep my title"
  model.draft.text = "Keep my description"
  await transport.setDropping(true)
  await model.submit()
  #expect(model.draft.uncertain)
  #expect(model.draft.title == "Keep my title")
  #expect(!model.canCreate)
  await model.submit()
  #expect(await transport.creates == 1)
  let reopened = try await TaskCreationModel.open(runtime: runtime, project: task.task.projectID, tab: "two")
  #expect(reopened.draft === model.draft)
  #expect(reopened.draft.text == "Keep my description")
  // It says why Create is held back, and the person can let it go.
  #expect(reopened.trouble == DraftInput.unsure)
  await transport.setDropping(false)
  await reopened.submit(again: true)
  #expect(await transport.creates == 2)
  #expect(reopened.createdID == "new-task")
  #expect(reopened.trouble == nil)
  #expect(reopened.canCreate)
}
@Test @MainActor func aCommentNobodyAnsweredCanBeSentAgain() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let (runtime, transport, task) = try await writingRuntime(root: root)
  let model = try await TaskCommentModel.open(runtime: runtime, task: task.task.id, tab: "one")
  model.draft.text = "Keep my comment"
  await transport.setDropping(true)
  await model.submit()
  #expect(!model.canComment)
  #expect(model.trouble == DraftInput.unsure)
  #expect(model.draft.text == "Keep my comment")
  await transport.setDropping(false)
  await model.submit(again: true)
  #expect(model.sentID == "new-comment")
  #expect(model.canComment)
  #expect(model.draft.text.isEmpty)
}
@Test @MainActor func aFieldIsReadAgainUnlessItsWordsWereBegun() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let (runtime, transport, task) = try await writingRuntime(root: root)
  let id = task.task.id
  // Picked and closed without saving, while somebody else changed it.
  let priority = try await TaskFieldModel.open(runtime: runtime, task: id, field: .priority, tab: "one")
  priority.value = .string("low")
  await transport.setField("priority", .string("urgent"))
  #expect(try await TaskFieldModel.open(runtime: runtime, task: id, field: .priority, tab: "one").value == .string("urgent"))
  // A name that was only looked at, and then one that was begun.
  _ = try await TaskFieldModel.open(runtime: runtime, task: id, field: .title, tab: "one")
  await transport.setField("title", .string("Theirs"))
  let title = try await TaskFieldModel.open(runtime: runtime, task: id, field: .title, tab: "one")
  #expect(title.value == .string("Theirs"))
  title.value = .string("Mine")
  await transport.setField("title", .string("Theirs again"))
  #expect(try await TaskFieldModel.open(runtime: runtime, task: id, field: .title, tab: "one").value == .string("Mine"))
}
@Test @MainActor func aSavedFieldStaysAsItWasSavedWhileItsSheetCloses() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let (runtime, _, task) = try await writingRuntime(root: root)
  let title = try await TaskFieldModel.open(runtime: runtime, task: task.task.id, field: .title, tab: "one")
  title.value = .string("New name")
  await title.submit()
  #expect(title.saved)
  #expect(title.value == .string("New name"))
  let body = try await TaskBodyModel.open(runtime: runtime, task: task.task.id, tab: "one")
  body.plainText = "New words\n\nand more\n"
  await body.submit()
  #expect(body.saved)
  #expect(body.plainText == "New words\n\nand more\n")
  // The fields say their words once more as they go. That is not a new draft.
  title.value = .string("New name")
  body.plainText = "New words\n\nand more\n"
  #expect(title.draft.value.object.isEmpty)
  #expect(body.draft.value.object.isEmpty)
}
@Test @MainActor func afterALostConnectionAFieldSendsWhatIsChosenNow() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let (runtime, transport, task) = try await writingRuntime(root: root)
  let model = try await TaskFieldModel.open(runtime: runtime, task: task.task.id, field: .priority, tab: "one")
  model.value = .string("high")
  await transport.setDropping(true)
  await model.submit()
  #expect(!model.saved)
  #expect(model.canEdit)
  model.value = .string("low")
  await transport.setDropping(false)
  await model.submit()
  #expect(model.saved)
  #expect(await transport.written.last?["priority"] == .string("low"))
}
@Test @MainActor func aDescriptionOnlyLookedAtTakesTheNewerVersion() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let (runtime, transport, task) = try await writingRuntime(root: root)
  _ = try await TaskBodyModel.open(runtime: runtime, task: task.task.id, tab: "one")
  await transport.setStale()
  let model = try await TaskBodyModel.open(runtime: runtime, task: task.task.id, tab: "one")
  #expect(model.plainText == "Another person changed the description")
  #expect(model.draft.value["base_updated_at"] == .string("2027-02-01T01:02:03.000Z"))
}
@Test @MainActor func reopeningABodyDraftKeepsItsOriginalVersionAndStaleWords() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let (runtime, transport, task) = try await writingRuntime(root: root)
  let model = try await TaskBodyModel.open(runtime: runtime, task: task.task.id, tab: "one")
  let base = model.draft.value["base_updated_at"]
  model.body = TaskInput.plainBody("Local words remain")
  await transport.setStale()
  await model.submit()
  #expect(model.stale)
  #expect(model.body == TaskInput.plainBody("Local words remain"))
  #expect(model.problem?.contains("Someone changed") == true)
  let reopened = try await TaskBodyModel.open(runtime: runtime, task: task.task.id, tab: "two")
  #expect(reopened.draft.value["base_updated_at"] == base)
  #expect(reopened.body == TaskInput.plainBody("Local words remain"))
  #expect(await transport.written.first?["base_updated_at"] == base)
}

@Test @MainActor func taskActionsKeepTaskCommentsOutOfTheAdjacentChatPane() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let (runtime, _, task) = try await writingRuntime(root: root)
  let project = try #require(runtime.allProjects.first { $0.id == task.task.projectID })
  let window = WindowModel(runtime: runtime, address: .project(.init(workspace: runtime.me?.workspace.slug ?? "", slug: project.slug, tool: "tasks", object: task.task.id)))
  await window.load()
  let taskActions = window.taskActions(.init(writesOnWeb: true), pane: .task)
  #expect(taskActions.composer != nil)
  #expect(!taskActions.writesOnWeb)
  #expect(taskActions.canOffer(.complete, task.task.id))
  #expect(!taskActions.canOffer(.complete, "unknown-task"))
  #expect(!taskActions.canField(.blockedBy))
  #expect(taskActions.canField(.due))
  let chatActions = window.taskActions(.init(writesOnWeb: true), pane: .conversation)
  #expect(chatActions.composer == nil)
  #expect(chatActions.writesOnWeb)
}

@Test @MainActor func plainSurfaceDoesNotOfferToFlattenAFormattedDescription() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let (runtime, transport, task) = try await writingRuntime(root: root)
  let rich = try JSONDecoder().decode(JSONValue.self, from: Data(#"{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Keep bold","marks":[{"type":"bold"}]}]}]}"#.utf8))
  await transport.setBody(rich)
  let model = try await TaskBodyModel.open(runtime: runtime, task: task.task.id, tab: "one")
  #expect(!model.locked)
  #expect(!model.canUsePlainEditor)
  #expect(model.body == rich)
}
