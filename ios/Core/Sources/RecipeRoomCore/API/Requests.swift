import Foundation

struct LoginRequest: Encodable, Sendable {
  let email: String
  let password: String
  let totp: String?
  let nowhere: Bool
}
struct RefreshRequest: Encodable, Sendable { let refresh_token: String }
public struct CompletionRequest: Encodable, Sendable {
  public let completed: Bool
  public init(completed: Bool) { self.completed = completed }
  enum CodingKeys: String, CodingKey { case completed = "completed" }
}
public struct ReadConversationRequest: Encodable, Sendable {
  public let through: String
  public init(through: String) { self.through = through }
}
public struct ReadInboxRequest: Encodable, Sendable {
  public let id: String?
  public let all: Bool?
  public init(id: String? = nil, all: Bool? = nil) {
    self.id = id
    self.all = all
  }
}
