import Foundation
import Observation
import Synchronization
import Testing

@testable import RecipeRoomCore

private final class DecodedRows: Decodable {
  let rows: [String]
}

@Test @MainActor func repeatedViewReadsDecodeAnUnchangedAnswerOnce() throws {
  let client = Client(
    base: URL(string: "https://fixture.invalid")!,
    context: .init(device: .init(id: "device", key: "key")),
    session: Session(secrets: MemorySecrets()))
  let answers = Answers(client: client)
  let path: Path = "/api/projects/large/tasks"
  try answers.seed(path, value: ["rows": Array(repeating: "A cached task", count: 1000)])
  let first = try #require(answers.answer(path, as: DecodedRows.self).value)
  let start = ContinuousClock.now
  var last: DecodedRows?
  for _ in 0..<1000 { last = answers.answer(path, as: DecodedRows.self).value }
  print("1,000 reads of a 1,000-row answer: \(start.duration(to: ContinuousClock.now))")
  #expect(first === last)
  #expect(last?.rows.count == 1000)
  // A second representation has its own decoder and must not corrupt the first.
  #expect(answers.answer(path, as: [String: [String]].self).value?["rows"]?.count == 1000)
  #expect(answers.answer(path, as: DecodedRows.self).value === first)
  let pending = try answers.beginTaskChange("task", fields: ["title": .string("Saving")])
  let during = try #require(answers.answer(path, as: DecodedRows.self).value)
  for _ in 0..<1000 {
    #expect(answers.answer(path, as: DecodedRows.self).value === during)
  }
  let changed = Mutex(false)
  withObservationTracking {
    _ = answers.answer(path, as: DecodedRows.self).value
  } onChange: {
    changed.withLock { $0 = true }
  }
  answers.refuseTaskChange(pending)
  #expect(changed.withLock { $0 })
  #expect(answers.answer(path, as: DecodedRows.self).value !== during)
  try answers.seed(path, value: ["rows": ["Updated task"]])
  let replacement = try #require(answers.answer(path, as: DecodedRows.self).value)
  #expect(replacement !== first)
  #expect(replacement.rows == ["Updated task"])
  answers.reset(kept: nil)
  #expect(answers.answer(path, as: DecodedRows.self).value == nil)
}
