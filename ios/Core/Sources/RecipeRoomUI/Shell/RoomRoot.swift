import RecipeRoomCore
import SwiftUI

private enum SidebarPlace: Hashable {
  case tab(MainTab)
  case project(String)
  case room(String)
}
public struct RoomRoot: View {
  @SceneStorage("room.address") private var restoredPath = ""
  @LocalState private var window: WindowModel
  @Environment(\.scenePhase) private var scenePhase
  @LocalState private var refresh: Task<Void, Never>?
  @LocalState private var width: CGFloat = 0
  @Environment(\.verticalSizeClass) private var vertical
  public init(runtime: RoomRuntime) {
    // Before the first page is drawn: registered later, it came up in Apple’s font.
    Type.registerFonts()
    _window = LocalState(initialValue: WindowModel(runtime: runtime))
  }
  private var connected: some View {
    GeometryReader { geometry in
      let form = Form.at(width: geometry.size.width)
      Group {
        if window.runtime.signingOut {
          ProgressView(NativeWords.loading)
        } else if window.runtime.failure == .appTooOld || window.runtime.failure == .serverTooOld {
          EmptyContent(
            title: window.runtime.failure == .serverTooOld
              ? NativeWords.serverUpdate : NativeWords.update, bodyText: NativeWords.updateBody,
            icon: .warning)
        } else if !window.runtime.signedIn {
          SignInContent(
            actions: .init(future: {
              window.web = URL(string: "/forgot", relativeTo: window.runtime.server)?.absoluteURL
            }), error: window.runtime.signInMessage ?? window.runtime.failure?.message,
            asksCode: window.runtime.needsCode, busy: window.runtime.signingIn
          ) { email, password, code in
            Task {
              await window.runtime.signIn(
                email: email, password: password, code: code, tab: window.tabID)
            }
          }
        } else if window.runtime.nowhere {
          ScreenContent(
            screen: .nowhere, data: SampleData.data(for: .nowhere),
            actions: .init(future: window.showWeb))
        } else {
          VStack(spacing: 0) {
            tabs(form: form)
          }
        }
      }.environment(\.form, form).foregroundStyle(Tokens.ink.color).background(Tokens.chrome.color)
        .roomType()
    }
    .environment(\.roomShowsOfflineBand, false)
    .tint(Tokens.accent.color)
    .task {
      let restoring = restoredPath
      Type.registerFonts()
      RoomLooks.apply()
      await window.runtime.loadShell(tab: window.tabID)
      if window.runtime.signedIn,
        let url = URL(string: restoring, relativeTo: window.runtime.server), !restoring.isEmpty
      {
        await window.follow(url.absoluteURL)
      }
      await window.runtime.setActive(window: window.tabID, active: true)
      await window.load()
    }
    .task(id: window.address.path + "#" + String(window.runtime.scopeVersion)) {
      await window.load()
      guard window.runtime.signedIn, !window.runtime.nowhere else { return }
      let stream = await window.runtime.live.listen(paths: socketPaths, tab: window.tabID)
      for await change in stream {
        if Task.isCancelled { break }
        if ["typing", "agent.working", "agent.status"].contains(change.event?.kind ?? "") {
          continue
        }
        window.hear(change)
        refresh?.cancel()
        refresh = Task {
          do { try await Task.sleep(for: .milliseconds(200)) } catch { return }
          if change.path.value == "/ws/me" || change.reconnect {
            await window.runtime.loadShell(tab: window.tabID)
          }
          await window.load()
          await window.refreshMessages()
        }
      }
    }
    .onChange(of: window.runtime.signedIn) { _, signedIn in
      if !signedIn {
        window.sheet = nil
        window.writing = nil
        window.writingGeneration += 1
        window.preview = nil
        window.web = nil
        restoredPath = ""
        window.go(.my(workspace: "", tab: nil, calendar: false))
      }
    }
    .onChange(of: window.runtime.scopeVersion) { _, _ in
      window.writing = nil
      window.writingGeneration += 1
      window.boardMoves = []
    }
    .onChange(of: window.address) { _, address in restoredPath = address.path }
    .onChange(of: scenePhase) { _, phase in
      Task {
        await window.runtime.setActive(window: window.tabID, active: phase == .active)
        if phase == .active {
          try? await window.runtime.client.renewOnReturn(tab: window.tabID)
          await window.runtime.loadShell(tab: window.tabID)
          await window.load()
        }
      }
    }
    .onDisappear {
      refresh?.cancel()
      Task { await window.runtime.setActive(window: window.tabID, active: false) }
    }
  }
  public var body: some View {
    connected
      .onOpenURL { url in Task { await window.follow(url) } }
      .environment(
        \.openURL,
        OpenURLAction { url in
          if ["http", "https", "reciperoom-task", "reciperoom-doc"].contains(url.scheme ?? "") {
            Task { await window.follow(url) }
            return .handled
          }
          return .systemAction
        }
      )
      .sheet(item: Binding(get: { window.sheet }, set: { window.sheet = $0 })) { sheet in
        RoomSheet(title: sheet.title, close: { window.sheet = nil }) {
          NativeSheet(window: window, screen: sheet)
        }
      }
      .sheet(item: Binding(get: { window.writing }, set: { window.writing = $0 })) { presentation in
        WritingSheet(presentation: presentation, window: window)
      }
      .roomQuickLook(url: Binding(get: { window.preview }, set: { window.preview = $0 }))
      .roomWebSheet(
        url: Binding(get: { window.sheet == nil && window.writing == nil ? window.web : nil }, set: { window.web = $0 })
      )
      .alert(
        NativeWords.product,
        isPresented: Binding(get: { window.notice != nil }, set: { if !$0 { window.notice = nil } })
      ) {
        Button(Words.Common.BAR.close) { window.notice = nil }
      } message: {
        Text(window.notice ?? "")
      }
      .environment(\.onPhone, Form.at(width: width) == .compact || vertical == .compact)
      .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
  }
  private var socketPaths: Set<RecipeRoomCore.Path> {
    var paths: Set<RecipeRoomCore.Path> = ["/ws/me"]
    if let project = window.projectID {
      paths.insert(RecipeRoomCore.Path("/ws/projects/\(project)"))
    }
    if case .chat(let chat) = window.address, let room = chat.room {
      paths.insert(RecipeRoomCore.Path("/ws/conversations/\(room)"))
    }
    return paths
  }
  private func selected(form: Form) -> SidebarPlace {
    guard form != .compact else { return .tab(window.tab) }
    if case .project = window.address, let id = window.projectID { return .project(id) }
    if case .chat(let c) = window.address, let id = c.room { return .room(id) }
    return .tab(window.tab)
  }
  private func tabs(form: Form) -> some View {
    TabView(
      selection: Binding(
        get: { selected(form: form) },
        set: { place in
          switch place {
          case .tab(let tab): window.choose(tab)
          case .project(let id): window.open(.taskList, id)
          case .room(let id): window.open(.conversation, id)
          }
        })
    ) {
      ForEach(MainTab.allCases, id: \.self) { tab in
        Tab(value: SidebarPlace.tab(tab)) {
          navigation(form: form)
        } label: {
          Label {
            Text(tab.title)
          } icon: {
            tab.image(selected: selected(form: form) == .tab(tab))
              .environment(\.symbolVariants, .none)
          }
        }.badge(tab == .chat ? window.runtime.unreadMessages : 0)
      }
      if form != .compact {
        // In the sidebar only: across the top they pushed the page's own name
        // and actions out of the row.
        TabSection(Words.Common.HEADS.projects) {
          ForEach(window.runtime.projects, id: \.id) { project in
            Tab(value: SidebarPlace.project(project.id)) {
              navigation(form: form)
            } label: {
              Label { Text(project.name) } icon: { Icon.projects.image() }
            }
          }
        }.tabPlacement(.sidebarOnly)
        TabSection(Words.Chats.CHATS.head) {
          ForEach(window.runtime.rooms.filter { $0.othersGone != true }, id: \.id) { room in
            Tab(value: SidebarPlace.room(room.id)) {
              navigation(form: form)
            } label: {
              Label { Text(room.name ?? room.others ?? "") } icon: { Icon.chat.image() }
            }.badge(room.unread?.integer ?? 0)
          }
        }.tabPlacement(.sidebarOnly)
      }
    }.tabViewStyle(.sidebarAdaptable).environment(
      \.horizontalSizeClass, form == .compact ? .compact : .regular)
  }
  private func pushed(_ form: Form) -> Bool {
    form == .compact && ScreenBar.isObject(window.screen)
  }
  /// The list an object was opened from, kept under it for the way back.
  private var under: ScreenID {
    switch window.screen {
    case .task: .taskList
    case .document: .files
    case .announcement: .announcements
    default: .conversations
    }
  }
  private func navigation(form: Form) -> some View {
    NavigationStack {
      Group {
        if pushed(form) {
          ScreenContent(
            screen: under, data: under == .taskList ? window.taskListSnapshot : ScreenData(),
            actions: actions(form: form, pane: under)
          ).navigationTitle(window.tab.title).roomTitleMode()
        } else {
          current(form: form)
        }
      }.navigationDestination(
        isPresented: Binding(
          get: { pushed(form) }, set: { if !$0 && pushed(form) { window.back() } })
      ) { current(form: form) }
    }
  }
  @ViewBuilder private func current(form: Form) -> some View {
    let data = window.snapshot
    let actions = self.actions(form: form)
    Group {
      if (window.screen == .task || window.screen == .taskOver) && form == .roomy {
        HStack(spacing: 0) {
          if window.screen == .taskOver {
            ScreenContent(
              screen: .conversation, data: window.conversationSnapshot, actions: self.actions(form: form, pane: .conversation))
          } else {
            // Beside a task the list is a narrow column, whatever the window is.
            ScreenContent(screen: .taskList, data: window.taskListSnapshot, actions: self.actions(form: form, pane: .taskList))
              .environment(\.form, .compact)
          }
          Rectangle().fill(Tokens.line.color).frame(width: Metrics.line)
            .ignoresSafeArea(edges: .bottom)
          ScreenContent(screen: window.screen, data: data, actions: actions)
            .frame(width: Metrics.inspector)
        }
      } else if window.screen == .about {
        NativeSheet(window: window, screen: .about)
      } else if !window.phase2Screen {
        EmptyContent(
          title: window.screen.title, bodyText: NativeWords.readOnly, icon: window.screen.glyph,
          action: NativeWords.openWeb, act: window.showWeb
        ).frame(maxHeight: .infinity)
      } else if window.screen == .search {
        ScrollView {
          SearchContent(
            data: data, actions: actions,
            queryChanged: { query in
              refresh?.cancel()
              refresh = Task {
                do { try await Task.sleep(for: .milliseconds(250)) } catch { return }
                await window.search(query)
              }
            })
        }.scrollDismissesKeyboard(.immediately).background(Tokens.chrome.color)
      } else {
        ScreenContent(screen: window.screen, data: data, actions: actions)
      }
    }
    .safeAreaInset(edge: .top) { if window.runtime.answers.offline { OfflineBand() } }
    .modifier(PageBar(window: window, data: data, form: form, windowWidth: width, actions: actions))
    .background {
      // Search from a keyboard, wherever the window is.
      Button(ScreenID.search.title) { window.choose(.search) }
        .keyboardShortcut("k", modifiers: .command).opacity(0).accessibilityHidden(true)
    }
  }
  private func actions(form: Form, pane: ScreenID? = nil) -> ScreenActions {
    var actions = ScreenActions(
      open: open, complete: { Task { await window.complete() } }, future: window.showWeb,
      earlier: { Task { await window.loadEarlier() } },
      myTab: { tab in window.go(.my(workspace: window.workspace, tab: tab, calendar: false)) },
      readLatest: {
        if scenePhase == .active {
          Task { await window.readRoom(allowTaskOverlay: form == .roomy) }
        }
      },
      more: { Task { await window.loadMore() } }, newer: { Task { await window.loadNewer() } },
      recent: window.showRecent, writesOnWeb: true, taskControl: window.taskControl)
    actions.refresh = { await window.load() }
    actions.signOut = { Task { await window.runtime.signOut() } }
    return window.taskActions(actions, pane: pane ?? window.screen)
  }
  /// What has no screen here yet opens at its own address on the web, and not
  /// on a page that only says so.
  private func open(_ screen: ScreenID, _ id: String?) {
    if screen == .newTask { window.createTask(); return }
    let workspace = window.workspace
    let address: Address? =
      switch screen {
      case .people: .people(workspace: workspace, person: nil)
      case .personCard: id.map { .people(workspace: workspace, person: $0) }
      case .reports: .reports(workspace: workspace, query: [:])
      case .settings: .settings(workspace: workspace, section: nil)
      default: nil
      }
    if let address {
      window.web = address.url(server: window.runtime.server)
    } else {
      window.open(screen, id)
    }
  }
}
/// The row at the top of a page: the way back, its name, then its actions.
private struct PageBar: ViewModifier {
  let window: WindowModel
  let data: ScreenData
  let form: Form
  let windowWidth: CGFloat
  let actions: ScreenActions
  @LocalState private var width: CGFloat = 0
  #if os(iOS)
    @Environment(\.tabBarPlacement) private var placement
    /// A wide window without its sidebar has the tabs in this row too.
    private var tabs: Bool { form != .compact && placement == .topBar }
  #else
    private let tabs = false
  #endif
  private var screen: ScreenID { window.screen }
  private var pushed: Bool { form == .compact && ScreenBar.isObject(screen) }
  func body(content: Content) -> some View {
    content
      .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
      .roomBar(screen, data: data, form: form)
      .toolbar {
        ToolbarItem(placement: .navigation) {
          if !pushed && !screen.isRoot {
            Button(action: window.back) { BarGlyph(icon: .back) }
              .accessibilityLabel(Words.Common.BAR.close)
          }
        }
        if form != .compact {
          ToolbarItem(placement: .navigation) {
            UpTo(most: ScreenBar.room(in: width, screen, data, wide: true, tabs: tabs)) { title(nil) }
          }.sharedBackgroundVisibility(.hidden)
        } else if !screen.isRoot {
          ToolbarItem(placement: .principal) {
            title(ScreenBar.room(in: windowWidth, screen, data))
          }
        }
        ToolbarItemGroup(placement: .primaryAction) {
          ScreenBarItems(screen: screen, data: data, actions: actions)
            .environment(\.form, tabs ? .regular : form)
        }
      }
  }
  @ViewBuilder private func title(_ room: CGFloat?) -> some View {
    if screen == .conversation {
      RoomTitle(data: data, width: room) { window.open(.roomPeople, nil) }
    } else {
      PageTitle(screen: screen, data: data, actions: actions, width: room)
    }
  }
}
extension WindowModel {
  var conversationSnapshot: ScreenData {
    var d = ScreenData()
    d.title = NativeWords.chat
    guard case .chat(let c) = address, let room = c.room else { return d }
    let page = runtime.answers.answer(
      RecipeRoomCore.Path("/api/conversations/\(room)/messages?limit=30"), as: API.MessagePage.self
    ).value
    d.messages = (page?.messages ?? []).map(DisplayMapping(self).message)
    return d
  }
  var taskListSnapshot: ScreenData {
    var d = ScreenData()
    guard let projectID else { return d }
    let page = runtime.answers.answer(
      RecipeRoomCore.Path("/api/projects/\(projectID)/tasks"), as: API.TaskPage.self
    ).value
    d.title = runtime.allProjects.first { $0.id == projectID }?.name ?? ""
    if let page { list(page, DisplayMapping(self), to: &d) }
    return d
  }
  var phase2Screen: Bool {
    [
      .myTasks, .projects, .taskList, .board, .task, .taskOver, .conversations, .conversation, .thread,
      .files, .document, .announcements, .announcement, .search, .inbox, .more, .notThere, .nowhere,
      .about,
    ].contains(screen)
  }
}
