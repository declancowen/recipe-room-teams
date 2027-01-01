import Foundation

public actor FilePreviews {
  private let root: URL
  private let client: Client
  private var epoch = 0
  public init(root: URL, client: Client) {
    self.root = root
    self.client = client
  }
  public func open(_ id: String, tab: String) async throws -> URL {
    let expected = epoch
    let link: API.FileLink = try await client.read(
      Path("/api/files/\(id)/url"), as: API.FileLink.self, tab: tab)
    guard link.size.map({ $0 <= 50 * 1024 * 1024 }) ?? true,
      let url = URL(string: link.url, relativeTo: client.base)?.absoluteURL,
      url.scheme == client.base.scheme, url.host == client.base.host, url.port == client.base.port,
      url.path.hasPrefix("/api/blob/")
    else { throw Failure.invalidAddress }
    // Blob links are reader-bound. Use the existing bearer client and its
    // same-origin redirect policy; never hand credentials to a previewer.
    let path = Path(url.path + (url.query.map { "?" + $0 } ?? ""))
    let data = try await client.readRaw(path, tab: tab)
    guard expected == epoch, data.count <= 50 * 1024 * 1024 else { throw CancellationError() }
    try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    let name = URL(fileURLWithPath: link.name ?? id).lastPathComponent
    let file = root.appendingPathComponent(UUID().uuidString + "-" + name)
    try data.write(
      to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    let files = try FileManager.default.contentsOfDirectory(
      at: root, includingPropertiesForKeys: [.contentModificationDateKey]
    ).sorted {
      (try? $0.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate)
        ?? .distantPast
        > (try? $1.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate)
        ?? .distantPast
    }
    for old in files.dropFirst(20) { try? FileManager.default.removeItem(at: old) }
    return file
  }
  public func clear() {
    epoch += 1
    try? FileManager.default.removeItem(at: root)
  }
}
