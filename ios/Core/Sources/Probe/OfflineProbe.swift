import Foundation
import RecipeRoomCore

private struct OfflineTransport: HTTPTransport {
  func send(_ request: URLRequest) async throws -> HTTPResponse { throw Failure.unreachable }
}
struct KeptProbeScope: Codable {
  let actor: String
  let workspace: String
  let project: String
  let task: String
}
@MainActor enum OfflineProbe {
  static func warm(client: Client, scope: KeptProbeScope, root: URL) async throws {
    let kept = try KeptAnswers(
      root: root.appendingPathComponent("answers"), actor: scope.actor, workspace: scope.workspace)
    let answers = Answers(client: client, kept: kept)
    await answers.read("/api/projects", as: API.ProjectPage.self)
    await answers.read(Path("/api/projects/\(scope.project)/tasks"), as: API.TaskPage.self)
    await answers.read(Path("/api/tasks/\(scope.task)"), as: API.TaskRead.self)
    try JSONEncoder().encode(scope).write(
      to: root.appendingPathComponent("scope.json"), options: .atomic)
    await answers.closeScope()
  }
  static func reopen(root: URL) async throws {
    let scope = try JSONDecoder().decode(
      KeptProbeScope.self, from: Data(contentsOf: root.appendingPathComponent("scope.json")))
    let session = Session(secrets: MemorySecrets())
    // Placeholder credentials never leave this process: the deliberately
    // unreachable transport proves disk reading without keeping real tokens.
    try await session.replace(
      .init(
        accessToken: "offline", actorID: scope.actor, expiresIn: 900, refreshToken: "offline",
        workspaceID: scope.workspace, nowhere: nil))
    guard let base = URL(string: "http://127.0.0.1:8821") else { throw Failure.invalidAddress }
    let client = Client(
      base: base, context: .init(device: .init(id: "offline", key: "offline")), session: session,
      transport: OfflineTransport())
    let kept = try KeptAnswers(
      root: root.appendingPathComponent("answers"), actor: scope.actor, workspace: scope.workspace)
    let answers = Answers(client: client, kept: kept)
    await answers.read("/api/projects", as: API.ProjectPage.self)
    await answers.read(Path("/api/projects/\(scope.project)/tasks"), as: API.TaskPage.self)
    await answers.read(Path("/api/tasks/\(scope.task)"), as: API.TaskRead.self)
    guard answers.offline,
      answers.answer("/api/projects", as: API.ProjectPage.self).value?.projects.isEmpty == false,
      answers.answer(Path("/api/projects/\(scope.project)/tasks"), as: API.TaskPage.self).value?
        .tasks.isEmpty == false,
      answers.answer(Path("/api/tasks/\(scope.task)"), as: API.TaskRead.self).value?.task.id
        == scope.task
    else {
      throw Probe.ProbeFailure.failed("Offline process did not restore all three kept answers")
    }
    Probe.say(
      "New offline process restored projects, task list and task from protected disk; offline state is set. This is a store proof, not an iOS relaunch proof."
    )
    await answers.closeScope()
  }
}
