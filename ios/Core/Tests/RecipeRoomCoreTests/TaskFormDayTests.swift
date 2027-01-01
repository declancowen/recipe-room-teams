import Foundation
import Testing
@testable import RecipeRoomUI

@Test @MainActor func taskFormDatesRoundTripAtBothEdgesOfTheDateLine() throws {
  for zone in ["Pacific/Kiritimati", "Pacific/Pago_Pago", "America/Los_Angeles"] {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = try #require(TimeZone(identifier: zone))
    for day in ["2027-01-02", "2027-03-14", "2027-11-07"] {
      let date = try #require(TaskFormDay.date(day, calendar: calendar))
      #expect(TaskFormDay.string(date, calendar: calendar) == day)
    }
  }
  #expect(TaskFormDay.date("2027-02-30") == nil)
  #expect(TaskFormDay.string(nil) == nil)
}
