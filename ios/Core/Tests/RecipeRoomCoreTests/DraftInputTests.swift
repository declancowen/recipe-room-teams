import Foundation
import Testing
@testable import RecipeRoomCore
@testable import RecipeRoomUI

@Test @MainActor func sendingClearsOnlyTheInputRevisionActuallySent() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let center = DraftCenter(store: try Drafts(root: root, actor: "a", workspace: "w"))
  let key = Drafts.Key(kind: "comment", target: "task")
  let input = try await center.input(key)
  input.text = "First comment"
  let attempt = try await input.begin(id: "one")
  input.text = "Words typed while the first was sending"
  try await input.succeeded(attempt)
  #expect(input.text == "Words typed while the first was sending")
  let otherWindow = try await center.input(key)
  #expect(input === otherWindow)
  let second = try await input.begin(id: "two")
  try await input.succeeded(second)
  #expect(input.text.isEmpty)
}
@Test @MainActor func ambiguousCreationCannotBeRepeatedAfterRelaunch() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let key = Drafts.Key(kind: "new-task", target: "project")
  let first = DraftCenter(store: try Drafts(root: root, actor: "a", workspace: "w"))
  let input = try await first.input(key)
  input.title = "Create only once"
  _ = try await input.begin(id: "attempt")
  await input.refused(Failure.unreachable)
  try await first.close()
  let second = DraftCenter(store: try Drafts(root: root, actor: "a", workspace: "w"))
  let restored = try await second.input(key)
  #expect(restored.uncertain)
  #expect(restored.title == "Create only once")
  do { _ = try await restored.begin(id: "different"); Issue.record("Ambiguous creation was repeated") }
  catch { #expect((error as? Failure)?.message.contains("may have succeeded") == true) }
}
@Test @MainActor func messageRetryKeepsTheExactAttemptAndNewTypingSeparate() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let key = Drafts.Key(kind: "message", target: "room", parent: "thread")
  let input = try await DraftCenter(store: try Drafts(root: root, actor: "a", workspace: "w")).input(key)
  input.text = "Original send"
  let first = try await input.begin(id: "message-id")
  await input.refused(Failure.unreachable)
  input.text = "New words kept for later"
  let retry = try await input.begin(id: "ignored-new-id", retrySameAttempt: true)
  #expect(retry.id == first.id)
  #expect(retry.value == first.value)
  try await input.succeeded(retry)
  #expect(input.text == "New words kept for later")
}
@Test @MainActor func closingADraftCenterWaitsForItsLastKeystroke() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let key = Drafts.Key(kind: "new-task", target: "project")
  let center = DraftCenter(store: try Drafts(root: root, actor: "a", workspace: "w"))
  let input = try await center.input(key)
  input.title = "Not lost on closing"
  try await center.close()
  let reopened = DraftCenter(store: try Drafts(root: root, actor: "a", workspace: "w"))
  #expect(try await reopened.input(key).title == "Not lost on closing")
}
