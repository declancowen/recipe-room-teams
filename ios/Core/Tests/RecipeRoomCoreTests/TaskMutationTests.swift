import Foundation
import Testing
@testable import RecipeRoomCore

@MainActor private func mutationStore() throws -> Answers {
  let base = try #require(URL(string: "https://fixture.invalid"))
  return Answers(client: Client(base: base, context: .init(device: .init(id: "d", key: "k")),
    session: Session(secrets: MemorySecrets()), transport: TestTransport { _, _ in
      HTTPResponse(data: Data(), status: 403)
    }))
}
@Test @MainActor func refusalRevealsCurrentServerFieldsIncludingTheSameField() throws {
  let store = try mutationStore()
  let path: Path = "/api/tasks/one"
  try store.seed(path, value: JSONValue.object(["task": .object(["id": .string("one"), "title": .string("Original")])]))
  let change = try store.beginTaskChange("one", fields: ["title": .string("My pending title")])
  #expect(store.answer(path, as: JSONValue.self).value?["task"]["title"].string == "My pending title")
  try store.seed(path, value: JSONValue.object(["task": .object(["id": .string("one"), "title": .string("Another person’s title"), "priority": .string("high")])]))
  store.refuseTaskChange(change)
  let after = try #require(store.answer(path, as: JSONValue.self).value)
  #expect(after["task"]["title"].string == "Another person’s title")
  #expect(after["task"]["priority"].string == "high")
}
@Test @MainActor func taskOverlaysNeverRewriteRichReferencesOrOtherRecords() throws {
  let store = try mutationStore()
  let path: Path = "/api/tasks/one"
  let value = try JSONDecoder().decode(JSONValue.self, from: Data(#"{"task":{"id":"one","title":"A","body":{"type":"doc","content":[{"type":"taskref","attrs":{"id":"one","title":"Reference stays"}}]}},"comments":[{"id":"one","title":"Comment stays"}]}"#.utf8))
  try store.seed(path, value: value)
  let token = try store.beginTaskChange("one", fields: ["title": .string("New")])
  let shown = try #require(store.answer(path, as: JSONValue.self).value)
  #expect(shown["task"]["title"].string == "New")
  #expect(shown["task"]["body"] == value["task"]["body"])
  #expect(shown["comments"] == value["comments"])
  #expect(throws: Failure.self) { try store.beginTaskChange("one", fields: ["priority": .string("high")]) }
  store.refuseTaskChange(token)
  #expect(store.answer(path, as: JSONValue.self).value == value)
}
@Test @MainActor func aTaskOverlayCannotReappearAfterScopeReset() async throws {
  let store = try mutationStore()
  let token = try store.beginTaskChange("one", fields: ["title": .string("Old workspace")])
  store.reset(kept: nil)
  let file = try #require(Bundle.module.url(forResource: "task-changed", withExtension: "json", subdirectory: "Fixtures/Recorded"))
  let response = try JSONDecoder().decode(API.TaskChanged.self, from: Data(contentsOf: file))
  #expect(try await !store.acceptTaskChange(token, response: response))
  #expect(!store.isChangingTask("one"))
}
@Test @MainActor func aChecklistOverlayUsesDoneAtWithoutInventingEntityFields() throws {
  let store = try mutationStore()
  let path: Path = "/api/tasks/parent"
  let data = try JSONDecoder().decode(JSONValue.self, from: Data(#"{"task":{"id":"parent","title":"P"},"steps":[{"id":"child","title":"C","done_at":null}]}"#.utf8))
  try store.seed(path, value: data)
  let token = try store.beginTaskChange("child", fields: ["completed_at": .string("2027-01-01T00:00:00Z")])
  let shown = try #require(store.answer(path, as: JSONValue.self).value)
  #expect(shown["steps"].array.first?["done_at"].string != nil)
  #expect(shown["steps"].array.first?.object["completed_at"] == nil)
  store.refuseTaskChange(token)
  #expect(store.answer(path, as: JSONValue.self).value == data)
}
@Test func labelWritesKeepDisplayNamesOutOfTheRequestAndIDsOutOfDisplayRows() throws {
  let patch = TaskPatch.labels([.init(color: "red", id: "label", name: "Whole name")])
  let body = try JSONDecoder().decode(JSONValue.self, from: JSONEncoder().encode(patch))
  #expect(body["labels"] == .array([.string("label")]))
  #expect(patch.optimistic["labels"]?.array.first?["name"].string == "Whole name")
}
@Test @MainActor func bodyAcknowledgementsInstallCanonicalServerJSONOrRequireAFreshRead() async throws {
  let store = try mutationStore()
  let responseFile = try #require(Bundle.module.url(forResource: "task-changed", withExtension: "json", subdirectory: "Fixtures/Recorded"))
  let response = try JSONDecoder().decode(API.TaskChanged.self, from: Data(contentsOf: responseFile))
  let id = try #require(response.task?.id)
  let detailFile = try #require(Bundle.module.url(forResource: "task", withExtension: "json", subdirectory: "Fixtures/Recorded"))
  var detail = try JSONDecoder().decode(JSONValue.self, from: Data(contentsOf: detailFile))
  detail = detail.replacing("task", with: detail["task"].replacing("id", with: .string(id))
    .replacing("body", with: TaskInput.plainBody("Server normalized reference labels"))
    .replacing("updated_at", with: .string("2030-01-01T00:00:00Z")))
  let path = Path("/api/tasks/\(id)")
  try store.seed(path, value: detail.replacing("task", with: detail["task"].replacing("body", with: TaskInput.plainBody("Before"))))
  let first = try store.beginTaskChange(id, fields: ["body": TaskInput.plainBody("Submitted text")])
  #expect(try await store.acceptTaskChange(first, response: response, canonical: JSONEncoder().encode(detail)))
  #expect(store.answer(path, as: JSONValue.self).value?["task"]["body"] == detail["task"]["body"])
  let second = try store.beginTaskChange(id, fields: ["body": TaskInput.plainBody("Another submission")])
  #expect(try await store.acceptTaskChange(second, response: response, canonicalFailure: .unreachable))
  #expect(store.answer(path, as: API.TaskRead.self).value == nil)
  if case .refused(let error) = store.answer(path, as: API.TaskRead.self).state { #expect(error == .unreachable) }
  else { Issue.record("Missing canonical body did not require a fresh read") }
}
