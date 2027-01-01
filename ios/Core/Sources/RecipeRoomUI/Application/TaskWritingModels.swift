import Foundation
import Observation
import RecipeRoomCore

@MainActor struct TaskWriteContext {
  let runtime: RoomRuntime
  let project: String
  let author: String?
  let tab: String
  let scope: Int
  let actor: String
  init(runtime: RoomRuntime, project: String, author: String?, tab: String) throws {
    guard let actor = runtime.me?.actor.id else { throw Failure.signedOut }
    self.runtime = runtime; self.project = project; self.author = author; self.tab = tab
    self.scope = runtime.scopeVersion; self.actor = actor
  }
  var current: Bool { runtime.scopeVersion == scope && runtime.me?.actor.id == actor }
  var rights: TaskRights {
    TaskRights(actions: current ? runtime.allProjects.first(where: { $0.id == project })?.can ?? [] : [], actor: actor, author: author)
  }
  var writer: TaskWriter { TaskWriter(client: runtime.client, answers: runtime.answers) }
  func requireCurrent() throws { if !current { throw Failure.signedOut } }
  static func task(_ id: String, runtime: RoomRuntime, tab: String) async throws -> API.TaskRead {
    let path = RecipeRoomCore.Path("/api/tasks/\(id)")
    await runtime.answers.read(path, as: API.TaskRead.self, tab: tab)
    guard let value = runtime.answers.answer(path, as: API.TaskRead.self).value else {
      if case .refused(let error) = runtime.answers.answer(path, as: API.TaskRead.self).state { throw error }
      throw Failure.unreadable(path: path.value, at: "task")
    }
    return value
  }
  static func input(_ key: Drafts.Key, runtime: RoomRuntime) async throws -> DraftInput {
    guard let drafts = runtime.drafts else {
      throw Failure.refused(status: 507, code: "draft_storage", message: "Drafts couldn’t be kept on this device. Check its free space before writing.")
    }
    return try await drafts.input(key)
  }
  static func json<T: Encodable>(_ value: T) throws -> JSONValue {
    try JSONDecoder().decode(JSONValue.self, from: JSONEncoder().encode(value))
  }
}

@MainActor @Observable public final class TaskCreationModel {
  public let draft: DraftInput
  public let parentID: String?
  public private(set) var createdID: String?
  public private(set) var problem: String?
  private let context: TaskWriteContext
  public var canCreate: Bool { context.rights.create && !draft.sending && !draft.uncertain }
  private init(context: TaskWriteContext, parent: String?, draft: DraftInput) {
    self.context = context; parentID = parent; self.draft = draft
  }
  public static func open(runtime: RoomRuntime, project: String, parent: String? = nil, tab: String) async throws -> TaskCreationModel {
    if let parent {
      let task = try await TaskWriteContext.task(parent, runtime: runtime, tab: tab).task
      guard task.projectID == project, task.parentID == nil else {
        throw Failure.refused(status: 400, code: "nested", message: "A subtask can’t have subtasks.")
      }
    }
    let context = try TaskWriteContext(runtime: runtime, project: project, author: runtime.me?.actor.id, tab: tab)
    let draft = try await TaskWriteContext.input(.init(kind: parent == nil ? "new-task" : "new-step", target: parent ?? project), runtime: runtime)
    return .init(context: context, parent: parent, draft: draft)
  }
  public func submit() async {
    problem = nil
    do {
      try context.requireCurrent()
      _ = try Self.request(draft.value)
      let made: String = try await draft.send(id: UUID().uuidString) { attempt in
        try context.requireCurrent()
        let request = try Self.request(attempt.value)
        if let parentID { return try await context.writer.step(parent: parentID, request: request, rights: context.rights, tab: context.tab).id }
        return try await context.writer.create(project: context.project, request: request, rights: context.rights, tab: context.tab).id
      }
      guard context.current else { return }
      createdID = made
      _ = try? await TaskWriteContext.task(made, runtime: context.runtime, tab: context.tab)
    } catch { problem = (error as? Failure)?.message ?? NativeWords.error }
  }
  private static func request(_ value: JSONValue) throws -> CreateTaskRequest {
    let body = value["body"] == .null ? value["text"].string.map(TaskInput.plainBody) : value["body"]
    return try .init(title: value["title"].string ?? "", body: body,
      list: value["list_id"].string, assignees: value["assignee_ids"].array.compactMap(\.string),
      labels: value["labels"].array.compactMap(\.string), due: value["due_on"].string, priority: value["priority"].string)
  }
}

@MainActor @Observable public final class TaskCommentModel {
  public let draft: DraftInput
  public let taskID: String
  public let parentID: String?
  public private(set) var sentID: String?
  public private(set) var problem: String?
  private let context: TaskWriteContext
  public var canComment: Bool { context.rights.comment && !draft.sending && !draft.uncertain }
  private init(context: TaskWriteContext, task: String, parent: String?, draft: DraftInput) {
    self.context = context; taskID = task; parentID = parent; self.draft = draft
  }
  public static func open(runtime: RoomRuntime, task: String, parent: String? = nil, tab: String) async throws -> TaskCommentModel {
    let full = try await TaskWriteContext.task(task, runtime: runtime, tab: tab)
    let context = try TaskWriteContext(runtime: runtime, project: full.task.projectID, author: full.task.authorID, tab: tab)
    let root = parent.flatMap { id in full.comments?.first(where: { $0.id == id })?.parentID ?? id }
    let draft = try await TaskWriteContext.input(.init(kind: "task-comment", target: task, parent: root), runtime: runtime)
    return .init(context: context, task: task, parent: root, draft: draft)
  }
  public func submit() async {
    problem = nil
    do {
      try context.requireCurrent()
      let id = try await draft.send(id: UUID().uuidString) { attempt in
        try context.requireCurrent()
        let body = attempt.value["body"] == .null ? TaskInput.plainBody(attempt.value["text"].string ?? "") : attempt.value["body"]
        guard !RichDoc.plain(body).trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
          throw Failure.refused(status: 422, code: "empty", message: "Write something before sending.")
        }
        return try await context.writer.comment(task: taskID, request: CommentRequest(body: body, parent: parentID), rights: context.rights, tab: context.tab).id
      }
      guard context.current else { return }
      sentID = id
      _ = try? await TaskWriteContext.task(taskID, runtime: context.runtime, tab: context.tab)
    } catch { problem = (error as? Failure)?.message ?? NativeWords.error }
  }
}
