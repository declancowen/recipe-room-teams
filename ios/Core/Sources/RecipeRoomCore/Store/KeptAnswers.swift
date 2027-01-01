import CryptoKit
import Foundation

public actor KeptAnswers {
  private let folder: URL
  private var closed = false
  public init(root: URL, actor: String, workspace: String) throws {
    // Neither actor nor workspace is interpreted as a filesystem path.
    let scope = Self.hash(actor + ":" + workspace)
    self.folder = root.appendingPathComponent(scope, isDirectory: true)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
  }
  public func read(_ path: Path) -> Data? { closed ? nil : try? Data(contentsOf: file(path)) }
  public func close() { closed = true }
  public func save(_ data: Data, for path: Path) throws {
    guard !closed else { return }
    try data.write(
      to: file(path), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    try trim(group: CachePolicy.group(path))
  }
  public func remove(_ path: Path) throws {
    if FileManager.default.fileExists(atPath: file(path).path) {
      try FileManager.default.removeItem(at: file(path))
    }
  }
  public func clear() throws {
    if FileManager.default.fileExists(atPath: folder.path) {
      try FileManager.default.removeItem(at: folder)
    }
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
  }
  private func file(_ path: Path) -> URL {
    folder.appendingPathComponent(CachePolicy.group(path) + "-" + Self.hash(path.value) + ".json")
  }
  private func trim(group: String) throws {
    guard group != "list" else { return }
    let limit = CachePolicy.limit(group)
    let files = try FileManager.default.contentsOfDirectory(
      at: folder, includingPropertiesForKeys: [.contentModificationDateKey]
    ).filter { $0.lastPathComponent.hasPrefix(group + "-") }
    let ordered = try files.sorted {
      (try $0.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate
        ?? .distantPast)
        > (try $1.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate
          ?? .distantPast)
    }
    for file in ordered.dropFirst(limit) { try FileManager.default.removeItem(at: file) }
  }
  private static func hash(_ text: String) -> String {
    SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
  }
}
