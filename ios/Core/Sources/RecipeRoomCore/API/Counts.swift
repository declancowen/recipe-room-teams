import Foundation

extension API.Count {
  public var integer: Int {
    switch self {
    case .double(let value):
      value.isFinite && value >= 0 && value < Double(Int.max) ? Int(value) : 0
    case .string(let value): max(0, Int(value) ?? 0)
    }
  }
}
