import Foundation
import Testing

@testable import RecipeRoomCore

private func loadedPage(_ ids: [String], cursor: String?, mine: Bool, title: String = "Fresh") throws -> Data {
  let name = mine ? "my-tasks" : "tasks"
  let file = try #require(Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures/Recorded"))
  var page = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
  let template = try #require((page["tasks"] as? [[String: Any]])?.first)
  page["tasks"] = ids.map { id in
    var task = template
    task["id"] = id
    task["title"] = title + " " + id
    return task
  }
  page["next_cursor"] = cursor as Any? ?? NSNull()
  return try JSONSerialization.data(withJSONObject: page)
}

@Test(arguments: [false, true], [200, 403, 503]) @MainActor
func refreshingLoadedTasksIsAtomicAndKeepsTheLoadedRange(mine: Bool, status: Int) async throws {
  let (waiting, release) = AsyncStream<Void>.makeStream()
  let first = try loadedPage(["a", "b"], cursor: "page-2", mine: mine)
  let second = try loadedPage(["c", "d"], cursor: "page-3", mine: mine)
  let transport = TestTransport { _, count in
    if count == 1 { return HTTPResponse(data: first, status: 200) }
    for await _ in waiting {}
    return HTTPResponse(data: status == 200 ? second : Data(), status: status)
  }
  let session = Session(secrets: MemorySecrets())
  try await session.replace(.init(accessToken: "a", actorID: "a", expiresIn: 900, refreshToken: "r", workspaceID: "w", nowhere: nil))
  let client = Client(base: URL(string: "https://fixture.invalid")!,
    context: .init(device: .init(id: "d", key: "k")), session: session, transport: transport)
  let store = Answers(client: client)
  // My Tasks has cursors only for a calendar date range; its ordinary list
  // intentionally returns at most 200 rows without a cursor.
  let path: Path = mine
    ? "/api/my/tasks?tab=created&from=2027-01-01&to=2027-01-31"
    : "/api/projects/project/tasks"
  let original = try JSONDecoder().decode(JSONValue.self,
    from: loadedPage(["a", "b", "c", "d"], cursor: "old-page-3", mine: mine, title: "Kept"))
  try store.seed(path, value: original)
  let refresh = Task {
    if mine { await store.read(path, as: API.MyTaskList.self) }
    else { await store.read(path, as: API.TaskPage.self) }
  }
  let deadline = ContinuousClock.now.advanced(by: .seconds(5))
  while await transport.count() < 2, ContinuousClock.now < deadline {
    try await Task.sleep(for: .milliseconds(5))
  }
  #expect(await transport.count() == 2)
  // While page 2 is pending, page 1 must not replace four visible rows with two.
  #expect(store.answer(path, as: JSONValue.self).value == original)
  release.finish()
  await refresh.value
  let answer = store.answer(path, as: JSONValue.self)
  if status == 403 {
    #expect(answer.value == nil)
    guard case .refused(.refused(let code, _, _)) = answer.state, code == 403 else {
      Issue.record("A mid-page access refusal must remove the entire kept answer")
      return
    }
  } else if status == 503 {
    let value = try #require(answer.value)
    #expect(value == original)
    guard case .refused = store.answer(path, as: JSONValue.self).state else {
      Issue.record("A partially failed refresh must not be marked fresh")
      return
    }
  } else {
    let value = try #require(answer.value)
    #expect(value["tasks"].array.map { $0["id"].string } == ["a", "b", "c", "d"])
    #expect(value["tasks"].array.allSatisfy { $0["title"].string?.hasPrefix("Fresh ") == true })
    #expect(value["next_cursor"].string == "page-3")
  }
  let request = try #require(await transport.requests.last?.url)
  let query = URLComponents(url: request, resolvingAgainstBaseURL: false)?.queryItems ?? []
  #expect(query.contains(URLQueryItem(name: "cursor", value: "page-2")))
  if mine {
    #expect(query.contains(URLQueryItem(name: "tab", value: "created")))
    #expect(query.contains(URLQueryItem(name: "from", value: "2027-01-01")))
    #expect(query.contains(URLQueryItem(name: "to", value: "2027-01-31")))
  }
}

@Test @MainActor func aShorterFreshTaskListDoesNotKeepDeletedRows() async throws {
  let fresh = try loadedPage(["a"], cursor: nil, mine: false)
  let transport = TestTransport { _, _ in HTTPResponse(data: fresh, status: 200) }
  let session = Session(secrets: MemorySecrets())
  try await session.replace(.init(accessToken: "a", actorID: "a", expiresIn: 900, refreshToken: "r", workspaceID: "w", nowhere: nil))
  let client = Client(base: URL(string: "https://fixture.invalid")!,
    context: .init(device: .init(id: "d", key: "k")), session: session, transport: transport)
  let store = Answers(client: client)
  let path: Path = "/api/projects/project/tasks"
  try store.seed(path, value: JSONDecoder().decode(JSONValue.self,
    from: loadedPage(["a", "removed"], cursor: nil, mine: false, title: "Kept")))
  await store.read(path, as: API.TaskPage.self)
  #expect(store.answer(path, as: API.TaskPage.self).value?.tasks.map(\.id) == ["a"])
  #expect(await transport.count() == 1)
}
