import Foundation
import Observation
import RecipeRoomCore

@MainActor @Observable public final class RoomRuntime {
  public let client: Client
  public let session: Session
  public let answers: Answers
  public let live: LiveHub
  public let server: URL
  public let previews: FilePreviews
  public private(set) var drafts: DraftCenter?
  public private(set) var scopeVersion = 0
  public private(set) var signedIn = false
  public private(set) var nowhere = false
  public private(set) var failure: Failure?
  private var ticker: Task<Void, Never>?
  private var activeWindows = Set<String>()
  public private(set) var needsCode = false
  public private(set) var signInMessage: String?
  public var signingIn = false
  public private(set) var switchingWorkspace = false
  public private(set) var signingOut = false
  private let secrets: any Secrets
  private let cacheRoot: URL
  private let draftRoot: URL
  public init(
    server: URL, context: RequestContext, secrets: any Secrets, cacheRoot: URL,
    transport: any HTTPTransport = URLTransport(), draftRoot: URL? = nil
  ) {
    self.server = server
    self.secrets = secrets
    self.cacheRoot = cacheRoot
    self.draftRoot = draftRoot ?? cacheRoot.appendingPathComponent("drafts")
    session = Session(secrets: secrets)
    client = Client(base: server, context: context, session: session, transport: transport)
    previews = FilePreviews(root: cacheRoot.appendingPathComponent("previews"), client: client)
    answers = Answers(client: client)
    live = LiveHub(client: client)
  }
  public static func make(server: URL, service: String, cacheRoot: URL, installRoot: URL)
    async throws -> RoomRuntime
  {
    let secrets = KeychainSecrets(service: service)
    let marker = installRoot.appendingPathComponent("install.marker")
    if !FileManager.default.fileExists(atPath: marker.path) {
      try await secrets.write(nil, for: "session")
      try await secrets.write(nil, for: "device")
      try FileManager.default.createDirectory(at: installRoot, withIntermediateDirectories: true)
      try Data().write(to: marker, options: .atomic)
    }
    let device = try await DeviceIdentity.load(from: secrets)
    let runtime = RoomRuntime(
      server: server, context: .init(device: device), secrets: secrets, cacheRoot: cacheRoot,
      draftRoot: installRoot.appendingPathComponent("drafts"))
    try await runtime.session.restore()
    await runtime.acceptSession()
    return runtime
  }
  public var me: API.Me? { answers.answer("/api/me", as: API.Me.self).value }
  public var projects: [API.ProjectInList] {
    answers.answer("/api/projects", as: API.ProjectPage.self).value?.projects ?? []
  }
  public var archivedProjects: [API.ProjectInList] {
    answers.answer("/api/projects?archived=true", as: API.ProjectPage.self).value?.projects ?? []
  }
  public var allProjects: [API.ProjectInList] { projects + archivedProjects }
  public var rooms: [API.ConversationInList] {
    answers.answer("/api/conversations", as: API.ConversationList.self).value?.conversations ?? []
  }
  public var unreadMessages: Int {
    rooms.reduce(0) { sum, room in
      let (next, overflow) = sum.addingReportingOverflow(room.unread?.integer ?? 0)
      return overflow ? Int.max : next
    }
  }
  public func signIn(email: String, password: String, code: String, tab: String) async {
    guard !signingIn else { return }
    signingIn = true
    signInMessage = nil
    defer { signingIn = false }
    do {
      try await client.login(email: email, password: password, code: code, tab: tab)
      failure = nil
      needsCode = false
      await acceptSession()
      await loadShell()
    } catch {
      signInMessage = Self.signInMessage(error, askedCode: needsCode)
      if case Failure.refused(_, "totp_required", _) = error { needsCode = true }
    }
  }
  /// What to say when signing in fails, in the web's words (`signIn.tsx`).
  static func signInMessage(_ error: any Error, askedCode: Bool) -> String? {
    switch error as? Failure {
    case .refused(_, "totp_required", _): askedCode ? Words.App.APP.codeDidNotWork : nil
    case .refused(_, "unauthorized", _), .refused(_, "invalid", _): Words.App.APP.wrongPassword
    case .unreachable: NativeWords.signInUnreachable
    case .some(let failure): failure.message
    // The phone refused to keep the session: its own number is the only clue.
    case nil: "\(NativeWords.signInNotKept) (\((error as NSError).code))"
    }
  }
  public func enter(_ workspace: String, tab: String) async throws {
    guard !switchingWorkspace else {
      throw Failure.refused(status: 409, code: "switching", message: NativeWords.openingWorkspace)
    }
    switchingWorkspace = true
    defer {
      switchingWorkspace = false
      scopeVersion += 1
    }
    await live.close()
    await previews.clear()
    try await client.enter(workspace: workspace, tab: tab)
    await acceptSession()
    await loadShell()
  }
  private func acceptSession() async {
    try? await drafts?.close()
    drafts = nil
    guard let value = await session.current() else {
      signedIn = false
      nowhere = false
      return
    }
    scopeVersion += 1
    signedIn = true
    nowhere = value.value.workspaceID == nil
    do {
      drafts = DraftCenter(store: try Drafts(root: draftRoot, actor: value.value.actorID,
        workspace: value.value.workspaceID ?? "nowhere"))
    } catch { failure = .refused(status: 507, code: "draft_storage", message: "Drafts couldn’t be kept on this device. Check its free space before writing.") }
    let kept = try? KeptAnswers(
      root: cacheRoot.appendingPathComponent("answers"), actor: value.value.actorID,
      workspace: value.value.workspaceID ?? "nowhere")
    answers.reset(kept: kept)
  }
  public func loadShell(tab: String? = nil) async {
    guard signedIn else { return }
    if nowhere {
      await answers.read("/api/workspaces", as: API.WorkspaceList.self, tab: tab)
      return
    }
    async let me: Void = answers.read("/api/me", as: API.Me.self, tab: tab)
    async let projects: Void = answers.read("/api/projects", as: API.ProjectPage.self, tab: tab)
    async let archived: Void = answers.read(
      "/api/projects?archived=true", as: API.ProjectPage.self, tab: tab)
    async let people: Void = answers.read("/api/people", as: API.PeopleList.self, tab: tab)
    async let rooms: Void = answers.read(
      "/api/conversations", as: API.ConversationList.self, tab: tab)
    async let inbox: Void = answers.read("/api/inbox", as: API.Inbox.self, tab: tab)
    async let workspaces: Void = answers.read(
      "/api/workspaces", as: API.WorkspaceList.self, tab: tab)
    _ = await (me, projects, archived, people, rooms, inbox, workspaces)
    await handle(answers.answer("/api/me", as: API.Me.self).state)
  }
  public func setActive(window: String, active: Bool) async {
    if active { activeWindows.insert(window) } else { activeWindows.remove(window) }
    await live.setActive(!activeWindows.isEmpty)
    if activeWindows.isEmpty {
      ticker?.cancel()
      ticker = nil
    } else if ticker == nil {
      ticker = Task { [weak self] in
        var ticks = 0
        while !Task.isCancelled {
          do { try await Task.sleep(for: .seconds(60)) } catch { return }
          guard let self, self.signedIn else { continue }
          do { try await self.client.renewWhenDue(tab: self.activeWindows.sorted().first) } catch {
            await self.handle(.refused((error as? Failure) ?? .unreachable))
          }
          ticks += 1
          if ticks % 3 == 0 {
            await self.answers.read(
              "/api/conversations", as: API.ConversationList.self,
              tab: self.activeWindows.sorted().first)
            await self.answers.read(
              "/api/inbox", as: API.Inbox.self, tab: self.activeWindows.sorted().first)
          }
        }
      }
    }

  }
  public func signOut() async {
    guard !signingOut else { return }
    signingOut = true
    defer { signingOut = false }
    await live.close()
    await previews.clear()
    await client.logout(tab: activeWindows.sorted().first)
    try? await drafts?.close(clearActor: true)
    drafts = nil
    await answers.closeScope()
    try? FileManager.default.removeItem(at: cacheRoot.appendingPathComponent("answers"))
    URLCache.shared.removeAllCachedResponses()
    signedIn = false
    nowhere = false
  }
  public func handle(_ state: AnswerState) async {
    guard case .refused(let error) = state else { return }
    if error == .signedOut {
      await signOut()
      failure = error
    } else if case .removed = error {
      await signOut()
      failure = error
    } else if error == .appTooOld || error == .serverTooOld {
      failure = error
    }
  }
}
