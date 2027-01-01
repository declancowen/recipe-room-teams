import Foundation
import Testing
@testable import RecipeRoomCore

@Test func boardDropUsesTheServerNeighbourContract() throws {
  let rows: [BoardOrder.Row] = [
    .init(id: "a", list: "todo", key: "a0"), .init(id: "b", list: "todo", key: "a1"),
    .init(id: "c", list: "doing", key: "a0"), .init(id: "d", list: "doing", key: "a1")
  ]
  let move = try #require(BoardOrder.move(task: "a", list: "doing", before: "d", rows: rows))
  #expect(move.after == "c")
  #expect(BoardOrder.columns(rows, pending: [move])["doing"] == ["c", "a", "d"])
  #expect(BoardOrder.columns(rows)["todo"] == ["a", "b"])
  let bytes = try JSONEncoder().encode(move.request)
  let body = try JSONDecoder().decode(JSONValue.self, from: bytes)
  #expect(body == .object(["list_id": .string("doing"), "after": .string("c")]))
  #expect(BoardOrder.move(task: "a", list: "doing", before: "missing", rows: rows) == nil)
  #expect(BoardOrder.move(task: "a", list: "todo", before: "a", rows: rows) == nil)
  #expect(BoardOrder.move(task: "a", list: "doing", before: "c", rows: rows)?.after == nil)
}
@Test func refusingABoardOverlayPreservesALiveServerMove() throws {
  let original: [BoardOrder.Row] = [.init(id: "a", list: "one", key: "a0"), .init(id: "b", list: "one", key: "a1")]
  let pending = BoardMove(task: "a", list: "two", after: nil)
  #expect(BoardOrder.columns(original, pending: [pending])["two"] == ["a"])
  let live: [BoardOrder.Row] = [.init(id: "a", list: "one", key: "a2"), .init(id: "b", list: "one", key: "a1")]
  #expect(BoardOrder.columns(live)["one"] == ["b", "a"])
}
@Test func boardSortKeysUseByteOrder() {
  let rows: [BoardOrder.Row] = [.init(id: "b", list: nil, key: "a0"), .init(id: "a", list: nil, key: "Zz")]
  #expect(BoardOrder.columns(rows)[""] == ["a", "b"])
}
@Test func draftsSurviveRelaunchAndKeepNewerTyping() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let key = Drafts.Key(kind: "comment", target: "task", parent: "parent")
  let store = try Drafts(root: root, actor: "actor", workspace: "one")
  let value: JSONValue = .object(["text": .string("Words still here")])
  try await store.save(.init(value: value, revision: 2, attemptID: "same-id"), for: key)
  try await store.save(.init(value: .string("delayed autosave"), revision: 1), for: key)
  try await store.remove(key, through: 1)
  let relaunched = try Drafts(root: root, actor: "actor", workspace: "one")
  #expect(try await relaunched.read(key)?.value == value)
  #expect(try await relaunched.read(key)?.attemptID == "same-id")
  let other = try Drafts(root: root, actor: "actor", workspace: "two")
  #expect(try await other.read(key) == nil)
  #expect(try await relaunched.read(.init(kind: "comment", target: "task")) == nil)
  try await store.close(clear: true)
  do { try await store.save(.init(value: value, revision: 3), for: key); Issue.record("Closed draft accepted a late save") }
  catch { #expect(error as? Failure == .signedOut) }
  #expect(try await relaunched.read(key) == nil)
}
@Test func nativeDescriptionRequestsNeverSaveALockedOriginal() throws {
  let original = try RichDoc(data: Data(#"{"type":"doc","content":[{"type":"table","content":[]}]}"#.utf8))
  #expect(!original.mayEditNatively)
  #expect(throws: RichDoc.RichFailure.self) {
    try TaskPatch.body(original: original, replacement: TaskInput.plainBody("one word"), updatedAt: "2027-01-01T00:00:00Z")
  }
  #expect(String(decoding: original.encodedUnchanged(), as: UTF8.self) == #"{"type":"doc","content":[{"type":"table","content":[]}]}"#)
  let plain = try RichDoc(value: TaskInput.plainBody("Before"))
  let patch = try TaskPatch.body(original: plain, replacement: TaskInput.plainBody("After"), updatedAt: "2027-01-01T00:00:00Z")
  #expect(patch.fields["base_updated_at"] == .string("2027-01-01T00:00:00Z"))
  #expect(patch.fields["body"] == TaskInput.plainBody("After"))
}
@Test func taskRightsUseCapabilitiesAndAuthorship() {
  let own = TaskRights(actions: ["content.edit.own", "content.create"], actor: "a", author: "a")
  #expect(own.edit && own.delete && own.comment && !own.create)
  let other = TaskRights(actions: ["content.edit.own"], actor: "a", author: "b")
  #expect(!other.edit && !other.delete)
  let allowed = TaskRights(actions: ["content.edit.any", "task.delete", "task.create"], actor: "a", author: "b")
  #expect(allowed.edit && allowed.delete && allowed.create)
}
@Test func emptyDescriptionsAreEditableButMalformedKnownNodesAreLocked() throws {
  #expect(try RichDoc(value: .null).mayEditNatively)
  let malformed = try RichDoc(data: Data(#"{"type":"doc","content":[{"type":"text","text":"Not a paragraph"}]}"#.utf8))
  #expect(!malformed.mayEditNatively)
  let missingID = try RichDoc(data: Data(#"{"type":"doc","content":[{"type":"paragraph","content":[{"type":"mention","attrs":{"label":"Nobody"}}]}]}"#.utf8))
  #expect(!missingID.mayEditNatively)
}
