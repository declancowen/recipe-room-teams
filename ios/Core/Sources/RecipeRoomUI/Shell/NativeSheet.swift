import RecipeRoomCore
import SwiftUI

struct NativeSheet: View {
  let window: WindowModel
  let screen: ScreenID
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: Metrics.gutter) {
        switch screen {
        case .workspace:
          Panel {
            ForEach(window.workspaces, id: \.id) { workspace in
              let here = workspace.slug == window.workspace
              Button {
                Task { await window.switchWorkspace(workspace.id) }
              } label: {
                HStack(spacing: Metrics.medium) {
                  Avatar(face: .init(id: workspace.id, name: workspace.name), size: Metrics.tile)
                  Text(workspace.name).roomType(.row).fontWeight(here ? .semibold : .regular)
                    .multilineTextAlignment(.leading)
                  Spacer(minLength: 0)
                  if here { Glyph(.check, size: 16, color: Tokens.ink.color) }
                }.padding(.horizontal, Metrics.medium).frame(minHeight: 52)
                  .contentShape(Rectangle())
              }.buttonStyle(RowPress()).disabled(window.runtime.switchingWorkspace)
                .accessibilityAddTraits(here ? .isSelected : [])
              if workspace.id != window.workspaces.last?.id {
                Rule(inset: Metrics.medium * 2 + Metrics.tile)
              }
            }
          }
        case .about:
          RecordRows(rows: window.snapshot.rows, actions: .init())
          RecordRows(rows: about, actions: .init(open: { _, id in press(id) }))
        case .diagnostics:
          if window.runtime.answers.diagnostics.isEmpty {
            Text(NativeWords.empty).foregroundStyle(Tokens.ink3.color)
          }
          ForEach(window.runtime.answers.diagnostics.keys.sorted(), id: \.self) { path in
            VStack(alignment: .leading, spacing: 2) {
              Text(path).roomType(.mono).foregroundStyle(Tokens.ink3.color)
              Text(window.runtime.answers.diagnostics[path] ?? "").roomType(.small)
            }.textSelection(.enabled)
          }
        case .filters:
          RecordRows(rows: filterRows, actions: .init())
          RoomButton(title: NativeWords.openWeb, icon: .globe, action: window.showWeb)
        default: EmptyView()
        }
      }.padding(Metrics.gutter).frame(maxWidth: Tokens.measure, alignment: .leading)
        .frame(maxWidth: .infinity).sheetPart()
    }.background(Tokens.surface.color)
      .roomWebSheet(
        url: Binding(get: { window.sheet != nil ? window.web : nil }, set: { window.web = $0 }))
  }
  private var about: [DisplayRow] {
    [
      .init(id: "source", title: NativeWords.source, icon: .code, destination: .about),
      .init(id: "diagnostics", title: NativeWords.diagnostics, icon: .doc, destination: .about),
      .init(id: "clear", title: NativeWords.clearKept, icon: .trash, destination: .about),
    ]
  }
  private func press(_ id: String?) {
    switch id {
    case "source": window.web = URL(string: "https://github.com/declancowen/recipe-room-teams")
    case "diagnostics": window.sheet = .diagnostics
    default:
      Task {
        await window.runtime.answers.clearKept()
        await window.runtime.previews.clear()
      }
    }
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
