import Foundation
import Security

public protocol Secrets: Sendable {
  func read(_ key: String) async throws -> Data?
  func write(_ data: Data?, for key: String) async throws
}
public actor MemorySecrets: Secrets {
  private var values = [String: Data]()
  public init() {}
  public func read(_ key: String) -> Data? { values[key] }
  public func write(_ data: Data?, for key: String) { values[key] = data }
}
public actor KeychainSecrets: Secrets {
  private let service: String
  public init(service: String) { self.service = service }
  public func read(_ key: String) throws -> Data? {
    var query = attributes(key)
    query[kSecReturnData as String] = true
    query[kSecMatchLimit as String] = kSecMatchLimitOne
    var result: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &result)
    if status == errSecItemNotFound { return nil }
    guard status == errSecSuccess else {
      throw NSError(domain: NSOSStatusErrorDomain, code: Int(status))
    }
    return result as? Data
  }
  public func write(_ data: Data?, for key: String) throws {
    let query = attributes(key)
    guard let data else {
      let status = SecItemDelete(query as CFDictionary)
      guard status == errSecSuccess || status == errSecItemNotFound else {
        throw NSError(domain: NSOSStatusErrorDomain, code: Int(status))
      }
      return
    }
    let update: [String: Any] = [
      kSecValueData as String: data,
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    ]
    let status = SecItemUpdate(query as CFDictionary, update as CFDictionary)
    if status == errSecItemNotFound {
      let added = SecItemAdd(query.merging(update) { _, new in new } as CFDictionary, nil)
      guard added == errSecSuccess else {
        throw NSError(domain: NSOSStatusErrorDomain, code: Int(added))
      }
    } else if status != errSecSuccess {
      throw NSError(domain: NSOSStatusErrorDomain, code: Int(status))
    }
  }
  private func attributes(_ key: String) -> [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service,
      kSecAttrAccount as String: key,
    ]
  }
}
extension DeviceIdentity {
  public static func load(from secrets: any Secrets) async throws -> DeviceIdentity {
    if let data = try await secrets.read("device"),
      let value = try? JSONDecoder().decode(Self.self, from: data)
    {
      return value
    }
    var bytes = [UInt8](repeating: 0, count: 32)
    guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else {
      throw Failure.unreachable
    }
    let key = Data(bytes).base64EncodedString().replacingOccurrences(of: "+", with: "-")
      .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    let device = DeviceIdentity(id: UUID().uuidString.lowercased(), key: key)
    try await secrets.write(JSONEncoder().encode(device), for: "device")
    return device
  }
}
