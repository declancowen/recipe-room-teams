import Foundation
import RecipeRoomCore
import SwiftUI

/// Dates travel to the API as calendar days, independent of UTC offsets.
enum TaskFormDay {
  static func string(_ date: Date?, calendar: Calendar = .current) -> String? {
    guard let date else { return nil }
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    guard let year = parts.year, let month = parts.month, let day = parts.day else { return nil }
    return String(format: "%04d-%02d-%02d", year, month, day)
  }
  static func date(_ day: String?, calendar: Calendar = .current) -> Date? {
    guard let day, PlainDay(day) != nil else { return nil }
    let parts = day.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return nil }
    return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: 12))
  }
}

struct TaskValuePicker: View {
  let field: TaskEditField
  @Binding var value: JSONValue
  var lists: [API.ListInProject] = []
  var people: [API.PersonInProject] = []
  var labels: [API.LabelInProject] = []
  var cycles: [API.CycleInProject] = []
  var severalAssignees = false
  var body: some View {
    if field == .due {
      DayPicker(day: TaskFormDay.date(value.string)) { value = TaskFormDay.string($0).map(JSONValue.string) ?? .null }
    } else {
      ChoiceList(choices: choices, selected: selected, many: many,
        none: .init(id: "", title: none, mark: .icon(field.kind?.icon ?? .task))) { ids in
          if arrayValue {
            let existing = value.array.compactMap(\.string).filter(ids.contains)
            value = .array((existing + ids.subtracting(existing).sorted()).map(JSONValue.string))
          } else { value = ids.sorted().first.map(JSONValue.string) ?? .null }
        }
    }
  }
  private var arrayValue: Bool { field == .assignees || field == .labels }
  private var many: Bool { field == .labels || (field == .assignees && severalAssignees) }
  private var selected: Set<String> { Set(arrayValue ? value.array.compactMap(\.string) : value.string.map { [$0] } ?? []) }
  private var none: String {
    switch field {
    case .assignees: NativeWords.nobody
    case .labels: Words.Tasks.TASKS.noLabels
    case .status: Words.Tasks.TASKS.noList
    case .cycle: Words.Common.HEADS.noCycle
    default: NativeWords.noPriority
    }
  }
  private var choices: [FieldChoice] {
    switch field {
    case .status: lists.map { .init(id: $0.id, title: $0.name, mark: .status(.init(name: $0.name, mark: $0.icon, color: $0.color))) }
    case .assignees: people.map { .init(id: $0.actorID, title: $0.name, mark: .face(.init(id: $0.actorID, name: $0.name))) }
    case .labels: labels.map { .init(id: $0.id, title: $0.name, mark: .label(.init(id: $0.id, name: $0.name, color: $0.color))) }
    case .priority: DisplayPriority.allCases.map { .init(id: $0.rawValue, title: $0.title, mark: .priority($0)) }
    case .cycle: cycles.map { .init(id: $0.id, title: $0.name, mark: .icon(.cycle)) }
    default: []
    }
  }
}

private enum CreationPicker: String, Identifiable {
  case project, status, priority, assignees, due, labels, cycle
  var id: String { rawValue }
  var field: TaskEditField? { TaskEditField(rawValue: rawValue) }
}
struct TaskCreationSheet: View {
  let model: TaskCreationModel
  let window: WindowModel
  @LocalState private var picker: CreationPicker?
  @LocalState private var createMore = false
  private var project: API.ProjectInList? { model.projects.first { $0.id == model.projectID } }
  private var projectRow: DisplayRow {
    var row = DisplayRow(id: model.projectID, title: project?.name ?? "", icon: .projects, tint: project?.markTint ?? 0)
    row.mark = Icon.called(project?.markIcon) ?? Hashed.mark(model.projectID)
    return row
  }
  private var title: String { model.parentID == nil ? ScreenID.newTask.title : NativeWords.addStep }
  var body: some View {
    RoomSheet(title: title, confirm: NativeWords.create,
      canConfirm: model.canCreate && (try? TaskInput.title(model.draft.title)) != nil,
      busy: model.draft.sending, detents: [.large], close: { window.writing = nil }, act: submit) {
        NewTaskForm(title: Binding(get: { model.draft.title }, set: { model.draft.title = $0 }),
          createMore: $createMore,
          project: projectRow,
          fields: fields, failure: model.problem ?? model.draft.failure,
          pickProject: { picker = .project }, canPickProject: model.parentID == nil,
          pickField: { kind in if let field = TaskEditField(kind) { picker = CreationPicker(rawValue: field.rawValue) } }) {
            WordsEditor(text: Binding(get: { model.draft.text }, set: { model.draft.text = $0 }), prompt: NativeWords.description, inline: true)
          }.disabled(model.draft.sending)
      }
      .sheet(item: $picker) { selection in
        RoomSheet(title: selection == .project ? Words.Common.HEADS.projects : selection.field?.title ?? "", confirm: NativeWords.done, detents: pickerDetents(selection), close: { picker = nil }, act: { picker = nil }) {
          if selection == .project {
            ChoiceList(choices: model.projects.map { .init(id: $0.id, title: $0.name, mark: .icon(.projects)) }, selected: [model.projectID]) { ids in
              if let id = ids.first { Task { await model.chooseProject(id); picker = nil } }
            }
          } else if let field = selection.field {
            TaskValuePicker(field: field, value: Binding(get: { model.draft.value[field.key] }, set: { model.draft.set(field.key, $0) }), lists: model.lists, people: model.people, labels: model.labels, cycles: model.cycles, severalAssignees: project?.severalAssignees == true)
          }
        }
      }
  }
  private func pickerDetents(_ picker: CreationPicker) -> Set<PresentationDetent> {
    let count: Int = switch picker {
    case .project: model.projects.count
    case .status: model.lists.count
    case .priority: DisplayPriority.allCases.count
    case .assignees: model.people.count
    case .labels: model.labels.count
    case .cycle: model.cycles.count
    case .due: 0
    }
    return [.height(picker == .due ? 490 : min(600, max(210, CGFloat(count + 1) * 48 + 116))), .large]
  }
  private func submit() {
    Task {
      await model.submit()
      guard let id = model.createdID, window.writing?.owner === model else { return }
      await window.load()
      if !createMore { window.writing = nil; window.open(.task, id) }
    }
  }
  private var fields: [TaskField] {
    let value = model.draft.value
    let list = model.lists.first { $0.id == value["list_id"].string }
    let selectedPeople = Set(value["assignee_ids"].array.compactMap(\.string))
    let selectedLabels = Set(value["labels"].array.compactMap(\.string))
    var fields: [TaskField] = [
      .init(.status, status: list.map { .init(name: $0.name, mark: $0.icon, color: $0.color) }),
      .init(.priority, priority: value["priority"].string.flatMap(DisplayPriority.init)),
      .init(.assignee, faces: model.people.filter { selectedPeople.contains($0.actorID) }.map { .init(id: $0.actorID, name: $0.name) }),
      .init(.due, text: value["due_on"].string ?? ""),
      .init(.labels, labels: model.labels.filter { selectedLabels.contains($0.id) }.map { .init(id: $0.id, name: $0.name, color: $0.color) }),
    ]
    if model.parentID == nil { fields.append(.init(.cycle, text: model.cycles.first { $0.id == value["cycle_id"].string }?.name ?? "")) }
    return fields
  }
}
