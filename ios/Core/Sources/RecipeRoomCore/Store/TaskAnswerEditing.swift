import Foundation

/// Only entity slots in known answers, never IDs inside rich text or references.
enum TaskAnswerEditing {
  static func contains(_ value: JSONValue, id: String) -> Bool {
    value["task"]["id"].string == id || ["tasks", "steps"].contains { key in
      value[key].array.contains { $0["id"].string == id }
    }
  }
  static func map(_ value: JSONValue, id: String, transform: (JSONValue, Bool) -> JSONValue) -> JSONValue {
    var result = value
    if value["task"]["id"].string == id { result = result.replacing("task", with: transform(value["task"], false)) }
    for field in ["tasks", "steps"] where value[field].array.contains(where: { $0["id"].string == id }) {
      result = result.replacing(field, with: .array(value[field].array.map { row in
        row["id"].string == id ? transform(row, field == "steps") : row
      }))
    }
    return result
  }
  static func fields(_ value: JSONValue, id: String, fields: [String: JSONValue]) -> JSONValue {
    map(value, id: id) { row, step in
      var patch = fields
      // A parent's checklist uses done_at; full task/list rows use completed_at.
      if step, let completed = patch.removeValue(forKey: "completed_at") {
        patch["done_at"] = completed
      }
      return .object(row.object.merging(patch) { _, new in new })
    }
  }
}
