import SwiftUI

// What a message and a comment have in common, and a comment with its answers.

/// The words of one, whatever they are made of.
struct SaidWords: View {
  let message: DisplayMessage
  let actions: ScreenActions
  var body: some View {
    if message.deleted {
      Text(NativeWords.deletedMessage).roomType(.small).italic()
        .foregroundStyle(Tokens.ink3.color)
    } else if !message.blocks.isEmpty {
      RichContent(blocks: message.blocks, actions: actions)
    } else if !message.text.isEmpty {
      Text(message.text).fixedSize(horizontal: false, vertical: true)
    }
  }
}
/// Emoji somebody put on it. Pressing one adds yours or takes it back.
struct Reactions: View {
  let message: DisplayMessage
  let actions: ScreenActions
  var body: some View {
    let marks =
      message.marks.isEmpty
      ? message.reactions.map { DisplayReaction(emoji: $0, count: 1) } : message.marks
    if !marks.isEmpty {
      Flow(spacing: 6, line: 6) {
        ForEach(marks) { mark in
          Button {
            actions.react(message.id, mark.emoji)
          } label: {
            HStack(spacing: 5) {
              Text(mark.emoji)
              if mark.count > 1 || !message.marks.isEmpty {
                Text(String(mark.count)).monospacedDigit().foregroundStyle(
                  mark.mine ? Tokens.ink.color : Tokens.ink2.color)
              }
            }
            .roomType(.meta).fontWeight(.medium).padding(.horizontal, 9).frame(minHeight: 28)
            .background(mark.mine ? Tokens.sideOn.color : Tokens.track.color, in: Capsule())
            .overlay {
              if mark.mine {
                Capsule(style: .circular).strokeBorder(Tokens.ink3.color, lineWidth: Metrics.line)
              }
            }.pressable(28)
          }.buttonStyle(SoftPress()).accessibilityAddTraits(mark.mine ? .isSelected : [])
            .disabled(!actions.offers.contains(.react) || !actions.canOffer(.react, message.id))
        }
        if actions.offers.contains(.react), actions.canOffer(.react, message.id) {
          Button {
            actions.row(.react, message.id)
          } label: {
            Glyph(.emoji, size: 16).padding(.horizontal, 8).frame(minHeight: 28)
              .background(Tokens.track.color, in: Capsule()).pressable(28)
          }.buttonStyle(SoftPress()).accessibilityLabel(NativeWords.addReaction)
        }
      }
    }
  }
}
/// Only what is not ordinary is said: on its way, or not gone.
struct Delivery: View {
  let message: DisplayMessage
  let actions: ScreenActions
  var body: some View {
    switch message.delivery {
    case .sent: EmptyView()
    case .sending:
      Text(NativeWords.sending).roomType(.meta).foregroundStyle(Tokens.ink3.color)
    case .failed:
      HStack(spacing: Metrics.medium) {
        HStack(spacing: 5) {
          Glyph(.warning, size: 14, color: nil)
          Text(NativeWords.notSent)
        }.foregroundStyle(Tokens.danger.color)
        QuietButton(title: NativeWords.retry, color: Tokens.ink.color) {
          actions.row(.retry, message.id)
        }
        QuietButton(title: NativeWords.discard) { actions.row(.discard, message.id) }
      }.roomType(.meta)
    }
  }
}
struct Byline: View {
  let message: DisplayMessage
  var body: some View {
    // Two words and a time: they wrap before either is cut.
    Flow(spacing: 6, line: 0) {
      Text(message.name).roomType(.row).fontWeight(.semibold)
      Text(message.time + (message.edited ? " · " + NativeWords.edited : "")).roomType(.meta)
        .foregroundStyle(Tokens.ink3.color)
    }.accessibilityElement(children: .combine)
  }
}

/// One comment, the answers to it, and the way to answer. Answers go one deep.
struct CommentThread: View {
  let comment: DisplayMessage
  var answers: [DisplayMessage] = []
  let actions: ScreenActions
  var body: some View {
    Panel {
      said(comment, face: Metrics.tile)
      ForEach(answers) { answer in
        Rule(inset: Metrics.medium + Metrics.tile + 10)
        said(answer, face: Metrics.face).padding(.leading, Metrics.tile + 10)
      }
      if actions.offers.contains(.reply) {
        Rule()
        Button {
          actions.row(.reply, comment.id)
        } label: {
          Text(NativeWords.leaveReply).roomType(.small).foregroundStyle(Tokens.ink3.color)
            .padding(.horizontal, Metrics.medium)
            .frame(maxWidth: .infinity, minHeight: Metrics.touch, alignment: .leading)
            .contentShape(Rectangle())
        }.buttonStyle(RowPress())
      }
    }
  }
  private func said(_ message: DisplayMessage, face: CGFloat) -> some View {
    HStack(alignment: .top, spacing: 10) {
      Button {
        actions.open(.personCard, message.face?.id)
      } label: {
        Avatar(face: message.shownFace, size: face)
      }.buttonStyle(.plain)
      VStack(alignment: .leading, spacing: 3) {
        Byline(message: message)
        SaidWords(message: message, actions: actions)
        Reactions(message: message, actions: actions).padding(.top, 5)
        Delivery(message: message, actions: actions)
      }.frame(maxWidth: .infinity, alignment: .leading)
    }
    .padding(Metrics.medium).contentShape(Rectangle())
    .opacity(message.delivery == .sending ? 0.6 : 1)
    .rowActions(message.id, menu: message.menu, offers: message.offers, actions)
    .id(message.id)
  }
}
/// Comments in their order, each with its answers under it.
struct CommentList: View {
  let messages: [DisplayMessage]
  let actions: ScreenActions
  var body: some View {
    let known = Set(messages.map(\.id))
    let heads = messages.filter { $0.parent.map { !known.contains($0) } ?? true }
    ForEach(heads) { head in
      CommentThread(
        comment: head, answers: messages.filter { $0.parent == head.id }, actions: actions)
    }
  }
}
extension DisplayMessage {
  /// Held: what may be done with it. Somebody else's words offer no Edit.
  var menu: [RowAction] {
    if deleted || delivery != .sent { return [] }
    return [.react, .reply, .copyText, .copyLink, .taskFromMessage, .markUnread]
      + (mine || offers != nil ? [.edit, .delete] : [])
  }
}
