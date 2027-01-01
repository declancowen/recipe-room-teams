// Words the design pass needs, from the web's registry where it has them.
extension NativeWords {
  public static let urgent = "Urgent"
  public static let medium = Words.Agents.AGENTS.`thinkingMedium`
  public static let low = Words.Agents.AGENTS.`thinkingLow`
  public static let start = Words.Common.FACTS.`start`
  public static let cycle = Words.Common.FACTS.`cycle`
  public static let yesterday = Words.Chat.CHAT.`yesterday`
  public static let addReaction = Words.Chat.CHAT.`addReaction`
  public static let copyText = Words.Chat.CHAT.`copyText`
  public static let makeTask = Words.Editor.EDITOR.`makeTask`
  public static let copyLink = Words.TaskDetail.TASK_DETAIL.`copyLink`
  public static let edit = Words.Common.ACTS.`edit`
  public static let edited = Words.Comments.COMMENTS.`edited`
  public static let delete = Words.Common.ACTS.`delete`
  public static let discard = "Discard"
  public static let markRead = Words.App.APP.`markRead`
  public static let markUnread = Words.App.APP.`markUnread`
  public static let sending = Words.Account.ACCOUNT.`sending`
  public static let notSent = Words.Scheduled.SCHEDULED.`notSent`
  public static let newMessages = "New"
  public static let addComment = Words.Comments.COMMENTS.`addAComment`
  public static let leaveReply = Words.Comments.COMMENTS.`leaveAReply`
  public static let markDone = "Mark as done"
  public static let reopen = "Reopen"
  public static let addMore = "Add"
  public static let addStep = Words.Common.MORE.addSubTask
  public static let camera = "Camera"
  public static let photos = "Photos"
  public static let chooseFile = "Files"
  public static let remove = "Remove"
  public static let clearDate = "No date"
  public static let save = Words.Common.MORE.`save`
  public static let cancel = Words.Common.MORE.`cancel`
  public static let create = Words.Common.MORE.`create`
  public static let clear = Words.Common.MORE.`clear`
  public static let find = Words.Common.BAR.`search`
  public static let nobody = Words.Tasks.TASKS.`noAssignee`
  public static let noPriority = Words.Tasks.TASKS.`noPriority`
  public static let noMatches = "No matches"
  public static let nextWeek = "Next week"
  public static let pickDate = "Choose a date"
  public static let tools = "Tools in this project"
  public static let members = "People"
  public static let roomDetails = "Conversation details"
  public static let signOut = Words.Common.HEADS.`signOut`
  public static let history = Words.Common.MORE.`history`
  public static let time = "Time"
  public static let replyingTo = "Replying to"
  public static let editingMessage = "Editing message"
  public static let offlineSend = "You’re offline. This is kept here until you’re back."
  public static func of(_ done: Int, _ total: Int) -> String { "\(done) of \(total)" }
  public static func late(_ count: Int) -> String { Words.Reports.REPORTS.`late`(String(count)) }
  public static func people(_ count: Int) -> String { count == 1 ? "1 person" : "\(count) people" }
  public static func selected(_ count: Int) -> String { "\(count) selected" }
  public static func addTask(to list: String) -> String { "New task in \(list)" }
}
extension NativeWords {
  public static let changedMeanwhile = "Somebody changed this while you were writing. It now reads:"
  public static let keepMine = "Keep mine"
  public static let takeTheirs = "Use theirs"
}
