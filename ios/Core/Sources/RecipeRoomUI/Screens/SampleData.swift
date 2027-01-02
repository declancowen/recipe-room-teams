import Foundation

public enum SampleData {
  /// Monday 4 January 2027, so a render never changes with the day it is made.
  static let today = Date(timeIntervalSince1970: 1_799_056_800)
  static let statuses: [DisplayStatus] = [
    .init(name: "Backlog", mark: "backlog", color: "grey"),
    .init(name: "Todo", mark: "open", color: "blue"),
    .init(name: "In Progress", mark: "doing", color: "orange"),
    .init(name: "In Review", mark: "review", color: "yellow"),
    .init(name: "Done", mark: "done", color: "green"),
    .init(name: "Canceled", mark: "stopped", color: "grey"),
  ]
  static let faces: [DisplayFace] = [
    .init(id: "dev", name: "Dev", tint: 3), .init(id: "robin", name: "Robin", tint: 5),
    .init(id: "sam", name: "Sam", tint: 2), .init(id: "yuki", name: "ゆき / ليلى", tint: 7),
    .init(id: "rowan", name: "Rowan Hale", tint: 0),
  ]
  static let labels: [DisplayLabel] = [
    .init(id: "menu", name: "Menu", color: "green"),
    .init(id: "front", name: "Front of house", color: "indigo"),
    .init(id: "print", name: "Print", color: "orange"),
    .init(id: "supplier", name: "Supplier", color: "teal"),
  ]
  static let fields: [TaskField] = [
    .init(.status, status: statuses[2]), .init(.due, text: "6 Jan"),
    .init(.assignee, faces: Array(faces[1...2])), .init(.priority, priority: .high),
    .init(.labels, labels: Array(labels.prefix(2))),
  ]
  static let comments: [DisplayMessage] = {
    var first = DisplayMessage(
      id: "comment-1", name: "Sam", initials: "SA", time: "2h ago",
      text: "The kitchen uses sesame oil in two of the dressings. Can we list it on the card?")
    first.face = faces[2]
    first.marks = [.init(emoji: "👍", count: 2, mine: true), .init(emoji: "👀", count: 1)]
    var answer = DisplayMessage(
      id: "comment-2", name: "Robin", initials: "RO", time: "1h ago",
      text: "Added, with a note for the bar snacks too.")
    answer.face = faces[1]
    answer.edited = true
    answer.parent = "comment-1"
    answer.mine = true
    var late = DisplayMessage(
      id: "comment-3", name: "Dev", initials: "DE", time: "Just now",
      text: "I’ll send it to the printer tonight.")
    late.face = faces[0]
    late.delivery = .failed
    return [first, answer, late]
  }()
  /// Everything a screen can offer, as it will be when sending is in.
  public static let offering: ScreenActions = {
    var actions = ScreenActions()
    actions.offers = Set(RowAction.allCases)
    actions.field = { _ in }
    actions.editWords = { _ in }
    actions.signOut = {}
    return actions
  }()
  public static let workspaceName = "Studio"
  public static let projectName = "Acme rebrand"
  public static let roomName = "# acme-rebrand-main"
  public static let handle = "ACM-4"
  public static let taskTitle = "Write the allergen card"
  public static let documentTitle = "The autumn menu"
  public static let announcementTitle = "Ready for the autumn launch"
  public static let fileName = "Autumn menu.pdf"
  public static let eventTitle = "Menu tasting"
  public static let personName = "Robin"
  public static let taskNames = [
    taskTitle, "Confirm the supplier for olive oil", "Photograph the new plates",
    "Order the autumn menus",
  ]
  public static let taskBody =
    "A clear card for the team and our guests. Confirm every ingredient with the kitchen before it goes to print."
  public static let documentBody =
    "Good food starts with the people who make it. This is the working plan for our autumn menu, from the first tasting to opening night."
  public static let longTitle =
    "Confirm every ingredient and allergen for the autumn menu with the kitchen, suppliers and front of house before the new printed menus arrive, including every seasonal special and the children's menu."
  public static let timelineDays = ["Mon 4", "Tue 5", "Wed 6", "Thu 7", "Fri 8", "Sat 9", "Sun 10"]
  private static func said(
    _ id: String, _ who: Int, _ minutes: Double, _ text: String,
    _ change: (inout DisplayMessage) -> Void = { _ in }
  ) -> DisplayMessage {
    let at = today.addingTimeInterval(minutes * 60)
    let face = faces[who]
    var message = DisplayMessage(
      id: id, name: face.name, initials: face.initials,
      time: at.formatted(.dateTime.hour().minute()), text: text)
    message.at = at
    message.face = face
    change(&message)
    return message
  }
  public static let sampleMessages: [DisplayMessage] = [
    said("message-1", 2, -1500, "The new plates are here. Two are chipped, so I’ve asked for more."),
    said("message-2", 1, -1496, "Thanks. I’ll photograph the good ones tomorrow."),
    said("message-3", 2, -90, "Morning — anything on this today?"),
    said("message-4", 2, -89, "The printer needs the allergen card by five."),
    said("message-5", 0, -74, "Here it is. Can somebody check the dressings?") {
      $0.replies = 3
      $0.repliers = [faces[1], faces[2]]
      $0.card = .init(
        id: "task-0", handle: handle, title: taskTitle, status: statuses[2], priority: .high,
        due: .init("Today"), faces: [faces[1]])
    },
    said("message-6", 1, -12, "I have the ingredient list. I’ll go through it with the kitchen.") {
      $0.startsUnread = true
      $0.marks = [.init(emoji: "👍", count: 2, mine: true), .init(emoji: "🌿", count: 1)]
    },
    said("message-7", 1, -11, "Back before four."),
    said("message-8", 2, -4, "") {
      $0.deleted = true
    },
  ]
  private static func project(
    _ id: String, _ title: String, _ key: String, _ mark: Icon, _ tint: Int,
    _ progress: DisplayProgress?
  ) -> DisplayRow {
    var row = DisplayRow(
      id: id, title: title, icon: .projects, badge: key, destination: .taskList, tint: tint)
    row.mark = mark
    row.progress = progress
    return row
  }
  public static let projects: [DisplayRow] = [
    project("acme", projectName, "ACM", .palette, 0, .init(done: 3, total: 12, late: 2)),
    project("website", "Website", "WEB", .globe, 5, .init(done: 18, total: 24)),
    project("onboarding", "Onboarding", "ONB", .rocket, 3, .init(done: 7, total: 7)),
    project("suppliers", "Suppliers and deliveries", "SUP", .briefcase, 7, nil),
  ]
  static func task(
    _ index: Int, _ title: String, _ status: Int, due: DisplayDate? = nil,
    priority: DisplayPriority? = nil, who: [Int] = [], labels wanted: [Int] = []
  ) -> DisplayRow {
    var row = DisplayRow(
      id: "task-\(index)", title: title, icon: .statusBacklog, completed: status == 4,
      destination: .task, group: statuses[status].name, labels: wanted.map { labels[$0] })
    row.status = statuses[status]
    row.handle = "ACM-\(index + 4)"
    row.due = due
    row.priority = priority
    row.faces = who.map { faces[$0] }
    return row
  }
  static let tasks: [DisplayRow] = [
    task(
      0, taskTitle, 2, due: .init("Today"), priority: .high, who: [1, 2], labels: [0, 1]),
    task(1, "Confirm the supplier for olive oil", 2, due: .init("2 Jan", isLate: true), who: [0]),
    task(2, "Photograph the new plates", 1, due: .init("6 Jan"), who: [1]),
    task(3, "Order the autumn menus", 1, priority: .urgent, labels: [2]),
    task(
      4, "Agree the opening night seating plan with front of house and the events team", 1,
      due: .init("9 Jan"), priority: .medium, who: [3, 0, 2, 1], labels: [1]),
    task(5, "Draft the thank-you note for suppliers", 0),
    task(6, "Measure the window for the new sign", 0, priority: .low),
    task(7, "Taste the squash soup", 4, who: [2]),
  ]
  public static let people: [DisplayRow] = [
    .init(
      id: "dev", title: "Dev", detail: "Owner", icon: .person, badge: "DE",
      destination: .personCard, tint: 3),
    .init(
      id: "robin", title: "Robin", detail: "Designer · Europe/Lisbon", icon: .person, badge: "RO",
      destination: .personCard, tint: 5),
    .init(
      id: "sam", title: "Sam", detail: "Chef", icon: .person, badge: "SA", destination: .personCard,
      tint: 2),
    .init(
      id: "yuki", title: "ゆき / ليلى", detail: "Front of house", icon: .person,
      destination: .personCard, tint: 7),
  ]
  public static func data(for screen: ScreenID, state: ContentState = .ready) -> ScreenData {
    var d = ScreenData()
    d.title =
      switch screen {
      case .projectHome: projectName
      case .task, .taskOver: handle
      case .conversation: roomName
      case .announcement: announcementTitle
      case .document, .version: documentTitle
      case .filePreview: fileName
      case .event: eventTitle
      case .person, .personCard: personName
      default: screen.title
      }
    d.state = state
    d.messages = sampleMessages
    d.people = people
    d.subtitle =
      [.task, .taskOver].contains(screen)
      ? taskTitle : [.document, .announcement, .version].contains(screen) ? personName : ""
    d.blocks = [
      .paragraph("one", documentBody), .heading("two", "Before opening night"),
      .bullet("three", "Confirm the supplier and the seasonal ingredients."),
      .bullet("four", "Check the allergen card with the kitchen."),
      .quote("five", "Make it clear, welcoming and easy to read."),
      .code("six", "menu: autumn\nstatus: ready for tasting"),
      .reference("seven", taskTitle, .task), .unknown("eight", "futureDiagram"),
    ]
    d.facts = [
      NativeWords.backlog, Words.Common.MORE.assigned, Words.Common.FACTS.labels,
      Words.Common.FACTS.priority, Words.Common.FACTS.due,
    ]
    d.rows = tasks
    d.groups = [2, 1, 0, 4].map {
      var head = DisplayRow(id: statuses[$0].name, title: statuses[$0].name)
      head.status = statuses[$0]
      return head
    }
    d.canComplete = true
    d.canCreate = true
    switch screen {
    case .more: d.subtitle = workspaceName
    case .myTasks:
      d.summary = Words.MyTasks.MY_TASKS.nToday("1")
      d.unreadInbox = 2
      d.groups = [
        .init(id: "overdue", title: Words.Stats.STATS.overdue, icon: .clock),
        .init(id: "today", title: Words.MyTasks.MY_TASKS.dueToday, icon: .calendar),
        .init(id: "upcoming", title: Words.Reports.REPORTS.listUpcoming, icon: .calendar),
        .init(id: "undated", title: Words.Tasks.TASKS.noDueDate, icon: .statusBacklog),
      ]
      d.rows = Array(tasks.prefix(7))
      for index in d.rows.indices {
        let due = d.rows[index].due
        d.rows[index].faces = []
        d.rows[index].group =
          due == nil
          ? "undated" : due?.isLate == true ? "overdue" : due?.text == "Today" ? "today" : "upcoming"
      }
    case .taskList, .board, .timeline, .filters, .bulk: d.title = projectName
    case .workspace:
      d.rows = [
        .init(id: "studio", title: workspaceName, icon: .projects, badge: NativeWords.done),
        .init(id: "kitchen", title: "Kitchen team", icon: .projects),
        .init(id: "design", title: "Design studio", icon: .projects),
      ]
    case .task, .taskOver:
      d.summary = projectName
      d.blocks = [.paragraph("description", taskBody)]
      d.fields = fields
      d.messages = comments
      d.steps = [
        .init(
          id: "step-1", title: "Confirm ingredients with the kitchen", icon: .statusBacklog,
          destination: .task),
        .init(
          id: "step-2", title: "Check the supplier list", icon: .statusBacklog, completed: true,
          destination: .task),
      ]
    case .projects, .projectHome:
      d.rows = projects
      d.summary = Words.App.APP.nProjects("4")
    case .search: d.rows = Array(projects.prefix(3))
    case .conversation: d.room = .init(isChannel: true, faces: [], count: 5)
    case .conversations:
      d.summary = Words.Chats.CHATS.nUnread("3")
      d.rows = [
        ("acme-rebrand-main", "Dev: Here it is. Can somebody check the dressings?", "12m ago", 2),
        ("Robin", "I’ll photograph the good ones tomorrow.", "1h ago", 1),
        ("website-main", "Sam: The new page is up.", "3h ago", 0),
        ("onboarding-main", "", "", 0), ("Sam", "See you at the tasting.", "2d ago", 0),
      ].enumerated().map { index, room in
        let direct = faces.first { $0.name == room.0 }
        var row = DisplayRow(
          id: "room-\(index)", title: room.0, icon: direct == nil ? .channel : .chat,
          destination: .conversation)
        row.excerpt = room.1
        row.time = room.2
        row.unread = room.3
        row.faces = [direct].compactMap(\.self)
        return row
      }
    case .people, .roomPeople, .person, .personCard, .seenBy, .newConversation, .docAccess:
      d.rows = people
    case .files, .deletedFiles, .shared:
      d.rows = [
        .init(
          id: "folder", title: "Kitchen", detail: "3 files", icon: .folder, destination: .files,
          tint: 2),
        .init(
          id: "doc", title: documentTitle, detail: "Robin · Updated 2m ago", icon: .doc,
          destination: .document, tint: 5),
        .init(
          id: "pdf", title: fileName, detail: "PDF · 2 MB · Sam", icon: .doc,
          destination: .filePreview, tint: 0),
        .init(
          id: "link", title: "Brand guidelines", detail: "Figma · Dev", icon: .link,
          destination: .document, tint: 7),
      ]
    case .announcements:
      var post = DisplayRow(
        id: "post", title: announcementTitle, detail: "Dev", icon: .person,
        destination: .announcement)
      post.faces = [faces[0]]
      post.time = "2h ago"
      post.excerpt = documentBody
      post.isNew = true
      d.rows = [post]
    case .inbox:
      d.rows = [
        ("Robin assigned you", taskTitle, "", "2m ago", 1, ScreenID.task),
        ("Sam mentioned you", "", "Can you check the kitchen notes?", "15m ago", 2, .conversation),
        ("Dev commented", "Order the autumn menus", "The printer needs these by Friday.", "3h ago", 0, .task),
      ].enumerated().map { index, note in
        var row = DisplayRow(
          id: "note-\(index)", title: note.0, detail: note.1, icon: .person, destination: note.5)
        row.excerpt = note.2
        row.time = note.3
        row.faces = [faces[note.4]]
        row.isNew = index < 2
        return row
      }
    case .activity:
      d.rows = [
        .init(
          title: "Robin moved it to Doing", detail: taskTitle, icon: .board, badge: "2m",
          destination: .task),
        .init(
          title: "Sam added the autumn menu", detail: documentTitle, icon: .doc, badge: "15m",
          destination: .document),
      ]
    case .calendar, .myCalendar:
      d.rows = [
        .init(
          title: eventTitle, detail: "Today · 10:00–11:00", icon: .calendar, destination: .event),
        .init(title: taskTitle, detail: "Tomorrow · All day", icon: .task, destination: .task),
      ]
    case .runs, .agents:
      d.rows = [
        .init(
          title: "Kitchen assistant", detail: "Reviewing the ingredient list", icon: .compose,
          badge: "Working", destination: .runs),
        .init(title: "Website assistant", detail: "Ready", icon: .compose, destination: .runs),
      ]
    case .versions:
      d.rows = [
        .init(
          title: "Version 3", detail: "Robin · Today, 10:12", icon: .clock, destination: .version),
        .init(title: "Version 2", detail: "Sam · Yesterday", icon: .clock, destination: .version),
      ]
    case .sessions:
      d.rows = [
        .init(title: "This device", detail: "Recipe Room · Active now", icon: .person),
        .init(title: "Safari on Mac", detail: "Last active yesterday", icon: .globe),
      ]
    case .hours:
      d.rows = [
        .init(title: "1h 30m · Robin", detail: "Checked the ingredients · Today", icon: .clock),
        .init(title: "45m · Sam", detail: "Kitchen review · Yesterday", icon: .clock),
      ]
    case .scheduled:
      d.rows = [
        .init(
          title: "The menu is ready for review.", detail: "Tomorrow, 9:00 AM · # acme-rebrand-main",
          icon: .clock, destination: .conversation)
      ]
    case .comments: d.messages = comments
    case .document, .announcement, .version:
      d.author = faces[1]
      d.writtenAt = "2h ago"
      d.messages = Array(comments.prefix(2))
    default: break
    }
    if state == .empty {
      d.rows = []
      d.groups = []
      d.messages = []
      d.blocks = []
    }
    if state == .long {
      if [.task, .taskOver].contains(screen) { d.subtitle = longTitle }
      d.rows += (0..<24).map {
        .init(
          id: "long-\($0)", title: longTitle, detail: "ゆき / ليلى · No due date",
          icon: .task, destination: .task, group: d.groups.first?.id ?? "",
          labels: (0..<10).map { .init(id: String($0), name: $0 == 0 ? longTitle : "Label \($0)") })
      }
      d.messages += (0..<24).map {
        .init(
          id: "long-message-\($0)", name: "ゆき / ليلى", initials: "ゆ", time: "6:50 PM",
          text: documentBody)
      }
      d.blocks += (0..<12).map { .paragraph("long-block-\($0)", documentBody) }
    }
    return d
  }
}
