import SwiftUI

struct TaskListContent: View {
  let screen: ScreenID
  let data: ScreenData
  let actions: ScreenActions
  @LocalState private var tab = 0
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      if screen == .myTasks {
        HStack {
          Text(data.subtitle.isEmpty ? Words.MyTasks.MY_TASKS.nToday("0") : data.subtitle)
            .foregroundStyle(Tokens.ink3.color)
          Spacer()
          if data.canCreate {
            RoomButton(title: Words.Common.MAKE.newTask, icon: .plus, primary: true) {
              actions.open(.newTask, nil)
            }
          }
        }
        Picker(Words.Common.PLACES.myTasks, selection: $tab) {
          Text(Words.MyTasks.MY_TASKS.assigned).tag(0)
          Text(Words.MyTasks.MY_TASKS.created).tag(1)
          Text(Words.MyTasks.MY_TASKS.subscribed).tag(2)
        }.onAppear {
          tab = ["assigned", "created", "subscribed"].firstIndex(of: data.selectedTab) ?? 0
        }.pickerStyle(.segmented).tint(Tokens.accent.color).onChange(of: tab) { _, value in
          actions.myTab(["assigned", "created", "subscribed"][value])
        }
      } else {
        TaskControls(choices: data.tasks, canCreate: data.canCreate, actions: actions)
      }
      ForEach(groups) { group in
        Panel {
          if !group.title.isEmpty {
            HStack {
              Glyph(group.icon)
              Text(group.title).fontWeight(.semibold)
              Text(String(rows(group).count)).foregroundStyle(Tokens.ink3.color)
              Spacer()
            }.padding(Metrics.medium).background(Tokens.band.color)
          }
          ForEach(rows(group)) { row in
            DisplayRowContent(row: row) { actions.open(.task, row.id) }
            Rule()
          }
        }
      }
    }.padding(Metrics.gutter)
  }
  private var groups: [DisplayRow] {
    data.groups.isEmpty
      ? [.init(id: "all", title: NativeWords.backlog, icon: .statusBacklog)] : data.groups
  }
  private func rows(_ group: DisplayRow) -> [DisplayRow] {
    data.groups.isEmpty ? data.rows : data.rows.filter { $0.group == group.id }
  }

}
struct ProjectsContent: View {
  let data: ScreenData
  let actions: ScreenActions
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      HStack {
        Text(String(data.rows.count)).foregroundStyle(Tokens.ink3.color)
        Spacer()
        if data.canCreate {
          RoomButton(title: Words.Common.MAKE.newProject, icon: .plus, primary: true) {
            actions.open(.newProject, nil)
          }
        }
      }
      ForEach(data.rows) { row in
        Panel {
          DisplayRowContent(row: row) { actions.open(.taskList, row.id) }
        }
      }
      DisclosureGroup(NativeWords.archived) {
        if data.archived.isEmpty {
          Text(Words.Projects.PROJECTS_SAID.noProjectsYet).foregroundStyle(Tokens.ink3.color)
            .padding(Metrics.medium)
        } else {
          RecordRows(rows: data.archived, actions: actions)
        }
      }.padding(.top, Metrics.small)
    }.padding(Metrics.gutter)
  }
}
struct TaskContent: View {
  let data: ScreenData
  let actions: ScreenActions
  @Environment(\.form) private var form
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.section) {
      Text(data.subtitle).roomType(.title).fontWeight(.semibold).fixedSize(
        horizontal: false, vertical: true)
      LazyVGrid(
        columns: [GridItem(.adaptive(minimum: Metrics.touch * 2.5), alignment: .leading)],
        alignment: .leading, spacing: Metrics.small
      ) {
        ForEach(Array(data.facts.enumerated()), id: \.offset) { index, fact in
          Chip(
            text: fact,
            icon: [Icon.statusBacklog, .person, .label, .priority, .calendar][min(index, 4)])
        }
      }
      VStack(alignment: .leading, spacing: Metrics.medium) {
        Text(NativeWords.description).fontWeight(.semibold)
        if data.blocks.isEmpty {
          Text(Words.Common.MAKE.whatIsThisAbout).foregroundStyle(Tokens.ink3.color)
        } else {
          RichContent(blocks: data.blocks, actions: actions)
        }
      }
      VStack(alignment: .leading, spacing: Metrics.medium) {
        HStack {
          Text(Words.Common.MORE.subTasks).fontWeight(.semibold)
          Text("\(data.steps.filter(\.completed).count)/\(data.steps.count)").foregroundStyle(
            Tokens.ink3.color)
        }
        ForEach(data.steps) { row in DisplayRowContent(row: row) { actions.open(.task, row.id) } }
        RoomButton(title: Words.Common.MORE.addSubTask, icon: .plus, action: actions.future)
      }
      if !data.related.isEmpty { RecordRows(rows: data.related, actions: actions) }
      if !data.details.isEmpty { RecordRows(rows: data.details, actions: actions) }
      HStack {
        Text(Words.Common.HEADS.comments).fontWeight(.medium)
        Spacer()
        IconButton(icon: .clock, label: ScreenID.hours.title) { actions.open(.hours, nil) }
        IconButton(icon: .more, label: Words.Common.MORE.history) { actions.open(.activity, nil) }
      }
      Rule()
      ComposerContent(placeholder: NativeWords.commentPlaceholder, actions: actions)
      ForEach(data.messages) { MessageContent(message: $0, actions: actions) }
    }.padding(Metrics.gutter).frame(maxWidth: Tokens.measure, alignment: .leading).frame(
      maxWidth: .infinity, alignment: .top)
  }
}
struct BoardContent: View {
  let data: ScreenData
  let actions: ScreenActions
  @Environment(\.form) private var form
  var body: some View {
    VStack(spacing: 0) {
      TaskControls(choices: data.tasks, canCreate: data.canCreate, actions: actions).padding(
        .horizontal, Metrics.gutter)
      ScrollView(.horizontal) {
        HStack(alignment: .top, spacing: Metrics.medium) {
          ForEach(groups) { group in
            VStack(alignment: .leading, spacing: Metrics.medium) {
              HStack {
                Glyph(group.icon)
                Text(group.title).fontWeight(.semibold)
                Spacer()
                Text(String(rows(group).count)).foregroundStyle(Tokens.ink3.color)
              }.padding(Metrics.medium)
              ForEach(rows(group)) { row in
                Panel { DisplayRowContent(row: row) { actions.open(.task, row.id) } }
              }
              Spacer(minLength: Metrics.large)
            }.padding(Metrics.small).frame(
              width: form == .compact ? Metrics.touch * 7 : Metrics.sidebar
            ).background(Tokens.sunken.color).clipShape(
              RoundedRectangle(cornerRadius: Tokens.rField))
          }
        }.padding(Metrics.gutter)
      }
    }
  }
  private var groups: [DisplayRow] {
    data.groups.isEmpty
      ? [NativeWords.backlog, NativeWords.doing, NativeWords.done].enumerated().map {
        .init(id: String($0.offset), title: $0.element, icon: .statusBacklog)
      } : data.groups
  }
  private func rows(_ group: DisplayRow) -> [DisplayRow] {
    data.groups.isEmpty
      ? (group.id == "0" ? data.rows : []) : data.rows.filter { $0.group == group.id }
  }

}
struct RichContent: View {
  let blocks: [ReadBlock]
  let actions: ScreenActions
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.medium) {
      ForEach(blocks) { block in
        switch block {
        case .styled(_, let text): Text(text).fixedSize(horizontal: false, vertical: true)
        case .paragraph(_, let text): Text(text).fixedSize(horizontal: false, vertical: true)
        case .heading(_, let text):
          Text(text).roomType(.heading).fontWeight(.semibold).padding(.top, Metrics.medium)
        case .bullet(_, let text):
          HStack(alignment: .top, spacing: Metrics.small) {
            Text("•")
            Text(text).fixedSize(horizontal: false, vertical: true)
          }
        case .quote(_, let text):
          HStack {
            Rectangle().fill(Tokens.lineStrong.color).frame(width: Metrics.tiny)
            Text(text).foregroundStyle(Tokens.ink2.color).fixedSize(
              horizontal: false, vertical: true)
          }.padding(.vertical, Metrics.small)
        case .code(_, let text):
          ScrollView(.horizontal) {
            Text(text).roomType(.mono).textSelection(.enabled).padding(Metrics.medium)
          }.background(Tokens.sunken.color).clipShape(RoundedRectangle(cornerRadius: Tokens.rField))
        case .reference(let id, let text, let target):
          RoomButton(title: text, icon: .task) { actions.open(target, id) }
        case .attachment(let id, let name):
          RoomButton(title: name, icon: .attachment) { actions.open(.filePreview, id) }
        case .unknown(_, let name):
          Panel {
            VStack(alignment: .leading, spacing: Metrics.small) {
              Text(NativeWords.webEditor).fontWeight(.medium)
              Text(name).roomType(.mono).foregroundStyle(Tokens.ink3.color)
              RoomButton(title: NativeWords.openWeb, icon: .globe, action: actions.future)
            }.padding(Metrics.medium)
          }
        }
      }
    }.foregroundStyle(Tokens.ink.color)
  }
}
struct ReadingContent: View {
  let data: ScreenData
  let actions: ScreenActions
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      Text(data.title).roomType(.title).fontWeight(.semibold).fixedSize(
        horizontal: false, vertical: true)
      Text(data.subtitle).roomType(.small).foregroundStyle(Tokens.ink3.color)
      RichContent(blocks: data.blocks, actions: actions)
      RoomButton(title: NativeWords.openWeb, icon: .globe, action: actions.future)
      SectionLabel(text: NativeWords.discussion)
      ForEach(data.messages) { MessageContent(message: $0, actions: actions) }
    }.padding(Metrics.gutter).frame(maxWidth: Tokens.measure, alignment: .leading).frame(
      maxWidth: .infinity)
  }
}
