import Foundation

public enum Field<Value: Encodable & Sendable>: Sendable {
  case leave, clear
  case set(Value)
}
extension KeyedEncodingContainer {
  public mutating func encode<Value>(_ field: Field<Value>, forKey key: Key) throws {
    switch field {
    case .leave: break
    case .clear: try encodeNil(forKey: key)
    case .set(let value): try encode(value, forKey: key)
    }
  }
}
