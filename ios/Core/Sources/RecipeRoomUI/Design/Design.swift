import CoreText
import SwiftUI

public enum Form: String, Sendable {
  case compact, regular, roomy
  public static func at(width: CGFloat) -> Form {
    width < 640 ? .compact : width >= 1000 ? .roomy : .regular
  }
}
private struct OfflineBandKey: EnvironmentKey { static let defaultValue = true }
private struct FormKey: EnvironmentKey { static let defaultValue = Form.compact }
private struct ScaleKey: EnvironmentKey { static let defaultValue: CGFloat = 1 }
extension EnvironmentValues {
  public var roomShowsOfflineBand: Bool {
    get { self[OfflineBandKey.self] }
    set { self[OfflineBandKey.self] = newValue }
  }
  public var form: Form {
    get { self[FormKey.self] }
    set { self[FormKey.self] = newValue }
  }
  public var roomTextScale: CGFloat {
    get { self[ScaleKey.self] }
    set { self[ScaleKey.self] = newValue }
  }
}
public enum Metrics {
  public static let tiny = Tokens.gutter / 6
  public static let small = Tokens.gutter / 3
  public static let medium = Tokens.gutter / 2
  public static let gutter = Tokens.gutter * 2 / 3
  public static let large = Tokens.gutter
  public static let section = Tokens.gutter * 1.5
  public static let touch: CGFloat = 44
  public static let sidebar: CGFloat = 248
  public static let inspector: CGFloat = 460
  public static let composer: CGFloat = 88
  public static let icon: CGFloat = Tokens.textXl
  public static let avatar: CGFloat = Tokens.controlH
  public static let line: CGFloat = 1
}
public enum TypeStyle { case body, small, caption, title, display, heading, mono }
public enum Type {
  public static func font(_ style: TypeStyle, form: Form, scale: CGFloat = 1) -> Font {
    let size: CGFloat
    switch style {
    case .body: size = form == .compact ? Tokens.textLg : Tokens.textBase
    case .small: size = Tokens.textMd
    case .caption: size = Tokens.textXs
    case .title: size = Tokens.textTitle
    case .display: size = Tokens.textDisplay
    case .heading: size = Tokens.textXl
    case .mono: size = Tokens.textSm
    }
    return style == .mono
      ? .system(size: size * scale, design: .monospaced)
      : .custom("Geist-Regular", size: size * scale, relativeTo: .body)
  }
  public static func registerFonts() {
    // Each weight the web draws is its own face: one file alone has no true
    // semibold, and headings came out as regular.
    for name in ["Geist-Regular", "Geist-Medium", "Geist-SemiBold", "GeistMono-Regular"] {
      if let url = Bundle.module.url(forResource: name, withExtension: "ttf") {
        CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
      }
    }
  }
}
private struct RoomType: ViewModifier {
  @Environment(\.form) var form
  @Environment(\.roomTextScale) var scale
  let style: TypeStyle
  func body(content: Content) -> some View {
    content.font(Type.font(style, form: form, scale: scale))
  }
}
extension View {
  public func roomType(_ style: TypeStyle = .body) -> some View { modifier(RoomType(style: style)) }
}

