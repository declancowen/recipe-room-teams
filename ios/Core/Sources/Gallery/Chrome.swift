import RecipeRoomUI
import SwiftUI

// Design-only stand-ins for what iOS 27 draws itself: the floating tab bar, the
// bar's glass buttons and the iPad's floating sidebar. They are near enough to
// judge a screen by. These never belong to RecipeRoomUI's app root.
struct GalleryChrome: View {
  let screen: ScreenID
  let state: ContentState
  let form: RecipeRoomUI.Form
  var projected: ScreenData? = nil
  var data: ScreenData { projected ?? SampleData.data(for: screen, state: state) }
  private var actions: ScreenActions { SampleData.offering }
  private var showsTabs: Bool {
    form == .compact && !screen.isStandalone && !screen.isCreation && !ScreenBar.isObject(screen)
  }
  var body: some View {
    HStack(spacing: 0) {
      if form != .compact && !screen.isStandalone { sidebar }
      VStack(spacing: 0) {
        if form == .compact { statusBar }
        if !screen.isStandalone { header }
        HStack(spacing: 0) {
          if (screen == .task || screen == .taskOver) && form == .roomy {
            let beside: ScreenID = screen == .task ? .taskList : .conversation
            ScreenContent(
              screen: beside, data: SampleData.data(for: beside, state: state), actions: actions
            ).environment(\.form, beside == .taskList ? .compact : .regular)
            Rectangle().fill(Tokens.line.color).frame(width: Metrics.line)
            ScreenContent(screen: screen, data: data, actions: actions)
              .frame(width: Metrics.inspector)
          } else {
            ScreenContent(screen: screen, data: data, actions: actions)
          }
        }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      // Content runs under the bar, and the last row can still clear it.
      .safeAreaInset(edge: .bottom, spacing: 0) {
        if form == .compact && !showsTabs { home.padding(.top, 4).padding(.bottom, 8) }
        if showsTabs { Color.clear.frame(height: 83) }
      }
      .overlay(alignment: .bottom) { if showsTabs { tabs } }
    }.foregroundStyle(Tokens.ink.color).background(Tokens.chrome.color).roomType().environment(
      \.form, form)
  }
  private var statusBar: some View {
    HStack {
      Text("9:41").fontWeight(.semibold)
      Spacer()
      Image(systemName: "wifi")
      Image(systemName: "battery.100percent")
    }.roomType(.small).padding(.horizontal, Metrics.section).frame(height: 50)
  }
  private var home: some View {
    Capsule().fill(Tokens.ink.color).frame(width: 139, height: 5)
  }
  private var header: some View {
    VStack(alignment: .leading, spacing: 2) {
      HStack(spacing: Metrics.medium) {
        if !screen.isRoot {
          glass { BarItem(.back) }
        }
        Spacer(minLength: 0)
        if !(screen.isRoot && form == .compact) {
          Group {
            if screen == .conversation {
              RoomTitle(data: data) {}
            } else {
              VStack(spacing: 0) {
                HStack(spacing: 4) {
                  Text(data.title).roomType(.bar).fontWeight(.semibold).lineLimit(1)
                  if ScreenBar.isTool(screen) { Glyph(.down, size: 12) }
                }
                if ScreenBar.isTool(screen) || !data.summary.isEmpty {
                  Text(data.summary.isEmpty ? screen.title : data.summary).roomType(.caption)
                    .foregroundStyle(Tokens.ink3.color)
                }
              }
            }
          }.layoutPriority(1)
          Spacer(minLength: 0)
        }
        if hasItems {
          glass {
            ScreenBarItems(screen: screen, data: data, actions: actions)
              .menuStyle(.button).buttonStyle(.plain).frame(minWidth: 44, minHeight: 44)
          }
        } else if !screen.isRoot {
          Color.clear.frame(width: 44, height: 44)
        }
      }.padding(.horizontal, Metrics.gutter).frame(height: 54)
      if screen.isRoot && form == .compact {
        Text(data.title).roomType(.display).fontWeight(.semibold)
          .padding(.horizontal, Metrics.gutter)
        if !data.summary.isEmpty {
          Text(data.summary).roomType(.small).foregroundStyle(Tokens.ink3.color)
            .padding(.horizontal, Metrics.gutter)
        }
      }
    }.padding(.bottom, 6).frame(maxWidth: .infinity, alignment: .leading)
  }
  private var hasItems: Bool {
    screen.isRoot || ScreenBar.isTool(screen)
      || (ScreenBar.isObject(screen) && screen != .conversation)
  }
  private func glass<Items: View>(@ViewBuilder _ items: () -> Items) -> some View {
    HStack(spacing: 6, content: items).padding(.horizontal, 4)
      .background(Tokens.control.color.opacity(0.9), in: Capsule())
      .overlay { Capsule(style: .circular).strokeBorder(Tokens.line.color, lineWidth: 1) }
      .shadow(color: .black.opacity(0.06), radius: 10, y: 3)
  }
  private var tabs: some View {
    VStack(spacing: 0) {
      HStack(spacing: 0) {
        ForEach(MainTab.allCases, id: \.self) { tab in
          let on = screen.tab == tab
          VStack(spacing: 2) {
            tab.image(selected: on).font(.system(size: 20, weight: on ? .bold : .regular))
              .frame(height: 25)
              .overlay(alignment: .topTrailing) {
                if tab == .chat {
                  Text("2").font(.system(size: 11, weight: .semibold)).foregroundStyle(.white)
                    .frame(width: 17, height: 17).background(.red, in: Circle()).offset(x: 9, y: -5)
                }
              }
            Text(tab.title).font(.system(size: 10, weight: on ? .semibold : .medium))
          }
          .frame(maxWidth: .infinity).foregroundStyle(on ? Tokens.ink.color : Tokens.ink3.color)
        }
      }
      .padding(.horizontal, 8).frame(height: 62)
      .background(.regularMaterial, in: Capsule())
      .overlay { Capsule(style: .circular).strokeBorder(Tokens.line.color, lineWidth: 1) }
      .shadow(color: .black.opacity(0.1), radius: 18, y: 6)
      .padding(.horizontal, 21)
      home.padding(.top, 8).padding(.bottom, 8)
    }
  }
  private var sidebar: some View {
    VStack(alignment: .leading, spacing: 2) {
      HStack(spacing: 10) {
        Text(SampleData.workspaceName).roomType(.bar).fontWeight(.semibold)
        Glyph(.choose, size: 14)
        Spacer()
        Glyph(.collapse, size: 18)
      }.padding(.horizontal, 10).padding(.vertical, 12)
      ForEach(MainTab.allCases, id: \.self) { tab in
        let on = screen.tab == tab
        HStack(spacing: Metrics.medium) {
          tab.image(selected: on).font(.system(size: 16, weight: on ? .semibold : .regular))
            .frame(width: 24)
          Text(tab.title).fontWeight(on ? .medium : .regular)
          Spacer()
        }.padding(.horizontal, 10).frame(minHeight: 40)
          .background(
            on ? Tokens.sideOn.color : .clear, in: RoundedRectangle(cornerRadius: Tokens.rCard))
      }
      head(ScreenID.projects.title)
      ForEach(SampleData.projects) { project in
        line(project.title) { Glyph(project.mark ?? .folder, size: 17) }
      }
      head(ScreenID.conversations.title)
      ForEach(SampleData.data(for: .conversations).rows.prefix(5)) { room in
        line(room.title) { Glyph(room.icon, size: 17) }
      }
      Spacer(minLength: 0)
    }
    .roomType(.row).padding(10).frame(width: Metrics.sidebar).frame(maxHeight: .infinity)
    .background(Tokens.canvas.color, in: RoundedRectangle(cornerRadius: 26))
    .overlay { RoundedRectangle(cornerRadius: 26).strokeBorder(Tokens.line.color, lineWidth: 1) }
    .padding(10)
  }
  private func head(_ text: String) -> some View {
    Text(text).roomType(.meta).fontWeight(.semibold).foregroundStyle(Tokens.ink3.color)
      .padding(.horizontal, 10).padding(.top, 14).padding(.bottom, 4)
  }
  private func line<Mark: View>(_ text: String, @ViewBuilder mark: () -> Mark) -> some View {
    HStack(spacing: Metrics.medium) {
      mark().frame(width: 24)
      Text(text).lineLimit(1)
      Spacer(minLength: 0)
    }.padding(.horizontal, 10).frame(minHeight: 36)
  }
}
private struct BarItem: View {
  let icon: Icon
  init(_ icon: Icon) { self.icon = icon }
  var body: some View {
    Glyph(icon, size: 20, color: Tokens.ink.color).frame(width: 36, height: 44)
  }
}

/// A surface with no screen of its own, in the phone's own sheet.
struct SheetStandIn: View {
  let surface: Surface
  @State private var held: CGFloat = 0
  var body: some View {
    ZStack(alignment: .bottom) {
      Tokens.chrome.color
      if let height = surface.height {
        Color.black.opacity(0.28)
        VStack(spacing: 0) {
          Capsule().fill(Tokens.ink3.color.opacity(0.5)).frame(width: 36, height: 5)
            .padding(.top, 6)
          if !surface.title.isEmpty {
            HStack {
              round { Glyph(.close, size: 18, color: Tokens.ink.color) }
              Spacer()
              Text(surface.title).roomType(.bar).fontWeight(.semibold)
              Spacer()
              if let confirm = surface.confirm {
                Text(confirm).roomType(.small).fontWeight(.semibold)
                  .foregroundStyle(Tokens.onAccent.color).padding(.horizontal, 14)
                  .frame(minHeight: 40).background(Tokens.accent.color, in: Capsule())
              } else {
                Color.clear.frame(width: 44, height: 44)
              }
            }.padding(.horizontal, 14).padding(.vertical, 8)
          }
          // As tall as it says it is, over the home indicator, as the phone does.
          SurfaceSample(surface).onSheetHeight { held = $0 }
            .frame(height: held > 0 ? min(held, 700) : nil, alignment: .top)
        }
        .padding(.bottom, 34)
        .frame(height: held > 0 ? nil : height, alignment: .top).background(Tokens.surface.color)
        .clipShape(.rect(topLeadingRadius: 34, topTrailingRadius: 34))
      } else {
        SurfaceSample(surface).padding(.top, 48)
      }
    }.environment(\.form, .compact).roomType().foregroundStyle(Tokens.ink.color)
  }
  private func round<Mark: View>(@ViewBuilder _ mark: () -> Mark) -> some View {
    mark().frame(width: 44, height: 44).background(Tokens.control.color, in: Circle())
      .overlay { Circle().strokeBorder(Tokens.line.color, lineWidth: 1) }
  }
}
