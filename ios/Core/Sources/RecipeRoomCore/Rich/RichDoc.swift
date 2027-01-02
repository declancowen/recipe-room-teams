import Foundation

public struct RichDoc: Sendable {
  public let original: Data
  public let root: JSONValue
  public init(data: Data) throws {
    self.original = data
    self.root = try JSONDecoder().decode(JSONValue.self, from: data)
  }
  public init(value: JSONValue) throws { try self.init(data: JSONEncoder().encode(value)) }
  // Reading always returns the original bytes; unknown attributes and
  // extensions are never flattened out of a body we only partly understand.
  public func encodedUnchanged() -> Data { original }
  public var mayEditNatively: Bool {
    // A nullable, empty description carries no structure that could be lost.
    if root == .null { return true }
    guard let encoded = try? JSONEncoder().encode(root),
      let decoded = try? JSONDecoder().decode(JSONValue.self, from: encoded), decoded == root
    else { return false }
    return Self.supports(root, document: true)
  }
  public func encodingForNativeSave() throws -> Data {
    guard mayEditNatively else { throw RichFailure.locked }
    return original
  }
  public enum RichFailure: Error { case locked }
  private static let nodes: Set<String> = [
    "doc", "paragraph", "text", "hardBreak", "mention", "taskref", "docref",
  ]
  private static let marks: Set<String> = ["bold", "italic", "strike", "code", "link"]
  private static func supports(_ node: JSONValue, document: Bool = false) -> Bool {
    guard let type = node["type"].string, nodes.contains(type), !document || type == "doc" else {
      return false
    }
    // A future field may carry content too. Its meaning is unknown, so
    // equality alone is insufficient permission to edit it.
    guard Set(node.object.keys).isSubset(of: ["type", "attrs", "content", "marks", "text"]) else {
      return false
    }
    if node.object["attrs"] != nil && node["attrs"] != .null {
      guard case .object = node["attrs"] else { return false }
    }
    for key in ["content", "marks"] where node.object[key] != nil && node[key] != .null {
      guard case .array = node[key] else { return false }
    }
    let allowedAttributes: Set<String> =
      switch type {
      case "paragraph": ["blockId"]
      case "mention": ["id", "label"]
      case "taskref", "docref": ["id", "label", "title"]
      default: []
      }
    guard Set(node["attrs"].object.keys).isSubset(of: allowedAttributes) else { return false }
    switch type {
    case "doc":
      guard node.object["text"] == nil, node["marks"].array.isEmpty,
        node["content"].array.allSatisfy({ $0["type"].string == "paragraph" }) else { return false }
    case "paragraph":
      guard node.object["text"] == nil, node["marks"].array.isEmpty,
        node["content"].array.allSatisfy({ ["text", "hardBreak", "mention", "taskref", "docref"].contains($0["type"].string ?? "") }) else { return false }
      if let blockID = node["attrs"].object["blockId"], blockID != .null, blockID.string == nil { return false }
    case "text":
      guard node["text"].string != nil, node.object["content"] == nil else { return false }
    case "mention", "taskref", "docref":
      guard node["attrs"]["id"].string?.isEmpty == false, node.object["text"] == nil,
        node.object["content"] == nil else { return false }
    case "hardBreak":
      guard node.object["text"] == nil, node.object["content"] == nil else { return false }
    default: return false
    }
    for mark in node["marks"].array {
      guard let type = mark["type"].string, marks.contains(type),
        Set(mark.object.keys).isSubset(of: ["type", "attrs"])
      else { return false }
      if mark.object["attrs"] != nil && mark["attrs"] != .null {
        guard case .object = mark["attrs"] else { return false }
      }
      let attributes = Set(mark["attrs"].object.keys)
      if type == "link" {
        guard attributes.isSubset(of: ["href"]), let address = mark["attrs"]["href"].string,
          safeLink(address)
        else { return false }
      } else if !attributes.isEmpty {
        return false
      }
    }
    return node["content"].array.allSatisfy { supports($0) }
  }
  public static func safeLink(_ value: String) -> Bool {
    guard let url = URL(string: value), let scheme = url.scheme?.lowercased(),
      ["https", "http", "mailto", "tel"].contains(scheme), url.user == nil, url.password == nil
    else { return false }
    return scheme == "mailto" || scheme == "tel" || url.host != nil
  }
  public static func plain(_ node: JSONValue) -> String {
    if let text = node["text"].string { return text }
    if node["type"].string == "hardBreak" { return "\n" }
    if ["mention", "taskref", "docref"].contains(node["type"].string ?? "") {
      return node["attrs"]["label"].string ?? node["attrs"]["title"].string ?? ""
    }
    let separator =
      ["doc", "bulletList", "orderedList", "blockquote", "callout"].contains(node["type"].string ?? "") ? "\n" : ""
    return node["content"].array.map(plain).joined(separator: separator)
  }
}
