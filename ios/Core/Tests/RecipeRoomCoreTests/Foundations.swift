import Foundation
import Testing

@testable import RecipeRoomCore

@Test func fieldKeepsThreeMeanings() throws {
  struct Body: Encodable {
    let title: Field<String>
    enum CodingKeys: String, CodingKey { case title }
    func encode(to encoder: any Encoder) throws {
      var c = encoder.container(keyedBy: CodingKeys.self)
      try c.encode(title, forKey: .title)
    }
  }
  #expect(String(decoding: try JSONEncoder().encode(Body(title: .leave)), as: UTF8.self) == "{}")
  #expect(
    String(decoding: try JSONEncoder().encode(Body(title: .clear)), as: UTF8.self)
      == "{\"title\":null}")
  #expect(
    String(decoding: try JSONEncoder().encode(Body(title: .set("Hello"))), as: UTF8.self)
      == "{\"title\":\"Hello\"}")
}
@Test func generatedEnumsTolerateAddition() throws {
  let known = try JSONDecoder().decode(API.Tool.self, from: Data("\"tasks\"".utf8))
  let unknown = try JSONDecoder().decode(API.Tool.self, from: Data("\"future-tool\"".utf8))
  #expect(known.rawValue == "tasks")
  #expect(unknown == .unknown)
}

@Test func unknownRichAttributesCannotBeSavedNatively() throws {
  for json in [
    #"{"type":"doc","content":[{"type":"paragraph","attrs":{"futureLayout":"columns"},"content":[{"type":"text","text":"Retain me"}]}]}"#,
    #"{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Retain me","marks":[{"type":"bold","attrs":{"futureStyle":"special"}}]}]}]}"#,
  ] {
    let original = Data(json.utf8)
    let doc = try RichDoc(data: original)
    #expect(!doc.mayEditNatively)
    #expect(doc.encodedUnchanged() == original)
    #expect(throws: RichDoc.RichFailure.locked) { try doc.encodingForNativeSave() }
  }
}
