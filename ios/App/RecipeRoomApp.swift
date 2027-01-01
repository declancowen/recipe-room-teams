import Observation
import RecipeRoomCore
import RecipeRoomUI
import SwiftUI

@main struct RecipeRoomApp: App {
  @LocalState private var model = AppModel()
  var body: some Scene {
    WindowGroup {
      Group {
        if let runtime = model.runtime {
          RoomRoot(runtime: runtime)
        } else if let message = model.message {
          Text(message).padding().foregroundStyle(Tokens.ink.color)
        } else {
          ScreenContent(screen: .arrival, data: ScreenData()).ignoresSafeArea()
        }
      }.task { await model.start() }
    }
  }
}
@MainActor @Observable final class AppModel {
  var runtime: RoomRuntime?
  var message: String?
  private var starting = false
  func start() async {
    guard runtime == nil, !starting else { return }
    starting = true
    defer { starting = false }
    guard let value = Bundle.main.object(forInfoDictionaryKey: "RecipeRoomServerURL") as? String,
      let server = URL(string: value), ["http", "https"].contains(server.scheme ?? ""),
      server.host != nil
    else {
      message = "Set RecipeRoomServerURL in the build configuration before running this app."
      return
    }
    do {
      let folder = try FileManager.default.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true
      ).appendingPathComponent("RecipeRoom", isDirectory: true)
      let cache = try FileManager.default.url(
        for: .cachesDirectory, in: .userDomainMask, appropriateFor: nil, create: true
      ).appendingPathComponent("RecipeRoom", isDirectory: true)
      runtime = try await RoomRuntime.make(
        server: server, service: Bundle.main.bundleIdentifier ?? "RecipeRoom", cacheRoot: cache,
        installRoot: folder)
    } catch { message = (error as? Failure)?.message ?? "Recipe Room couldn’t start. Try again." }
  }
}
