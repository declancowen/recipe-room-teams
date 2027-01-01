import Foundation

// The same answer quotas apply to memory and protected disk storage.
enum CachePolicy {
  static func group(_ path: Path) -> String {
    if path.value.hasPrefix("/api/tasks/") { return "task" }
    if path.value.hasPrefix("/api/conversations/") { return "room" }
    if path.value.contains("events?") { return "week" }
    if [
      "/health", "/api/me", "/api/projects", "/api/people", "/api/conversations", "/api/inbox",
      "/api/workspaces",
    ].contains(path.value) || path.value.hasPrefix("/api/my/tasks") {
      return "list"
    }
    return "other"
  }
  static func limit(_ group: String) -> Int { group == "task" ? 40 : 20 }
}
