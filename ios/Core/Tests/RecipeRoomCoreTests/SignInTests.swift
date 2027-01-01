import Foundation
import Testing

@testable import RecipeRoomCore
@testable import RecipeRoomUI

@Test func signInSendsTheAddressWithoutTheKeyboardsSpace() async throws {
  let transport = TestTransport { _, _ in
    HTTPResponse(
      data: Data(
        #"{"access_token":"a","actor_id":"p","expires_in":900,"refresh_token":"r","workspace_id":"w"}"#
          .utf8), status: 200)
  }
  let client = Client(
    base: try #require(URL(string: "https://fixture.invalid")),
    context: .init(device: .init(id: "id", key: "key")), session: Session(secrets: MemorySecrets()),
    transport: transport)
  try await client.login(email: " dev@example.com \n", password: " kept as typed ", code: " ")
  let sent = try #require(await transport.requests.first?.httpBody)
  let body = try #require(JSONSerialization.jsonObject(with: sent) as? [String: Any])
  #expect(body["email"] as? String == "dev@example.com")
  #expect(body["password"] as? String == " kept as typed ")
  #expect(body["totp"] == nil)
}
@Test @MainActor func signInSaysWhatWentWrong() {
  func said(_ status: Int, _ code: String, asked: Bool = false) -> String? {
    RoomRuntime.signInMessage(
      Failure.refused(status: status, code: code, message: "the server's"), askedCode: asked)
  }
  #expect(said(401, "unauthorized") == "Incorrect email or password.")
  #expect(said(400, "invalid") == "Incorrect email or password.")
  // The first ask for a code is not a mistake; a wrong code is.
  #expect(said(401, "totp_required") == nil)
  #expect(said(401, "totp_required", asked: true) == "That code didn’t work. Try again.")
  #expect(said(429, "rate_limited") == "the server's")
  #expect(said(403, "email_unverified") == "the server's")
  #expect(
    RoomRuntime.signInMessage(Failure.unreachable, askedCode: false)?.contains("connection")
      == true)
  let keychain = NSError(domain: NSOSStatusErrorDomain, code: -34018)
  #expect(RoomRuntime.signInMessage(keychain, askedCode: false)?.contains("-34018") == true)
}
