import Foundation

public actor Client {
  public let base: URL
  public let context: RequestContext
  public let session: Session
  private let transport: any HTTPTransport
  private var writes = Set<UUID>()
  public init(
    base: URL, context: RequestContext, session: Session,
    transport: any HTTPTransport = URLTransport()
  ) {
    self.base = base
    self.context = context
    self.session = session
    self.transport = transport
  }
  public func read<T: Decodable & Sendable>(_ path: Path, as: T.Type, tab: String? = nil)
    async throws -> T
  {
    try decode(try await readRaw(path, tab: tab), path: path, as: T.self)
  }
  public func readRaw(_ path: Path, tab: String? = nil) async throws -> Data {
    let pending = writes
    let until = ContinuousClock.now.advanced(by: .seconds(3))
    while !writes.isDisjoint(with: pending), ContinuousClock.now < until {
      try Task.checkCancellation()
      try await Task.sleep(for: .milliseconds(25))
    }
    return try await perform(
      .get, path, body: nil, authenticated: path.value != "/health", tab: tab)
  }
  public func send<Body: Encodable & Sendable, T: Decodable & Sendable>(
    _ method: Method, _ path: Path, _ body: Body, as: T.Type, tab: String? = nil
  ) async throws -> T {
    let id = UUID()
    writes.insert(id)
    defer { writes.remove(id) }
    let encoded = try JSONEncoder().encode(body)
    return try decode(
      try await perform(method, path, body: encoded, tab: tab), path: path, as: T.self)
  }
  public func login(email: String, password: String, code: String? = nil, tab: String? = nil)
    async throws
  {
    let expected = await session.stamp()
    // An iPhone's keyboard adds a space after an address it suggests, and the
    // server refuses that one. The web's email field strips it by itself.
    let email = email.trimmingCharacters(in: .whitespacesAndNewlines)
    let code = code?.trimmingCharacters(in: .whitespacesAndNewlines)
    let body = LoginRequest(
      email: email, password: password, totp: code?.isEmpty == false ? code : nil, nowhere: true)
    let data = try await perform(
      .post, "/auth/login", body: JSONEncoder().encode(body), authenticated: false, signIn: true,
      tab: tab)
    let value = try decode(data, path: "/auth/login", as: API.Session.self)
    try await session.replace(value, expected: expected)
  }
  public func enter(workspace: String, tab: String? = nil) async throws {
    let expected = await session.stamp()
    let value: API.Session = try await send(
      .post, Path("/api/workspaces/\(workspace)/enter"), EmptyBody(), as: API.Session.self, tab: tab
    )
    try await session.replace(value, expected: expected)
  }
  public func logout(tab: String? = nil) async {
    if let value = await session.current() {
      let body = RefreshRequest(refresh_token: value.value.refreshToken)
      _ = try? await perform(
        .post, "/auth/logout", body: JSONEncoder().encode(body), authenticated: false, tab: tab)
    }
    try? await session.clear()
  }
  public func renewWhenDue(tab: String? = nil) async throws {
    _ = try await session.access(
      base: base, context: tab.map { RequestContext(device: context.device, tab: $0) } ?? context,
      transport: transport)
  }
  public func renewOnReturn(tab: String? = nil) async throws {
    _ = try await session.access(
      base: base, context: tab.map { RequestContext(device: context.device, tab: $0) } ?? context,
      transport: transport, renewIfWithin: 120)
  }
  public func socketRequest(_ path: Path, tab: String? = nil) async throws -> URLRequest {
    let context = tab.map { RequestContext(device: self.context.device, tab: $0) } ?? self.context
    let token = try await session.access(base: base, context: context, transport: transport)
    var request = try context.request(base: base, path: path, method: .get, access: token)
    if var url = URLComponents(url: request.url ?? base, resolvingAgainstBaseURL: false) {
      url.scheme = url.scheme == "https" ? "wss" : "ws"
      request.url = url.url
    }
    return request
  }
  public func renewAfterSocketRefusal() async throws {
    _ = try await session.refresh(base: base, context: context, transport: transport, rejected: nil)
  }
  private func perform(
    _ method: Method, _ path: Path, body: Data?, authenticated: Bool = true, signIn: Bool = false,
    tab: String? = nil
  ) async throws -> Data {
    let context = tab.map { RequestContext(device: self.context.device, tab: $0) } ?? self.context
    var renewed = false
    var attempt = 0
    while true {
      try Task.checkCancellation()
      let token =
        authenticated
        ? try await session.access(base: base, context: context, transport: transport) : nil
      let request = try context.request(
        base: base, path: path, method: method, body: body, access: token, signIn: signIn)
      let response: HTTPResponse
      do { response = try await transport.send(request) } catch is CancellationError {
        throw CancellationError()
      } catch {
        if method == .get && attempt < 2 {
          try await pause(attempt)
          attempt += 1
          continue
        }
        throw Failure.unreachable
      }
      if (200..<300).contains(response.status) { return response.data }
      if response.status == 401, authenticated, !renewed {
        _ = try await session.refresh(
          base: base, context: context, transport: transport, rejected: token)
        renewed = true
        continue
      }
      if method == .get, response.status == 429, attempt < 5 {
        let delay = min(60, max(0.5, TimeInterval(response.headers["retry-after"] ?? "") ?? 1))
        try await Task.sleep(for: .seconds(delay))
        attempt += 1
        continue
      }
      if method == .get, response.status >= 500, attempt < 5 {
        try await pause(attempt)
        attempt += 1
        continue
      }
      throw Failure.response(status: response.status, data: response.data)
    }
  }
  private func pause(_ attempt: Int) async throws {
    try await Task.sleep(for: .seconds(min(8, 0.5 * pow(2, Double(attempt)))))
  }
  private func decode<T: Decodable>(_ data: Data, path: Path, as: T.Type) throws -> T {
    do { return try JSONDecoder().decode(T.self, from: data) } catch let DecodingError.keyNotFound(
      key, context)
    {
      throw Failure.unreadable(
        path: path.value,
        at: (context.codingPath.map(\.stringValue) + [key.stringValue]).joined(separator: "."))
    } catch { throw Failure.unreadable(path: path.value, at: String(describing: error)) }
  }
}
