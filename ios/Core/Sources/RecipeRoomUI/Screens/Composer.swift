import SwiftUI

// One place to write, for a message, a comment and a reply. It draws and it
// asks; whoever owns the words decides what sending, attaching and naming do.
// The editor itself is a slot, so a plain field here and a rich one later keep
// the same frame. See `ios/DESIGN-HANDOFF.md`.

enum ComposerTool: String, CaseIterable, Sendable {
  case photos, camera, file, gif
  case format, emoji, mention, task, doc
  static let attaching: [ComposerTool] = [.photos, .camera, .file, .gif]
  static let writing: [ComposerTool] = [.format, .emoji, .mention, .task, .doc]
  var title: String {
    switch self {
    case .photos: NativeWords.photos
    case .camera: NativeWords.camera
    case .file: NativeWords.chooseFile
    case .gif: NativeWords.gif
    case .format: Words.ChatComposer.COMPOSER.showFormatting
    case .emoji: NativeWords.emoji
    case .mention: Words.ChatComposer.COMPOSER.mentionSomeone
    case .task: Words.ChatComposer.COMPOSER.mentionTask
    case .doc: Words.ChatComposer.COMPOSER.mentionDoc
    }
  }
  var icon: Icon {
    switch self {
    case .photos, .gif: .image
    case .camera: .camera
    case .file: .attachment
    case .format: .format
    case .emoji: .emoji
    case .mention: .at
    case .task: .task
    case .doc: .doc
    }
  }
}
enum ComposerFormat: String, CaseIterable, Sendable {
  case bold, italic, strike, code, link, bulleted, numbered, quote
  var title: String {
    switch self {
    case .bold: Words.ChatComposer.COMPOSER.bold
    case .italic: Words.ChatComposer.COMPOSER.italic
    case .strike: Words.ChatComposer.COMPOSER.strikethrough
    case .code: Words.ChatComposer.COMPOSER.code
    case .link: Words.ChatComposer.COMPOSER.link
    case .bulleted: Words.ChatComposer.COMPOSER.bulleted
    case .numbered: Words.ChatComposer.COMPOSER.numbered
    case .quote: Words.ChatComposer.COMPOSER.quote
    }
  }
}
struct ComposerAttachment: Identifiable, Hashable, Sendable {
  enum State: Hashable, Sendable {
    case landing(Double)
    case landed, failed
  }
  let id: String
  var name: String
  var isPicture = false
  /// A local file or a fresh link, drawn as a thumbnail.
  var picture: URL?
  var state = State.landed
}
/// Who or what `@` and `#` could mean, over the line being written.
struct ComposerSuggestion: Identifiable, Hashable, Sendable {
  let id: String
  var title: String
  var detail = ""
  var face: DisplayFace?
  var status: DisplayStatus?
  var icon = Icon.doc
}
struct ComposerState {
  enum Note: Hashable, Sendable {
    case replying(name: String, excerpt: String)
    case editing(excerpt: String)
  }
  enum Phase: Hashable, Sendable {
    case ready, sending
    /// Not sent, or nobody can say: the words stay here, with why, and the
    /// person decides whether to send them again.
    case held(String)
    /// Nothing can be written; pressing opens the web.
    case readOnly(String)
  }
  var placeholder: String
  var tools = Set(ComposerTool.allCases)
  var attachments: [ComposerAttachment] = []
  var note: Note?
  var phase = Phase.ready
  var suggestionsTitle = ""
  var suggestions: [ComposerSuggestion] = []
  /// The marks at the caret, lit in the formatting row.
  var formats: Set<ComposerFormat> = []
  var showsFormats = false
  /// Held under the send button: "Tomorrow at 9:00" and the like.
  var sendLater: [(id: String, title: String)] = []
  var canSend = false
}
struct ComposerCalls {
  var send: () -> Void = {}
  var sendLater: (String) -> Void = { _ in }
  var tool: (ComposerTool) -> Void = { _ in }
  var format: (ComposerFormat) -> Void = { _ in }
  var pick: (ComposerSuggestion) -> Void = { _ in }
  var removeAttachment: (String) -> Void = { _ in }
  var retryAttachment: (String) -> Void = { _ in }
  var cancelNote: () -> Void = {}
  var openWeb: () -> Void = {}
}

