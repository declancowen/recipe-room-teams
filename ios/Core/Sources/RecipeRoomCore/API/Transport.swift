import Foundation

public struct HTTPResponse: Sendable {
  public let data: Data
  public let status: Int
  public let headers: [String: String]
  public init(data: Data, status: Int, headers: [String: String] = [:]) {
    self.data = data
    self.status = status
    self.headers = headers
  }
}
public protocol HTTPTransport: Sendable {
  func send(_ request: URLRequest) async throws -> HTTPResponse
}
public final class URLTransport: HTTPTransport, Sendable {
  private let session: URLSession
  public init() { session = Self.makeSession() }
  static func makeSession() -> URLSession {
    let config = URLSessionConfiguration.ephemeral
    config.httpCookieStorage = nil
    config.urlCache = nil
    config.timeoutIntervalForRequest = 60
    return URLSession(configuration: config, delegate: RedirectPolicy(), delegateQueue: nil)
  }
  public func send(_ request: URLRequest) async throws -> HTTPResponse {
    let (data, response) = try await session.data(for: request)
    guard let http = response as? HTTPURLResponse else { throw Failure.unreachable }
    var headers = [String: String]()
    for (key, value) in http.allHeaderFields {
      if let key = key as? String { headers[key.lowercased()] = String(describing: value) }
    }
    return HTTPResponse(data: data, status: http.statusCode, headers: headers)
  }
}
// A server redirect is never allowed to carry a bearer credential to another
// origin. Same-origin redirects are left to URLSession's normal handling.
private final class RedirectPolicy: NSObject, URLSessionTaskDelegate, Sendable {
  func urlSession(
    _ session: URLSession, task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest
  ) async -> URLRequest? {
    guard let old = task.originalRequest?.url, let next = request.url, old.scheme == next.scheme,
      old.host == next.host, old.port == next.port
    else { return nil }
    return request
  }
}
public struct DeviceIdentity: Codable, Sendable {
  public let id: String
  public let key: String
  public init(id: String, key: String) {
    self.id = id
    self.key = key
  }
}
public struct RequestContext: Sendable {
  public let device: DeviceIdentity
  public let tab: String
  public init(device: DeviceIdentity, tab: String = String(UUID().uuidString.prefix(24))) {
    self.device = device
    self.tab = String(tab.prefix(32))
  }
  public func request(
    base: URL, path: Path, method: Method, body: Data? = nil, access: String? = nil,
    signIn: Bool = false
  ) throws -> URLRequest {
    guard path.value.hasPrefix("/"), !path.value.hasPrefix("//"),
      let url = URL(string: path.value, relativeTo: base)?.absoluteURL,
      url.scheme == base.scheme, url.host == base.host, url.port == base.port, url.user == nil,
      url.password == nil
    else { throw Failure.invalidAddress }
    var request = URLRequest(url: url)
    request.httpMethod = method.rawValue
    request.httpBody = body
    request.setValue("application/json", forHTTPHeaderField: "content-type")
    request.setValue("1", forHTTPHeaderField: "x-api-version")
    request.setValue(device.id, forHTTPHeaderField: "x-device")
    request.setValue(tab, forHTTPHeaderField: "x-tab")
    request.setValue("en", forHTTPHeaderField: "x-tongue")
    if let access { request.setValue("Bearer \(access)", forHTTPHeaderField: "authorization") }
    if signIn { request.setValue(device.key, forHTTPHeaderField: "x-device-key") }
    return request
  }
}
