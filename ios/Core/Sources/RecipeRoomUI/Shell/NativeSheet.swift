import RecipeRoomCore
import SwiftUI

struct NativeSheet: View {
  let window: WindowModel
  let screen: ScreenID
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: Metrics.large) {
        if screen == .workspace {
          ForEach(window.workspaces, id: \.id) { workspace in
            DisplayRowContent(
              row: .init(
                id: workspace.id, title: workspace.name, detail: workspace.slug, icon: .projects,
                badge: workspace.slug == window.workspace ? NativeWords.done : "")
            ) { Task { await window.switchWorkspace(workspace.id) } }.disabled(
              window.runtime.switchingWorkspace)
          }
        } else if screen == .about {
          RecordRows(rows: window.snapshot.rows, actions: .init())
          RoomButton(title: NativeWords.source, icon: .link) {
            window.web = URL(string: "https://github.com/declancowen/recipe-room-teams")
          }
          RoomButton(title: NativeWords.diagnostics, icon: .doc) { window.sheet = .diagnostics }
          RoomButton(title: NativeWords.clearKept, icon: .archive) {
            Task {
              await window.runtime.answers.clearKept()
              await window.runtime.previews.clear()
            }
          }
        } else if screen == .diagnostics {
          ForEach(window.runtime.answers.diagnostics.keys.sorted(), id: \.self) { path in
            Text(path).roomType(.mono)
            Text(window.runtime.answers.diagnostics[path] ?? "").textSelection(.enabled)
          }
        } else if screen == .filters {
          RecordRows(rows: filterRows, actions: .init())
          RoomButton(title: NativeWords.openWeb, icon: .globe, action: window.showWeb)
        }
      }.padding(Metrics.gutter)
    }.background(Tokens.chrome.color)
      .roomWebSheet(
        url: Binding(get: { window.sheet != nil ? window.web : nil }, set: { window.web = $0 }))
  }
  private var filterRows: [DisplayRow] {
    guard case .project(let p) = window.address else { return [] }
    let labels: [(String, String, String)] = [
      ("group", Words.Tasks.TASKS.grouping, "list"), ("sort", Words.Tasks.TASKS.ordering, "manual"),
      ("who", Words.Common.FACTS.assignee, "all"),
    ]
    let groupNames = [
      "list": Words.Tasks.TASKS.status, "who": Words.Common.FACTS.assignee,
      "label": Words.Common.FACTS.labels, "priority": Words.Common.FACTS.priority,
      "due": Words.Tasks.TASKS.dueDate, "cycle": Words.Tasks.TASKS.sortCycle,
    ]
    let sortNames = [
      "manual": Words.Tasks.TASKS.manual, "title": Words.Tasks.TASKS.title,
      "due": Words.Tasks.TASKS.dueDate, "created": Words.Tasks.TASKS.createdOrder,
      "recent": Words.Tasks.TASKS.lastUpdated, "priority": Words.Common.FACTS.priority,
    ]
    return labels.map { key, title, fallback in
      let value = p.query[key] ?? fallback
      let shown =
        key == "group"
        ? groupNames[value] ?? value
        : key == "sort"
          ? sortNames[value] ?? value
          : value == "all"
            ? NativeWords.all
            : value == "mine"
              ? window.runtime.me?.actor.name ?? NativeWords.all
              : value == "none" ? Words.Tasks.TASKS.noAssignee : value
      return .init(id: key, title: title, detail: shown, icon: .filter)
    }
  }

}
