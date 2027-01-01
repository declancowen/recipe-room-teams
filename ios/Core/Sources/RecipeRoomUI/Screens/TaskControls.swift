import SwiftUI

// View is presentation; Filter is membership. They share one compact menu,
// while wider windows keep each question visible in the same order as the web.
struct TaskControls: View {
  @Environment(\.form) private var form
  let choices: TaskChoices
  let canCreate: Bool
  let actions: ScreenActions
  private var view: String { choices.values["view"] ?? "list" }
  var body: some View {
    HStack(spacing: Metrics.small) {
      if form == .compact {
        Menu {
          viewAnswers
          groupAnswers
          sortAnswers
          filterAnswers
        } label: {
          face(Words.Common.ACTS.view, icon: .filter, count: choices.activeFilters)
        }
      } else {
        Menu {
          viewAnswers
        } label: {
          face(Words.Common.ACTS.view, icon: .board)
        }
        Menu {
          groupAnswers
        } label: {
          face(Words.Tasks.TASKS.grouping, icon: .statusBacklog)
        }
        Menu {
          sortAnswers
        } label: {
          face(Words.Tasks.TASKS.ordering, icon: .priority)
        }
        Menu {
          filterAnswers
        } label: {
          face(NativeWords.filter, icon: .filter, count: choices.activeFilters)
        }
      }
      Spacer(minLength: 0)
      if canCreate {
        IconButton(icon: .plus, label: ScreenID.newTask.title) { actions.open(.newTask, nil) }
      }
    }.menuStyle(.borderlessButton).buttonStyle(.plain)
  }
  private func face(_ title: String, icon: Icon, count: Int = 0) -> some View {
    HStack(spacing: Metrics.small) {
      Glyph(icon)
      if form != .regular { Text(title).roomType(.small) }
      if count > 0 { Text(String(count)).roomType(.caption) }
    }.padding(.horizontal, Metrics.small).frame(minHeight: Metrics.touch)
      .background(Tokens.control.color).clipShape(RoundedRectangle(cornerRadius: Tokens.rRow))
      .accessibilityLabel(title + (count > 0 ? " · " + String(count) : ""))
  }
  private var viewAnswers: some View {
    Section(Words.Common.ACTS.view) {
      option(Words.Common.ACTS.list, key: "view", value: "list", fallback: "list")
      option(ScreenID.board.title, key: "view", value: "board", fallback: "list")
      Button(Words.Common.MORE.reset) { actions.taskControl("resetView", nil) }
    }
  }
  private var groupAnswers: some View {
    Section(Words.Tasks.TASKS.grouping) {
      option(Words.Tasks.TASKS.status, key: "group", value: "list", fallback: "list")
      option(Words.Common.FACTS.assignee, key: "group", value: "who", fallback: "list")
      option(Words.Common.FACTS.labels, key: "group", value: "label", fallback: "list")
      option(Words.Common.FACTS.priority, key: "group", value: "priority", fallback: "list")
      option(Words.Tasks.TASKS.dueDate, key: "group", value: "due", fallback: "list")
      option(Words.Common.HEADS.cycles, key: "group", value: "cycle", fallback: "list")
      option(Words.Common.HEADS.none, key: "group", value: "none", fallback: "list")
    }
  }
  private var sortAnswers: some View {
    Section(Words.Tasks.TASKS.ordering) {
      option(Words.Tasks.TASKS.manual, key: "sort", value: "manual", fallback: "manual")
      option(Words.Tasks.TASKS.title, key: "sort", value: "title", fallback: "manual")
      option(Words.Tasks.TASKS.dueDate, key: "sort", value: "due", fallback: "manual")
      option(Words.Tasks.TASKS.createdOrder, key: "sort", value: "created", fallback: "manual")
      option(Words.Tasks.TASKS.lastUpdated, key: "sort", value: "recent", fallback: "manual")
      option(Words.Common.FACTS.priority, key: "sort", value: "priority", fallback: "manual")
      option(Words.Tasks.TASKS.firstToLast, key: "dir", value: "asc", fallback: "asc")
      option(Words.Tasks.TASKS.lastToFirst, key: "dir", value: "desc", fallback: "asc")
    }
  }
  private var filterAnswers: some View {
    Section(NativeWords.filter) {
      Menu(Words.Docs.DOCS.whose) {
        option(Words.Tasks.TASKS.everyone, key: "who", value: "all", fallback: "all")
        option(Words.Tasks.TASKS.mine, key: "who", value: "mine", fallback: "all")
        option(Words.Tasks.TASKS.noOne, key: "who", value: "none", fallback: "all")
        ForEach(choices.people) { row in
          option(row.title, key: "who", value: row.id, fallback: "all")
        }
      }
      Menu(Words.Tasks.TASKS.status) {
        ForEach(choices.lists) { row in multiple(row, key: "status") }
      }
      Menu(Words.Common.HEADS.lists) {
        ForEach(choices.lists) { row in multiple(row, key: "list") }
      }
      Menu(Words.Common.FACTS.labels) {
        ForEach(choices.labels) { row in multiple(row, key: "labels") }
      }
      Button(Words.Common.MORE.clear) { actions.taskControl("clearFilters", nil) }
        .disabled(choices.activeFilters == 0)
    }
  }
  private func option(_ title: String, key: String, value: String, fallback: String) -> some View {
    Button {
      actions.taskControl(key, value)
    } label: {
      if (choices.values[key] ?? fallback) == value {
        Label(title, systemImage: Icon.check.symbol)
      } else {
        Text(title)
      }
    }
  }
  private func multiple(_ row: DisplayRow, key: String) -> some View {
    let selected = Set((choices.values[key] ?? "").split(separator: ",").map(String.init))
    return Button {
      var next = selected
      if !next.insert(row.id).inserted { next.remove(row.id) }
      actions.taskControl(key, next.isEmpty ? nil : next.sorted().joined(separator: ","))
    } label: {
      if selected.contains(row.id) {
        Label(row.title, systemImage: Icon.check.symbol)
      } else {
        Text(row.title)
      }
    }
  }
}
