import Foundation
import Testing

@testable import RecipeRoomCore

private func taskPage(_ ids: [String], cursor: String?) -> JSONValue {
  .object([
    "tasks": .array(ids.map { .object(["id": .string($0)]) }),
    "next_cursor": cursor.map(JSONValue.string) ?? .null,
  ])
}

@Test(arguments: [true, false]) @MainActor
func aPageRacingARefreshCannotSkipTheMiddleOfAList(pageFinishesFirst: Bool) async throws {
  let (ready, release) = AsyncStream<Void>.makeStream()
  let fresh = taskPage(["fresh-1"], cursor: "page-2")
  let transport = TestTransport { _, _ in
    for await _ in ready {}
    return HTTPResponse(data: try JSONEncoder().encode(fresh), status: 200)
  }
  let session = Session(secrets: MemorySecrets())
  try await session.replace(.init(accessToken: "a", actorID: "a", expiresIn: 900,
    refreshToken: "r", workspaceID: "w", nowhere: nil))
  let client = Client(base: URL(string: "https://fixture.invalid")!,
    context: .init(device: .init(id: "d", key: "k")), session: session, transport: transport)
  let answers = Answers(client: client)
  let path: Path = "/api/projects/large/tasks"
  try answers.seed(path, value: taskPage(["old-1", "old-2"], cursor: "page-3"))
  let reading = Task { await answers.read(path, as: JSONValue.self) }
  for _ in 0..<1000 where await transport.count() == 0 { await Task.yield() }
  #expect(await transport.count() == 1)
  let stalePage = taskPage(["old-3"], cursor: nil)
  if pageFinishesFirst {
    try await answers.mergePage(stalePage, into: path, field: "tasks", cursor: "page-3")
    #expect(answers.answer(path, as: JSONValue.self).value?["tasks"].array.count == 2)
  }
  release.finish()
  await reading.value
  if !pageFinishesFirst {
    try await answers.mergePage(stalePage, into: path, field: "tasks", cursor: "page-3")
  }
  #expect(answers.answer(path, as: JSONValue.self).value == fresh)
  try await answers.mergePage(taskPage(["fresh-2"], cursor: nil), into: path,
    field: "tasks", cursor: "page-2")
  #expect(answers.answer(path, as: JSONValue.self).value?["tasks"].array.map { $0["id"].string } == ["fresh-1", "fresh-2"])
}
