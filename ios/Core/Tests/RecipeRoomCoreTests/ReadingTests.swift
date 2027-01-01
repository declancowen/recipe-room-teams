import Foundation
import Testing

@testable import RecipeRoomCore

@Test func requestTabsStayPerWindowAndQueriesEscapeSeparators() async throws {
  let transport = TestTransport { _, _ in
    HTTPResponse(data: Data(#"{"ok":true}"#.utf8), status: 200)
  }
  let session = Session(secrets: MemorySecrets())
  try await session.replace(
    .init(
      accessToken: "a", actorID: "actor", expiresIn: 900, refreshToken: "r", workspaceID: "w",
      nowhere: nil))
  let client = Client(
    base: try #require(URL(string: "https://fixture.invalid")),
    context: .init(device: .init(id: "d", key: "k")), session: session, transport: transport)
  let query = "salt & pepper + herbs? #1"
  let path = Path.query("/api/search", ["q": query])
  async let a = client.read(path, as: Acknowledgement.self, tab: "first-window")
  async let b = client.read(path, as: Acknowledgement.self, tab: "second-window")
  _ = try await (a, b)
  let requests = await transport.requests
  #expect(
    Set(requests.compactMap { $0.value(forHTTPHeaderField: "x-tab") }) == [
      "first-window", "second-window",
    ])
  for request in requests {
    let url = try #require(request.url)
    #expect(url.absoluteString.contains("%2B"))
    #expect(
      URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems == [
        URLQueryItem(name: "q", value: query)
      ])
  }
}
@Test @MainActor func messageRefreshRetainsLoadedHistoryAndReplacesEditedRows() async throws {
  let first = Data(
    #"{"messages":[{"id":"a","conversation_id":"room","author_id":"person","author_name":"A","created_at":"2027-01-01T10:00:00Z","origin":"human","body":{"type":"doc","content":[]}},{"id":"z","author_name":"Before edit","created_at":"2027-01-01T11:00:00Z","origin":"human","body":{"type":"doc","content":[]}}],"next_cursor":"older"}"#
      .utf8)
  let changed = Data(
    #"{"messages":[{"id":"z","author_name":"After edit","created_at":"2027-01-01T11:00:00Z","origin":"human","body":{"type":"doc","content":[]}},{"id":"b","conversation_id":"room","author_id":"person","author_name":"B","created_at":"2027-01-01T11:00:00Z","origin":"human","body":{"type":"doc","content":[]}}],"next_cursor":"latest-older"}"#
      .utf8)
  let transport = TestTransport { _, _ in HTTPResponse(data: changed, status: 200) }
  let session = Session(secrets: MemorySecrets())
  try await session.replace(
    .init(
      accessToken: "a", actorID: "actor", expiresIn: 900, refreshToken: "r", workspaceID: "w",
      nowhere: nil))
  let client = Client(
    base: try #require(URL(string: "https://fixture.invalid")),
    context: .init(device: .init(id: "d", key: "k")), session: session, transport: transport)
  let store = Answers(client: client)
  let path: Path = "/api/conversations/room/messages?limit=30"
  let old = try JSONDecoder().decode(API.MessagePage.self, from: first)
  try store.seed(path, value: old)
  await store.read(path, as: API.MessagePage.self)
  let page = try #require(store.answer(path, as: API.MessagePage.self).value)
  #expect(page.messages.map(\.id) == ["a", "z", "b"])
  #expect(page.nextCursor == "older")
  #expect(page.messages.first(where: { $0.id == "z" })?.authorName == "After edit")
}
@Test @MainActor func inaccessibleFreshAnswersRemoveKeptContent() async throws {
  let transport = TestTransport { _, _ in
    HTTPResponse(data: Data(#"{"error":{"code":"not_found"}}"#.utf8), status: 404)
  }
  let session = Session(secrets: MemorySecrets())
  try await session.replace(
    .init(
      accessToken: "a", actorID: "actor", expiresIn: 900, refreshToken: "r", workspaceID: "w",
      nowhere: nil))
  let client = Client(
    base: try #require(URL(string: "https://fixture.invalid")),
    context: .init(device: .init(id: "d", key: "k")), session: session, transport: transport)
  let store = Answers(client: client)
  let path: Path = "/api/tasks/private"
  try store.seed(path, value: ["title": "Previously allowed"])
  await store.read(path, as: [String: String].self)
  #expect(store.answer(path, as: [String: String].self).value == nil)
}

@Test func malformedCountsStayNeutralWithoutIntegerTraps() {
  #expect(API.Count.double(-1e100).integer == 0)
  #expect(API.Count.double(.infinity).integer == 0)
  #expect(API.Count.string("-4").integer == 0)
  #expect(API.Count.string("23").integer == 23)
}

@Test @MainActor func disjointOlderMessagesStayBeforeTheCurrentPage() async throws {
  func page(_ ids: [String], _ cursor: String?) throws -> API.MessagePage {
    let object: [String: Any] = [
      "messages": ids.map {
        [
          "id": $0, "author_name": "A", "created_at": "2027-01-01T11:00:00Z", "origin": "human",
          "body": ["type": "doc", "content": []],
        ] as [String: Any]
      }, "next_cursor": cursor as Any,
    ]
    return try JSONDecoder().decode(
      API.MessagePage.self, from: JSONSerialization.data(withJSONObject: object))
  }
  let transport = TestTransport { _, _ in HTTPResponse(data: Data(), status: 200) }
  let session = Session(secrets: MemorySecrets())
  let client = Client(
    base: try #require(URL(string: "https://fixture.invalid")),
    context: .init(device: .init(id: "d", key: "k")), session: session, transport: transport)
  let store = Answers(client: client)
  let path: Path = "/api/conversations/room/messages?limit=30"
  try store.seed(path, value: page(["n", "o"], "before-n"))
  try await store.mergeMessages(page(["a", "b"], "before-a"), into: path)
  #expect(
    store.answer(path, as: API.MessagePage.self).value?.messages.map(\.id) == ["a", "b", "n", "o"])
  #expect(store.answer(path, as: API.MessagePage.self).value?.nextCursor == "before-a")
}
