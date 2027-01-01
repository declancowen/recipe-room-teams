import Foundation
import RecipeRoomCore
import SwiftUI

@MainActor final class WritingPresentation: Identifiable {
  enum Kind {
    case create(TaskCreationModel)
    case field(TaskFieldModel)
    case body(TaskBodyModel)
    case comment(TaskCommentModel)
  }
  let id = UUID()
  let kind: Kind
  init(_ kind: Kind) { self.kind = kind }
  var owner: AnyObject {
    switch kind {
    case .create(let model): model
    case .field(let model): model
    case .body(let model): model
    case .comment(let model): model
    }
  }
}

extension TaskEditField {
  init?(_ kind: TaskField.Kind) {
    switch kind {
    case .status: self = .status
    case .priority: self = .priority
    case .assignee: self = .assignees
    case .due: self = .due
    case .labels: self = .labels
    case .cycle: self = .cycle
    default: return nil
    }
  }
  var kind: TaskField.Kind? {
    switch self {
    case .title: nil
    case .status: .status
    case .priority: .priority
    case .assignees: .assignee
    case .due: .due
    case .labels: .labels
    case .cycle: .cycle
    }
  }
  var title: String { kind?.title ?? NativeWords.title }
}

@MainActor extension WindowModel {
  var currentTask: API.TaskInDetail? {
    objectID.flatMap { runtime.answers.answer(RecipeRoomCore.Path("/api/tasks/\($0)"), as: API.TaskRead.self).value?.task }
  }
  func taskRights(project: String, author: String?) -> TaskRights {
    .init(actions: runtime.allProjects.first { $0.id == project }?.can ?? [], actor: runtime.me?.actor.id ?? "", author: author)
  }
  func taskMayEdit(_ id: String) -> Bool {
    if let task = runtime.answers.answer(RecipeRoomCore.Path("/api/tasks/\(id)"), as: API.TaskRead.self).value?.task {
      return taskRights(project: task.projectID, author: task.authorID).edit
    }
    if let projectID, let task = runtime.answers.answer(RecipeRoomCore.Path("/api/projects/\(projectID)/tasks"), as: API.TaskPage.self).value?.tasks.first(where: { $0.id == id }) {
      return taskRights(project: projectID, author: task.authorID).edit
    }
    if let path = requestedPath, let mine = runtime.answers.answer(path, as: API.MyTaskList.self).value?.tasks.first(where: { $0.id == id }) {
      // The list omits authorship. Own-only permission is resolved after opening.
      return taskRights(project: mine.projectID, author: nil).edit
    }
    return false
  }
  func write(_ load: @escaping @MainActor () async throws -> WritingPresentation.Kind) {
    writingGeneration += 1
    let generation = writingGeneration, scope = runtime.scopeVersion
    Task {
      do {
        let kind = try await load()
        guard generation == writingGeneration, scope == runtime.scopeVersion else { return }
        sheet = nil; web = nil; writing = WritingPresentation(kind)
      } catch { if scope == runtime.scopeVersion { notice = (error as? Failure)?.message ?? NativeWords.error } }
    }
  }
  func createTask(parent: String? = nil) {
    guard let project = currentTask?.projectID ?? projectID ?? runtime.projects.first(where: { taskRights(project: $0.id, author: runtime.me?.actor.id).create })?.id else { return }
    write { .create(try await TaskCreationModel.open(runtime: self.runtime, project: project, parent: parent, tab: self.tabID)) }
  }
  func editTask(_ id: String, field: TaskEditField) {
    write { .field(try await TaskFieldModel.open(runtime: self.runtime, task: id, field: field, tab: self.tabID)) }
  }
  func editBody(_ id: String) {
    write {
      let model = try await TaskBodyModel.open(runtime: self.runtime, task: id, tab: self.tabID)
      guard !model.locked, model.canUsePlainEditor else { throw RichDoc.RichFailure.locked }
      return .body(model)
    }
  }
  func replyToTask(_ parent: String) {
    guard let task = objectID else { return }
    write { .comment(try await TaskCommentModel.open(runtime: self.runtime, task: task, parent: parent, tab: self.tabID)) }
  }
  func finishTask(_ id: String) async {
    let scope = runtime.scopeVersion
    do {
      let task = try await TaskWriteContext.task(id, runtime: runtime, tab: tabID).task
      guard scope == runtime.scopeVersion else { return }
      guard taskRights(project: task.projectID, author: task.authorID).edit else { throw Failure.refused(status: 403, code: "forbidden", message: NativeWords.readOnly) }
      try await runtime.answers.complete(taskID: id, completed: task.completedAt == nil, tab: tabID)
      guard scope == runtime.scopeVersion else { return }
      await runtime.answers.read(RecipeRoomCore.Path("/api/projects/\(task.projectID)/tasks"), as: API.TaskPage.self, tab: tabID)
      _ = try? await TaskWriteContext.task(id, runtime: runtime, tab: tabID)
      if let parent = task.parentID { _ = try? await TaskWriteContext.task(parent, runtime: runtime, tab: tabID) }
      await load()
    } catch { if scope == runtime.scopeVersion { notice = (error as? Failure)?.message ?? NativeWords.error } }
  }
  func moveTask(_ move: BoardMove) async {
    guard let projectID, taskMayEdit(move.task), !boardMoves.contains(where: { $0.task == move.task }) else { return }
    let scope = runtime.scopeVersion
    let author = runtime.answers.answer(RecipeRoomCore.Path("/api/projects/\(projectID)/tasks"), as: API.TaskPage.self).value?.tasks.first(where: { $0.id == move.task })?.authorID
    boardMoves.append(move)
    defer { boardMoves.removeAll { $0.task == move.task } }
    do {
      try await TaskWriter(client: runtime.client, answers: runtime.answers).patch(move.task, move.request, rights: taskRights(project: projectID, author: author), tab: tabID)
      if scope == runtime.scopeVersion { await load() }
    } catch { if scope == runtime.scopeVersion { notice = (error as? Failure)?.message ?? NativeWords.error } }
  }
  func taskActions(_ source: ScreenActions, pane: ScreenID) -> ScreenActions {
    var actions = source
    let isTask = [.task, .taskOver].contains(pane)
    let isList = [.myTasks, .taskList, .board].contains(pane)
    guard isTask || isList else { return actions }
    actions.offers = [.complete, .status, .assignee, .due, .priority, .labels]
    if isTask, let task = currentTask, taskRights(project: task.projectID, author: task.authorID).comment {
      actions.offers.insert(.reply)
      actions.composer = AnyView(TaskCommentComposer(window: self, task: task.id))
      actions.writesOnWeb = false
    }
    actions.canOffer = { action, id in
      if action == .reply {
        guard let task = self.currentTask else { return false }
        return self.taskRights(project: task.projectID, author: task.authorID).comment
      }
      return self.taskMayEdit(id)
    }
    actions.row = { action, id in
      switch action {
      case .complete: Task { await self.finishTask(id) }
      case .status: self.editTask(id, field: .status)
      case .assignee: self.editTask(id, field: .assignees)
      case .due: self.editTask(id, field: .due)
      case .priority: self.editTask(id, field: .priority)
      case .labels: self.editTask(id, field: .labels)
      case .reply: self.replyToTask(id)
      default: break
      }
    }
    if pane == .board, case .project(let place) = address, (place.query["group"] ?? "list") == "list",
      (place.query["sort"] ?? "manual") == "manual", (place.query["dir"] ?? "asc") == "asc",
      let projectID, let page = runtime.answers.answer(RecipeRoomCore.Path("/api/projects/\(projectID)/tasks"), as: API.TaskPage.self).value,
      page.tasks.allSatisfy({ taskMayEdit($0.id) && $0.parentID == nil }) {
      actions.boardRows = page.tasks.map { .init(id: $0.id, list: $0.listID, key: $0.sortKey ?? "") }
      actions.moveTask = { move in Task { await self.moveTask(move) } }
    }
    if isTask, let task = currentTask {
      actions.complete = { Task { await self.finishTask(task.id) } }
      if taskMayEdit(task.id) {
        actions.canField = { TaskEditField($0) != nil }
        actions.field = { if let field = TaskEditField($0) { self.editTask(task.id, field: field) } }
        let plain = (try? TaskWriteContext.json(task)["body"]).map(PlainBodyEditor.supports) == true
        actions.canEditWords = { $0 || plain }
        actions.editWords = { title in if title { self.editTask(task.id, field: .title) } else { self.editBody(task.id) } }
      } else {
        actions.canField = { _ in false }
        actions.canEditWords = { _ in false }
      }
      if task.parentID == nil, taskRights(project: task.projectID, author: task.authorID).create {
        actions.createStep = { self.createTask(parent: task.id) }
      }
    }
    return actions
  }
}

