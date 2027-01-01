import Foundation

/// One task-write boundary. Views never hold a rollback snapshot or send a body.
@MainActor public struct TaskWriter {
  private let client: Client
  private let answers: Answers
  public init(client: Client, answers: Answers) { self.client = client; self.answers = answers }
  @discardableResult public func patch(_ id: String, _ patch: TaskPatch, rights: TaskRights,
                                      tab: String) async throws -> API.TaskChanged {
    guard rights.edit else { throw Self.forbidden }
    let token = try answers.beginTaskChange(id, fields: patch.optimistic)
    do {
      let response = try await client.send(.patch, Path("/api/tasks/\(id)"), patch, as: API.TaskChanged.self, tab: tab)
      var canonical: Data?
      var canonicalFailure: Failure?
      if patch.fields["body"] != nil {
        // TaskChanged is list-shaped. The server can normalize reference labels
        // in a body, so the submitted JSON is not a canonical read response.
        do { canonical = try await client.readRaw(Path("/api/tasks/\(id)"), tab: tab) }
        catch { canonicalFailure = (error as? Failure) ?? .unreachable }
      }
      guard try await answers.acceptTaskChange(token, response: response, canonical: canonical,
        canonicalFailure: canonicalFailure) else { throw Failure.signedOut }
      return response
    } catch {
      answers.refuseTaskChange(token)
      throw error
    }
  }
  public func create(project: String, request: CreateTaskRequest, rights: TaskRights, tab: String) async throws -> API.Created {
    guard rights.create else { throw Self.forbidden }
    // The API does not accept a task-create idempotency key. An ambiguous failure
    // must be reconciled by the caller, never retried automatically.
    return try await client.send(.post, Path("/api/projects/\(project)/tasks"), request, as: API.Created.self, tab: tab)
  }
  public func step(parent: String, request: CreateTaskRequest, rights: TaskRights, tab: String) async throws -> API.StepMade {
    guard rights.create else { throw Self.forbidden }
    return try await client.send(.post, Path("/api/tasks/\(parent)/steps"), request, as: API.StepMade.self, tab: tab)
  }
  public func comment(task: String, request: CommentRequest, rights: TaskRights, tab: String) async throws -> API.Created {
    guard rights.comment else { throw Self.forbidden }
    return try await client.send(.post, Path("/api/tasks/\(task)/comments"), request, as: API.Created.self, tab: tab)
  }
  private static var forbidden: Failure {
    .refused(status: 403, code: "forbidden", message: "You no longer have permission to do this.")
  }
}
