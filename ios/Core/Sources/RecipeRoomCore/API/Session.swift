import Foundation

public struct StoredSession: Codable, Sendable {
  public let value: API.Session
  public let expiresAt: Date
  public init(_ value: API.Session, now: Date = Date()) {
    self.value = value
    self.expiresAt = now.addingTimeInterval(TimeInterval(value.expiresIn))
  }
}
public actor Session {
  private let secrets: any Secrets
  private var stored: StoredSession?
  private var renewal: (id: UUID, task: Task<StoredSession, any Error>)?
  private var generation = 0
  private var persistence: Task<Void, any Error>?
  public init(secrets: any Secrets) { self.secrets = secrets }
  public func restore() async throws {
    let expected = generation
    if let data = try await secrets.read("session"), expected == generation {
      stored = try JSONDecoder().decode(StoredSession.self, from: data)
    }
  }
  public func current() -> StoredSession? { stored }
  public func stamp() -> Int { generation }
  public func replace(_ value: API.Session, expected expectedGeneration: Int? = nil) async throws {
    if let expected = expectedGeneration, expected != generation { throw Failure.signedOut }
    generation += 1
    renewal = nil
    let expected = generation
    let next = StoredSession(value)
    try await save(next)
    guard expected == generation else { throw Failure.signedOut }
    stored = next
  }
  public func clear() async throws {
    generation += 1
    renewal = nil
    stored = nil
    try await save(nil)
  }
  // Keep durable writes in the same order as Session mutations, even when a
  // Secrets implementation suspends. A late renewal cannot overwrite logout.
  private func save(_ value: StoredSession?) async throws {
    let previous = persistence
    let bytes = try value.map { try JSONEncoder().encode($0) }
    let secrets = self.secrets
    let task = Task {
      if let previous { _ = try? await previous.value }
      try await secrets.write(bytes, for: "session")
    }
    persistence = task
    try await task.value
  }
  public func access(
    base: URL, context: RequestContext, transport: any HTTPTransport,
    renewIfWithin seconds: TimeInterval = 60
  ) async throws -> String {
    guard let stored else { throw Failure.signedOut }
    if stored.expiresAt.timeIntervalSinceNow > seconds { return stored.value.accessToken }
    return try await refresh(base: base, context: context, transport: transport, rejected: nil)
      .value.accessToken
  }
  public func refresh(
    base: URL, context: RequestContext, transport: any HTTPTransport, rejected: String?
  ) async throws -> StoredSession {
    guard let stored else { throw Failure.signedOut }
    if let rejected, rejected != stored.value.accessToken { return stored }
    if let renewal { return try await renewal.task.value }
    let id = UUID()
    let expected = generation
    // This task is deliberately not a child task: a caller going away must
    // not cancel the single-use refresh after the server has spent it.
    let task = Task {
      try await self.renew(
        stored, base: base, context: context, transport: transport, generation: expected)
    }
    renewal = (id, task)
    do {
      let next = try await task.value
      if renewal?.id == id { renewal = nil }
      return next
    } catch {
      if renewal?.id == id { renewal = nil }
      throw error
    }
  }
  private func renew(
    _ old: StoredSession, base: URL, context: RequestContext, transport: any HTTPTransport,
    generation expected: Int
  ) async throws -> StoredSession {
    struct Body: Encodable { let refresh_token: String }
    var request = try context.request(
      base: base, path: "/auth/refresh", method: .post,
      body: JSONEncoder().encode(Body(refresh_token: old.value.refreshToken)), signIn: true)
    // Renewal spends a single-use token on arrival. A view disappearing or a
    // normal sixty-second read deadline must not interrupt its response.
    request.timeoutInterval = 24 * 60 * 60
    let response: HTTPResponse
    do { response = try await transport.send(request) } catch { throw Failure.unreachable }
    guard generation == expected else { throw Failure.signedOut }
    guard (200..<300).contains(response.status) else {
      let failure = Failure.response(status: response.status, data: response.data)
      if response.status == 400 || response.status == 401 {
        try await clear()
        if case .removed = failure { throw failure }
        throw Failure.signedOut
      }
      throw failure
    }
    let value: API.Session
    do { value = try JSONDecoder().decode(API.Session.self, from: response.data) } catch {
      throw Failure.unreadable(path: "/auth/refresh", at: String(describing: error))
    }
    let next = StoredSession(value)
    try await save(next)
    guard generation == expected else { throw Failure.signedOut }
    stored = next
    return next
  }
}
