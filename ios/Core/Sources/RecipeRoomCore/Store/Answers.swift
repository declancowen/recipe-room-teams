import Foundation
import Observation

public enum MessageEdge: Sendable, Equatable { case fresh, older, newer }
public enum AnswerState: Sendable {
  case kept, fresh, reading
  case refused(Failure)
}
public struct Answer<Value> {
  public let value: Value?
  public let state: AnswerState
}
@MainActor @Observable public final class Answers {
  // Decoding belongs to an answer's bytes, not to every SwiftUI evaluation.
  // This interior cache is not observable: filling it must not redraw the view.
  private final class Decoded {
    var values = [ObjectIdentifier: Any]()
  }
  private struct Entry {
    var data: Data? { didSet { decoded.values.removeAll() } }
    var state: AnswerState
    var revision: Int
    var decoded = Decoded()
  }
  private var entries = [Path: Entry]()
  private var touched = [Path: Int]()
  private var clock = 0
  private var readers = [Path: Task<Void, Never>]()
  private var epoch = 0
  public struct TaskChange: Sendable {
    fileprivate let key: UUID
    fileprivate let epoch: Int
    public let id: String
  }
  private struct TaskOverlay {
    let token: TaskChange
    let fields: [String: JSONValue]
  }
  private var taskOverlays = [UUID: TaskOverlay]() {
    didSet { for entry in entries.values { entry.decoded.values.removeAll() } }
  }
  private let client: Client
  private var kept: KeptAnswers?
  public private(set) var offline = false
  public private(set) var diagnostics = [String: String]()
  public init(client: Client, kept: KeptAnswers? = nil) {
    self.client = client
    self.kept = kept
  }
  public func answer<T: Decodable>(_ path: Path, as: T.Type) -> Answer<T> {
    let entry = entries[path]
    // Keep observing edit changes even when this frame uses a decoded value.
    let overlays = taskOverlays
    let type = ObjectIdentifier(T.self)
    if let value = entry?.decoded.values[type] as? T {
      return Answer(value: value, state: entry?.state ?? .reading)
    }
    var data = entry?.data
    if !overlays.isEmpty, let bytes = data,
       var value = try? JSONDecoder().decode(JSONValue.self, from: bytes) {
      for overlay in overlays.values {
        value = TaskAnswerEditing.fields(value, id: overlay.token.id, fields: overlay.fields)
      }
      data = try? JSONEncoder().encode(value)
    }
    let value = data.flatMap { try? JSONDecoder().decode(T.self, from: $0) }
    if let value { entry?.decoded.values[type] = value }
    return Answer(value: value, state: entry?.state ?? .reading)
  }
  public func seed<T: Encodable>(_ path: Path, value: T) throws {
    entries[path] = Entry(data: try JSONEncoder().encode(value), state: .kept, revision: 0)
  }
  public func read<T: Decodable & Sendable>(_ path: Path, as: T.Type, tab: String? = nil) async {
    clock += 1
    touched[path] = clock
    if let existing = readers[path] {
      await existing.value
      return
    }
    let expected = epoch
    let task = Task { [weak self] in
      guard let self else { return }
      let cache = self.kept
      if self.entries[path]?.data == nil, let data = await cache?.read(path) {
        guard self.epoch == expected else { return }
        if (try? JSONDecoder().decode(T.self, from: data)) != nil {
          self.entries[path] = Entry(data: data, state: .kept, revision: 0)
        } else {
          try? await cache?.remove(path)
        }
      }
      guard self.epoch == expected else { return }
      let revision = self.entries[path]?.revision ?? 0
      if self.entries[path] == nil {
        self.entries[path] = Entry(data: nil, state: .reading, revision: revision)
      }
      do {
        var data = try await self.client.readRaw(path, tab: tab)
        _ = try JSONDecoder().decode(T.self, from: data)
        if (T.self == API.TaskPage.self || T.self == API.MyTaskList.self),
          let old = self.entries[path]?.data {
          data = try await self.refreshLoadedTasks(
            first: data, old: old, path: path, as: T.self, tab: tab,
            expected: expected, revision: revision)
        }
        if T.self == API.MessagePage.self, let old = self.entries[path]?.data {
          data = try Self.joinMessages(old: old, new: data, edge: .fresh)
        }
        guard self.epoch == expected, self.entries[path]?.revision == revision else { return }
        self.entries[path] = Entry(data: data, state: .fresh, revision: revision)
        self.offline = false
        try? await cache?.save(data, for: path)
      } catch is CancellationError {} catch {
        guard self.epoch == expected else { return }
        let failure =
          (error as? Failure) ?? .unreadable(path: path.value, at: String(describing: error))
        if failure == .unreachable { self.offline = true }
        if case .unreadable(_, let at) = failure { self.diagnostics[path.value] = at }
        if case .refused(let status, _, _) = failure, status == 403 || status == 404 {
          self.entries[path]?.data = nil
          try? await cache?.remove(path)
        }
        self.entries[path]?.state = .refused(failure)
      }
    }
    readers[path] = task
    await task.value
    if epoch == expected {
      readers[path] = nil
      trimMemory(group: CachePolicy.group(path))
    }
  }
  // A live refresh must replace the range the person has already loaded,
  // rather than quietly shrinking a long list back to its first page.
  private func refreshLoadedTasks<T: Decodable>(
    first: Data, old: Data, path: Path, as: T.Type, tab: String?, expected: Int, revision: Int
  ) async throws -> Data {
    let wanted = try JSONDecoder().decode(JSONValue.self, from: old)["tasks"].array.count
    var value = try JSONDecoder().decode(JSONValue.self, from: first)
    var rows = value["tasks"].array
    guard rows.count < wanted, value["next_cursor"].string != nil else { return first }
    var ids = Set(rows.compactMap { $0["id"].string })
    var cursors = Set<String>()
    while rows.count < wanted, let cursor = value["next_cursor"].string {
      try Task.checkCancellation()
      guard epoch == expected, entries[path]?.revision == revision else { throw CancellationError() }
      guard cursors.insert(cursor).inserted else {
        throw Failure.unreadable(path: path.value, at: "repeated_cursor")
      }
      guard var url = URLComponents(string: path.value) else { throw Failure.unreachable }
      url.queryItems = (url.queryItems ?? []).filter { $0.name != "cursor" }
        + [URLQueryItem(name: "cursor", value: cursor)]
      guard let next = url.string?.replacingOccurrences(of: "+", with: "%2B") else {
        throw Failure.unreachable
      }
      let bytes = try await client.readRaw(Path(next), tab: tab)
      _ = try JSONDecoder().decode(T.self, from: bytes)
      let page = try JSONDecoder().decode(JSONValue.self, from: bytes)
      rows += page["tasks"].array.filter { row in
        guard let id = row["id"].string else { return false }
        return ids.insert(id).inserted
      }
      value = value.replacing("tasks", with: .array(rows))
        .replacing("next_cursor", with: page["next_cursor"])
    }
    return try JSONEncoder().encode(value)
  }
  public func mergeMessages(_ page: API.MessagePage, into path: Path, edge: MessageEdge = .older)
    async throws
  {
    guard let data = entries[path]?.data,
      (try? JSONDecoder().decode(API.MessagePage.self, from: data)) != nil
    else { return }
    let bytes = try Self.joinMessages(old: data, new: JSONEncoder().encode(page), edge: edge)
    let revision = entries[path]?.revision ?? 0
    entries[path] = Entry(data: bytes, state: .fresh, revision: revision + 1)
    let cache = kept
    try? await cache?.save(bytes, for: path)
  }
  private static func joinMessages(old: Data, new: Data, edge: MessageEdge) throws -> Data {
    let previous = try JSONDecoder().decode(API.MessagePage.self, from: old)
    let incoming = try JSONDecoder().decode(API.MessagePage.self, from: new)
    let oldIDs = Set(previous.messages.map(\.id))
    let newIDs = Set(incoming.messages.map(\.id))
    // A disconnected latest page with no overlap is a new reading window;
    // drawing it after the old window would hide an unknown gap between them.
    if edge == .fresh, !oldIDs.isEmpty, !newIDs.isEmpty, oldIDs.isDisjoint(with: newIDs) {
      return new
    }
    var byID = Dictionary(
      previous.messages.map { ($0.id, $0) }, uniquingKeysWith: { _, last in last })
    let incomingIDs = incoming.messages.map(\.id)
    var order =
      edge == .older
      ? incomingIDs + previous.messages.map(\.id).filter { !newIDs.contains($0) }
      : previous.messages.map(\.id)
    for (index, message) in incoming.messages.enumerated() {
      if !order.contains(message.id) {
        if let anchor = incomingIDs.dropFirst(index + 1).first(where: { order.contains($0) }),
          let at = order.firstIndex(of: anchor)
        {
          order.insert(message.id, at: at)
        } else {
          order.append(message.id)
        }
      }
      byID[message.id] = message
    }
    // Preserve the database's page order. Public timestamps are milliseconds;
    // sorting them again would reorder rows that differ only in microseconds.
    let page = API.MessagePage(
      at: incoming.at ?? previous.at, messages: order.compactMap { byID[$0] },
      newerCursor: edge == .older ? previous.newerCursor : incoming.newerCursor,
      nextCursor: edge == .older ? incoming.nextCursor : previous.nextCursor)
    let bytes = try JSONEncoder().encode(page)
    guard page.messages.count <= 600, bytes.count <= 8 * 1024 * 1024 else {
      throw Failure.refused(
        status: 413, code: "history_limit",
        message: "Open this conversation on the web to read more history.")
    }
    return bytes
  }
  private func trimMemory(group: String) {
    let ordered = entries.keys.filter { CachePolicy.group($0) == group }.sorted {
      touched[$0, default: 0] > touched[$1, default: 0]
    }
    for path in ordered.dropFirst(CachePolicy.limit(group)) where readers[path] == nil {
      entries[path] = nil
      touched[path] = nil
    }
  }
  public func forget(_ path: Path) async {
    entries[path] = nil
    readers[path]?.cancel()
    readers[path] = nil
    try? await kept?.remove(path)
  }
  public func finishReading(_ path: Path) async {
    if let reader = readers[path] { await reader.value }
  }
  public func mergePage<T: Codable>(
    _ page: T, into path: Path, field: String, cursorKey: String = "next_cursor",
    older: Bool = false, cursor: String
  ) async throws {
    guard readers[path] == nil, let entry = entries[path], let oldData = entry.data else { return }
    var old = try JSONDecoder().decode(JSONValue.self, from: oldData)
    guard old[cursorKey].string == cursor else { return }
    let incoming = try JSONDecoder().decode(JSONValue.self, from: JSONEncoder().encode(page))
    var rows =
      older ? incoming[field].array + old[field].array : old[field].array + incoming[field].array
    var seen = Set<String>()
    rows = rows.filter { row in
      guard let id = row["id"].string else { return true }
      return seen.insert(id).inserted
    }
    old = old.replacing(field, with: .array(rows)).replacing(
      cursorKey, with: incoming["next_cursor"])
    let data = try JSONEncoder().encode(old)
    entries[path] = Entry(data: data, state: .fresh, revision: entry.revision + 1)
    try? await kept?.save(data, for: path)
  }
  public func refreshMessage(_ id: String, tab: String) async {
    let expected = epoch
    var patch: JSONValue
    do {
      let value: API.MessageRead = try await client.read(
        Path("/api/messages/\(id)"), as: API.MessageRead.self, tab: tab)
      patch = try JSONDecoder().decode(JSONValue.self, from: JSONEncoder().encode(value))["message"]
    } catch Failure.refused(let status, _, _) where status == 404 {
      patch = .object(["id": .string(id), "deleted": .bool(true), "body": .null])
    } catch { return }
    guard expected == epoch else { return }
    var changed = [Path: Data]()
    for (path, entry) in entries where CachePolicy.group(path) == "room" {
      guard let data = entry.data,
        let value = try? JSONDecoder().decode(JSONValue.self, from: data),
        value["messages"].array.contains(where: { $0["id"].string == id })
      else { continue }
      let next = value.replacing(
        "messages",
        with: .array(
          value["messages"].array.map { row in
            row["id"].string == id
              ? .object(row.object.merging(patch.object) { _, new in new }) : row
          }))
      if let bytes = try? JSONEncoder().encode(next) {
        entries[path] = Entry(data: bytes, state: .fresh, revision: entry.revision + 1)
        changed[path] = bytes
      }
    }
    let cache = kept
    for (path, data) in changed { try? await cache?.save(data, for: path) }
  }
  public func reset(kept: KeptAnswers?) {
    epoch += 1
    for task in readers.values { task.cancel() }
    readers.removeAll()
    entries.removeAll()
    touched.removeAll()
    diagnostics.removeAll()
    taskOverlays.removeAll()
    offline = false
    self.kept = kept
  }
  public func clearKept() async { try? await kept?.clear() }
  public func closeScope() async {
    let old = kept
    reset(kept: nil)
    await old?.close()
  }
  public func isChangingTask(_ id: String) -> Bool {
    taskOverlays.values.contains { $0.token.id == id }
  }
  public func beginTaskChange(_ id: String, fields: [String: JSONValue]) throws -> TaskChange {
    guard !isChangingTask(id) else {
      throw Failure.refused(status: 409, code: "saving", message: "Wait for this change to finish.")
    }
    guard Set(fields.keys).isSubset(of: ["title", "body", "list_id", "assignee_ids", "assignee_id", "assignee_name", "labels", "due_on", "priority", "cycle_id", "completed_at"]) else {
      throw Failure.unreadable(path: "task", at: "optimistic_fields")
    }
    let token = TaskChange(key: UUID(), epoch: epoch, id: id)
    taskOverlays[token.key] = TaskOverlay(token: token, fields: fields)
    // A read acquired before this edit must not put an earlier row back.
    for (path, entry) in entries {
      guard let data = entry.data, let value = try? JSONDecoder().decode(JSONValue.self, from: data),
            TaskAnswerEditing.contains(value, id: id)
      else { continue }
      entries[path]?.revision += 1
    }
    return token
  }
  public func refuseTaskChange(_ token: TaskChange) {
    guard token.epoch == epoch else { return }
    taskOverlays[token.key] = nil
  }
  @discardableResult public func acceptTaskChange(_ token: TaskChange, response: API.TaskChanged,
    canonical: Data? = nil, canonicalFailure: Failure? = nil) async throws -> Bool {
    guard token.epoch == epoch, let overlay = taskOverlays.removeValue(forKey: token.key) else { return false }
    guard response.ok, let task = response.task, task.id == token.id else {
      throw Failure.unreadable(path: "/api/tasks/\(token.id)", at: "task")
    }
    let row = try JSONDecoder().decode(JSONValue.self, from: JSONEncoder().encode(task))
    var changed = [Path: Data]()
    var invalidated = [Path]()
    let changesBody = overlay.fields["body"] != nil
    var detail = canonical
    if let bytes = detail {
      if (try? JSONDecoder().decode(API.TaskRead.self, from: bytes).task.id) != token.id { detail = nil }
    }
    for (path, entry) in entries {
      guard let data = entry.data, let value = try? JSONDecoder().decode(JSONValue.self, from: data) else { continue }
      if changesBody, value["task"]["id"].string == token.id {
        if let bytes = detail, let newValue = try? JSONDecoder().decode(JSONValue.self, from: bytes),
          let old = value["task"]["updated_at"].string.flatMap(Moments.parse),
          let incoming = newValue["task"]["updated_at"].string.flatMap(Moments.parse), old > incoming { continue }
        // Never combine a new version stamp with the old description. If the
        // canonical read is unavailable, require a fresh read before editing.
        entries[path] = Entry(data: detail, state: detail == nil ? .refused(canonicalFailure ?? .unreachable) : .fresh,
          revision: entry.revision + 1)
        if let detail { changed[path] = detail } else { invalidated.append(path) }
        continue
      }
      let next = TaskAnswerEditing.map(value, id: token.id) { current, step in
        if let old = current["updated_at"].string.flatMap(Moments.parse),
           let incoming = row["updated_at"].string.flatMap(Moments.parse), old > incoming { return current }
        var accepted = overlay.fields.filter { $0.key != "body" }.merging(row.object) { _, new in new }
        if step {
          accepted["done_at"] = accepted["completed_at"]
          accepted = accepted.filter { ["id", "title", "sort_key", "done_at", "assignee_ids", "assignee_id", "due_on"].contains($0.key) }
        }
        return .object(current.object.merging(accepted) { _, new in new })
      }
      guard next != value else { continue }
      let bytes = try JSONEncoder().encode(next)
      entries[path] = Entry(data: bytes, state: .fresh, revision: entry.revision + 1)
      changed[path] = bytes
    }
    let cache = kept
    for path in invalidated { try? await cache?.remove(path) }
    for (path, data) in changed {
      guard token.epoch == epoch else { return false }
      try? await cache?.save(data, for: path)
    }
    return true
  }
  public func complete(taskID: String, completed: Bool, tab: String? = nil) async throws {
    let value: JSONValue = completed ? .string(ISO8601DateFormatter().string(from: Date())) : .null
    let change = try beginTaskChange(taskID, fields: ["completed_at": value])
    do {
      let response: API.TaskChanged = try await client.send(
        .patch, Path("/api/tasks/\(taskID)"), CompletionRequest(completed: completed),
        as: API.TaskChanged.self, tab: tab)
      guard try await acceptTaskChange(change, response: response) else { throw Failure.signedOut }
    } catch {
      refuseTaskChange(change)
      throw error
    }
  }
}
