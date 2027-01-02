import SwiftUI

struct ConversationsContent: View {
  let data: ScreenData
  let actions: ScreenActions
  @LocalState private var unread = false
  var body: some View {
    let waiting = data.rows.filter { $0.unread > 0 || !$0.badge.isEmpty }
    VStack(alignment: .leading, spacing: 0) {
      Segments(
        options: [
          (false, NativeWords.all, nil),
          (true, Words.Chats.CHATS.unread + (waiting.isEmpty ? "" : " \(waiting.count)"), nil),
        ], selection: $unread, fills: true
      ).frame(maxWidth: Metrics.inspector).padding(.horizontal, Metrics.gutter)
        .padding(.vertical, Metrics.small)
      if unread && waiting.isEmpty {
        EmptyContent(title: Words.Chats.CHATS.noUnread, bodyText: "", art: .talk)
      } else {
        RecordRows(
          rows: unread ? waiting : data.rows, actions: actions, boxed: false,
          leading: [.markRead, .markUnread], trailing: [.mute],
          menu: [.markRead, .markUnread, .mute, .copyLink])
      }
    }
  }
}

// MARK: One conversation

/// What is drawn between two messages, and whether a message begins a run.
/// Without moments nothing is claimed: no day is named and nothing is joined.
enum ChatLine: Identifiable {
  case day(String)
  case unread
  case message(DisplayMessage, leads: Bool)
  var id: String {
    switch self {
    case .day(let name): "day-" + name
    case .unread: "unread"
    case .message(let message, _): message.id
    }
  }
  static func lines(_ messages: [DisplayMessage], today: Date = .now) -> [ChatLine] {
    var lines = [ChatLine]()
    var before: DisplayMessage?
    let calendar = Calendar.current
    for message in messages {
      var leads = true
      let newDay =
        message.at.map { at in before?.at.map { !calendar.isDate($0, inSameDayAs: at) } ?? true }
        ?? false
      if newDay, let at = message.at {
        lines.append(.day(NativeDates.separator(at, today: today)))
      }
      if message.startsUnread { lines.append(.unread) }
      if let before, !newDay, !message.startsUnread, before.shownFace.id == message.shownFace.id,
        !before.deleted, before.card == nil, before.replies == 0,
        let from = before.at, let to = message.at, to.timeIntervalSince(from) < 300
      {
        leads = false
      }
      lines.append(.message(message, leads: leads))
      before = message
    }
    return lines
  }
}
struct MessageContent: View {
  let message: DisplayMessage
  var leads = true
  let actions: ScreenActions
  var body: some View {
    HStack(alignment: .top, spacing: 10) {
      if leads {
        Button {
          actions.open(.personCard, message.face?.id)
        } label: {
          Avatar(face: message.shownFace, size: 32)
        }.buttonStyle(.plain)
      } else {
        Color.clear.frame(width: 32, height: 1)
      }
      VStack(alignment: .leading, spacing: 3) {
        if leads { Byline(message: message) }
        SaidWords(message: message, actions: actions)
        if let card = message.card { TaskCard(card: card, actions: actions).padding(.top, 5) }
        Reactions(message: message, actions: actions).padding(.top, 5)
        if message.replies > 0 {
          Button {
            actions.open(.thread, message.id)
          } label: {
            HStack(spacing: 6) {
              Faces(faces: message.repliers, size: 20)
              Text(NativeWords.replies(message.replies)).roomType(.small).fontWeight(.medium)
              Glyph(.next, size: 13)
            }.frame(minHeight: Metrics.control).pressable()
          }.buttonStyle(SoftPress())
        }
        Delivery(message: message, actions: actions)
      }.frame(maxWidth: .infinity, alignment: .leading)
    }
    .padding(.horizontal, Metrics.gutter).padding(.top, leads ? 10 : 2).padding(.bottom, 2)
    .contentShape(Rectangle()).opacity(message.delivery == .sending ? 0.6 : 1)
    .foregroundStyle(Tokens.ink.color).accessibilityElement(children: .contain)
    .accessibilityLabel(message.name + ", " + message.time)
    .rowActions(
      message.id, trailing: message.deleted ? [] : [.reply, .react], menu: message.menu,
      offers: message.offers, actions)
  }
}
/// The task a message names, as its own small card.
struct TaskCard: View {
  let card: DisplayTaskCard
  let actions: ScreenActions
  var body: some View {
    Button {
      actions.open(.taskOver, card.id)
    } label: {
      Panel {
        HStack(alignment: .top, spacing: 10) {
          if let status = card.status {
            StatusMark(status: status).padding(.top, 1)
          } else {
            Glyph(.task).padding(.top, 1)
          }
          VStack(alignment: .leading, spacing: 5) {
            Text(card.title).roomType(.row).fontWeight(.medium).multilineTextAlignment(.leading)
              .fixedSize(horizontal: false, vertical: true)
            HStack(spacing: Metrics.small) {
              Text(card.handle).roomType(.mono).foregroundStyle(Tokens.ink3.color)
              if let priority = card.priority { PriorityMark(priority: priority, size: 14) }
              if let due = card.due {
                Text(due.text).roomType(.meta)
                  .foregroundStyle(due.isLate ? Tokens.due.color : Tokens.ink3.color)
              }
            }
          }
          Spacer(minLength: 0)
          Faces(faces: card.faces, size: 22)
        }.padding(Metrics.medium)
      }.frame(maxWidth: 420)
    }.buttonStyle(SoftPress()).accessibilityElement(children: .combine)
  }
}
/// The composer the app gives a screen, or the one that stands for it: where
/// nothing can be written yet, it says so and opens the web.
struct ComposerContent: View {
  let placeholder: String
  let actions: ScreenActions
  @LocalState private var text = ""
  var body: some View {
    if let composer = actions.composer {
      composer
    } else {
      PlainComposer(text: $text, state: state, calls: .init(openWeb: actions.future))
    }
  }
  private var state: ComposerState {
    var state = ComposerState(placeholder: placeholder)
    state.canSend = !text.isEmpty
    state.phase = actions.writesOnWeb ? .readOnly(NativeWords.readOnly) : .ready
    return state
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
    if scrolls {
      ScrollViewReader { reader in
        ScrollView { history }
          .defaultScrollAnchor(.bottom, for: .initialOffset)
          .defaultScrollAnchor(.bottom, for: .alignment)
          .scrollDismissesKeyboard(.interactively).swipeActionsContainer()
          .scrollPosition(id: $visibleMessage, anchor: .top)
          .onScrollGeometryChange(for: Bool.self, of: Self.showsLatest) { _, value in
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
          .overlay(alignment: .bottom) {
            if data.hasNewer || !atBottom { toRecent(reader) }
          }
          .safeAreaInset(edge: .bottom, spacing: 0) { composer }
      }
    } else {
      VStack(spacing: 0) {
        history
        composer
      }
    }
  }
  /// Whether the newest message can be seen: by what is not behind the bars, and
  /// always in a room too short to scroll.
  nonisolated static func showsLatest(_ room: ScrollGeometry) -> Bool {
    room.contentSize.height <= room.visibleRect.height
      || room.visibleRect.maxY >= room.contentSize.height - 44
  }
  private var composer: some View {
    ComposerContent(
      placeholder: screen == .thread ? NativeWords.leaveReply : NativeWords.messagePlaceholder,
      actions: actions
    ).padding(.horizontal, Metrics.medium).padding(.vertical, Metrics.small)
      .frame(maxWidth: Tokens.measure).frame(maxWidth: .infinity).background(Tokens.chrome.color)
  }
  private func toRecent(_ reader: ScrollViewProxy) -> some View {
    Button {
      if data.hasNewer {
        actions.recent()
      } else if let last = data.messages.last?.id {
        withAnimation { reader.scrollTo(last, anchor: .bottom) }
      }
    } label: {
      HStack(spacing: 6) {
        Glyph(.down, size: 14, color: nil)
        Text(NativeWords.recent).roomType(.meta).fontWeight(.medium)
      }.padding(.horizontal, Metrics.medium).frame(minHeight: 32)
        .background(Tokens.float.color, in: Capsule())
        .overlay { Capsule(style: .circular).strokeBorder(Tokens.lineStrong.color, lineWidth: Metrics.line) }
        .shadow(color: .black.opacity(0.1), radius: 8, y: 2).pressable(32)
    }.buttonStyle(SoftPress()).padding(.bottom, Metrics.small).transition(.opacity)
  }
  private var history: some View {
    LazyVStack(alignment: .leading, spacing: 0) {
      if data.hasMore {
        QuietButton(title: NativeWords.earlier, color: Tokens.ink3.color, action: actions.earlier)
          .frame(maxWidth: .infinity)
      }
      ForEach(ChatLine.lines(data.messages)) { line in
        switch line {
        case .day(let name): separator(name, color: Tokens.line.color, ink: Tokens.ink3.color)
        case .unread:
          separator(
            NativeWords.newMessages, color: Tokens.danger.color.opacity(0.5),
            ink: Tokens.danger.color)
        case .message(let message, let leads):
          MessageContent(message: message, leads: leads, actions: actions).id(message.id)
          if screen == .thread && message.id == data.messages.first?.id && data.messages.count > 1 {
            separator(
              NativeWords.replies(data.messages.count - 1), color: Tokens.line.color,
              ink: Tokens.ink3.color)
          }
        }
      }
      if data.hasNewer {
        QuietButton(title: NativeWords.newer, color: Tokens.ink3.color, action: actions.newer)
          .frame(maxWidth: .infinity)
      }
    }.scrollTargetLayout().padding(.vertical, Metrics.small).frame(maxWidth: Tokens.measure)
      .frame(maxWidth: .infinity)
  }
  private func separator(_ text: String, color: Color, ink: Color) -> some View {
    HStack(spacing: Metrics.medium) {
      Rectangle().fill(color).frame(height: Metrics.line)
      Text(text).roomType(.meta).foregroundStyle(ink).fixedSize()
      Rectangle().fill(color).frame(height: Metrics.line)
    }.padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.small)
      .accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
  }
}
/// Everything a room holds besides its words, behind its name in the bar.
struct RoomDetails: View {
  let data: ScreenData
  let actions: ScreenActions
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      RecordRows(
        rows: [ScreenID.findRoom, .shared, .notify].map {
          .init(id: $0.rawValue, title: $0.title, icon: $0.glyph, destination: $0)
        }, actions: actions)
      VStack(alignment: .leading, spacing: Metrics.small) {
        SectionLabel(text: NativeWords.members, count: data.rows.count)
          .padding(.leading, Metrics.medium)
        RecordRows(rows: data.rows, actions: actions)
      }
      QuietButton(title: NativeWords.leaveRoom, color: Tokens.danger.color) {
        actions.open(.leaveRoom, nil)
      }.padding(.leading, Metrics.medium)
    }.padding(Metrics.gutter)
  }
}
