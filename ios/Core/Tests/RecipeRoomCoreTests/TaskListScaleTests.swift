import Foundation
import Testing

@testable import RecipeRoomCore
@testable import RecipeRoomUI

@Test @MainActor func aThousandDatedAndLabelledTasksKeepTheirReadingFacts() throws {
  let names = ["Android", "iOS", "Mobile", "Tablet", "Improvement", "Discovery & Search", "Update"]
  let rows = (0..<1000).map { index -> [String: Any] in
    ["id": "task-\(index)", "title": "Large list task \(index)", "number": index,
     "list_id": index % 3 == 0 ? "done" : "doing", "sort_key": String(format: "%06d", index),
     "due_on": String(format: "2028-05-%02d", index % 20 + 1), "priority": "medium",
     "labels": names.enumerated().map { ["id": "label-\($0.offset)", "name": $0.element, "color": "blue"] }]
  }
  let page = try JSONDecoder().decode(API.TaskPage.self,
    from: JSONSerialization.data(withJSONObject: ["tasks": rows]))
  var data = ScreenData()
  let start = ContinuousClock.now
  TaskReading.apply(page.tasks, lists: [], people: [], cycles: [], query: [:], me: "me", to: &data)
  print("Native projection of 1,000 dated, seven-label tasks: \(start.duration(to: .now))")
  #expect(data.rows.count == 1000)
  #expect(Set(data.groups.map(\.id)) == ["done", "doing"])
  #expect(data.rows.allSatisfy { $0.labels.count == 7 && $0.due?.text.isEmpty == false })
  #expect(data.tasks.labels.count == 7)
}

@Test func cachedMomentParsersKeepOffsetsAndFractionalSeconds() async throws {
  let instant = try #require(Moments.parse("2027-01-01T10:02:03.123Z"))
  #expect(Moments.parse("2027-01-01T12:02:03.123+02:00") == instant)
  #expect(Moments.parse("not a date") == nil)
  let whole = try #require(Moments.parse("2027-01-01T10:02:03Z"))
  #expect(abs(instant.timeIntervalSince(whole) - 0.123) < 0.0001)
  let start = ContinuousClock.now
  for _ in 0..<1000 { #expect(Moments.parse("2027-01-01T10:02:03.123Z") == instant) }
  print("1,000 cached timestamp parses: \(start.duration(to: .now))")
  await withTaskGroup(of: Bool.self) { group in
    for _ in 0..<100 { group.addTask { Moments.parse("2027-01-01T12:02:03.123+02:00") == instant } }
    for await valid in group { #expect(valid) }
  }
}

@Test @MainActor func reusedDayFormattersRespectTimeZonesAndYearBoundaries() throws {
  let date = try #require(Moments.parse("2028-01-01T00:30:00Z"))
  let near = try #require(Moments.parse("2027-12-31T23:00:00Z"))
  #expect(NativeDates.day(date, near: near, zone: TimeZone(secondsFromGMT: 0)!) == "1 Jan 2028")
  #expect(NativeDates.day(date, near: near, zone: TimeZone(secondsFromGMT: -12 * 3600)!) == "31 Dec")
  #expect(NativeDates.day(date, near: near, zone: TimeZone(secondsFromGMT: 9 * 3600)!) == "1 Jan")
  #expect(NativeDates.day(date, near: near, zone: TimeZone(secondsFromGMT: 0)!) == "1 Jan 2028")
}
