import Foundation
import Testing

@testable import RecipeRoomCore
@testable import RecipeRoomUI

@Test @MainActor func childMatchesKeepTheParentAndFiltersCombine() throws {
  let json =
    #"{"tasks":[{"id":"parent","title":"Parent","number":1,"list_id":"doing","assignee_ids":[]},{"id":"child","parent_id":"parent","title":"Matching child","number":2,"list_id":"doing","assignee_ids":["me"],"labels":[{"id":"bug","name":"Bug","color":"red"}]},{"id":"other","title":"Other","number":3,"list_id":"done","assignee_ids":["me"]}]}"#
  let tasks = try JSONDecoder().decode(API.TaskPage.self, from: Data(json.utf8)).tasks
  var data = ScreenData()
  TaskReading.apply(
    tasks, lists: [], people: [], cycles: [],
    query: ["who": "mine", "labels": "bug", "list": "doing", "group": "none"], me: "me", to: &data)
  #expect(data.rows.map(\.id) == ["parent", "child"])
  #expect(data.rows.last?.labels.first?.tint == 0)
  #expect(data.tasks.activeFilters == 3)
  TaskReading.apply(
    tasks, lists: [], people: [], cycles: [], query: ["status": "done", "list": "doing"], me: "me",
    to: &data)
  #expect(data.rows.isEmpty)
}

@Test @MainActor func labelsIgnoreBlankNamesAndDuplicateIDs() {
  let labels: [DisplayLabel] = [
    .init(id: "a", name: "Bug"), .init(id: "blank", name: "  \n"),
    .init(id: "a", name: "Duplicate"), .init(id: "b", name: "A long whole label"),
  ]
  #expect(DisplayLabel.readable(labels).map(\.id) == ["a", "b"])
  var choices = TaskChoices()
  choices.values = ["view": "board", "sort": "title", "group": "label", "who": "all"]
  #expect(choices.activeFilters == 0)
  choices.values["labels"] = "a,b,c"
  #expect(choices.activeFilters == 1)
}

@Test @MainActor func priorityGroupsAreNamedAndMostPressingFirst() throws {
  let json =
    #"{"tasks":[{"id":"a","title":"A","number":1},{"id":"b","title":"B","number":2,"priority":"low"},{"id":"c","title":"C","number":3,"priority":"urgent"}]}"#
  let tasks = try JSONDecoder().decode(API.TaskPage.self, from: Data(json.utf8)).tasks
  var data = ScreenData()
  TaskReading.apply(
    tasks, lists: [], people: [], cycles: [], query: ["group": "priority"], me: "me", to: &data)
  #expect(data.groups.map(\.id) == ["urgent", "low", "none"])
  #expect(data.groups.first?.title == NativeWords.urgent)
  #expect(data.groups.allSatisfy { $0.icon == .priority })
}
