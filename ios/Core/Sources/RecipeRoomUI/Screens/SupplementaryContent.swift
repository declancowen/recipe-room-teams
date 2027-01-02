import Charts
import SwiftUI

struct CalendarContent: View {
  let data: ScreenData
  let actions: ScreenActions
  @Environment(\.form) private var form
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      HStack {
        Text(NativeWords.sampleMonth).roomType(.heading).fontWeight(.semibold)
        Spacer()
        IconButton(icon: .back, label: NativeWords.previous, action: actions.future)
        IconButton(icon: .next, label: NativeWords.next, action: actions.future)
      }
      LazyVGrid(
        columns: Array(repeating: GridItem(.flexible(), spacing: Metrics.tiny), count: 7),
        spacing: Metrics.tiny
      ) {
        // One identity space for the lazy grid. Separate ForEach ranges
        // reused weekday/day IDs and dropped the month's first six dates.
        ForEach(0..<42, id: \.self) { cell in
          if cell < 7 {
            Text(NativeWords.weekdays[cell]).roomType(.caption).foregroundStyle(Tokens.ink3.color)
              .frame(maxWidth: .infinity)
          } else if cell < 11 {
            Color.clear.frame(minHeight: Metrics.touch)
          } else {
            let day = cell - 10
            Text(String(day)).roomType(.small).frame(
              maxWidth: .infinity, minHeight: form == .compact ? Metrics.touch : Metrics.touch * 1.5
            )
            .foregroundStyle(day == 1 ? Tokens.onAccent.color : Tokens.ink.color)
            .background(day == 1 ? Tokens.accent.color : Tokens.sunken.color)
            .clipShape(RoundedRectangle(cornerRadius: Tokens.rRow))
          }
        }
      }
      SectionLabel(text: NativeWords.today)
      RecordRows(rows: data.rows, actions: actions)
    }.padding(Metrics.gutter)
  }
}
struct ReportsContent: View {
  let data: ScreenData
  let actions: ScreenActions
  @Environment(\.form) private var form
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      LazyVGrid(columns: [GridItem(.adaptive(minimum: Metrics.touch * 2))], spacing: Metrics.small)
      {
        ForEach(Array(NativeWords.reportLabels.enumerated()), id: \.offset) { index, label in
          Panel {
            VStack(alignment: .leading, spacing: Metrics.small) {
              Text(String([12, 3, 6, 2, 8][index])).roomType(.display).fontWeight(.semibold)
              Text(label).foregroundStyle(Tokens.ink3.color)
            }.padding(Metrics.medium)
          }
        }
      }
      SectionLabel(text: NativeWords.workload)
      Panel {
        Chart(Array(SampleData.people.enumerated()), id: \.offset) { index, person in
          BarMark(
            x: .value(NativeWords.openTasks, index + 2), y: .value(NativeWords.name, person.title)
          ).foregroundStyle(Tokens.chartWeek.color)
        }.chartXAxis(.hidden).frame(height: Metrics.touch * 5).padding(Metrics.large)
      }
      SectionLabel(text: Words.Common.HEADS.projects)
      RecordRows(rows: SampleData.projects, actions: actions)
    }.padding(Metrics.gutter)
  }
}
struct PersonContent: View {
  let data: ScreenData
  let actions: ScreenActions
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      HStack(alignment: .top) {
        Avatar(initials: "RO", tint: 5, large: true)
        VStack(alignment: .leading, spacing: Metrics.small) {
          Text(data.title).roomType(.title).fontWeight(.semibold)
          Text(NativeWords.designer).foregroundStyle(Tokens.ink3.color)
          Text(NativeWords.localTime).roomType(.small).foregroundStyle(Tokens.ink3.color)
        }
        Spacer(minLength: 0)
      }
      RoomButton(title: Words.Common.MAKE.message, icon: .chat) { actions.open(.conversation, nil) }
      SectionLabel(text: NativeWords.sharedProjects)
      RecordRows(rows: SampleData.projects, actions: actions)
      SectionLabel(text: Words.Common.HEADS.onThem)
      RecordRows(rows: SampleData.data(for: .taskList).rows, actions: actions)
    }.padding(Metrics.gutter)
  }
}
struct SearchContent: View {
  let data: ScreenData
  let actions: ScreenActions
  var queryChanged: ((String) -> Void)?
  @LocalState private var query = ""
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      LineField(prompt: Words.Common.BAR.search, text: $query, icon: .search)
        .padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.small)
        .frame(maxWidth: Metrics.inspector + Metrics.gutter * 2)
        .onChange(of: query) { _, new in queryChanged?(new) }
      if query.isEmpty {
        if !data.rows.isEmpty {
          SectionLabel(text: Words.Common.HEADS.projects).padding(.horizontal, Metrics.gutter)
            .padding(.top, Metrics.medium).padding(.bottom, Metrics.tiny)
          RecordRows(rows: data.rows, actions: actions, boxed: false)
        }
        SectionLabel(text: NativeWords.goTo).padding(.horizontal, Metrics.gutter)
          .padding(.top, Metrics.large).padding(.bottom, Metrics.tiny)
        RecordRows(
          rows: [ScreenID.myTasks, .inbox, .conversations].map {
            .init(id: $0.rawValue, title: $0.title, icon: $0.glyph, destination: $0)
          }, actions: actions, boxed: false)
      } else if data.rows.isEmpty && data.state != .loading {
        EmptyContent(title: NativeWords.noMatches, bodyText: "", art: .loupe)
      } else {
        RecordRows(rows: data.rows, actions: actions, boxed: false)
      }
    }.onAppear { query = data.query }.onChange(of: data.query) { _, value in
      if query != value { query = value }
    }
  }
}
struct MoreContent: View {
  let data: ScreenData
  let actions: ScreenActions
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.gutter) {
      Panel {
        Button {
          actions.open(.workspace, nil)
        } label: {
          HStack(spacing: Metrics.medium) {
            BrandMark().padding(7).frame(width: 36, height: 36)
              .background(Tokens.sunken.color, in: RoundedRectangle(cornerRadius: Tokens.rCard))
            VStack(alignment: .leading, spacing: 1) {
              Text(data.subtitle.isEmpty ? NativeWords.product : data.subtitle).roomType(.row)
                .fontWeight(.semibold)
              Text(ScreenID.workspace.title).roomType(.meta).foregroundStyle(Tokens.ink3.color)
            }
            Spacer(minLength: 0)
            Glyph(.choose, size: 16)
          }.padding(Metrics.medium).contentShape(Rectangle())
        }.buttonStyle(RowPress())
      }
      RecordRows(
        rows: [ScreenID.inbox, .reports, .people, .settings].map {
          .init(id: $0.rawValue, title: $0.title, icon: $0.glyph, destination: $0)
        }, actions: actions)
      RecordRows(
        rows: [
          .init(
            id: ScreenID.about.rawValue, title: ScreenID.about.title, icon: ScreenID.about.glyph,
            destination: .about)
        ], actions: actions)
      if let signOut = actions.signOut {
        QuietButton(title: NativeWords.signOut, color: Tokens.danger.color, action: signOut)
          .padding(.leading, Metrics.medium)
      }
    }.padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.small)
      .frame(maxWidth: Tokens.measure, alignment: .leading).frame(maxWidth: .infinity)
  }
}
struct OptionsContent: View {
  let screen: ScreenID
  let data: ScreenData
  let actions: ScreenActions
  @LocalState private var selection = 0
  @LocalState private var date = Date(timeIntervalSince1970: 1_798_790_400)
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      switch screen {
      case .filters:
        ForEach(
          [
            Words.Common.MORE.status, Words.Common.FACTS.assignee, Words.Common.FACTS.labels,
            Words.Common.FACTS.priority,
          ], id: \.self
        ) { title in
          Picker(title, selection: $selection) {
            Text(NativeWords.all).tag(0)
            Text(NativeWords.backlog).tag(1)
          }.pickerStyle(.menu)
        }
        RoomButton(title: NativeWords.apply, primary: true, action: actions.future)
      case .reactions, .emoji, .gifs:
        TextField(NativeWords.searchEmoji, text: .constant("")).textFieldStyle(.roundedBorder)
        LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 6)) {
          ForEach(NativeWords.sampleEmoji, id: \.self) { emoji in
            Button(emoji, action: actions.future).roomType(.title).frame(
              minWidth: Metrics.touch, minHeight: Metrics.touch
            ).buttonStyle(.plain)
          }
        }
      case .reminder:
        DatePicker(NativeWords.when, selection: $date).datePickerStyle(.graphical)
        RoomButton(title: NativeWords.reminder, primary: true, action: actions.future)
      case .approval:
        Text(SampleData.taskTitle).roomType(.heading).fontWeight(.semibold)
        Text(NativeWords.approvalBody).fixedSize(horizontal: false, vertical: true)
        HStack {
          RoomButton(title: NativeWords.approve, primary: true, action: actions.future)
          RoomButton(title: NativeWords.decline, action: actions.future)
        }
      case .event:
        Text(SampleData.eventTitle).roomType(.title).fontWeight(.semibold)
        Chip(text: NativeWords.eventWhen, icon: .calendar)
        RecordRows(rows: SampleData.people, actions: actions)
        RichContent(blocks: Array(data.blocks.prefix(2)), actions: actions)
      case .docAccess:
        Picker(NativeWords.readers, selection: $selection) {
          Text(NativeWords.everyone).tag(0)
          Text(NativeWords.onlyMe).tag(1)
          Text(NativeWords.chosen).tag(2)
        }
        Picker(NativeWords.editors, selection: $selection) {
          Text(NativeWords.everyone).tag(0)
          Text(NativeWords.onlyMe).tag(1)
          Text(NativeWords.chosen).tag(2)
        }
        RecordRows(rows: data.rows, actions: actions)
      case .notify:
        Picker(screen.title, selection: $selection) {
          Text(NativeWords.everyMessage).tag(0)
          Text(NativeWords.mentionsOnly).tag(1)
          Text(NativeWords.nothing).tag(2)
        }.pickerStyle(.menu)
      case .leaveRoom:
        Text(NativeWords.leaveBody).fixedSize(horizontal: false, vertical: true)
        RoomButton(title: NativeWords.leaveRoom, action: actions.future)
      case .filePreview:
        EmptyContent(title: SampleData.fileName, bodyText: NativeWords.filePreviewHint, icon: .doc)
        RoomButton(title: Words.Common.MORE.openTheFile, icon: .doc, action: actions.future)
      default: RecordRows(rows: data.rows, actions: actions)
      }
    }.padding(Metrics.gutter)
  }
}
public struct ScreenContent: View {
  public let screen: ScreenID
  public let data: ScreenData
  public let actions: ScreenActions
  public let scrolls: Bool
  @Environment(\.form) private var form
  public init(
    screen: ScreenID, data: ScreenData, actions: ScreenActions = .init(), scrolls: Bool = true
  ) {
    self.screen = screen
    self.data = data
    self.actions = actions
    self.scrolls = scrolls
  }
  public var body: some View {
    StateContent(
      state: data.state, errorMessage: data.errorMessage, available: data.available,
      emptyTitle: emptyTitle, emptyBody: emptyBody, art: emptyArt, retry: again
    ) {
      if screen == .conversation || screen == .thread || screen == .findRoom {
        ConversationContent(screen: screen, data: data, actions: actions, scrolls: scrolls)
      } else if screen.isStandalone || !scrolls {
        content
      } else if screen == .board || ownsItsScroll {
        content
      } else {
        ScrollView {
          content.frame(maxWidth: .infinity, alignment: .topLeading)
          if data.hasMore {
            QuietButton(title: NativeWords.loadMore, action: actions.more)
              .padding(Metrics.gutter)
              .onScrollVisibilityChange(threshold: 0.1) { visible in
                if visible && (screen == .myTasks || screen == .taskList) { actions.more() }
              }
          }
        }
        .swipeActionsContainer().scrollDismissesKeyboard(.interactively)
        .modifier(Refreshes(actions: actions))
        .safeAreaInset(edge: .bottom, spacing: 0) {
          if form == .compact && (screen == .task || screen == .taskOver) {
            TaskFoot(data: data, actions: actions)
          }
        }
      }
    }.foregroundStyle(Tokens.ink.color).background(Tokens.chrome.color).roomType()
  }
  /// Trying again reads again. It opened the web before.
  private func again() {
    if let refresh = actions.refresh { Task { await refresh() } } else { actions.future() }
  }
  private var ownsItsScroll: Bool { screen.isCreation }
  @ViewBuilder private var content: some View {
    switch screen {
    case .arrival:
      BrandMark().frame(width: Metrics.touch * 2, height: Metrics.touch * 2).frame(
        maxWidth: .infinity, maxHeight: .infinity)
    case .signIn: SignInContent(actions: actions)
    case .notThere:
      EmptyContent(
        title: NativeWords.notHere, bodyText: Words.TaskDetail.TASK_DETAIL.notFound, icon: .search)
    case .nowhere:
      EmptyContent(title: screen.title, bodyText: Words.Nowhere.NOWHERE.cantCreate)
      RoomButton(title: NativeWords.openWeb, icon: .globe, action: actions.future)
        .frame(maxWidth: .infinity)
    case .update:
      EmptyContent(title: screen.title, bodyText: NativeWords.updateBody, icon: .warning)
    case .projects: ProjectsContent(data: data, actions: actions)
    case .myTasks, .taskList, .bulk: TaskListContent(screen: screen, data: data, actions: actions)
    case .board: BoardContent(data: data, actions: actions)
    case .task, .taskOver: TaskContent(data: data, actions: actions)
    case .conversations: ConversationsContent(data: data, actions: actions)
    case .document, .version, .announcement: ReadingContent(data: data, actions: actions)
    case .newTask: SurfaceSample(.newTask)
    case .newProject: SurfaceSample(.newProject)
    case .newConversation: SurfaceSample(.newChannel)
    case .roomPeople: RoomDetails(data: data, actions: actions)
    case .inbox:
      RecordRows(
        rows: data.rows, actions: actions, boxed: false, leading: [.markRead, .markUnread],
        menu: [.markRead, .markUnread, .copyLink])
    case .announcements: RecordRows(rows: data.rows, actions: actions, boxed: false)
    case .settings, .profile, .preferences, .notifications, .quietHours, .device, .about,
      .diagnostics, .projectSettings:
      SettingsContent(screen: screen, actions: actions)
    case .myCalendar, .calendar: CalendarContent(data: data, actions: actions)
    case .reports: ReportsContent(data: data, actions: actions)
    case .person, .personCard: PersonContent(data: data, actions: actions)
    case .search: SearchContent(data: data, actions: actions)
    case .more: MoreContent(data: data, actions: actions)
    case .comments:
      VStack(alignment: .leading, spacing: Metrics.medium) {
        CommentList(messages: data.messages, actions: actions)
        ComposerContent(placeholder: NativeWords.addComment, actions: actions)
      }.padding(Metrics.gutter)
    case .projectHome:
      VStack(alignment: .leading, spacing: Metrics.large) {
        Text(SampleData.projectName).roomType(.title)
        RecordRows(
          rows: [
            ScreenID.taskList, .conversation, .calendar, .files, .announcements, .activity,
            .projectSettings,
          ].map { .init(id: $0.rawValue, title: $0.title, icon: $0.icon, destination: $0) },
          actions: actions)
      }.padding(Metrics.gutter)
    case .timeline: TimelineContent(data: data, actions: actions)
    case .files: RecordRows(rows: data.rows, actions: actions, boxed: false)
    case .filters, .reactions, .emoji, .gifs, .reminder, .approval, .event, .docAccess, .notify,
      .leaveRoom, .filePreview:
      OptionsContent(screen: screen, data: data, actions: actions)
    default: RecordRows(rows: data.rows, actions: actions).padding(Metrics.gutter)
    }
  }
  private var emptyTitle: String {
    screen == .myTasks ? Words.MyTasks.MY_TASKS.noneAssigned : NativeWords.empty
  }
  private var emptyBody: String {
    screen == .myTasks ? Words.MyTasks.MY_TASKS.noneAssignedBody : ""
  }
  private var emptyArt: ArtName? {
    switch screen {
    case .myTasks: .inbox
    case .projects, .projectHome: .crate
    case .inbox: .cubbies
    case .conversations, .conversation, .thread: .talk
    case .files, .deletedFiles, .document: .holder
    case .announcements, .announcement: .pinboard
    case .calendar, .myCalendar: .desk
    case .taskList, .board, .timeline: .board
    case .activity, .reports: .abacus
    case .search: .loupe
    default: nil
    }
  }
}
/// Pulled down, where the app can read again.
private struct Refreshes: ViewModifier {
  let actions: ScreenActions
  func body(content: Content) -> some View {
    if let refresh = actions.refresh {
      content.refreshable { await refresh() }
    } else {
      content
    }
  }
}