/// At rest it is one line, 44 points. Writing in it brings the tools; the field
/// grows with the words up to `lines`, then scrolls.
struct Composer<Field: View>: View {
  let state: ComposerState
  let calls: ComposerCalls
  let writing: Bool
  @ViewBuilder let field: Field
  @Environment(\.form) private var form
  @Environment(\.accessibilityReduceMotion) private var still
  private var open: Bool {
    writing || form != .compact || !state.attachments.isEmpty || state.showsFormats
  }
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.small) {
      if !state.suggestions.isEmpty { suggestions.transition(.opacity) }
      if case .readOnly(let why) = state.phase {
        readOnly(why)
      } else {
        box
      }
    }
    .animation(still ? nil : .snappy(duration: 0.22), value: open)
    .animation(still ? nil : .snappy(duration: 0.22), value: state.canSend)
    .animation(still ? nil : .snappy(duration: 0.18), value: state.suggestions)
  }
  private var box: some View {
    VStack(alignment: .leading, spacing: 0) {
      if let note = state.note { noteLine(note) }
      if !state.attachments.isEmpty { attachments }
      HStack(alignment: .bottom, spacing: 0) {
        attach
        field.roomType(.body).foregroundStyle(Tokens.ink.color).tint(Tokens.accent.color)
          .padding(.vertical, 11).frame(minHeight: Metrics.touch)
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(.leading, attachTools.isEmpty ? Metrics.medium : 0)
        if !open && state.tools.contains(.emoji) && !state.canSend { toolButton(.emoji) }
        if !open || state.canSend || writingTools.isEmpty { send }
      }
      if open && !writingTools.isEmpty {
        if state.showsFormats { formats }
        HStack(spacing: 0) {
          ForEach(writingTools, id: \.self) { toolButton($0) }
          Spacer(minLength: 0)
          if !state.canSend { send }
        }.padding(.leading, 2).transition(.opacity)
      }
      if case .held(let why) = state.phase {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
          Glyph(.warning, size: 14, color: nil)
          Text(why).fixedSize(horizontal: false, vertical: true)
          Spacer(minLength: 0)
          QuietButton(title: NativeWords.retry, color: Tokens.ink.color, action: calls.send)
        }.roomType(.meta).foregroundStyle(Tokens.due.color)
          .padding(.horizontal, Metrics.medium).padding(.bottom, 6)
      }
    }
    .background(Tokens.control.color, in: shape)
    .overlay {
      shape.strokeBorder(
        writing ? Tokens.ink3.color : Tokens.lineStrong.color, lineWidth: Metrics.line)
    }
    .contentShape(shape)
  }
  private var shape: RoundedRectangle {
    .init(cornerRadius: Metrics.touch / 2, style: .circular)
  }
  private var attachTools: [ComposerTool] { ComposerTool.attaching.filter(state.tools.contains) }
  private var writingTools: [ComposerTool] { ComposerTool.writing.filter(state.tools.contains) }

  @ViewBuilder private var attach: some View {
    if !attachTools.isEmpty {
      Menu {
        ForEach(attachTools, id: \.self) { tool in
          Button {
            calls.tool(tool)
          } label: {
            IconLabel(title: tool.title, icon: tool.icon)
          }
        }
      } label: {
        Glyph(.plus, size: 18, color: Tokens.ink2.color)
          .frame(width: Metrics.touch, height: Metrics.touch).contentShape(Rectangle())
      }
      .menuStyle(.button).buttonStyle(.plain).menuIndicator(.hidden).fixedSize()
      .accessibilityLabel(Words.Common.MAKE.attachAFile)
    }
  }
  private func toolButton(_ tool: ComposerTool) -> some View {
    IconButton(
      icon: tool.icon, label: tool.title, size: 19,
      color: tool == .format && state.showsFormats ? Tokens.ink.color : Tokens.ink2.color
    ) { calls.tool(tool) }
  }
  private var send: some View {
    Button(action: calls.send) {
      Group {
        if state.phase == .sending {
          ProgressView().controlSize(.small).tint(Tokens.onAccent.color)
        } else {
          Glyph(.send, size: 17, color: Tokens.onAccent.color).offset(x: -1, y: 1)
        }
      }
      .frame(width: 32, height: 32)
      .background(state.canSend ? Tokens.accent.color : Tokens.artEdge.color, in: Circle())
      .frame(width: Metrics.touch, height: Metrics.touch).contentShape(Rectangle())
    }
    .buttonStyle(.plain).disabled(!state.canSend || state.phase == .sending)
    .accessibilityLabel(Words.Common.BAR.send)
    .contextMenu {
      ForEach(state.canSend ? state.sendLater : [], id: \.id) { later in
        Button(later.title) { calls.sendLater(later.id) }
      }
    }
  }
  private var formats: some View {
    ScrollView(.horizontal) {
      HStack(spacing: 2) {
        ForEach(ComposerFormat.allCases, id: \.self) { format in
          let on = state.formats.contains(format)
          Button {
            calls.format(format)
          } label: {
            formatMark(format)
              .foregroundStyle(on ? Tokens.ink.color : Tokens.ink2.color)
              .frame(width: 36, height: 32)
              .background(
                on ? Tokens.sideOn.color : .clear, in: RoundedRectangle(cornerRadius: Tokens.rRow)
              ).pressable(32)
          }.buttonStyle(.plain).accessibilityLabel(format.title)
            .accessibilityAddTraits(on ? .isSelected : [])
        }
      }.padding(.horizontal, Metrics.small)
    }.scrollIndicators(.hidden).padding(.vertical, 2)
  }
  @ViewBuilder private func formatMark(_ format: ComposerFormat) -> some View {
    switch format {
    case .bold: Text("B").bold()
    case .italic: Text("I").italic()
    case .strike: Text("S").strikethrough()
    case .numbered: Text("1.")
    case .code: Glyph(.code, size: 15, color: nil)
    case .link: Glyph(.link, size: 15, color: nil)
    case .bulleted: Glyph(.list, size: 15, color: nil)
    case .quote: Glyph(.quote, size: 15, color: nil)
    }
  }
  private func noteLine(_ note: ComposerState.Note) -> some View {
    HStack(spacing: Metrics.small) {
      Glyph(isEditing(note) ? .compose : .thread, size: 15)
      VStack(alignment: .leading, spacing: 1) {
        switch note {
        case .replying(let name, let excerpt):
          Text(NativeWords.replyingTo + " " + name).fontWeight(.medium)
          Text(excerpt).lineLimit(1).foregroundStyle(Tokens.ink3.color)
        case .editing(let excerpt):
          Text(NativeWords.editingMessage).fontWeight(.medium)
          Text(excerpt).lineLimit(1).foregroundStyle(Tokens.ink3.color)
        }
      }.roomType(.meta)
      Spacer(minLength: 0)
      IconButton(icon: .close, label: NativeWords.cancel, size: 14, action: calls.cancelNote)
    }.padding(.leading, 14).overlay(alignment: .bottom) { Rule().padding(.horizontal, 14) }
  }
  private func isEditing(_ note: ComposerState.Note) -> Bool {
    if case .editing = note { return true }
    return false
  }
  private var attachments: some View {
    ScrollView(.horizontal) {
      HStack(spacing: Metrics.small) {
        ForEach(state.attachments) { item in
          AttachmentTile(
            item: item, remove: { calls.removeAttachment(item.id) },
            retry: { calls.retryAttachment(item.id) })
        }
      }.padding(Metrics.medium)
    }.scrollIndicators(.hidden)
  }
  private var suggestions: some View {
    Panel {
      if !state.suggestionsTitle.isEmpty {
        Text(state.suggestionsTitle).roomType(.meta).foregroundStyle(Tokens.ink3.color)
          .padding(.horizontal, Metrics.medium).padding(.top, 10).padding(.bottom, 2)
      }
      ScrollView {
        VStack(spacing: 0) {
          ForEach(state.suggestions) { item in
            Button {
              calls.pick(item)
            } label: {
              HStack(spacing: 10) {
                if let face = item.face {
                  Avatar(face: face)
                } else if let status = item.status {
                  StatusMark(status: status)
                } else {
                  Glyph(item.icon)
                }
                if !item.detail.isEmpty && item.face == nil {
                  Text(item.detail).roomType(.mono).foregroundStyle(Tokens.ink3.color).fixedSize()
                }
                Text(item.title).roomType(.row).lineLimit(2)
                Spacer(minLength: 0)
                if !item.detail.isEmpty && item.face != nil {
                  Text(item.detail).roomType(.meta).foregroundStyle(Tokens.ink3.color)
                }
              }.padding(.horizontal, Metrics.medium)
                .frame(maxWidth: .infinity, minHeight: Metrics.touch, alignment: .leading)
                .contentShape(Rectangle())
            }.buttonStyle(RowPress())
          }
        }
      }
      // As tall as what it found, up to four and a half rows, so a fifth shows.
      .frame(height: min(CGFloat(state.suggestions.count), 4.5) * Metrics.touch)
    }.shadow(color: .black.opacity(0.08), radius: 12, y: 4)
  }
  private func readOnly(_ why: String) -> some View {
    Button(action: calls.openWeb) {
      HStack(spacing: Metrics.small) {
        Glyph(.compose, size: 17)
        Text(why).roomType(.small).foregroundStyle(Tokens.ink3.color)
        Spacer(minLength: Metrics.small)
        Text(NativeWords.openWeb).roomType(.small).fontWeight(.medium)
          .foregroundStyle(Tokens.ink.color)
      }
      .padding(.horizontal, 14).padding(.vertical, 10).frame(minHeight: Metrics.touch)
      .background(Tokens.control.color, in: shape)
      .overlay { shape.strokeBorder(Tokens.lineStrong.color, lineWidth: Metrics.line) }
      .contentShape(shape)
    }.buttonStyle(SoftPress()).accessibilityElement(children: .combine)
  }
}

