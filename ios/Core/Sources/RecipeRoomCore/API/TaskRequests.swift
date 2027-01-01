import Foundation

public struct TaskPatch: Encodable, Sendable {
  public let fields: [String: JSONValue]
  public let optimistic: [String: JSONValue]
  private init(_ fields: [String: JSONValue], optimistic: [String: JSONValue]? = nil) {
    self.fields = fields
    self.optimistic = optimistic ?? fields.filter { !["after", "base_updated_at"].contains($0.key) }
  }
  public func encode(to encoder: any Encoder) throws { try JSONValue.object(fields).encode(to: encoder) }
  public static func title(_ value: String) throws -> Self {
    .init(["title": .string(try TaskInput.title(value))])
  }
  public static func assign(_ ids: [String], firstName: String? = nil) -> Self {
    let fields: [String: JSONValue] = ["assignee_ids": .array(ids.map(JSONValue.string))]
    var shown = fields
    shown["assignee_id"] = ids.first.map(JSONValue.string) ?? .null
    if let firstName { shown["assignee_name"] = .string(firstName) }
    else if ids.isEmpty { shown["assignee_name"] = .null }
    return .init(fields, optimistic: shown)
  }
  public static func labels(_ labels: [API.LabelOnTask]) -> Self {
    .init(["labels": .array(labels.map { .string($0.id) })], optimistic: [
      "labels": .array(labels.map { .object(["id": .string($0.id), "name": .string($0.name), "color": $0.color.map(JSONValue.string) ?? .null]) })
    ])
  }
  public static func due(_ day: String?) -> Self { .init(["due_on": day.map(JSONValue.string) ?? .null]) }
  public static func priority(_ value: String?) -> Self { .init(["priority": value.map(JSONValue.string) ?? .null]) }
  public static func cycle(_ id: String?) -> Self { .init(["cycle_id": id.map(JSONValue.string) ?? .null]) }
  public static func move(list: String?, after: String?) -> Self {
    .init(["list_id": list.map(JSONValue.string) ?? .null, "after": after.map(JSONValue.string) ?? .null])
  }
  public static func body(original: RichDoc, replacement: JSONValue, updatedAt: String) throws -> Self {
    // This is the sole whole-description request factory. Both sides must be
    // understood; the original document is checked before considering any edit.
    _ = try original.encodingForNativeSave()
    let proposed = try RichDoc(value: replacement)
    _ = try proposed.encodingForNativeSave()
    guard !updatedAt.isEmpty else { throw Failure.unreadable(path: "task", at: "updated_at") }
    return .init(["body": replacement, "base_updated_at": .string(updatedAt)])
  }
}
public enum TaskInput {
  public static func title(_ value: String) throws -> String {
    let title = value.components(separatedBy: .newlines).joined(separator: " ")
    guard !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, title.utf16.count <= 300 else {
      throw Failure.refused(status: 422, code: "title", message: "Enter a title of 1 to 300 characters.")
    }
    return title
  }
  public static func plainBody(_ value: String) -> JSONValue {
    .object(["type": .string("doc"), "content": .array(value.components(separatedBy: "\n").map {
      .object(["type": .string("paragraph"), "content": .array($0.isEmpty ? [] : [
        .object(["type": .string("text"), "text": .string($0)])
      ])])
    })])
  }
}
public struct CreateTaskRequest: Encodable, Sendable {
  public let title: String
  public let body: JSONValue?
  public let list_id: String?
  public let assignee_ids: [String]
  public let labels: [String]
  public let due_on: String?
  public let priority: String?
  public let cycle_id: String?
  public init(title: String, body: JSONValue? = nil, list: String? = nil,
              assignees: [String] = [], labels: [String] = [], due: String? = nil, priority: String? = nil, cycle: String? = nil) throws {
    self.title = try TaskInput.title(title)
    if let body { _ = try RichDoc(value: body).encodingForNativeSave() }
    self.body = body; self.list_id = list; self.assignee_ids = assignees
    self.labels = labels; self.due_on = due; self.priority = priority
    self.cycle_id = cycle
  }
}
public struct CommentRequest: Encodable, Sendable {
  public let body: JSONValue
  public let parent_id: String?
  public init(body: JSONValue, parent: String? = nil) throws {
    _ = try RichDoc(value: body).encodingForNativeSave()
    self.body = body; self.parent_id = parent
  }
}
public struct TaskRights: Sendable {
  private let can: Can
  private let author: Bool
  public init(actions: [String], actor: String, author: String?) {
    can = Can(actions); self.author = actor == author
  }
  public var edit: Bool { can.allows("content.edit.any") || (author && can.allows("content.edit.own")) }
  public var delete: Bool { can.allows("task.delete") || (author && can.allows("content.edit.own")) }
  public var create: Bool { can.allows("task.create") }
  public var comment: Bool { can.allows("content.create") }
  public var remind: Bool { can.allows("task.remind") }
  public var answer: Bool { can.allows("question.answer") }
}
