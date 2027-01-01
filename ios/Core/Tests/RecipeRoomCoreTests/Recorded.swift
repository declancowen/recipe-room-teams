import Foundation
import Testing

@testable import RecipeRoomCore

@Test func decodeEveryRecordedAnswerUsedByTheScreens() throws {
  func decode<T: Decodable>(_ name: String, _ type: T.Type) throws {
    let url = try #require(
      Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures/Recorded")
    )
    _ = try JSONDecoder().decode(type, from: Data(contentsOf: url))
  }
  try decode("health", ServerHealth.self)
  try decode("archived-projects", API.ProjectPage.self)
  try decode("cycles", API.CyclesInProject.self)
  try decode("labels", API.LabelsInProject.self)
  try decode("me", API.Me.self)
  try decode("projects", API.ProjectPage.self)
  try decode("people", API.PeopleList.self)
  try decode("conversations", API.ConversationList.self)
  try decode("inbox", API.Inbox.self)
  try decode("workspaces", API.WorkspaceList.self)
  try decode("my-tasks", API.MyTaskList.self)
  try decode("lists", API.ListsInProject.self)
  try decode("tasks", API.TaskPage.self)
  try decode("task", API.TaskRead.self)
  try decode("task-changed", API.TaskChanged.self)
  try decode("at-number", API.AtNumber.self)
  try decode("files", API.FilesInProject.self)
  try decode("document", API.FileRead.self)
  try decode("posts", API.PostPage.self)
  try decode("post", API.PostRead.self)
  try decode("messages", API.MessagePage.self)
  try decode("search", API.SearchResults.self)
}
