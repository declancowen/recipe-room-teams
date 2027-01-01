import Foundation
import Testing

@testable import RecipeRoomCore

@Test func webAddressParity() throws {
  struct Fixture: Decodable {
    let input: String
    let canonical: String
  }
  let file = try #require(
    Bundle.module.url(forResource: "addresses", withExtension: "json", subdirectory: "Fixtures"))
  let fixtures = try JSONDecoder().decode([Fixture].self, from: Data(contentsOf: file))
  let server = try #require(URL(string: "https://fixture.invalid"))
  for fixture in fixtures {
    let url = try #require(URL(string: fixture.input, relativeTo: server)?.absoluteURL)
    let address = try #require(Address(url: url, server: server))
    #expect(address.path == fixture.canonical, "\(fixture.input) produced \(address.path)")
  }
}
@Test func conversationTaskAddressSurvivesReload() throws {
  let server = try #require(URL(string: "https://fixture.invalid"))
  let url = try #require(
    URL(
      string:
        "https://fixture.invalid/studio/chat/11111111-1111-4111-8111-111111111111?task=22222222-2222-4222-8222-222222222222"
    ))
  let address = try #require(Address(url: url, server: server))
  #expect(address.url(server: server) == url)
}
@Test func externalAddressesNeverBecomeAPIPaths() throws {
  let server = try #require(URL(string: "https://fixture.invalid"))
  let context = RequestContext(device: .init(id: "test", key: "test"))
  #expect(throws: Failure.self) {
    try context.request(
      base: server, path: Path("//elsewhere.invalid/api/me"), method: .get, access: "credential")
  }
  let external = try #require(URL(string: "https://elsewhere.invalid/invite/code"))
  #expect(Address(url: external, server: server) == .web(external))
}
@Test func requestHeadersAndVersionFailures() throws {
  let base = try #require(URL(string: "https://fixture.invalid"))
  let context = RequestContext(device: .init(id: "device", key: "secret-key"), tab: "window")
  let read = try context.request(base: base, path: "/api/me", method: .get, access: "access")
  #expect(read.value(forHTTPHeaderField: "x-device-key") == nil)
  #expect(read.value(forHTTPHeaderField: "x-api-version") == "1")
  #expect(read.value(forHTTPHeaderField: "x-tab") == "window")
  #expect(read.value(forHTTPHeaderField: "authorization") == "Bearer access")
  let login = try context.request(base: base, path: "/auth/login", method: .post, signIn: true)
  #expect(login.value(forHTTPHeaderField: "x-device-key") == "secret-key")
  #expect(
    Failure.response(status: 426, data: Data(#"{"error":{"code":"api_too_old"}}"#.utf8))
      == .appTooOld)
  #expect(
    Failure.response(status: 400, data: Data(#"{"error":{"code":"api_too_new"}}"#.utf8))
      == .serverTooOld)
}
@Test func daysNeverMoveThroughTimeZones() {
  #expect(PlainDay("2028-02-29")?.description == "2028-02-29")
  #expect(PlainDay("2027-02-29") == nil)
  #expect(PlainDay("2027-01-01T00:00:00Z") == nil)
  #expect(Moments.parse("2027-01-01T00:00:00.000Z") == Moments.parse("2027-01-01T02:00:00+02:00"))
}
@Test func richReaderPreservesUnknownBytesAndLocksEditing() throws {
  let bytes = Data(
    #"{"type":"doc","content":[{"type":"futureTable","attrs":{"custom":[1,true,null]},"content":[]}],"futureMetadata":{"source":"kept"}}"#
      .utf8)
  let doc = try RichDoc(data: bytes)
  #expect(doc.encodedUnchanged() == bytes)
  #expect(!doc.mayEditNatively)
  #expect(throws: RichDoc.RichFailure.self) { try doc.encodingForNativeSave() }
}
@Test func shortNativeDocumentRoundTripsAndUnknownMarksLock() throws {
  let bytes = Data(
    #"{"type":"doc","content":[{"type":"paragraph","attrs":{"blockId":"a"},"content":[{"type":"text","text":"Hello","marks":[{"type":"bold"}]}]}]}"#
      .utf8)
  let doc = try RichDoc(data: bytes)
  #expect(doc.mayEditNatively)
  #expect(try doc.encodingForNativeSave() == bytes)
  let unknown = try RichDoc(
    data: Data(
      #"{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Hi","marks":[{"type":"futureMark"}]}]}]}"#
        .utf8))
  #expect(!unknown.mayEditNatively)
  #expect(!RichDoc.safeLink("javascript:alert(1)"))
  #expect(!RichDoc.safeLink("https://good.invalid@evil.invalid/"))
}

@Test func publicAccountAddressesStayInTheWeb() throws {
  let server = try #require(URL(string: "https://fixture.invalid"))
  for path in ["/signin", "/forgot", "/reset/opaque", "/setup", "/invite/opaque"] {
    let url = try #require(URL(string: path, relativeTo: server)?.absoluteURL)
    guard case .web(let target) = Address(url: url, server: server) else {
      Issue.record("A public account address became a workspace")
      continue
    }
    #expect(target == url)
  }
}