/// A picture or a file on its way into what is being written.
struct AttachmentTile: View {
  let item: ComposerAttachment
  let remove: () -> Void
  let retry: () -> Void
  var body: some View {
    Group {
      if item.isPicture {
        RoundedRectangle(cornerRadius: Tokens.rField).fill(Tokens.sunken.color)
          .overlay {
            if let picture = item.picture {
              AsyncImage(url: picture) { $0.resizable().scaledToFill() } placeholder: {
                Glyph(.image)
              }
            } else {
              Glyph(.image)
            }
          }
          .frame(width: 64, height: 64).clipShape(RoundedRectangle(cornerRadius: Tokens.rField))
      } else {
        HStack(spacing: Metrics.small) {
          Tile(icon: .doc)
          Text(item.name).roomType(.meta).lineLimit(2).frame(maxWidth: 130, alignment: .leading)
        }.padding(.leading, 10).padding(.trailing, 22).frame(height: 64)
          .background(Tokens.sunken.color, in: RoundedRectangle(cornerRadius: Tokens.rField))
      }
    }
    .overlay {
      switch item.state {
      case .landed: EmptyView()
      case .landing(let share):
        RoundedRectangle(cornerRadius: Tokens.rField).fill(Tokens.surface.color.opacity(0.6))
        ProgressLine(share: share).padding(.horizontal, 10).padding(.bottom, 8)
          .frame(maxHeight: .infinity, alignment: .bottom)
      case .failed:
        RoundedRectangle(cornerRadius: Tokens.rField).fill(Tokens.surface.color)
        Button(action: retry) {
          Text(NativeWords.retry).roomType(.caption).fontWeight(.medium)
            .foregroundStyle(Tokens.danger.color).frame(maxWidth: .infinity, maxHeight: .infinity)
            .contentShape(Rectangle())
        }.buttonStyle(.plain)
      }
    }
    .overlay {
      RoundedRectangle(cornerRadius: Tokens.rField).strokeBorder(
        item.state == .failed ? Tokens.danger.color : Tokens.line.color, lineWidth: Metrics.line)
    }
    .overlay(alignment: .topTrailing) {
      Button(action: remove) {
        Glyph(.close, size: 10, color: Tokens.onAccent.color).frame(width: 20, height: 20)
          .background(Tokens.accent.color, in: Circle()).pressable(20)
      }.buttonStyle(.plain).offset(x: 6, y: -6)
        .accessibilityLabel(NativeWords.remove + " " + item.name)
    }
    .accessibilityElement(children: .contain).accessibilityLabel(item.name)
  }
}

/// The composer with Apple's own growing field in it, for plain words.
struct PlainComposer: View {
  @Binding var text: String
  let state: ComposerState
  let calls: ComposerCalls
  var lines = 6
  /// Where it was opened to be written in, as a reply is.
  var startsFocused = false
  @FocusState private var focused: Bool
  var body: some View {
    Composer(state: state, calls: calls, writing: focused) {
      TextField(
        "", text: $text,
        prompt: Text(state.placeholder).foregroundStyle(Tokens.ink3.color), axis: .vertical
      )
      .textFieldStyle(.plain).lineLimit(1...lines).focused($focused)
      .accessibilityLabel(state.placeholder)
    }.onAppear { if startsFocused { focused = true } }
  }
}