struct WritingSheet: View {
  let presentation: WritingPresentation
  let window: WindowModel
  var body: some View {
    switch presentation.kind {
    case .create(let model): TaskCreationSheet(model: model, window: window)
    case .field(let model): TaskFieldSheet(model: model, window: window)
    case .body(let model): TaskBodySheet(model: model, window: window)
    case .comment(let model):
      RoomSheet(title: NativeWords.leaveReply, close: { window.writing = nil }) {
        TaskCommentInput(model: model, close: { window.writing = nil }, openWeb: { window.writing = nil; window.showWeb() })
          .padding(Metrics.gutter)
      }
    }
  }
}

struct TaskFieldSheet: View {
  let model: TaskFieldModel
  let window: WindowModel
  private var detents: Set<PresentationDetent> {
    if model.field == .title { return [.large] }
    let count = max(model.lists.count, model.people.count, model.labels.count, model.cycles.count,
      model.field == .priority ? DisplayPriority.allCases.count : 0)
    return [.height(model.field == .due ? 490 : min(600, max(210, CGFloat(count + 1) * 48 + 116))), .large]
  }
  var body: some View {
    RoomSheet(title: model.field.title, confirm: NativeWords.save, canConfirm: model.canEdit, busy: model.draft.sending, detents: detents, close: { window.writing = nil }, act: {
      Task { await model.submit(); if model.saved, window.writing?.owner === model { window.writing = nil; await window.load() } }
    }) {
      VStack(alignment: .leading, spacing: Metrics.small) {
        if let problem = model.problem ?? model.draft.failure { FailureLine(text: problem).padding(.horizontal, Metrics.gutter) }
        if model.field == .title {
          WordsEditor(text: Binding(get: { model.value.string ?? "" }, set: { model.value = .string($0) }), prompt: NativeWords.taskTitle, isTitle: true)
        } else {
          TaskValuePicker(field: model.field, value: Binding(get: { model.value }, set: { model.value = $0 }), lists: model.lists, people: model.people, labels: model.labels, cycles: model.cycles, severalAssignees: model.severalAssignees)
        }
      }.disabled(model.draft.sending)
    }
  }
}

