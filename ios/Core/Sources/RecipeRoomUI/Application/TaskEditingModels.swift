import Foundation
import Observation
import RecipeRoomCore

public enum TaskEditField: String, Sendable {
  case title, assignees, labels, due, priority, status, cycle
  var key: String {
    switch self {
    case .title: "title"
    case .assignees: "assignee_ids"
    case .labels: "labels"
    case .due: "due_on"
    case .priority: "priority"
    case .status: "list_id"
    case .cycle: "cycle_id"
    }
  }
}
@MainActor @Observable public final class TaskFieldModel {
  public let draft: DraftInput
  public let field: TaskEditField
  public let taskID: String
  public private(set) var saved = false
  public private(set) var problem: String?
  public private(set) var lists = [API.ListInProject]()
  public private(set) var people = [API.PersonInProject]()
  public private(set) var labels = [API.LabelInProject]()
  public private(set) var cycles = [API.CycleInProject]()
  private let context: TaskWriteContext
  /// What was saved, while its sheet closes over it.
  private var sent = JSONValue.null
  public var canEdit: Bool { context.rights.edit && !draft.sending }
  public var severalAssignees: Bool { context.runtime.allProjects.first { $0.id == context.project }?.severalAssignees == true }
  public var value: JSONValue {
    get { draft.value.object["value"] ?? sent }
    // A field says its words again as it closes. Those are not a new draft.
    set { if newValue != value { draft.set("value", newValue) } }
  }
  private init(context: TaskWriteContext, field: TaskEditField, task: String, draft: DraftInput) {
    self.context = context; self.field = field; taskID = task; self.draft = draft
  }
  public static func open(runtime: RoomRuntime, task: String, field: TaskEditField, tab: String) async throws -> TaskFieldModel {
    let full = try await TaskWriteContext.task(task, runtime: runtime, tab: tab)
    let context = try TaskWriteContext(runtime: runtime, project: full.task.projectID, author: full.task.authorID, tab: tab)
    let draft = try await TaskWriteContext.input(.init(kind: "task-field-" + field.rawValue, target: task), runtime: runtime)
    let model = TaskFieldModel(context: context, field: field, task: task, draft: draft)
    // A title somebody began is kept. An answer that was only looked at, or a
    // choice that was closed without saving, is read again: kept, it stood for
    // what the task says, and Save put back what others had since changed.
    let begun = field == .title && draft.value.object["base"] != nil && draft.value["value"] != draft.value["base"]
    if !begun, !draft.uncertain, !draft.sending {
      let row = try TaskWriteContext.json(full)["task"]
      let now: JSONValue = field == .labels ? .array(row["labels"].array.compactMap { $0["id"].string.map(JSONValue.string) }) : row[field.key]
      draft.set("base", now)
      draft.set("value", now)
    }
    switch field {
    case .status:
      let result = try await runtime.client.read(RecipeRoomCore.Path("/api/projects/\(context.project)/lists"), as: API.ListsInProject.self, tab: tab)
      model.lists = result.lists
    case .assignees:
      let result = try await runtime.client.read(RecipeRoomCore.Path("/api/projects/\(context.project)/members"), as: API.ProjectMembers.self, tab: tab)
      model.people = result.members
    case .labels:
      let result = try await runtime.client.read(RecipeRoomCore.Path("/api/projects/\(context.project)/labels"), as: API.LabelsInProject.self, tab: tab)
      model.labels = result.labels
    case .cycle:
      let result = try await runtime.client.read(RecipeRoomCore.Path("/api/projects/\(context.project)/cycles"), as: API.CyclesInProject.self, tab: tab)
      model.cycles = result.cycles
    default: break
    }
    try context.requireCurrent()
    return model
  }
  public func submit() async {
    problem = nil
    // Saying an answer twice is saying it once, so after a lost connection it
    // is what is chosen now that goes, and not what was chosen then.
    draft.forgetAttempt()
    sent = value
    do {
      try context.requireCurrent()
      _ = try patch(value)
      let _: Bool = try await draft.send(id: UUID().uuidString) { attempt in
        try context.requireCurrent()
        try await context.writer.patch(taskID, patch(attempt.value["value"]), rights: context.rights, tab: context.tab)
        return true
      }
      if context.current { saved = draft.value.object.isEmpty }
    } catch { problem = (error as? Failure)?.message ?? NativeWords.error }
  }
  private func patch(_ value: JSONValue) throws -> TaskPatch {
    switch field {
    case .title: return try .title(value.string ?? "")
    case .assignees:
      let ids = value.array.compactMap(\.string)
      return .assign(ids, firstName: people.first(where: { $0.actorID == ids.first })?.name)
    case .labels:
      let chosen: [API.LabelOnTask] = try value.array.compactMap(\.string).map { id in
        guard let label = labels.first(where: { $0.id == id }) else {
          throw Failure.refused(status: 422, code: "label_missing", message: "That label is no longer available. Choose again.")
        }
        return .init(color: label.color, id: label.id, name: label.name)
      }
      return .labels(chosen)
    case .due:
      if let day = value.string, PlainDay(day) == nil { throw Failure.refused(status: 422, code: "date", message: "Choose a valid date.") }
      return .due(value.string)
    case .priority: return .priority(value.string)
    case .status: return .move(list: value.string, after: nil)
    case .cycle: return .cycle(value.string)
    }
  }
}