public enum Icon: String, CaseIterable, Sendable {
  case task, projects, chat, search, more, bell, person, people, settings, plus, close, back, next,
    send, attachment, calendar, doc, board, timeline, reports, check, statusBacklog, priority,
    label, clock, thread, emoji, globe, link, warning, archive, folder, expand, collapse, filter,
    compose, image, play
  public var symbol: String {
    switch self {
    case .task: "checkmark.circle"
    case .projects, .folder: "folder"
    case .chat: "bubble.left.and.bubble.right"
    case .search: "magnifyingglass"
    case .more: "ellipsis"
    case .bell: "bell"
    case .person: "person"
    case .people: "person.2"
    case .settings: "gearshape"
    case .plus: "plus"
    case .close: "xmark"
    case .back: "chevron.left"
    case .next: "chevron.right"
    case .send: "paperplane.fill"
    case .attachment: "paperclip"
    case .calendar: "calendar"
    case .doc: "doc.text"
    case .board: "rectangle.split.3x1"
    case .timeline: "chart.bar.xaxis"
    case .reports: "chart.bar"
    case .check: "checkmark"
    case .statusBacklog: "circle.dashed"
    case .priority: "line.3.horizontal.decrease"
    case .label: "tag"
    case .clock: "clock"
    case .thread: "text.bubble"
    case .emoji: "face.smiling"
    case .globe: "globe"
    case .link: "link"
    case .warning: "exclamationmark.triangle"
    case .archive: "archivebox"
    case .expand: "arrow.up.left.and.arrow.down.right"
    case .collapse: "sidebar.right"
    case .filter: "slider.horizontal.3"
    case .compose: "square.and.pencil"
    case .image: "photo"
    case .play: "play.circle"
    }
  }
}
public struct Glyph: View {
  let icon: Icon
  public init(_ icon: Icon) { self.icon = icon }
  public var body: some View {
    Image(systemName: icon.symbol).foregroundStyle(Tokens.ink3.color).accessibilityHidden(true)
  }
}
public enum NativeWords {
  public static let runs = "Agent runs"
  public static let approval = "Approval needed"
  public static let reactions = "Reactions"
  public static let emoji = Words.ChatComposer.COMPOSER.`emoji`
  public static let gif = Words.ChatComposer.COMPOSER.`gif`
  public static let shared = "Shared media, files and links"
  public static let newConversation = Words.Channels.CHANNELS.`newConversation`
  public static let scheduled = Words.App.APP.`scheduledMessages`
  public static let reminder = Words.Remind.REMIND.`remindMe`
  public static let seenBy = Words.Seen.MESSAGE_SEEN.`seenBy`
  public static let leaveRoom = "Leave conversation"
  public static let announcements = Words.Tools.TOOLS.`posts`
  public static let files = Words.Chat.CHAT.`sharedFiles`
  public static let versions = Words.VersionHistory.VERSION_HISTORY.`title`
  public static let docAccess = "Who can read and edit"
  public static let agents = Words.Agents.AGENTS.`head`
  public static let quietHours = Words.Account.ACCOUNT.`quietHours`
  public static let device = Words.Account.ACCOUNT.`thisDevice`
  public static let about = "About"
  public static let backlog = "Backlog"
  public static let doing = "Doing"
  public static let done = Words.Account.ACCOUNT.`done`
  public static let today = Words.Chat.CHAT.`today`
  public static let tomorrow = Words.Calendar.CALENDAR.`tomorrow`
  public static let high = Words.Agents.AGENTS.`thinkingHigh`
  public static let projectName = Words.New.NEW.`projectName`
  public static let taskTitle = Words.New.NEW.`taskTitle`
  public static let email = Words.Access.ACCESS.`email`
  public static let password = Words.Access.ACCESS.`password`
  public static let code = Words.Common.WRITING.`code`
  public static let description = Words.Agents.AGENTS.`descriptionLabel`
  public static let deletedMessage = Words.Chat.CHAT.`wasDeleted`
  public static let messagePlaceholder = "Message main"
  public static let commentPlaceholder = Words.Comments.COMMENTS.`addAComment`
  public static let title = Words.Account.ACCOUNT.`title`
  public static let name = Words.Account.ACCOUNT.`name`
  public static let when = "When"
  public static let all = Words.Activity.ACTIVITY.`all`
  public static let archived = Words.Common.HEADS.`archived`
  public static let filter = Words.Docs.DOCS.`filter`
  public static let select = "Select"
  public static let createMore = Words.New.NEW.`createMore`
  public static let discussion = "Discussion"
  public static let replyCount = "3 replies"
  public static func replies(_ count: Int) -> String { Words.Chat.CHAT.replies(String(count)) }
  public static let newer = "Load newer messages"
  public static let recent = Words.Chat.CHAT.toRecent
  public static let loadMore = "Load more"
  public static let earlier = "Load earlier messages"
  public static let channel = Words.Channels.CHANNELS.`channel`
  public static let direct = Words.Channels.CHANNELS.`directMessage`
  public static let channelName = Words.Channels.CHANNELS.`nameExample`
  public static let signInUnreachable =
    "Couldn’t reach Recipe Room. Check your connection and try again."
  public static let signInNotKept = "This device couldn’t save your sign-in. Try again."
  public static let interfaceLanguage = Words.Account.ACCOUNT.`interfaceLanguage`
  public static let english = "English"
  public static let sampleMonth = "January 2027"
  public static let previous = Words.Doc.DOC.`previous`
  public static let next = Words.Doc.DOC.`next`
  public static let weekdays = ["M", "T", "W", "T", "F", "S", "S"]
  public static let reportLabels = ["Open", "Overdue", "This week", "Unassigned", "Finished"]
  public static let workload = Words.Reports.REPORTS.`workload`
  public static let openTasks = Words.Common.HEADS.`onThem`
  public static let designer = "Designer"
  public static let localTime = "4:12 PM local time · Europe/Lisbon"
  public static let sharedProjects = Words.PersonCard.PERSON_CARD.`projectsYouShare`
  public static let goTo = Words.Palette.PALETTE.`goTo`
  public static let apply = Words.Editor.EDITOR.`apply`
  public static let searchEmoji = Words.Emoji.EMOJI.`search`
  public static let sampleEmoji = ["👍", "👀", "✅", "🎉", "❤️", "🍲", "🌿", "✨", "🚀", "😊", "🙏", "💬"]
  public static let approvalBody =
    "The ingredient list is ready. May I prepare the final allergen card?"
  public static let approve = Words.Access.ACCESS.`approve`
  public static let decline = Words.TaskDetail.TASK_DETAIL.`triageDecline`
  public static let eventWhen = "Today · 10:00–11:00 · Europe/Lisbon"
  public static let readers = "Who can read"
  public static let editors = Words.FileDetail.FILE_DETAIL.`whoCanEdit`
  public static let everyone = "Everyone in the project"
  public static let onlyMe = Words.Agents.AGENTS.`givesMe`
  public static let chosen = Words.Agents.AGENTS.`givesChosen`
  public static let everyMessage = "Every message"
  public static let mentionsOnly = Words.Channels.CHANNELS.`mentionsOnly`
  public static let nothing = "Nothing"
  public static let leaveBody = "You can still read this conversation after leaving."
  public static let filePreviewHint = "Files open in the system preview on iPhone and iPad."
  public static let notHere = "Not here"
  public static let timelineWide = "Open a wider window to see the timeline."
  public static let timelineHint = "Dated work, arranged by week."
  public static let chat = Words.Chats.CHATS.head
  public static let product = "Recipe Room"
  public static let update = "Update Recipe Room"
  public static let updateBody = "This needs a newer version of the app."
  public static let serverUpdate = "The server needs an update first"
  public static let retry = Words.Docs.DOCS.`tryAgain`
  public static let readOnly = "Reading only in this build"
  public static let webEditor = "This block needs the web"
  public static let openWeb = "Open on the web"
  public static let openingWorkspace = "A workspace is already opening."
  public static let noKept = "Nothing has been loaded on this device yet."
  public static let design = "Screen gallery"
  public static let loading = Words.Common.MORE.`loading`
  public static let empty = "Nothing here yet"
  public static let error = "Couldn’t load this. Try again."
  public static let diagnostics = "Diagnostics"
  public static let source = "Source code"
  public static let serverVersion = "Server version"
  public static let apiVersion = "API version"
  public static let clearKept = "Clear kept data"
  public static let notReleased = "Development build · not uploaded"
  public static var buildDescription: String {
    guard
      let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString")
        as? String,
      let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String
    else { return notReleased }
    return version + " (" + build + ") · " + notReleased
  }
}
public struct ColorSheet: View {
  public init() {}
  public var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: Metrics.large) {
        Text(NativeWords.product).roomType(.display)
        ForEach(["canvas", "surface", "ink", "accent"], id: \.self) { name in
          HStack {
            Rectangle().fill(color(name)).frame(width: Metrics.touch, height: Metrics.touch)
            Text(name)
          }
        }
        ForEach(Icon.allCases, id: \.self) { icon in
          HStack {
            Glyph(icon)
            Text(icon.rawValue)
          }
        }
      }.padding(Metrics.large).frame(maxWidth: .infinity, alignment: .leading)
    }.frame(maxWidth: .infinity, maxHeight: .infinity).foregroundStyle(Tokens.ink.color).background(
      Tokens.canvas.color
    ).roomType()
  }
  private func color(_ name: String) -> Color {
    switch name {
    case "surface": Tokens.surface.color
    case "ink": Tokens.ink.color
    case "accent": Tokens.accent.color
    default: Tokens.canvas.color
    }
  }
}
