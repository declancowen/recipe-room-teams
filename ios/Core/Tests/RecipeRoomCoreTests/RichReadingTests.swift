import Foundation
import Testing

@testable import RecipeRoomCore
@testable import RecipeRoomUI

@Test @MainActor func importedTaskDetailsTablesAreReadableNatively() throws {
  let body = try JSONDecoder().decode([String: API.JSONAny].self, from: Data(#"{"type":"doc","content":[{"type":"table","content":[{"type":"tableRow","content":[{"type":"tableHeader","content":[{"type":"paragraph","content":[{"type":"text","text":"Field"}]}]},{"type":"tableHeader","content":[{"type":"paragraph","content":[{"type":"text","text":"Value"}]}]}]},{"type":"tableRow","content":[{"type":"tableCell","content":[{"type":"paragraph","content":[{"type":"text","text":"Status"}]}]},{"type":"tableCell","content":[{"type":"paragraph","content":[{"type":"text","text":"Complete"}]}]}]}]}]}"#.utf8))
  let blocks = RichProjection.blocks(body)
  #expect(blocks.count == 1)
  guard case .table(_, let rows) = blocks.first else {
    Issue.record("A standard task-details table must not require the web")
    return
  }
  #expect(rows.map { $0.map { String($0.characters) } } == [["Field", "Value"], ["Status", "Complete"]])
}

@Test @MainActor func complexTableCellsKeepTheirExplicitFallbackAndQuotesKeepParagraphs() throws {
  let paragraph: JSONValue = .object(["type": .string("paragraph"), "content": .array([
    .object(["type": .string("text"), "text": .string("A paragraph")])
  ])])
  for child in ["attachment", "bulletList"] {
    let table: JSONValue = .object(["type": .string("doc"), "content": .array([
      .object(["type": .string("table"), "content": .array([
        .object(["type": .string("tableRow"), "content": .array([
          .object(["type": .string("tableCell"), "content": .array([
            .object(["type": .string(child), "content": .array([paragraph])])
          ])])
        ])])
      ])])
    ])])
    let body = try JSONDecoder().decode([String: API.JSONAny].self, from: JSONEncoder().encode(table))
    guard case .unknown(_, "table") = RichProjection.blocks(body).first else {
      Issue.record("Complex table content must never disappear silently")
      continue
    }
  }
  let quote: JSONValue = .object(["type": .string("callout"), "content": .array([paragraph, paragraph])])
  #expect(RichDoc.plain(quote) == "A paragraph\nA paragraph")
}