@MainActor @Observable public final class TaskBodyModel {
  public let draft: DraftInput
  public let taskID: String
  public private(set) var saved = false
  public private(set) var stale = false
  public private(set) var problem: String?
  public private(set) var serverBody: JSONValue
  public private(set) var serverUpdatedAt: String?
  private let context: TaskWriteContext
  private var sent = JSONValue.null
  public var locked: Bool {
    (try? RichDoc(value: draft.value["base_body"]).mayEditNatively) != true
      || (try? RichDoc(value: serverBody).mayEditNatively) != true
  }
  public var canEdit: Bool { context.rights.edit && !locked && !draft.sending }
  public var canUsePlainEditor: Bool { PlainBodyEditor.supports(draft.value["base_body"]) && PlainBodyEditor.supports(serverBody) && PlainBodyEditor.supports(body) }
  public var plainText: String {
    get { draft.value["plain_text"].string ?? RichDoc.plain(body) }
    set {
      guard newValue != plainText else { return }
      draft.set("plain_text", .string(newValue))
      if let changed = try? PlainBodyEditor.replacing(draft.value["base_body"], with: newValue) { body = changed }
    }
  }
  public var body: JSONValue {
    get { draft.value.object["body"] ?? sent }
    set { draft.set("body", newValue) }
  }
  private init(context: TaskWriteContext, task: String, draft: DraftInput, serverBody: JSONValue, stamp: String?) {
    self.context = context; taskID = task; self.draft = draft
    self.serverBody = serverBody; serverUpdatedAt = stamp
  }
  public static func open(runtime: RoomRuntime, task: String, tab: String) async throws -> TaskBodyModel {
    let full = try await TaskWriteContext.task(task, runtime: runtime, tab: tab)
    let context = try TaskWriteContext(runtime: runtime, project: full.task.projectID, author: full.task.authorID, tab: tab)
    let draft = try await TaskWriteContext.input(.init(kind: "task-body", target: task), runtime: runtime)
    let body = try TaskWriteContext.json(full)["task"]["body"]
    // Opened and closed without a word written: there is nothing to keep, and
    // an old version under new words is a conflict nobody had.
    let base = draft.value["base_body"]
    let begun = draft.value.object["base_body"] != nil
      && (draft.value["body"] != base || draft.value["plain_text"].string.map { $0 != RichDoc.plain(base) } == true)
    if !begun, !draft.uncertain, !draft.sending {
      draft.set("base_body", body)
      draft.set("base_updated_at", full.task.updatedAt.map(JSONValue.string) ?? .null)
      draft.set("body", body)
      if draft.value.object["plain_text"] != nil { draft.set("plain_text", .null) }
    }
    return .init(context: context, task: task, draft: draft, serverBody: body, stamp: full.task.updatedAt)
  }
  /// Explicit conflict resolution; never silently adopts a newer base version.
  public func rebaseKeepingMine() throws {
    guard try RichDoc(value: serverBody).mayEditNatively, let stamp = serverUpdatedAt else { throw RichDoc.RichFailure.locked }
    // The plain surface must also understand the new base before rebasing.
    if draft.value.object["plain_text"] != nil {
      body = try PlainBodyEditor.replacing(serverBody, with: plainText)
    }
    draft.set("base_body", serverBody)
    draft.set("base_updated_at", .string(stamp))
    stale = false
  }
  public func useServerVersion() throws {
    draft.set("previous_local_body", body)
    try rebaseKeepingMine()
    body = serverBody
    draft.set("plain_text", .string(RichDoc.plain(serverBody)))
  }
  public func submit() async {
    problem = nil
    do {
      try context.requireCurrent()
      guard !locked else { throw RichDoc.RichFailure.locked }
      _ = try patch(draft.value)
      sent = body
      let wasUncertain = draft.uncertain
      let _: Bool = try await draft.send(id: UUID().uuidString, retrySameAttempt: true) { attempt in
        try context.requireCurrent()
        if wasUncertain {
          let current = try await TaskWriteContext.task(taskID, runtime: context.runtime, tab: context.tab)
          if try TaskWriteContext.json(current)["task"]["body"] == attempt.value["body"] { return true }
        }
        try await context.writer.patch(taskID, patch(attempt.value), rights: context.rights, tab: context.tab)
        return true
      }
      if context.current { saved = draft.value.object.isEmpty }
    } catch {
      problem = error is RichDoc.RichFailure ? "This body needs the web editor. Your draft is still here." : (error as? Failure)?.message ?? NativeWords.error
      if case Failure.refused(_, let code, _) = error, code == "stale" {
        stale = true
        if let current = try? await TaskWriteContext.task(taskID, runtime: context.runtime, tab: context.tab) {
          serverBody = (try? TaskWriteContext.json(current)["task"]["body"]) ?? serverBody
          serverUpdatedAt = current.task.updatedAt
        }
      }
    }
  }
  private func patch(_ value: JSONValue) throws -> TaskPatch {
    try .body(original: RichDoc(value: value["base_body"]), replacement: value["body"], updatedAt: value["base_updated_at"].string ?? "")
  }
}
