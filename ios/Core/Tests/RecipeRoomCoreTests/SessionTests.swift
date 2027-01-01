import Foundation
import Testing

@testable import RecipeRoomCore

actor TestTransport: HTTPTransport {
  var requests = [URLRequest]()
  let handler: @Sendable (URLRequest, Int) async throws -> HTTPResponse
  init(_ handler: @escaping @Sendable (URLRequest, Int) async throws -> HTTPResponse) {
    self.handler = handler
  }
  func send(_ request: URLRequest) async throws -> HTTPResponse {
    requests.append(request)
    return try await handler(request, requests.count)
  }
  func count() -> Int { requests.count }
}
private func value(_ token: String, expires: Int = 900) -> API.Session {
  .init(
    accessToken: token, actorID: "actor", expiresIn: expires, refreshToken: "refresh-\(token)",
    workspaceID: "workspace", nowhere: nil)
}
@Test func threeExpiredRequestsShareExactlyOneRenewal() async throws {
  let secrets = MemorySecrets()
  // The production Session persists the new token before returning it.
  let persisted = Session(secrets: secrets)
  try await persisted.replace(value("old", expires: 0))
  let transport = TestTransport { _, _ in
    try await Task.sleep(for: .milliseconds(25))
    return HTTPResponse(data: try JSONEncoder().encode(value("new")), status: 200)
  }
  let base = try #require(URL(string: "https://fixture.invalid"))
  let context = RequestContext(device: .init(id: "id", key: "key"))
  async let first = persisted.access(base: base, context: context, transport: transport)
  async let second = persisted.access(base: base, context: context, transport: transport)
  async let third = persisted.access(base: base, context: context, transport: transport)
  let results = try await [first, second, third]
  #expect(results == ["new", "new", "new"])
  #expect(await transport.count() == 1)
  let data = try #require(await secrets.read("session"))
  #expect(try JSONDecoder().decode(StoredSession.self, from: data).value.accessToken == "new")
}
@Test func deployFailureDoesNotSignOut() async throws {
  let session = Session(secrets: MemorySecrets())
  try await session.replace(value("old", expires: 0))
  let transport = TestTransport { _, _ in
    HTTPResponse(data: Data(#"{"error":{"code":"unavailable"}}"#.utf8), status: 502)
  }
  let base = try #require(URL(string: "https://fixture.invalid"))
  let context = RequestContext(device: .init(id: "id", key: "key"))
  await #expect(throws: Failure.self) {
    try await session.access(base: base, context: context, transport: transport)
  }
  #expect(await session.current()?.value.accessToken == "old")
}
@Test func concurrent401ResponsesDoNotRotateAgain() async throws {
  let session = Session(secrets: MemorySecrets())
  try await session.replace(value("old"))
  let transport = TestTransport { request, _ in
    if request.url?.path == "/auth/refresh" {
      try await Task.sleep(for: .milliseconds(25))
      return HTTPResponse(data: try JSONEncoder().encode(value("new")), status: 200)
    }
    if request.value(forHTTPHeaderField: "authorization") == "Bearer old" {
      return HTTPResponse(data: Data(), status: 401)
    }
    return HTTPResponse(data: Data(#"{"ok":true}"#.utf8), status: 200)
  }
  let base = try #require(URL(string: "https://fixture.invalid"))
  let client = Client(
    base: base, context: .init(device: .init(id: "device", key: "key")), session: session,
    transport: transport)
  async let a: API.AgentWorkStopped = client.read("/api/a", as: API.AgentWorkStopped.self)
  async let b: API.AgentWorkStopped = client.read("/api/b", as: API.AgentWorkStopped.self)
  async let c: API.AgentWorkStopped = client.read("/api/c", as: API.AgentWorkStopped.self)
  _ = try await [a, b, c]
  let renewals = await transport.requests.filter { $0.url?.path == "/auth/refresh" }
  #expect(renewals.count == 1)
}

private actor SuspendingSecrets: Secrets {
  var value: Data?
  var writes = 0
  func read(_ key: String) -> Data? { value }
  func write(_ data: Data?, for key: String) async {
    writes += 1
    if writes == 2 { try? await Task.sleep(for: .milliseconds(40)) }
    value = data
  }
  func count() -> Int { writes }
}
@Test func signOutWinsAnAlreadySuspendedSessionReplacement() async throws {
  let secrets = SuspendingSecrets()
  let session = Session(secrets: SuspendingSecrets())
  let held = Session(secrets: secrets)
  try await held.replace(value("old"))
  let replacing = Task { try await held.replace(value("new")) }
  while await secrets.count() < 2 { await Task.yield() }
  try await held.clear()
  _ = try? await replacing.value
  #expect(await held.current() == nil)
  #expect(await secrets.read("session") == nil)
  _ = session
}

@Test func aWorkspaceAnswerCannotInstallAfterSignOut() async throws {
  let session = Session(secrets: MemorySecrets())
  try await session.replace(value("old"))
  let transport = TestTransport { _, _ in
    try await Task.sleep(for: .milliseconds(30))
    return HTTPResponse(data: try JSONEncoder().encode(value("workspace-two")), status: 200)
  }
  let client = Client(
    base: try #require(URL(string: "https://fixture.invalid")),
    context: .init(device: .init(id: "d", key: "k")), session: session, transport: transport)
  let entering = Task { try await client.enter(workspace: "two") }
  while await transport.count() == 0 { await Task.yield() }
  try await session.clear()
  await #expect(throws: Failure.self) { try await entering.value }
  #expect(await session.current() == nil)
}
