import Foundation

/// A lossless boundary for the plain words surface. Richer existing bodies
/// stay on the web until the native editor can preserve their formatting.
public enum PlainBodyEditor {
  public static func supports(_ body: JSONValue) -> Bool {
    guard (try? RichDoc(value: body).mayEditNatively) == true else { return false }
    return body == .null || body["content"].array.allSatisfy { paragraph in
      paragraph["type"].string == "paragraph" && paragraph["content"].array.allSatisfy {
        $0["type"].string == "text" && $0["marks"].array.isEmpty
      }
    }
  }
  public static func replacing(_ body: JSONValue, with text: String) throws -> JSONValue {
    guard supports(body) else { throw RichDoc.RichFailure.locked }
    let old = body["content"].array
    let oldWords = old.map(RichDoc.plain)
    let lines = text.components(separatedBy: "\n")
    let difference = lines.difference(from: oldWords)
    var mapping: [Int?] = old.indices.map { $0 }
    let removals = difference.compactMap { change -> Int? in
      if case .remove(let offset, _, _) = change { return offset }; return nil
    }.sorted(by: >)
    let insertions = difference.compactMap { change -> Int? in
      if case .insert(let offset, _, _) = change { return offset }; return nil
    }.sorted()
    for offset in removals { mapping.remove(at: offset) }
    for offset in insertions { mapping.insert(nil, at: offset) }
    var used = Set(mapping.compactMap { $0 })
    var paragraphs = [JSONValue]()
    for index in lines.indices {
      if let source = mapping[index] { paragraphs.append(old[source]); continue }
      let left = mapping.prefix(index).compactMap { $0 }.last ?? -1
      let right = mapping.dropFirst(index + 1).compactMap { $0 }.first ?? old.count
      let source = ((left + 1)..<right).first { !used.contains($0) }
      var paragraph: JSONValue = .object(["type": .string("paragraph")])
      if let source { used.insert(source); paragraph = old[source] }
      let content: [JSONValue] = lines[index].isEmpty ? [] : [.object(["type": .string("text"), "text": .string(lines[index])])]
      paragraphs.append(paragraph.replacing("content", with: .array(content)))
    }
    let root = body == .null ? JSONValue.object(["type": .string("doc")]) : body
    return root.replacing("content", with: .array(paragraphs))
  }
}
