import SwiftUI

// How tasks are looked at, then which of them: Filter is always the right-hand
// one. They stand in the system's bar, where a narrow window gives each only
// its mark. A phone joins View, Group and Sort in one menu.
struct TaskControls: View {
  @Environment(\.form) private var form
  let choices: TaskChoices
  let actions: ScreenActions
  var body: some View {
    if form == .compact {
      menu(Words.Common.ACTS.view, icon: .sort) {
        viewAnswers
        Menu(Words.Tasks.TASKS.grouping) { groupAnswers }
        Menu(Words.Tasks.TASKS.ordering) { sortAnswers }
      }
    } else {
      menu(Words.Common.ACTS.view, icon: choices.values["view"] == "board" ? .board : .list) {
        viewAnswers
      }
      menu(Words.Tasks.TASKS.grouping, icon: .group) { groupAnswers }
      menu(Words.Tasks.TASKS.ordering, icon: .sort) { sortAnswers }
    }
    menu(NativeWords.filter, icon: .filter, count: choices.activeFilters) { filterAnswers }
  }
  private func menu<Answers: View>(
    _ title: String, icon: Icon, count: Int = 0, @ViewBuilder answers: () -> Answers
  ) -> some View {
    Menu(content: answers) {
      HStack(spacing: 6) {
        BarGlyph(icon: icon)
        if form == .roomy { Text(title).roomType(.small) }
        if count > 0 { CountPill(count: count, loud: true) }
      }
    }.menuIndicator(.hidden).accessibilityLabel(title)
      .accessibilityValue(count > 0 ? String(count) : "")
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
