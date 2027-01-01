import XCTest

nonisolated final class RecipeRoomWalks: XCTestCase {
  @MainActor func testSignInAndMainPlacesAccessibility() throws {
    let app = XCUIApplication()
    app.launch()
    if app.textFields["Email"].waitForExistence(timeout: 5) {
      app.textFields["Email"].tap()
      app.textFields["Email"].typeText("dev@example.com")
      app.secureTextFields["Password"].tap()
      app.secureTextFields["Password"].typeText("correct-horse-battery-staple")
      app.buttons["Sign in"].tap()
    }
    XCTAssertTrue(app.buttons["Projects"].firstMatch.waitForExistence(timeout: 10))
    for title in ["Tasks", "Projects", "Chat", "Search", "More"] {
      let button = app.buttons[title].firstMatch
      XCTAssertTrue(button.exists, "Missing place: \(title)")
      button.tap()
      try app.performAccessibilityAudit()
    }
  }
}
