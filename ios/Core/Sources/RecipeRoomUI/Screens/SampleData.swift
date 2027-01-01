import Foundation

public enum SampleData {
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
  public static let sampleMessages: [DisplayMessage] = [
    .init(
      id: "message-1", name: "Sam", initials: "SA", time: "6:37 PM",
      text: "Morning — anything on this today?"),
    .init(
      id: "message-2", name: "Dev", initials: "DE", time: "6:40 PM",
      text: "Can you look at ACM-4 Write the allergen card", replies: 3, task: true),
    .init(
      id: "message-3", name: "Robin", initials: "RO", time: "6:42 PM",
      text: "I have the ingredient list. I’ll check it with the kitchen this afternoon."),
    .init(
      id: "message-4", name: "Sam", initials: "SA", time: "6:45 PM", text: "", replies: 1,
      deleted: true),
  ]
  public static let projects: [DisplayRow] = [
    .init(
      id: "onboarding", title: "Onboarding", icon: .reports, badge: "ONB",
      destination: .projectHome, tint: 1),
    .init(
      id: "website", title: "Website", icon: .globe, badge: "WEB", destination: .taskList, tint: 5),
    .init(
      id: "acme", title: projectName, icon: .projects, badge: "ACM · 0/4", destination: .taskList,
      tint: 0),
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
    d.rows = taskNames.enumerated().map {
      .init(
        id: "task-\($0.offset)", title: $0.element, detail: "ACM-\($0.offset+1)",
        icon: .statusBacklog, destination: .task)
    }
    d.canComplete = true
    d.canCreate = true
    switch screen {
    case .more: d.subtitle = workspaceName
    case .myTasks:
      d.groups = [.init(id: "undated", title: Words.Tasks.TASKS.noDueDate)]
      for index in d.rows.indices { d.rows[index].group = "undated" }
    case .workspace:
      d.rows = [
        .init(id: "studio", title: workspaceName, icon: .projects, badge: NativeWords.done),
        .init(id: "kitchen", title: "Kitchen team", icon: .projects),
        .init(id: "design", title: "Design studio", icon: .projects),
      ]
    case .task, .taskOver:
      d.blocks = [.paragraph("description", taskBody)]
      d.steps = [
        .init(
          id: "step-1", title: "Confirm ingredients with the kitchen", icon: .statusBacklog,
          destination: .task),
        .init(
          id: "step-2", title: "Check the supplier list", icon: .statusBacklog, completed: true,
          destination: .task),
      ]
    case .projects, .projectHome, .search: d.rows = projects
    case .conversations:
      d.rows = [
        "acme-rebrand-main", "acme-rebrand-launch", "website-main", "website-brief",
        "onboarding-main",
      ].enumerated().map {
        .init(
          id: "room-\($0.offset)", title: $0.element, icon: .chat,
          badge: $0.offset == 1 || $0.offset == 3 ? "1" : "", destination: .conversation)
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
      d.rows = [
        .init(
          id: "post", title: announcementTitle, detail: "Dev · Today", icon: .bell,
          destination: .announcement)
      ]
    case .inbox:
      d.rows = [
        .init(
          id: "note-1", title: "Robin assigned you", detail: taskTitle, icon: .person, badge: "2m",
          destination: .task, tint: 5),
        .init(
          id: "note-2", title: "Sam mentioned you", detail: "Can you check the kitchen notes?",
          icon: .chat, badge: "15m", destination: .conversation, tint: 2),
      ]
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
    case .comments: d.messages = Array(sampleMessages.prefix(3))
    default: break
    }
    if state == .empty {
      d.rows = []
      d.messages = []
      d.blocks = []
    }
    if state == .long {
      if [.task, .taskOver].contains(screen) { d.subtitle = longTitle }
      d.rows += (0..<24).map {
        .init(
          id: "long-\($0)", title: longTitle, detail: "ゆき / ليلى · No due date",
          icon: .task, destination: .task,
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