struct TaskBodySheet: View {
  let model: TaskBodyModel
  let window: WindowModel
  var body: some View {
    RoomSheet(title: NativeWords.description, confirm: NativeWords.save, canConfirm: model.canEdit && model.canUsePlainEditor && !model.stale, busy: model.draft.sending, close: { window.writing = nil }, act: {
      Task { await model.submit(); if model.saved, window.writing?.owner === model { window.writing = nil; await window.load() } }
    }) {
      VStack(alignment: .leading, spacing: Metrics.small) {
      WordsEditor(text: Binding(get: { model.plainText }, set: { model.plainText = $0 }), prompt: NativeWords.description,
        failure: model.problem ?? model.draft.failure, theirs: model.stale ? RichDoc.plain(model.serverBody) : nil,
        takeTheirs: { try? model.useServerVersion() }, keepMine: { try? model.rebaseKeepingMine() })
        .disabled(model.draft.sending || !model.canUsePlainEditor)
      if !model.canUsePlainEditor {
        QuietButton(title: NativeWords.openWeb, icon: .globe) { window.writing = nil; window.showWeb() }
          .padding(.horizontal, Metrics.gutter)
      }
      }
    }
  }
}

struct TaskCommentComposer: View {
  let window: WindowModel
  let task: String
  @LocalState private var model: TaskCommentModel?
  @LocalState private var failure: String?
  var body: some View {
    Group {
      if let model { TaskCommentInput(model: model, openWeb: window.showWeb) }
      else if let failure { FailureLine(text: failure) }
      else { ProgressView(NativeWords.loading) }
    }.task(id: task + "#" + String(window.runtime.scopeVersion)) {
      model = nil; failure = nil
      do { model = try await TaskCommentModel.open(runtime: window.runtime, task: task, tab: window.tabID) }
      catch { failure = (error as? Failure)?.message ?? NativeWords.error }
    }
  }
}
struct TaskCommentInput: View {
  let model: TaskCommentModel
  var close: (() -> Void)?
  let openWeb: () -> Void
  private var state: ComposerState {
    var state = ComposerState(placeholder: model.parentID == nil ? NativeWords.addComment : NativeWords.leaveReply)
    state.tools = []
    state.canSend = model.canComment && !model.draft.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    state.phase = model.draft.sending ? .sending : .ready
    return state
  }
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.small) {
      PlainComposer(text: Binding(get: { model.draft.text }, set: { model.draft.text = $0 }), state: state,
        calls: .init(send: { Task { await model.submit(); if model.sentID != nil { close?() } } }, openWeb: openWeb))
      if let problem = model.problem ?? model.draft.failure { FailureLine(text: problem) }
      if model.draft.uncertain { QuietButton(title: NativeWords.openWeb, icon: .globe, action: openWeb) }
    }
  }
}
