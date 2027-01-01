import SwiftUI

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
