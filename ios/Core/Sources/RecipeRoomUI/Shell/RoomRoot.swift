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
        window.preview = nil
        window.web = nil
        restoredPath = ""
        window.go(.my(workspace: "", tab: nil, calendar: false))
      }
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
        NavigationStack {
          NativeSheet(window: window, screen: sheet).navigationTitle(sheet.title)
            .toolbar {
              ToolbarItem(placement: .cancellationAction) {
                Button(Words.Common.BAR.close) { window.sheet = nil }
              }
            }
        }.tint(Tokens.accent.color).foregroundStyle(Tokens.ink.color).background(
          Tokens.chrome.color
        )
        .roomType()
      }
      .roomQuickLook(url: Binding(get: { window.preview }, set: { window.preview = $0 }))
      .roomWebSheet(
        url: Binding(get: { window.sheet == nil ? window.web : nil }, set: { window.web = $0 })
      )
      .alert(
        NativeWords.product,
        isPresented: Binding(get: { window.notice != nil }, set: { if !$0 { window.notice = nil } })
      ) {
        Button(Words.Common.BAR.close) { window.notice = nil }
      } message: {
        Text(window.notice ?? "")
      }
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
        Tab(tab.title, systemImage: tab.icon.symbol, value: SidebarPlace.tab(tab)) {
          navigation(form: form)
        }.badge(tab == .chat ? window.runtime.unreadMessages : 0)
      }
      if form != .compact {
        TabSection(Words.Common.HEADS.projects) {
          ForEach(window.runtime.projects, id: \.id) { project in
            Tab(
              project.name, systemImage: Icon.projects.symbol,
              value: SidebarPlace.project(project.id)
            ) { navigation(form: form) }
          }
        }
        TabSection(Words.Chats.CHATS.head) {
          ForEach(window.runtime.rooms.filter { $0.othersGone != true }, id: \.id) { room in
            Tab(
              room.name ?? room.others ?? "", systemImage: Icon.chat.symbol,
              value: SidebarPlace.room(room.id)
            ) { navigation(form: form) }.badge(room.unread?.integer ?? 0)
          }
        }
      }
    }.tabViewStyle(.sidebarAdaptable).environment(
      \.horizontalSizeClass, form == .compact ? .compact : .regular)
  }
  private func pushed(_ form: Form) -> Bool {
    form == .compact
      && [.task, .taskOver, .document, .announcement, .conversation, .thread].contains(
        window.screen)
  }
  private func navigation(form: Form) -> some View {
    NavigationStack {
      Group {
        if pushed(form) {
          ScreenContent(
            screen: window.screen == .task
              ? .taskList
              : window.screen == .document
                ? .files : window.screen == .announcement ? .announcements : .conversations,
            data: window.screen == .task ? window.taskListSnapshot : ScreenData(),
            actions: actions(form: form)
          )
          .navigationTitle(window.tab.title)
        } else {
          current(form: form)
        }
      }.navigationDestination(
        isPresented: Binding(
          get: { pushed(form) }, set: { if !$0 && pushed(form) { window.back() } })
      ) { current(form: form) }
    }
  }
  private func current(form: Form) -> some View {
    Group {
      if (window.screen == .task || window.screen == .taskOver) && form == .roomy {
        HStack(spacing: 0) {
          if window.screen == .taskOver {
            ScreenContent(
              screen: .conversation, data: window.conversationSnapshot, actions: actions(form: form)
            )
          } else {
            ScreenContent(
              screen: .taskList, data: window.taskListSnapshot, actions: actions(form: form))
          }
          Rule().frame(width: Metrics.line)
          ScreenContent(screen: window.screen, data: window.snapshot, actions: actions(form: form))
            .frame(
              width: Metrics.inspector)
        }
      } else if window.screen == .about {
        NativeSheet(window: window, screen: .about)
      } else if !window.phase2Screen {
        VStack {
          EmptyContent(title: NativeWords.readOnly, bodyText: window.screen.title)
          RoomButton(title: NativeWords.openWeb, icon: .globe, action: window.showWeb)
        }
      } else if window.screen == .search {
        SearchContent(
          data: window.snapshot, actions: actions(form: form),
          queryChanged: { query in
            refresh?.cancel()
            refresh = Task {
              do { try await Task.sleep(for: .milliseconds(250)) } catch { return }
              await window.search(query)
            }
          })
      } else {
        ScreenContent(screen: window.screen, data: window.snapshot, actions: actions(form: form))
      }
    }
    .safeAreaInset(edge: .top) { if window.runtime.answers.offline { OfflineBand() } }
    .navigationTitle(window.snapshot.title)
    .roomTitleMode()
    .toolbar {
      ToolbarItem(placement: .navigation) {
        if !pushed(form) && window.screen != window.tab.screen {
          IconButton(icon: .back, label: Words.Common.BAR.close, action: window.back)
        }
      }
      ToolbarItemGroup(placement: .primaryAction) {
        if window.snapshot.canComplete {
          IconButton(
            icon: window.snapshot.completed ? .task : .statusBacklog, label: NativeWords.done
          ) { Task { await window.complete() } }
        }
        IconButton(icon: .bell, label: ScreenID.inbox.title) { window.open(.inbox, nil) }
        Menu {
          if window.projectID != nil {
            Button(ScreenID.taskList.title) { window.open(.taskList, nil) }
            Button(ScreenID.files.title) { window.open(.files, nil) }
            Button(ScreenID.announcements.title) { window.open(.announcements, nil) }
          }
          Button(NativeWords.openWeb, action: window.showWeb)
          Button(ScreenID.search.title) { window.choose(.search) }.keyboardShortcut(
            "k", modifiers: .command)
          Button(ScreenID.workspace.title) { window.open(.workspace, nil) }
          Button(ScreenID.about.title) { window.open(.about, nil) }
          Button(Words.Common.HEADS.signOut) { Task { await window.runtime.signOut() } }
        } label: {
          Glyph(.more)
        }.accessibilityLabel(ScreenID.more.title)
      }
    }
  }
  private func actions(form: Form) -> ScreenActions {
    .init(
      open: window.open, complete: { Task { await window.complete() } }, future: window.showWeb,
      earlier: { Task { await window.loadEarlier() } },
      myTab: { tab in window.go(.my(workspace: window.workspace, tab: tab, calendar: false)) },
      readLatest: {
        if scenePhase == .active {
          Task { await window.readRoom(allowTaskOverlay: form == .roomy) }
        }
      },
      more: { Task { await window.loadMore() } }, newer: { Task { await window.loadNewer() } },
      recent: window.showRecent, writesOnWeb: true, taskControl: window.taskControl)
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
    d.messages = (page?.messages ?? []).map(Self.message)
    return d
  }
  var taskListSnapshot: ScreenData {
    var d = ScreenData()
    guard let projectID else { return d }
    let page = runtime.answers.answer(
      RecipeRoomCore.Path("/api/projects/\(projectID)/tasks"), as: API.TaskPage.self
    ).value
    d.rows = (page?.tasks ?? []).map {
      .init(id: $0.id, title: $0.title, icon: .statusBacklog, destination: .task)
    }
    return d
  }
  var phase2Screen: Bool {
    [
      .myTasks, .projects, .taskList, .task, .taskOver, .conversations, .conversation, .thread,
      .files, .document, .announcements, .announcement, .search, .inbox, .more, .notThere, .nowhere,
      .about,
    ].contains(screen)
  }
}
