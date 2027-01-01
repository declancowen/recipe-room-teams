import Foundation

public struct ProjectPlace: Codable, Hashable, Sendable {
  public var workspace: String
  public var slug: String
  public var tool: String?
  public var object: String?
  public var query: [String: String]
  public init(
    workspace: String, slug: String, tool: String? = nil, object: String? = nil,
    query: [String: String] = [:]
  ) {
    self.workspace = workspace
    self.slug = slug
    self.tool = tool
    self.object = object
    self.query = query
  }
}
public struct ChatPlace: Codable, Hashable, Sendable {
  public var workspace: String
  public var room: String?
  public var message: String?
  public var thread: String?
  public var task: String?
  public var shared: String?
  public init(
    workspace: String, room: String? = nil, message: String? = nil, thread: String? = nil,
    task: String? = nil, shared: String? = nil
  ) {
    self.workspace = workspace
    self.room = room
    self.message = message
    self.thread = thread
    self.task = task
    self.shared = shared
  }
}
public enum Address: Codable, Hashable, Sendable {
  case my(workspace: String, tab: String?, calendar: Bool)
  case projects(workspace: String)
  case project(ProjectPlace)
  case chat(ChatPlace)
  case search(workspace: String, query: String?)
  case inbox(workspace: String)
  case more(workspace: String)
  case settings(workspace: String, section: String?)
  case people(workspace: String, person: String?)
  case reports(workspace: String, query: [String: String])
  case web(URL)
  private static let screens: Set<String> = [
    "search", "notifications", "reports", "members", "settings", "account", "more", "instance",
    "admin", "projects", "chat", "signin", "signup", "forgot", "reset", "setup", "invite", "join",
    "new", "unconfirmed", "b", "d", "feedback", "connect",
  ]
  public init?(url: URL, server: URL) {
    guard url.scheme == server.scheme, url.host == server.host, url.port == server.port else {
      self = .web(url)
      return
    }
    let parts = url.path.split(separator: "/").map(String.init)
    let workspace = parts.first.flatMap { Self.screens.contains($0) ? nil : $0 } ?? ""
    let segments = workspace.isEmpty ? parts : Array(parts.dropFirst())
    let q = Dictionary(
      (URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []).map {
        ($0.name, $0.value ?? "")
      }, uniquingKeysWith: { _, new in new })
    let first = segments.first ?? ""
    let second = segments.count > 1 ? segments[1] : nil
    switch first {
    case "": self = .my(workspace: workspace, tab: q["tab"], calendar: q["view"] == "calendar")
    case "projects": self = .projects(workspace: workspace)
    case "search": self = .search(workspace: workspace, query: q["q"])
    case "notifications": self = .inbox(workspace: workspace)
    case "more": self = .more(workspace: workspace)
    case "settings": self = .settings(workspace: workspace, section: second)
    case "account": self = .settings(workspace: workspace, section: "security")
    case "members": self = .people(workspace: workspace, person: second)
    case "reports": self = .reports(workspace: workspace, query: q)
    case "chat":
      let room = second.flatMap { UUID(uuidString: $0) == nil ? nil : $0 }
      let rest = segments.dropFirst(2).filter { UUID(uuidString: $0) != nil }
      self = .chat(
        .init(
          workspace: workspace, room: room, message: rest.last,
          thread: rest.count > 1 ? rest.first : nil, task: q["task"],
          shared: segments.contains("shared") ? q["kind"] ?? "media" : nil))
    case "instance", "admin", "signin", "signup", "invite", "reset", "forgot", "setup", "join",
      "unconfirmed", "b", "d", "feedback", "connect", "new":
      self = .web(url)
    default:
      let object = segments.count > 2 ? segments.dropFirst(2).joined(separator: "/") : nil
      self = .project(
        .init(workspace: workspace, slug: first, tool: second, object: object, query: q))
    }
  }
  public var workspace: String {
    switch self {
    case .my(let w, _, _), .projects(let w), .search(let w, _), .inbox(let w), .more(let w),
      .settings(let w, _), .people(let w, _), .reports(let w, _):
      w
    case .project(let p): p.workspace
    case .chat(let c): c.workspace
    case .web: ""
    }
  }
  public var path: String {
    let prefix = workspace.isEmpty ? "" : "/\(workspace)"
    func query(_ values: [String: String], order: [String] = []) -> String {
      guard !values.isEmpty else { return "" }
      var c = URLComponents()
      let keys =
        order.filter { values[$0] != nil } + values.keys.filter { !order.contains($0) }.sorted()
      c.queryItems = keys.map { URLQueryItem(name: $0, value: values[$0]) }
      return c.percentEncodedQuery.map { "?" + $0.replacingOccurrences(of: "+", with: "%2B") } ?? ""
    }
    switch self {
    case .my(_, let tab, let calendar):
      var q = [String: String]()
      if let tab, tab != "assigned" { q["tab"] = tab }
      if calendar { q["view"] = "calendar" }
      return
        (q.isEmpty
        ? (prefix.isEmpty ? "/" : prefix) : prefix + "/" + query(q, order: ["tab", "view"]))
    case .projects: return prefix + "/projects"
    case .search(_, let q): return prefix + "/search" + (q.map { query(["q": $0]) } ?? "")
    case .inbox: return prefix + "/notifications"
    case .more: return prefix + "/more"
    case .settings(_, let s): return prefix + "/settings" + (s.map { "/" + $0 } ?? "")
    case .people(_, let p): return prefix + "/members" + (p.map { "/" + $0 } ?? "")
    case .reports(_, let q): return prefix + "/reports" + query(q)
    case .chat(let c):
      var path = prefix + "/chat" + (c.room.map { "/" + $0 } ?? "")
      if let shared = c.shared {
        path += "/shared"
        return path + query(["kind": shared])
      }
      if let thread = c.thread { path += "/" + thread }
      if let message = c.message { path += "/" + message }
      return path + (c.task.map { query(["task": $0]) } ?? "")
    case .project(let p):
      let path = prefix + "/" + [p.slug, p.tool, p.object].compactMap { $0 }.joined(separator: "/")
      var q = p.query
      if p.tool == "tasks" {
        for (key, value) in [
          ("view", "list"), ("group", "list"), ("sort", "manual"), ("dir", "asc"), ("who", "all"),
        ] where q[key] == value { q[key] = nil }
      } else if p.tool == "files" {
        q = q.filter { $0.key == "type" }
        if p.object != nil && !(p.object?.hasPrefix("folder/") ?? false) { q = [:] }
      } else if p.tool != "calendar" && p.tool != "messages" {
        q = [:]
      }
      return path
        + query(
          q, order: ["view", "group", "sort", "dir", "who", "labels", "status", "list", "task"])
    case .web(let url): return url.absoluteString
    }
  }
  public func url(server: URL) -> URL? {
    if case .web(let url) = self { return url }
    return URL(string: path, relativeTo: server)?.absoluteURL
  }
}
