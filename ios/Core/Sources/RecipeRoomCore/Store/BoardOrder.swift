import Foundation

public struct BoardMove: Sendable, Equatable {
  public let task: String
  public let list: String?
  public let after: String?
  public init(task: String, list: String?, after: String?) {
    self.task = task; self.list = list; self.after = after
  }
  public var request: TaskPatch { .move(list: list, after: after) }
}
public enum BoardOrder {
  public struct Row: Sendable {
    public let id: String
    public let list: String?
    public let key: String
    public init(id: String, list: String?, key: String) { self.id = id; self.list = list; self.key = key }
  }
  /// Pending moves affect visible IDs, never manufacture a fractional sort key.
  /// Dropping an overlay on refusal exposes the latest server order beneath it.
  public static func columns(_ rows: [Row], pending: [BoardMove] = []) -> [String: [String]] {
    var result = [String: [String]]()
    for row in rows.sorted(by: {
      $0.key == $1.key ? $0.id.utf8.lexicographicallyPrecedes($1.id.utf8)
        : $0.key.utf8.lexicographicallyPrecedes($1.key.utf8)
    }) { result[row.list ?? "", default: []].append(row.id) }
    for move in pending {
      guard move.after != move.task, rows.contains(where: { $0.id == move.task }) else { continue }
      let column = move.list ?? ""
      if let after = move.after, !(result[column] ?? []).contains(after) { continue }
      for key in Array(result.keys) { result[key]?.removeAll { $0 == move.task } }
      let index = move.after.flatMap { result[column]?.firstIndex(of: $0) }.map { $0 + 1 } ?? 0
      result[column, default: []].insert(move.task, at: index)
    }
    return result
  }
  /// SwiftUI reports a destination before an item; the API accepts its predecessor.
  public static func move(task: String, list: String?, before: String?, rows: [Row], pending: [BoardMove] = []) -> BoardMove? {
    guard rows.contains(where: { $0.id == task }), task != before else { return nil }
    let ids = (columns(rows, pending: pending)[list ?? ""] ?? []).filter { $0 != task }
    let index: Int
    if let before { guard let found = ids.firstIndex(of: before) else { return nil }; index = found }
    else { index = ids.count }
    return .init(task: task, list: list, after: index == 0 ? nil : ids[index - 1])
  }
}
