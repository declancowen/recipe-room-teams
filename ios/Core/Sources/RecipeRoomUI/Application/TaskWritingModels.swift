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
  public var projectID: String { draft.value["project_id"].string ?? context.project }
  public var projects: [API.ProjectInList] {
    context.runtime.projects.filter { TaskRights(actions: $0.can ?? [], actor: context.actor, author: context.actor).create }
  }
  public private(set) var lists = [API.ListInProject]()
  public private(set) var people = [API.PersonInProject]()
  public private(set) var labels = [API.LabelInProject]()
  public private(set) var cycles = [API.CycleInProject]()
  public var canCreate: Bool {
    context.current && TaskRights(actions: projects.first(where: { $0.id == projectID })?.can ?? [], actor: context.actor, author: context.actor).create
      && !draft.sending && !draft.uncertain
  }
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
    let model = TaskCreationModel(context: context, parent: parent, draft: draft)
    await model.loadOptions()
    return model
  }
  /// Why it is not made, if it was tried. An attempt nobody answered is said
  /// after the app is opened again too, since it is what holds Create back.
  public var trouble: String? { draft.uncertain ? DraftInput.unsure : problem ?? draft.failure }
  public func chooseProject(_ id: String) async {
    guard parentID == nil, !draft.sending, projects.contains(where: { $0.id == id }) else { return }
    draft.set("project_id", .string(id))
    for field in ["list_id", "assignee_ids", "labels", "cycle_id"] { draft.set(field, .null) }
    await loadOptions()
  }
  private func loadOptions() async {
    let id = projectID, client = context.runtime.client, tab = context.tab
    async let ls = try? client.read(RecipeRoomCore.Path("/api/projects/\(id)/lists"), as: API.ListsInProject.self, tab: tab)
    async let ps = try? client.read(RecipeRoomCore.Path("/api/projects/\(id)/members"), as: API.ProjectMembers.self, tab: tab)
    async let tags = try? client.read(RecipeRoomCore.Path("/api/projects/\(id)/labels"), as: API.LabelsInProject.self, tab: tab)
    async let cs = try? client.read(RecipeRoomCore.Path("/api/projects/\(id)/cycles"), as: API.CyclesInProject.self, tab: tab)
    let options = await (ls, ps, tags, cs)
    guard context.current, projectID == id else { return }
    lists = options.0?.lists ?? []; people = options.1?.members ?? []
    labels = options.2?.labels ?? []; cycles = options.3?.cycles ?? []
  }
  /// `again` is the person's own word, once they have looked.
  public func submit(again: Bool = false) async {
    if again { draft.forgetAttempt() }
    problem = nil
    createdID = nil
    let selectedProject = projectID
    do {
      try context.requireCurrent()
      _ = try Self.request(draft.value)
      let made: String = try await draft.send(id: UUID().uuidString) { attempt in
        try context.requireCurrent()
        let target = attempt.value["project_id"].string ?? context.project
        let selected = try TaskWriteContext(runtime: context.runtime, project: target, author: context.actor, tab: context.tab)
        let request = try Self.request(attempt.value)
        if let parentID { return try await selected.writer.step(parent: parentID, request: request, rights: selected.rights, tab: selected.tab).id }
        return try await selected.writer.create(project: target, request: request, rights: selected.rights, tab: selected.tab).id
      }
      guard context.current else { return }
      createdID = made
      if draft.value.object.isEmpty { draft.set("project_id", .string(selectedProject)) }
      _ = try? await TaskWriteContext.task(made, runtime: context.runtime, tab: context.tab)
    } catch { problem = (error as? Failure)?.message ?? NativeWords.error }
  }
  private static func request(_ value: JSONValue) throws -> CreateTaskRequest {
    let body = value["body"] == .null ? value["text"].string.map(TaskInput.plainBody) : value["body"]
    return try .init(title: value["title"].string ?? "", body: body,
      list: value["list_id"].string, assignees: value["assignee_ids"].array.compactMap(\.string),
      labels: value["labels"].array.compactMap(\.string), due: value["due_on"].string, priority: value["priority"].string, cycle: value["cycle_id"].string)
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
  public var trouble: String? { draft.uncertain ? DraftInput.unsure : problem ?? draft.failure }
  public static func open(runtime: RoomRuntime, task: String, parent: String? = nil, tab: String) async throws -> TaskCommentModel {
    let full = try await TaskWriteContext.task(task, runtime: runtime, tab: tab)
    let context = try TaskWriteContext(runtime: runtime, project: full.task.projectID, author: full.task.authorID, tab: tab)
    let root = parent.flatMap { id in full.comments?.first(where: { $0.id == id })?.parentID ?? id }
    let draft = try await TaskWriteContext.input(.init(kind: "task-comment", target: task, parent: root), runtime: runtime)
    return .init(context: context, task: task, parent: root, draft: draft)
  }
  /// `again` is the person's own word, once they have looked.
  public func submit(again: Bool = false) async {
    if again { draft.forgetAttempt() }
    problem = nil
    sentID = nil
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
