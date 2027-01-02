import Foundation
import Testing

@testable import RecipeRoomCore

@Test @MainActor func refusedCompletionPreservesALiveTitle() async throws {
  // The answer waits until the title has changed, however busy the machine is.
  let (answer, allow) = AsyncStream<Void>.makeStream()
  let transport = TestTransport { _, _ in
    for await _ in answer {}
    return HTTPResponse(
      data: Data(#"{"error":{"code":"forbidden","message":"No longer allowed"}}"#.utf8), status: 403
    )
  }
  let session = Session(secrets: MemorySecrets())
  try await session.replace(
    .init(
      accessToken: "access", actorID: "a", expiresIn: 900, refreshToken: "refresh",
      workspaceID: "w", nowhere: nil))
  let base = try #require(URL(string: "https://fixture.invalid"))
  let client = Client(
    base: base, context: .init(device: .init(id: "d", key: "k")), session: session,
    transport: transport)
  let store = Answers(client: client)
  let path: Path = "/api/tasks/task-1"
  let original = try JSONDecoder().decode(
    JSONValue.self,
    from: Data(#"{"task":{"id":"task-1","title":"Original","completed_at":null}}"#.utf8))
  try store.seed(path, value: original)
  let write = Task { try await store.complete(taskID: "task-1", completed: true) }
  for _ in 0..<1000 where await transport.count() == 0 { try await Task.sleep(for: .milliseconds(5)) }
  let during = try #require(store.answer(path, as: JSONValue.self).value)
  #expect(during["task"]["completed_at"].string != nil)
  let live = during.replacing(
    "task", with: during["task"].replacing("title", with: .string("A live title"))
      .replacing("completed_at", with: .null))
  try store.seed(path, value: live)
  allow.finish()
  do {
    try await write.value
    Issue.record("Expected a refusal")
  } catch {}
  let after = try #require(store.answer(path, as: JSONValue.self).value)
  #expect(after["task"]["title"].string == "A live title")
  #expect(after["task"]["completed_at"] == .null)
}
@Test func keptAnswersAreSeparatedAndBounded() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let a = try KeptAnswers(root: root, actor: "a", workspace: "one")
  let b = try KeptAnswers(root: root, actor: "a", workspace: "two")
  let bytes = Data(#"{"task":1}"#.utf8)
  try await a.save(bytes, for: "/api/tasks/first")
  #expect(await b.read("/api/tasks/first") == nil)
  for i in 0..<45 { try await a.save(bytes, for: Path("/api/tasks/\(i)")) }
  #expect(await a.read("/api/tasks/first") == nil)
  #expect(await a.read("/api/tasks/44") == bytes)
  try await a.clear()
  #expect(await a.read("/api/tasks/44") == nil)
}
@Test func renewalCannotResurrectASignedOutSession() async throws {
  let secrets = MemorySecrets()
  let session = Session(secrets: MemorySecrets())
  let held = Session(secrets: secrets)
  try await held.replace(
    .init(
      accessToken: "old", actorID: "a", expiresIn: 0, refreshToken: "refresh", workspaceID: "w",
      nowhere: nil))
  let transport = TestTransport { _, _ in
    try await Task.sleep(for: .milliseconds(40))
    let value = API.Session(
      accessToken: "new", actorID: "a", expiresIn: 900, refreshToken: "new-refresh",
      workspaceID: "w", nowhere: nil)
    return HTTPResponse(data: try JSONEncoder().encode(value), status: 200)
  }
  let base = try #require(URL(string: "https://fixture.invalid"))
  let context = RequestContext(device: .init(id: "d", key: "k"))
  let renewing = Task { try await held.access(base: base, context: context, transport: transport) }
  for _ in 0..<100 where await transport.count() == 0 { await Task.yield() }
  try await held.clear()
  do {
    _ = try await renewing.value
    Issue.record("A cleared session must not return a token")
  } catch {}
  #expect(await held.current() == nil)
  #expect(await secrets.read("session") == nil)
  _ = session
}

@Test func aClosedCacheCannotRecreateSignedOutData() async throws {
  let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: root) }
  let cache = try KeptAnswers(root: root, actor: "a", workspace: "w")
  try await cache.save(Data("private".utf8), for: "/api/tasks/one")
  await cache.close()
  try FileManager.default.removeItem(at: root)
  try await cache.save(Data("late response".utf8), for: "/api/tasks/two")
  #expect(!FileManager.default.fileExists(atPath: root.path))
}

@Test @MainActor func completingATaskDoesNotRewriteRichReferencesOrOtherAnswers() async throws {
  let fixture=try #require(Bundle.module.url(forResource:"task-changed",withExtension:"json",subdirectory:"Fixtures/Recorded"))
  let response=try Data(contentsOf:fixture)
  let task=try #require(try JSONDecoder().decode(API.TaskChanged.self,from:response).task)
  let transport=TestTransport { _,_ in HTTPResponse(data:response,status:200) }
  let session=Session(secrets:MemorySecrets());try await session.replace(.init(accessToken:"a",actorID:"actor",expiresIn:900,refreshToken:"r",workspaceID:"w",nowhere:nil))
  let client=Client(base:try #require(URL(string:"https://fixture.invalid")),context:.init(device:.init(id:"d",key:"k")),session:session,transport:transport)
  let store=Answers(client:client)
  let original:JSONValue = .object(["messages":.array([.object(["body":.object(["type":.string("taskref"),"attrs":.object(["id":.string(task.id),"future":.bool(true)])])])])])
  try store.seed("/api/conversations/room/messages",value:original)
  try store.seed(RecipeRoomCore.Path("/api/tasks/\(task.id)"),value:["task":task])
  try await store.complete(taskID:task.id,completed:true)
  #expect(store.answer("/api/conversations/room/messages",as:JSONValue.self).value==original)
  guard case .kept=store.answer("/api/conversations/room/messages",as:JSONValue.self).state else { Issue.record("An unrelated answer was marked fresh");return }
}
