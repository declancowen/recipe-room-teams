import SwiftUI

struct CreateContent: View {
  let screen: ScreenID
  let data: ScreenData
  let actions: ScreenActions
  @LocalState private var title = ""
  @LocalState private var detail = ""
  @LocalState private var more = false
  @LocalState private var direct = false
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      if screen == .newTask {
        HStack {
          Chip(text: SampleData.projectName, icon: .projects)
          Glyph(.next)
          Text(screen.title).foregroundStyle(Tokens.ink3.color)
        }
      }
      if screen == .newConversation {
        Picker(screen.title, selection: $direct) {
          Text(NativeWords.channel).tag(false)
          Text(NativeWords.direct).tag(true)
        }.pickerStyle(.segmented)
      }
      TextField(
        screen == .newTask
          ? NativeWords.taskTitle
          : screen == .newProject ? NativeWords.projectName : NativeWords.channelName, text: $title,
        axis: .vertical
      ).textFieldStyle(.plain).roomType(.title).lineLimit(1...5)
      if screen == .newTask {
        LazyVGrid(
          columns: [GridItem(.adaptive(minimum: Metrics.touch * 2.5), alignment: .leading)],
          alignment: .leading, spacing: Metrics.small
        ) {
          ForEach(Array(data.facts.enumerated()), id: \.offset) { index, text in
            Chip(text: text, icon: index == 0 ? .statusBacklog : .person)
          }
        }
        TextField(Words.Common.MAKE.whatIsThisAbout, text: $detail, axis: .vertical).textFieldStyle(
          .plain
        ).lineLimit(4...12)
      } else if screen == .newProject {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: Metrics.touch * 2.5))], alignment: .leading)
        {
          ForEach([ScreenID.taskList, .conversation, .calendar, .files, .announcements]) { screen in
            Toggle(screen.title, isOn: .constant(true)).toggleStyle(.button)
          }
        }
      } else {
        RecordRows(rows: SampleData.people, actions: actions)
      }
      Spacer(minLength: Metrics.large)
      if screen == .newTask {
        Toggle(NativeWords.createMore, isOn: $more).foregroundStyle(Tokens.ink3.color)
      }
    }.padding(Metrics.gutter).frame(
      maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }
}
struct SignInContent: View {
  let actions: ScreenActions
  var error: String?
  var asksCode = false
  var submit: ((String, String, String) -> Void)?
  @LocalState private var email = ""
  @LocalState private var password = ""
  @LocalState private var code = ""
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      BrandMark().frame(width: Metrics.touch * 1.5, height: Metrics.touch * 1.5).padding(
        .bottom, Metrics.large)
      Text(NativeWords.product).roomType(.display).fontWeight(.semibold)
      Text(Words.Common.HEADS.signIn).roomType(.title).fontWeight(.medium)
      VStack(alignment: .leading, spacing: Metrics.small) {
        Text(NativeWords.email).roomType(.small)
        TextField(NativeWords.email, text: $email).textContentType(.username).roomEmailInput()
          .textFieldStyle(.roundedBorder)
      }
      VStack(alignment: .leading, spacing: Metrics.small) {
        Text(NativeWords.password).roomType(.small)
        SecureField(NativeWords.password, text: $password).textContentType(.password)
          .textFieldStyle(.roundedBorder)
      }
      if asksCode {
        TextField(NativeWords.code, text: $code).textContentType(.oneTimeCode).textFieldStyle(
          .roundedBorder)
      }
      if let error {
        Text(error).foregroundStyle(Tokens.danger.color).fixedSize(
          horizontal: false, vertical: true)
      }
      RoomButton(title: Words.Common.HEADS.signIn, primary: true) { submit?(email, password, code) }
      Button(NativeWords.forgotPassword, action: actions.future).foregroundStyle(Tokens.ink3.color)
        .frame(minHeight: Metrics.touch)
    }.padding(Metrics.large).frame(maxWidth: Metrics.inspector).frame(
      maxWidth: .infinity, maxHeight: .infinity, alignment: .center)
  }
}
struct SettingsContent: View {
  let screen: ScreenID
  let actions: ScreenActions
  @LocalState private var theme = 0
  @LocalState private var peek = 0
  @LocalState private var enabled = true
  @LocalState private var name = SampleData.personName
  @LocalState private var email = ""
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      switch screen {
      case .preferences:
        Text(Words.Settings.SETTINGS.preferencesAbout).foregroundStyle(Tokens.ink3.color).fixedSize(
          horizontal: false, vertical: true)
        SectionLabel(text: Words.Common.MORE.language)
        Panel {
          VStack(alignment: .leading, spacing: Metrics.medium) {
            Text(NativeWords.interfaceLanguage)
            Text(NativeWords.english).foregroundStyle(Tokens.ink3.color)
          }.padding(Metrics.gutter)
        }
        SectionLabel(text: Words.Settings.SETTINGS.appearance)
        Panel {
          VStack(alignment: .leading, spacing: Metrics.medium) {
            Text(Words.Settings.SETTINGS.theme)
            Text(Words.Settings.SETTINGS.themeHint).foregroundStyle(Tokens.ink3.color)
            Picker(Words.Settings.SETTINGS.theme, selection: $theme) {
              Text(Words.Settings.SETTINGS.themeSystem).tag(0)
              Text(Words.Settings.SETTINGS.themeLight).tag(1)
              Text(Words.Settings.SETTINGS.themeDark).tag(2)
            }.pickerStyle(.segmented)
            Rule()
            Text(Words.Settings.SETTINGS.openTasksIn)
            Picker(Words.Settings.SETTINGS.openTasksIn, selection: $peek) {
              Text(Words.Settings.SETTINGS.sidePeek).tag(0)
              Text(Words.Settings.SETTINGS.centrePeek).tag(1)
              Text(Words.Settings.SETTINGS.fullPage).tag(2)
            }.pickerStyle(.segmented)
          }.padding(Metrics.gutter)
        }
      case .profile:
        Avatar(initials: "RO", tint: 5, large: true)
        TextField(NativeWords.name, text: $name).textFieldStyle(.roundedBorder)
        TextField(NativeWords.email, text: $email).roomEmailInput().textFieldStyle(.roundedBorder)
        RoomButton(title: Words.Common.MORE.save, primary: true, action: actions.future)
      case .notifications, .quietHours, .device, .notify:
        Panel {
          VStack(alignment: .leading, spacing: Metrics.large) {
            Toggle(Words.Settings.SETTINGS.notifications, isOn: $enabled)
            Text(Words.Settings.SETTINGS.notificationsAbout).foregroundStyle(Tokens.ink3.color)
            Rule()
            DisplayRowContent(
              row: .init(
                title: NativeWords.quietHours, detail: "22:00–08:00", icon: .clock,
                destination: .quietHours)
            ) { actions.open(.quietHours, nil) }
            DisplayRowContent(
              row: .init(title: NativeWords.device, icon: .bell, destination: .device)
            ) { actions.open(.device, nil) }
          }.padding(Metrics.gutter)
        }
        RoomButton(title: Words.Common.MORE.showMeOne, action: actions.future)
      case .about, .diagnostics:
        BrandMark().frame(width: Metrics.touch, height: Metrics.touch)
        Text(NativeWords.product).roomType(.title).fontWeight(.semibold)
        Text(NativeWords.notReleased).foregroundStyle(Tokens.ink3.color)
        RoomButton(title: NativeWords.source, icon: .globe, action: actions.future)
        RoomButton(title: NativeWords.diagnostics, icon: .more) { actions.open(.diagnostics, nil) }
        RoomButton(title: NativeWords.clearKept, icon: .archive, action: actions.future)
      case .projectSettings:
        Text(SampleData.projectName).roomType(.title)
        SectionLabel(text: Words.Common.HEADS.tools)
        ForEach([ScreenID.taskList, .conversation, .calendar, .files, .announcements]) { tool in
          Toggle(tool.title, isOn: .constant(true))
        }
        RoomButton(title: Words.Common.MORE.save, primary: true, action: actions.future)
      default:
        RecordRows(rows: settingsRows, actions: actions)
      }
    }.padding(Metrics.gutter).frame(maxWidth: Tokens.measure, alignment: .leading).frame(
      maxWidth: .infinity, alignment: .leading)
  }
  private var settingsRows: [DisplayRow] {
    [ScreenID.profile, .preferences, .notifications, .sessions, .about].map {
      .init(id: $0.rawValue, title: $0.title, icon: $0.icon, destination: $0)
    }
  }
}
struct BrandMark: View {
  var body: some View {
    PlatformBrand.image.resizable().scaledToFit().foregroundStyle(Tokens.accent.color)
  }
}
