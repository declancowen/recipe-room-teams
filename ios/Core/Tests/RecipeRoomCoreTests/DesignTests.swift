import Foundation
import SwiftUI
import Testing

@testable import RecipeRoomCore
@testable import RecipeRoomUI

private func day(_ text: String) -> Date {
  let parts = text.split(separator: "-").compactMap { Int($0) }
  return Calendar(identifier: .gregorian).date(
    from: DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: 12))!
}

@Test @MainActor func aDayIsSaidBrieflyAndOnlyLateWhileUndone() {
  let today = day("2027-01-04")
  #expect(DisplayDate.day("2027-01-04", today: today) == .init("Today"))
  #expect(DisplayDate.day("2027-01-05", today: today) == .init("Tomorrow"))
  #expect(DisplayDate.day("2027-01-09", today: today) == .init("9 Jan"))
  #expect(DisplayDate.day("2027-01-03", today: today) == .init("3 Jan", isLate: true))
  #expect(DisplayDate.day("2027-01-03", today: today, done: true) == .init("3 Jan"))
  #expect(DisplayDate.day("2026-12-30", today: today) == .init("30 Dec 2026", isLate: true))
  #expect(DisplayDate.day(nil) == nil)
  #expect(DisplayDate.day("soon", today: today) == .init("soon"))
}

@Test @MainActor func aRunOfMessagesIsGroupedAndDaysAreSeparated() {
  let today = day("2027-01-04")
  func said(_ id: String, _ who: String, _ minutes: Double?, unread: Bool = false)
    -> DisplayMessage
  {
    var message = DisplayMessage(id: id, name: who, initials: "", time: "", text: id)
    message.at = minutes.map { today.addingTimeInterval($0 * 60) }
    message.startsUnread = unread
    return message
  }
  func drawn(_ messages: [DisplayMessage]) -> [String] {
    ChatLine.lines(messages, today: today).map { line in
      switch line {
      case .day(let name): "— " + name
      case .unread: "new"
      case .message(let message, let leads): (leads ? "+" : "") + message.id
      }
    }
  }
  #expect(
    drawn([
      said("a", "Sam", -1440), said("b", "Sam", 0), said("c", "Sam", 1), said("d", "Dev", 2),
      said("e", "Dev", 9), said("f", "Dev", 10, unread: true),
    ]) == ["— Yesterday", "+a", "— Today", "+b", "c", "+d", "+e", "new", "+f"])
  // Without moments nothing is claimed about days or runs.
  #expect(drawn([said("a", "Sam", nil), said("b", "Sam", nil)]) == ["+a", "+b"])
}

@Test @MainActor func tenPeopleWearTenColours() {
  let ids = (0..<10).map { "person-\($0)" }
  #expect(Set(DisplayFace.deal(ids).values).count == 10)
  #expect(DisplayFace.deal(ids) == DisplayFace.deal(ids.reversed()))
}

@Test @MainActor func onlyAFactThatIsSetCountsAsOne() {
  var data = ScreenData()
  data.facts = [
    "Todo", TaskField.Kind.assignee.title, TaskField.Kind.labels.title, "high", "2027-01-03",
  ]
  #expect(data.shownFields.filter(\.isSet).map(\.kind) == [.status, .priority, .due])
  #expect(data.shownFields[3].priority == .high)
  data.fields = [.init(.due)]
  #expect(data.shownFields.map(\.kind) == [.due])
}

@Test @MainActor func everyIconAndDrawingIsThere() {
  for icon in Icon.allCases { #expect(!Drawn.glyph(icon.web).parts.isEmpty, "\(icon)") }
  for art in ArtName.allCases { #expect(!Drawn.art(art.rawValue).parts.isEmpty, "\(art)") }
}

@Test @MainActor func aRoomOffersTheWayToItsNewestOnlyWhenThatIsOutOfSight() {
  // A phone: the bar over the top and the composer over the foot.
  func seen(_ tall: CGFloat, from top: CGFloat) -> Bool {
    ConversationContent.showsLatest(
      .init(
        contentOffset: .init(x: 0, y: top), contentSize: .init(width: 402, height: tall),
        contentInsets: .init(top: 116, leading: 0, bottom: 92, trailing: 0),
        containerSize: .init(width: 402, height: 666)))
  }
  #expect(seen(450, from: -116))
  #expect(seen(450, from: -332))
  #expect(seen(4000, from: 4000 - 666))
  #expect(!seen(4000, from: 2000))
}
