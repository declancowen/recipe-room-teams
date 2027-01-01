import CryptoKit
import Foundation

/// Durable input only. Reading a draft never sends or retries a request.
public actor Drafts {
  public struct Key: Codable, Hashable, Sendable {
    public let kind: String
    public let target: String
    public let parent: String?
    public init(kind: String, target: String, parent: String? = nil) {
      self.kind = kind; self.target = target; self.parent = parent
    }
  }
  public struct Record: Codable, Sendable, Equatable {
    public var value: JSONValue
    public var revision: Int
    public var attemptID: String?
    public init(value: JSONValue = .object([:]), revision: Int = 0, attemptID: String? = nil) {
      self.value = value; self.revision = revision; self.attemptID = attemptID
    }
  }
  private let folder: URL
  private let actorFolder: URL
  private var closed = false
  public init(root: URL, actor: String, workspace: String) throws {
    actorFolder = root.appendingPathComponent(Self.hash(actor), isDirectory: true)
    folder = actorFolder.appendingPathComponent(Self.hash(workspace), isDirectory: true)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try FileManager.default.setAttributes([.posixPermissions: 0o700], ofItemAtPath: folder.path)
  }
  public func read(_ key: Key) throws -> Record? {
    guard !closed else { throw Failure.signedOut }
    guard FileManager.default.fileExists(atPath: file(key).path) else { return nil }
    return try JSONDecoder().decode(Record.self, from: Data(contentsOf: file(key)))
  }
  /// Revision comparison prevents a delayed autosave from replacing newer input.
  public func save(_ record: Record, for key: Key) throws {
    guard !closed else { throw Failure.signedOut }
    if let previous = try read(key) {
      if previous.revision > record.revision { return }
      if previous.revision == record.revision, previous != record {
        throw Failure.refused(status: 409, code: "draft_changed", message: "This draft changed in another window. Your words are still here.")
      }
    }
    let bytes = try JSONEncoder().encode(record)
    guard bytes.count <= 8 * 1024 * 1024 else {
      throw Failure.refused(status: 413, code: "draft_size", message: "This draft is too large to keep on this device.")
    }
    try bytes.write(to: file(key), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file(key).path)
  }
  public func remove(_ key: Key, through revision: Int) throws {
    guard !closed else { throw Failure.signedOut }
    guard let current = try read(key), current.revision <= revision else { return }
    try FileManager.default.removeItem(at: file(key))
  }
  public func close(clear: Bool = false, clearActor: Bool = false) throws {
    closed = true
    let target = clearActor ? actorFolder : folder
    if (clear || clearActor), FileManager.default.fileExists(atPath: target.path) {
      try FileManager.default.removeItem(at: target)
    }
  }
  private func file(_ key: Key) -> URL {
    let value = key.kind + "\u{0}" + key.target + "\u{0}" + (key.parent ?? "")
    return folder.appendingPathComponent(Self.hash(value) + ".json")
  }
  private static func hash(_ value: String) -> String {
    SHA256.hash(data: Data(value.utf8)).map { String(format: "%02x", $0) }.joined()
  }
}
