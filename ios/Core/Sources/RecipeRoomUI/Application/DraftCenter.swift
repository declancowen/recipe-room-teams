import Foundation
import Observation
import RecipeRoomCore

/// Shared by windows: there is one mutable input model for each scoped target.
@MainActor public final class DraftCenter {
  private let store: Drafts
  private var inputs = [Drafts.Key: DraftInput]()
  private var closed = false
  public init(store: Drafts) { self.store = store }
  public func input(_ key: Drafts.Key) async throws -> DraftInput {
    guard !closed else { throw Failure.signedOut }
    if let input = inputs[key] { return input }
    let record = try await store.read(key) ?? .init()
    guard !closed else { throw Failure.signedOut }
    // Another window may have requested this same input while disk was read.
    if let input = inputs[key] { return input }
    let input = DraftInput(key: key, record: record, store: store)
    inputs[key] = input
    return input
  }
  public func close(clearActor: Bool = false) async throws {
    closed = true
    for input in inputs.values {
      if !clearActor { try await input.flush() }
      input.invalidate()
    }
    inputs.removeAll()
    try await store.close(clearActor: clearActor)
  }
}

@MainActor @Observable public final class DraftInput {
  public struct Attempt: Sendable {
    public let id: String
    public let inputRevision: Int
    public let value: JSONValue
  }
  public let key: Drafts.Key
  public private(set) var record: Drafts.Record
  public private(set) var failure: String?
  public private(set) var sending = false
  private let store: Drafts
  private var saved: Task<Void, Error>?
  private var closed = false
  init(key: Drafts.Key, record: Drafts.Record, store: Drafts) {
    self.key = key; self.record = record; self.store = store
  }
  public var value: JSONValue { record.value["input"] }
  public var title: String {
    get { value["title"].string ?? "" }
    set { set("title", .string(newValue)) }
  }
  public var text: String {
    get { value["text"].string ?? "" }
    set { set("text", .string(newValue)) }
  }
  public var uncertain: Bool {
    record.attemptID != nil && ["sending", "uncertain"].contains(record.value["attempt"]["state"].string ?? "")
  }
  public static let unsure = "This may have succeeded. Check before creating it again. Your words are still here."
  /// The person has looked, and says to send it again. Nothing else lets an
  /// unanswered attempt go, or one lost connection would end writing here.
  public func forgetAttempt() {
    guard !closed, !sending, record.attemptID != nil else { return }
    failure = nil
    record.attemptID = nil
    record.value = record.value.replacing("attempt", with: .null)
    persist()
  }
  public func set(_ field: String, _ value: JSONValue) {
    // SwiftUI can flush an unchanged field when focus ends during a send.
    // Only new input should keep an acknowledged draft open.
    guard !closed, self.value.object[field] != value else { return }
    record.value = record.value.replacing("input", with: self.value.replacing(field, with: value))
      .replacing("input_revision", with: .number(Decimal(inputRevision + 1)))
    persist()
  }
  public func flush() async throws {
    while true {
      let revision = record.revision
      try await saved?.value
      if revision == record.revision { return }
    }
  }
  public func begin(id: String, retrySameAttempt: Bool = false) async throws -> Attempt {
    guard !closed else { throw Failure.signedOut }
    guard !sending else { throw Failure.refused(status: 409, code: "sending", message: "This is already being sent.") }
    sending = true
    do {
      let attempt: Attempt
      if uncertain {
        guard retrySameAttempt, let previous = record.attemptID,
              let revision = record.value["attempt"]["input_revision"].int else {
          throw Failure.refused(status: 409, code: "uncertain", message: Self.unsure)
        }
        attempt = .init(id: previous, inputRevision: revision, value: record.value["attempt"]["value"])
      } else { attempt = .init(id: id, inputRevision: inputRevision, value: value) }
      record.attemptID = attempt.id
      record.value = record.value.replacing("attempt", with: .object([
        "value": attempt.value, "input_revision": .number(Decimal(attempt.inputRevision)), "state": .string("sending")
      ]))
      persist()
      try await flush()
      return attempt
    } catch { sending = false; throw error }
  }
  public func succeeded(_ attempt: Attempt) async throws {
    guard !closed, record.attemptID == attempt.id else { return }
    sending = false; failure = nil
    if inputRevision == attempt.inputRevision { record.value = record.value.replacing("input", with: .object([:])) }
    record.attemptID = nil
    record.value = record.value.replacing("attempt", with: .null)
    persist()
    try await flush()
  }
  /// Persist before sending; an acknowledged write remains acknowledged even
  /// if clearing its local draft later encounters a disk error.
  public func send<Result>(id: String, retrySameAttempt: Bool = false,
    operation: (Attempt) async throws -> Result) async throws -> Result {
    let attempt = try await begin(id: id, retrySameAttempt: retrySameAttempt)
    let result: Result
    do { result = try await operation(attempt) }
    catch { await refused(error); throw error }
    do { try await succeeded(attempt) }
    catch { failure = (error as? Failure)?.message ?? NativeWords.error }
    return result
  }
  public func refused(_ error: any Error) async {
    guard !closed else { return }
    sending = false
    let fault = (error as? Failure) ?? .unreachable
    failure = fault.message
    let ambiguous: Bool
    switch fault {
    case .unreachable, .unreadable: ambiguous = true
    case .refused(let status, _, _): ambiguous = status >= 500
    default: ambiguous = error is CancellationError
    }
    if ambiguous {
      record.value = record.value.replacing("attempt", with: record.value["attempt"].replacing("state", with: .string("uncertain")))
    } else {
      record.attemptID = nil
      record.value = record.value.replacing("attempt", with: .null)
    }
    persist()
    do { try await flush() } catch { failure = (error as? Failure)?.message ?? NativeWords.error }
  }
  func invalidate() { closed = true; record = .init(); failure = nil; sending = false }
  private var inputRevision: Int { record.value["input_revision"].int ?? 0 }
  private func persist() {
    record.revision += 1
    let snapshot = record, previous = saved
    saved = Task { [store, key, weak self] in
      // A new autosave can recover after a failed earlier disk write.
      _ = try? await previous?.value
      do { try await store.save(snapshot, for: key) }
      catch { self?.failure = (error as? Failure)?.message ?? NativeWords.error; throw error }
    }
  }
}
