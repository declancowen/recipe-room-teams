import Foundation
import RecipeRoomCore

// Read-side rules belong together: the list, board and side list must narrow
// the same rows. The server remains the authority for access and mutations.
@MainActor enum TaskReading {
  static func apply(
    _ tasks: [API.TaskInProject], lists: [API.ListInProject], people: [API.PersonInWorkspace],
    cycles: [API.CycleInProject], query: [String: String], me: String, key: String = "",
    faces: [String: DisplayFace] = [:], to data: inout ScreenData
  ) {
    let named = Dictionary(lists.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
    func status(_ id: String?) -> DisplayStatus? {
      id.flatMap { named[$0] }.map { .init(name: $0.name, mark: $0.icon, color: $0.color) }
    }
    func shown(_ t: API.TaskInProject, in group: String) -> DisplayRow {
      var row = DisplayRow(
        id: t.id, title: t.title, icon: .statusBacklog, completed: t.completedAt != nil,
        destination: .task, group: group,
        labels: (t.labels ?? []).map { .init(id: $0.id, name: $0.name, color: $0.color) })
      row.handle = key.isEmpty ? String(t.number) : key + "-" + String(t.number)
      row.status = status(t.listID)
      row.priority = t.priority.flatMap(DisplayPriority.init)
      row.due = .day(t.dueOn, done: t.completedAt != nil)
      row.faces = (t.assigneeIDS ?? t.assigneeID.map { [$0] } ?? []).compactMap { faces[$0] }
      return row
    }
    data.tasks.values = query
    data.tasks.people = people.map { .init(id: $0.actorID, title: $0.name, icon: .person) }
    data.tasks.lists = lists.map { .init(id: $0.id, title: $0.name, icon: .statusBacklog) }
    let allLabels = DisplayLabel.readable(
      tasks.flatMap { ($0.labels ?? []).map { .init(id: $0.id, name: $0.name, color: $0.color) } })
    data.tasks.labels = allLabels.map { .init(id: $0.id, title: $0.name, icon: .label) }
    let who = query["who"] ?? "all"
    let labels = Set((query["labels"] ?? "").split(separator: ",").map(String.init))
    let wantedStatus = Set((query["status"] ?? "").split(separator: ",").map(String.init))
    let wantedLists = Set((query["list"] ?? "").split(separator: ",").map(String.init))
    func fits(_ t: API.TaskInProject) -> Bool {
      let ids = t.assigneeIDS ?? t.assigneeID.map { [$0] } ?? []
      let person =
        who == "all"
        || (who == "mine" ? ids.contains(me) : who == "none" ? ids.isEmpty : ids.contains(who))
      return person && (labels.isEmpty || (t.labels ?? []).contains { labels.contains($0.id) })
        && (wantedStatus.isEmpty || wantedStatus.contains(t.listID ?? ""))
        && (wantedLists.isEmpty || wantedLists.contains(t.listID ?? ""))
    }
    let children = Dictionary(
      grouping: tasks.filter { $0.parentID != nil }, by: { $0.parentID ?? "" })
    let parents = tasks.filter {
      $0.parentID == nil && (fits($0) || (children[$0.id] ?? []).contains(where: fits))
    }
    let group = query["group"] ?? "list"
    let components = Calendar.current.dateComponents([.year, .month, .day], from: Date())
    let today = String(
      format: "%04d-%02d-%02d", components.year ?? 0, components.month ?? 0, components.day ?? 0)
    let listNames = Dictionary(
      lists.map { ($0.id, $0.name) }, uniquingKeysWith: { first, _ in first })
    let personNames = Dictionary(
      people.map { ($0.actorID, $0.name) }, uniquingKeysWith: { first, _ in first })
    let cycleNames = Dictionary(
      cycles.map { ($0.id, $0.name) }, uniquingKeysWith: { first, _ in first })
    func bands(_ t: API.TaskInProject) -> [(String, String)] {
      switch group {
      case "none": return [("all", "")]
      case "who":
        return [
          (
            t.assigneeID ?? "none",
            t.assigneeID.flatMap { personNames[$0] } ?? Words.Tasks.TASKS.noAssignee
          )
        ]
      case "label":
        return t.labels?.isEmpty == false
          ? (t.labels ?? []).map { ($0.id, $0.name) } : [("none", Words.Tasks.TASKS.noLabels)]
      case "priority":
        return [
          (
            t.priority ?? "none",
            t.priority.map { DisplayPriority(rawValue: $0)?.title ?? $0 } ?? Words.Tasks.TASKS.noPriority
          )
        ]
      case "cycle":
        return [
          (t.cycleID ?? "none", t.cycleID.flatMap { cycleNames[$0] } ?? Words.Common.HEADS.noCycle)
        ]
      case "due":
        guard let day = t.dueOn else { return [("none", Words.Tasks.TASKS.noDueDate)] }
        return day <= today
          ? [("0", Words.Tasks.TASKS.dueByToday)] : [("1", Words.Tasks.TASKS.dueLater)]
      default:
        return [
          (t.listID ?? "none", t.listID.flatMap { listNames[$0] } ?? Words.Tasks.TASKS.noList)
        ]
      }
    }
    func order(_ t: API.TaskInProject) -> String {
      switch query["sort"] {
      case "title": return t.title.lowercased()
      case "due": return t.dueOn ?? "9999"
      case "start": return t.startsOn ?? t.dueOn ?? "9999"
      case "recent": return t.updatedAt ?? ""
      case "created": return t.createdAt ?? ""
      case "priority":
        return String(["urgent", "high", "medium", "low"].firstIndex(of: t.priority ?? "") ?? 9)
      case "status":
        return String(format: "%08d", lists.firstIndex(where: { $0.id == t.listID }) ?? 999999)
      case "cycle":
        return String(format: "%08d", cycles.firstIndex(where: { $0.id == t.cycleID }) ?? 999999)
      default: return t.sortKey ?? ""
      }
    }
    var ordered = parents.sorted { left, right in
      if query["sort"] == "votes", left.votes != right.votes {
        return (left.votes ?? 0) > (right.votes ?? 0)
      }
      let a = order(left)
      let b = order(right)
      let descending = ["created", "recent"].contains(query["sort"] ?? "")
      if a == b { return left.id.utf8.lexicographicallyPrecedes(right.id.utf8) }
      return descending ? a > b : a < b
    }
    if query["dir"] == "desc" { ordered.reverse() }
    let mark: Icon =
      switch group {
      case "who": .person
      case "label": .label
      case "priority": .priority
      case "cycle": .cycle
      case "due": .calendar
      default: .statusBacklog
      }
    var rows = [DisplayRow]()
    var groups = [DisplayRow]()
    var seen = Set<String>()
    for task in ordered {
      for (id, title) in bands(task) {
        if seen.insert(id).inserted {
          var head = DisplayRow(id: id, title: title, icon: mark)
          if group == "list" { head.status = status(id) }
          groups.append(head)
        }
        let steps = children[task.id] ?? []
        var row = shown(task, in: id)
        if !steps.isEmpty {
          row.progress = .init(
            done: steps.filter { $0.completedAt != nil }.count, total: steps.count)
        }
        rows.append(row)
        for child in steps.filter({ fits($0) || fits(task) }).sorted(by: {
          ($0.sortKey ?? "") < ($1.sortKey ?? "")
        }) {
          var step = shown(child, in: id)
          step.isStep = true
          rows.append(step)
        }
      }
    }
    // Most pressing first, as the web has them, and whoever has none last.
    let orderIDs =
      switch group {
      case "cycle": cycles.map(\.id)
      case "who": people.map(\.actorID)
      case "priority": DisplayPriority.allCases.map(\.rawValue)
      case "due": ["0", "1"]
      default: lists.map(\.id)
      }
    if ["list", "who", "cycle", "priority", "due"].contains(group) {
      groups.sort {
        (orderIDs.firstIndex(of: $0.id) ?? Int.max) < (orderIDs.firstIndex(of: $1.id) ?? Int.max)
      }
    }
    data.rows = rows
    data.groups = groups
  }
}
