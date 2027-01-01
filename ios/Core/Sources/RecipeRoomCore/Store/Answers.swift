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
  private struct Entry {
    var data: Data?
    var state: AnswerState
    var revision: Int
  }
  private var entries = [Path: Entry]()
  private var touched = [Path: Int]()
  private var clock = 0
  private var readers = [Path: Task<Void, Never>]()
  private var epoch = 0
  private var completing = Set<String>()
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
    return Answer(
      value: entry?.data.flatMap { try? JSONDecoder().decode(T.self, from: $0) },
      state: entry?.state ?? .reading)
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
  public func mergePage<T: Codable>(
    _ page: T, into path: Path, field: String, cursorKey: String = "next_cursor",
    older: Bool = false
  ) async throws {
    guard let entry = entries[path], let oldData = entry.data else { return }
    var old = try JSONDecoder().decode(JSONValue.self, from: oldData)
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
    offline = false
    self.kept = kept
  }
  public func clearKept() async { try? await kept?.clear() }
  public func closeScope() async {
    let old = kept
    reset(kept: nil)
    await old?.close()
  }
  public func complete(taskID: String, completed: Bool, tab: String? = nil) async throws {
    guard completing.insert(taskID).inserted else { return }
    defer { completing.remove(taskID) }
    let expected = epoch
    let optimistic: JSONValue =
      completed ? .string(ISO8601DateFormatter().string(from: Date())) : .null
    var previous = [Path: JSONValue]()
    for (path, entry) in entries {
      guard let data = entry.data, var json = try? JSONDecoder().decode(JSONValue.self, from: data),
        let old = Self.completion(in: json, id: taskID)
      else { continue }
      previous[path] = old
      json = Self.settingCompletion(in: json, id: taskID, to: optimistic)
      entries[path] = Entry(
        data: try JSONEncoder().encode(json), state: entry.state, revision: entry.revision + 1)
    }
    do {
      let response: API.TaskChanged = try await client.send(
        .patch, Path("/api/tasks/\(taskID)"), CompletionRequest(completed: completed),
        as: API.TaskChanged.self, tab: tab)
      guard epoch == expected else { return }
      guard response.ok, response.task != nil else {
        throw Failure.unreadable(path: "/api/tasks/\(taskID)", at: "task")
      }
      let row = try JSONDecoder().decode(JSONValue.self, from: JSONEncoder().encode(response))[
        "task"]
      var toKeep = [Path: Data]()
      for (path, entry) in entries {
        guard let data = entry.data,
          let json = try? JSONDecoder().decode(JSONValue.self, from: data),
          Self.completion(in: json, id: taskID) != nil
        else { continue }
        let changed = Self.replacingTask(in: json, id: taskID, with: row)
        let next = try JSONEncoder().encode(changed)
        entries[path] = Entry(data: next, state: .fresh, revision: entry.revision + 1)
        toKeep[path] = next
      }
      let cache = kept
      for (path, data) in toKeep {
        guard epoch == expected else { return }
        try? await cache?.save(data, for: path)
      }
    } catch {
      guard epoch == expected else { throw error }
      // Undo only this field. Any title, labels, or other live fields
      // received while the write was in flight survive the refusal.
      for (path, old) in previous {
        guard let entry = entries[path], let data = entry.data,
          let json = try? JSONDecoder().decode(JSONValue.self, from: data),
          Self.completion(in: json, id: taskID) == optimistic
        else { continue }
        entries[path] = Entry(
          data: try JSONEncoder().encode(Self.settingCompletion(in: json, id: taskID, to: old)),
          state: entry.state, revision: entry.revision + 1)
      }
      throw error
    }
  }
  private static func completion(in value: JSONValue, id: String) -> JSONValue? {
    if value["task"]["id"].string == id { return value["task"]["completed_at"] }
    return value["tasks"].array.first(where: { $0["id"].string == id })?["completed_at"]
  }
  private static func mappingTask(
    in value: JSONValue, id: String, _ change: (JSONValue) -> JSONValue
  ) -> JSONValue {
    if value["task"]["id"].string == id {
      return value.replacing("task", with: change(value["task"]))
    }
    guard value["tasks"].array.contains(where: { $0["id"].string == id }) else { return value }
    return value.replacing(
      "tasks", with: .array(value["tasks"].array.map { $0["id"].string == id ? change($0) : $0 }))
  }
  private static func settingCompletion(in value: JSONValue, id: String, to: JSONValue) -> JSONValue
  {
    mappingTask(in: value, id: id) { $0.replacing("completed_at", with: to) }
  }
  private static func replacingTask(in value: JSONValue, id: String, with row: JSONValue)
    -> JSONValue
  {
    mappingTask(in: value, id: id) { .object($0.object.merging(row.object) { _, new in new }) }
  }
}
