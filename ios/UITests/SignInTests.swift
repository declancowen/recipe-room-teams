import XCTest

// Against the local server (`ios/scripts/local-server.mjs`) and its seeded
// person, on a fresh install.
nonisolated final class SignInTests: XCTestCase {
  @MainActor private func keep(_ app: XCUIApplication, _ name: String) {
    let picture = XCTAttachment(screenshot: app.screenshot())
    picture.name = name
    picture.lifetime = .keepAlways
    add(picture)
  }
  /// A wrong password says so; then the right one signs in, with the space the
  /// keyboard adds after an address it suggests.
  @MainActor func testWrongPasswordThenSignsInDespiteTheKeyboardsSpace() {
    let app = XCUIApplication()
    app.launch()
    let email = app.textFields["Email"]
    let password = app.secureTextFields["Password"]
    XCTAssertTrue(email.waitForExistence(timeout: 20))
    keep(app, "empty")
    email.tap()
    email.typeText("dev@example.com ")
    password.tap()
    password.typeText("not-the-password")
    keep(app, "typing")
    app.buttons["Sign in"].tap()
    XCTAssertTrue(app.staticTexts["Incorrect email or password."].waitForExistence(timeout: 15))
    keep(app, "wrong")
    password.tap()
    password.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 20))
    password.typeText("correct-horse-battery-staple\n")
    let signedIn = app.buttons["Projects"].firstMatch.waitForExistence(timeout: 20)
    keep(app, "signed-in")
    XCTAssertTrue(signedIn)
  }
}
