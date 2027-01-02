import Foundation
import Synchronization

public struct PlainDay: Hashable, Sendable, Comparable, Codable, CustomStringConvertible {
  public let year: Int
  public let month: Int
  public let day: Int
  public init?(_ text: String) {
    let p = text.split(separator: "-")
    guard text.count == 10, p.count == 3, let y = Int(p[0]), let m = Int(p[1]), let d = Int(p[2]),
      y >= 1, (1...12).contains(m)
    else { return nil }
    let leap = y % 4 == 0 && (y % 100 != 0 || y % 400 == 0)
    let lengths = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    guard (1...lengths[m - 1]).contains(d) else { return nil }
    year = y
    month = m
    day = d
  }
  public var description: String { String(format: "%04d-%02d-%02d", year, month, day) }
  public static func < (lhs: Self, rhs: Self) -> Bool { lhs.description < rhs.description }
}
public enum Moments {
  private struct Parsers {
    let fractional: ISO8601DateFormatter
    let whole: ISO8601DateFormatter
    init() {
      fractional = ISO8601DateFormatter()
      fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
      whole = ISO8601DateFormatter()
      whole.formatOptions = [.withInternetDateTime]
    }
  }
  private static let parsers = Mutex(Parsers())
  public static func parse(_ value: String) -> Date? {
    parsers.withLock { $0.fractional.date(from: value) ?? $0.whole.date(from: value) }
  }
}
