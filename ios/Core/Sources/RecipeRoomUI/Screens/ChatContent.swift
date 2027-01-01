import SwiftUI

struct ConversationsContent: View {
  let data: ScreenData
  let actions: ScreenActions
  @LocalState private var unread = false
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      HStack {
        Text(Words.Chats.CHATS.nChats(String(data.rows.count))).foregroundStyle(Tokens.ink3.color)
        Spacer()
        if data.canCreate {
          RoomButton(title: Words.Chats.CHATS.start, icon: .plus, primary: true) {
            actions.open(.newConversation, nil)
          }
        }
      }
      HStack {
        Picker(ScreenID.conversations.title, selection: $unread) {
          Text(NativeWords.all).tag(false)
          Text(Words.Chats.CHATS.unread).tag(true)
        }.pickerStyle(.segmented).frame(maxWidth: Metrics.sidebar)
        Spacer()
        IconButton(icon: .check, label: Words.Chats.CHATS.markAllRead, action: actions.future)
      }
      RecordRows(
        rows: unread ? data.rows.filter { !$0.badge.isEmpty } : data.rows, actions: actions)
    }.padding(Metrics.gutter)
  }
}
struct MessageContent: View {
  let message: DisplayMessage
  let actions: ScreenActions
  var body: some View {
    HStack(alignment: .top, spacing: Metrics.medium) {
      Button {
        actions.open(.personCard, nil)
      } label: {
        Avatar(initials: message.initials, tint: message.initials == "SA" ? 2 : 3)
      }.buttonStyle(.plain).accessibilityLabel(message.name)
      VStack(alignment: .leading, spacing: Metrics.small) {
        HStack(alignment: .firstTextBaseline, spacing: Metrics.small) {
          Text(message.name).fontWeight(.semibold)
          Text(message.time).roomType(.small).foregroundStyle(Tokens.ink3.color)
        }
        if !message.deleted && !message.blocks.isEmpty {
          RichContent(blocks: message.blocks, actions: actions)
        } else {
          Text(message.deleted ? NativeWords.deletedMessage : message.text).foregroundStyle(
            message.deleted ? Tokens.ink3.color : Tokens.ink.color
          ).fixedSize(horizontal: false, vertical: true)
        }
        if message.task && !message.deleted {
          Panel {
            VStack(alignment: .leading, spacing: Metrics.medium) {
              Text(SampleData.handle).roomType(.mono).foregroundStyle(Tokens.ink3.color)
              Button {
                actions.open(.taskOver, nil)
              } label: {
                Text(SampleData.taskTitle).fontWeight(.medium).multilineTextAlignment(.leading)
                  .foregroundStyle(Tokens.ink.color)
              }.buttonStyle(.plain)
              HStack {
                Chip(text: NativeWords.backlog, icon: .statusBacklog)
                Glyph(.priority)
              }
            }.padding(Metrics.medium)
          }
        }
        if !message.reactions.isEmpty {
          ViewThatFits(in: .horizontal) {
            HStack { ForEach(message.reactions, id: \.self) { Chip(text: $0, icon: .emoji) } }
            VStack(alignment: .leading) {
              ForEach(message.reactions, id: \.self) { Chip(text: $0, icon: .emoji) }
            }
          }
        }
        if message.replies > 0 {
          Button {
            actions.open(.thread, message.id)
          } label: {
            Text(NativeWords.replies(message.replies)).roomType(.small).foregroundStyle(
              Tokens.accent.color
            ).frame(minHeight: Metrics.touch, alignment: .leading)
          }.buttonStyle(.plain)
        }
      }.frame(maxWidth: .infinity, alignment: .leading)
    }.foregroundStyle(Tokens.ink.color).padding(.vertical, Metrics.small)
  }
}
struct ComposerContent: View {
  let placeholder: String
  let actions: ScreenActions
  @LocalState private var text = ""
  var body: some View {
    Panel {
      VStack(alignment: .leading, spacing: Metrics.small) {
        TextField(placeholder, text: $text, axis: .vertical).disabled(actions.writesOnWeb)
          .textFieldStyle(.plain).lineLimit(2...6)
          .foregroundStyle(Tokens.ink.color)
        if actions.writesOnWeb {
          Text(NativeWords.readOnly).roomType(.caption).foregroundStyle(Tokens.ink3.color)
        }
        HStack(spacing: Metrics.tiny) {
          IconButton(
            icon: .attachment, label: Words.Common.MAKE.attachAFile, action: actions.future)
          IconButton(icon: .compose, label: Words.Common.WRITING.bold, action: actions.future)
          IconButton(icon: .emoji, label: NativeWords.emoji) { actions.open(.emoji, nil) }
          Spacer(minLength: 0)
          IconButton(icon: .more, label: ScreenID.more.title, action: actions.future)
          Button(action: actions.future) {
            Image(systemName: Icon.send.symbol).foregroundStyle(Tokens.onAccent.color).frame(
              width: Metrics.touch, height: Metrics.touch
            ).background(Tokens.accent.color).clipShape(Circle())
          }.buttonStyle(.plain).accessibilityLabel(
            actions.writesOnWeb ? NativeWords.openWeb : Words.Common.BAR.send)
        }
      }.padding(Metrics.small)
    }
  }
}
struct ConversationContent: View {
  let screen: ScreenID
  let data: ScreenData
  let actions: ScreenActions
  var scrolls = true
  @LocalState private var visibleMessage: String?
  @LocalState private var atBottom = true
  @LocalState private var positioned: String?
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack {
        ForEach(Array(data.people.prefix(3))) { person in
          Avatar(initials: person.badge, tint: person.tint)
        }
        Spacer(minLength: 0)
        IconButton(icon: .search, label: ScreenID.findRoom.title) { actions.open(.findRoom, nil) }
        IconButton(icon: .image, label: ScreenID.shared.title) { actions.open(.shared, nil) }
        IconButton(icon: .bell, label: ScreenID.notify.title) { actions.open(.notify, nil) }
        IconButton(icon: .settings, label: ScreenID.roomPeople.title) {
          actions.open(.roomPeople, nil)
        }
      }.padding(.horizontal, Metrics.gutter)
      Rule()
      if !scrolls {
        history
      } else {
        ScrollViewReader { reader in
          ScrollView {
            history

          }.defaultScrollAnchor(.bottom, for: .initialOffset)
            .scrollPosition(id: $visibleMessage, anchor: .top)
            .onScrollGeometryChange(for: Bool.self) { geometry in
              geometry.contentOffset.y + geometry.containerSize.height >= geometry.contentSize
                .height - Metrics.touch
            } action: { _, value in
              atBottom = value
              if value { actions.readLatest() }
            }
            .onChange(of: data.messages.map(\.id)) { _, ids in
              if let anchor = data.anchor, positioned != anchor, ids.contains(anchor) {
                positioned = anchor
                reader.scrollTo(anchor, anchor: .center)
              }
            }
            .onChange(of: data.messages.last?.id) { _, id in
              if atBottom, let id, data.anchor == nil {
                reader.scrollTo(id, anchor: .bottom)
                actions.readLatest()
              }
            }
        }
      }
      ComposerContent(
        placeholder: screen == .thread ? Words.Common.BAR.reply : NativeWords.messagePlaceholder,
        actions: actions
      ).padding(Metrics.gutter)
    }
  }
  private var history: some View {
    LazyVStack(alignment: .leading, spacing: Metrics.medium) {
      Button(NativeWords.earlier, action: actions.earlier).roomType(.small).foregroundStyle(
        Tokens.ink3.color
      ).padding(Metrics.medium)
      HStack {
        Rule()
        Text(NativeWords.today).roomType(.small).foregroundStyle(Tokens.ink3.color)
        Rule()
      }.padding(.vertical, Metrics.small)
      ForEach(data.messages) { message in
        MessageContent(message: message, actions: actions).id(message.id)
      }
      if data.hasNewer {
        RoomButton(title: NativeWords.newer, action: actions.newer)
        Button(NativeWords.recent, action: actions.recent).frame(minHeight: Metrics.touch)
      }
    }.scrollTargetLayout().padding(Metrics.gutter).frame(maxWidth: Tokens.measure).frame(
      maxWidth: .infinity)
  }

}
