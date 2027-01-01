import RecipeRoomUI
import SwiftUI

// Design-only stand-ins. These never belong to RecipeRoomUI's app root.
struct GalleryChrome: View {
  let screen: ScreenID
  let state: ContentState
  let form: RecipeRoomUI.Form
  var projected: ScreenData? = nil
  var data: ScreenData { projected ?? SampleData.data(for: screen, state: state) }
  var body: some View {
    HStack(spacing: 0) {
      if form != .compact && !screen.isStandalone {
        sidebar
        Rectangle().fill(Tokens.line.color).frame(width: Metrics.line)
      }
      VStack(spacing: 0) {
        if form == .compact && !screen.isCreation { statusBar }
        if !screen.isStandalone { header }
        HStack(spacing: 0) {
          if screen == .taskOver && form == .roomy {
            ScreenContent(
              screen: .conversation, data: SampleData.data(for: .conversation, state: state))
            Rectangle().fill(Tokens.line.color).frame(width: Metrics.line)
            ScreenContent(screen: screen, data: data).frame(width: Metrics.inspector)
          } else if screen == .task && form == .roomy {
            ScreenContent(screen: .taskList, data: SampleData.data(for: .taskList, state: state))
            Rectangle().fill(Tokens.line.color).frame(width: Metrics.line)
            ScreenContent(screen: screen, data: data).frame(width: Metrics.inspector)
          } else {
            ScreenContent(screen: screen, data: data)
          }
        }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        if form == .compact && !screen.isStandalone && !screen.isCreation { tabs }
      }.frame(maxWidth: .infinity, maxHeight: .infinity)
    }.foregroundStyle(Tokens.ink.color).background(Tokens.chrome.color).roomType().environment(
      \.form, form)
  }
  private var selectedPlace: ScreenID {
    switch screen.tab {
    case .tasks: .myTasks
    case .projects: .projects
    case .chat: .conversations
    case .search: .search
    case .more: screen == .people ? .people : screen == .reports ? .reports : .more
    }
  }
  private var statusBar: some View {
    HStack {
      Text("9:41").fontWeight(.semibold)
      Spacer()
      Image(systemName: "wifi")
      Image(systemName: "battery.100percent")
    }.roomType(.small).padding(.horizontal, Metrics.large).frame(height: Metrics.touch)
  }
  private var header: some View {
    VStack(spacing: 0) {
      HStack(spacing: Metrics.small) {
        if screen.isCreation {
          Text(Words.Common.MORE.cancel).roomType(.small)
        } else if ![ScreenID.myTasks, .projects, .conversations, .search, .more].contains(screen) {
          Glyph(.back).frame(width: Metrics.avatar)
        }
        Text(data.title).roomType(screen == .task || screen == .taskOver ? .mono : .heading)
          .fontWeight(.semibold).lineLimit(2)
        Spacer(minLength: Metrics.small)
        if screen.isCreation {
          Text(Words.Common.MORE.create).roomType(.small).padding(Metrics.small).foregroundStyle(
            Tokens.onAccent.color
          ).background(Tokens.accent.color).clipShape(RoundedRectangle(cornerRadius: Tokens.rRow))
        } else {
          Glyph(screen == .task || screen == .taskOver ? .task : .bell)
          Glyph(.more).frame(width: Metrics.avatar)
        }
      }.padding(.horizontal, Metrics.gutter).frame(minHeight: Metrics.touch + Metrics.small)
      Rectangle().fill(Tokens.line.color).frame(height: Metrics.line)
    }
  }
  private var tabs: some View {
    VStack(spacing: 0) {
      Rectangle().fill(Tokens.line.color).frame(height: Metrics.line)
      HStack(spacing: Metrics.tiny) {
        ForEach(MainTab.allCases, id: \.self) { tab in
          VStack(spacing: Metrics.tiny) {
            Image(systemName: tab.icon.symbol)
            Text(tab.title).roomType(.caption)
          }
          .frame(maxWidth: .infinity, minHeight: Metrics.touch + Metrics.medium)
          .foregroundStyle(screen.tab == tab ? Tokens.ink.color : Tokens.ink3.color)
          .background(screen.tab == tab ? Tokens.sideOn.color : Tokens.chrome.color).clipShape(
            RoundedRectangle(cornerRadius: Tokens.rRow))
        }
      }.padding(Metrics.small)
      Capsule().fill(Tokens.ink.color).frame(width: Metrics.touch * 2, height: Metrics.tiny)
        .padding(.bottom, Metrics.small)
    }
  }
  private var sidebar: some View {
    VStack(alignment: .leading, spacing: Metrics.small) {
      Text(SampleData.workspaceName).fontWeight(.semibold).padding(Metrics.medium)
      ForEach(
        [ScreenID.search, .inbox, .myTasks, .projects, .conversations, .reports, .people],
        id: \.self
      ) { target in
        HStack(spacing: Metrics.medium) {
          Glyph(target.icon)
          Text(target.title)
        }.padding(Metrics.small).frame(
          maxWidth: .infinity, minHeight: Metrics.touch, alignment: .leading
        ).background(target == selectedPlace ? Tokens.sideOn.color : Tokens.canvas.color).clipShape(
          RoundedRectangle(cornerRadius: Tokens.rRow))
      }
      Text(ScreenID.projects.title.uppercased()).roomType(.caption).foregroundStyle(
        Tokens.ink3.color
      ).padding(.top, Metrics.medium)
      ForEach(SampleData.projects) { project in
        HStack {
          Glyph(project.icon)
          Text(project.title)
        }.padding(Metrics.small)
      }
      Text(ScreenID.conversations.title.uppercased()).roomType(.caption).foregroundStyle(
        Tokens.ink3.color
      ).padding(.top, Metrics.medium)
      ForEach(SampleData.data(for: .conversations).rows.prefix(4)) { room in
        HStack {
          Text("#")
          Text(room.title).lineLimit(1)
        }.padding(Metrics.small)
      }
      Spacer(minLength: 0)
      HStack {
        Glyph(.settings)
        Text(ScreenID.settings.title)
      }.padding(Metrics.small)
    }.padding(Metrics.small).frame(width: Metrics.sidebar).frame(maxHeight: .infinity).background(
      Tokens.canvas.color)
  }
}
