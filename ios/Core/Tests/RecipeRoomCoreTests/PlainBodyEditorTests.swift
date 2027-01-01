import Foundation
import Testing
@testable import RecipeRoomCore

@Test func plainEditingRetainsUnchangedNodesAndBlockIdentities() throws {
  let original = try JSONDecoder().decode(JSONValue.self, from: Data(#"{"type":"doc","content":[{"type":"paragraph","attrs":{"blockId":"a"},"content":[{"type":"text","text":"First"}]},{"type":"paragraph","attrs":{"blockId":"b"},"content":[{"type":"text","text":"Second"}]}]}"#.utf8))
  #expect(try PlainBodyEditor.replacing(original, with: "First\nSecond") == original)
  let edited = try PlainBodyEditor.replacing(original, with: "First changed\nInserted\nSecond")
  #expect(edited["content"].array[0]["attrs"]["blockId"].string == "a")
  #expect(edited["content"].array[2] == original["content"].array[1])
  #expect(RichDoc.plain(edited) == "First changed\nInserted\nSecond")
  let removed = try PlainBodyEditor.replacing(original, with: "Second")
  #expect(removed["content"].array == [original["content"].array[1]])
}
@Test func plainEditingRefusesFormattingAndReferencesItWouldFlatten() throws {
  let formatted = try JSONDecoder().decode(JSONValue.self, from: Data(#"{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Bold","marks":[{"type":"bold"}]}]}]}"#.utf8))
  #expect(!PlainBodyEditor.supports(formatted))
  #expect(throws: RichDoc.RichFailure.self) { try PlainBodyEditor.replacing(formatted, with: "Edited") }
  #expect(try PlainBodyEditor.replacing(.null, with: "New description") == TaskInput.plainBody("New description"))
}
