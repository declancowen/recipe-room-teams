import Foundation

public enum Failure: Error, Sendable, Equatable {
  case unreachable
  case refused(status: Int, code: String, message: String)
  case signedOut
  case removed(workspace: String?)
  case appTooOld
  case serverTooOld
  case unreadable(path: String, at: String)
  case invalidAddress
  public var message: String {
    switch self {
    case .unreachable: "You’re offline. Changes can’t be saved."
    case .refused(_, _, let message): message
    case .signedOut: "Sign in again."
    case .removed: "You are no longer in this workspace."
    case .appTooOld, .unreadable: "This needs a newer version of the app."
    case .serverTooOld: "The server needs an update first"
    case .invalidAddress: "This address can’t be opened."
    }
  }
  public static func response(status: Int, data: Data) -> Failure {
    struct Body: Decodable {
      struct Detail: Decodable {
        let code: String?
        let message: String?
        let workspace: String?
      }
      let error: Detail?
    }
    let detail = try? JSONDecoder().decode(Body.self, from: data).error
    let code = detail?.code ?? "refused"
    if code == "api_too_old" { return .appTooOld }
    if code == "api_too_new" { return .serverTooOld }
    if code == "removed" { return .removed(workspace: detail?.workspace) }
    return .refused(
      status: status, code: code,
      message: detail?.message
        ?? (status == 401
          ? "Check your email and password." : "The request was refused. Try again."))
  }
}
public struct Path: Hashable, Sendable, Codable, ExpressibleByStringLiteral {
  public let value: String
  public init(_ value: String) { self.value = value }
  public init(stringLiteral value: String) { self.value = value }
}
public enum Method: String, Sendable {
  case get = "GET"
  case post = "POST"
  case patch = "PATCH"
  case put = "PUT"
  case delete = "DELETE"
}
public struct EmptyBody: Encodable, Sendable { public init() {} }

extension Path {
  public static func query(_ path: String, _ values: [String: String]) -> Path {
    var url = URLComponents()
    url.path = path
    url.queryItems = values.keys.sorted().map { URLQueryItem(name: $0, value: values[$0]) }
    return Path((url.string ?? path).replacingOccurrences(of: "+", with: "%2B"))
  }
}
public struct Acknowledgement: Decodable, Sendable { public let ok: Bool }
public struct ServerHealth: Codable, Sendable {
  public let version: String
  public let commit: String
  public let api_version: Int
}
