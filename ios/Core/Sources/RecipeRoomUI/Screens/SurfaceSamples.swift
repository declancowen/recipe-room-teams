import SwiftUI

/// The surfaces that have no screen of their own, for Gallery to draw. `height`
/// is how much of the phone the sheet takes; nil stands at the foot of a page.
public enum Surface: String, CaseIterable, Sendable {
  case composers, newTask, newTaskFilled, newProject, newChannel, newDirect
  case status, priority, people, labels, day, words, conflict, comments, confirm
  public var title: String {
    switch self {
    case .composers, .confirm: ""
    case .newTask, .newTaskFilled: ScreenID.newTask.title
    case .newProject: ScreenID.newProject.title
    case .newChannel, .newDirect: ScreenID.newConversation.title
    case .status: TaskField.Kind.status.title
    case .priority: TaskField.Kind.priority.title
    case .people: TaskField.Kind.assignee.title
    case .labels: TaskField.Kind.labels.title
    case .day: TaskField.Kind.due.title
    case .words: NativeWords.description
    case .conflict: NativeWords.title
    case .comments: ScreenID.comments.title
    }
  }
  public var confirm: String? {
    switch self {
    case .newTask, .newTaskFilled, .newProject, .newChannel, .newDirect: NativeWords.create
    case .words, .conflict: NativeWords.save
    default: nil
    }
  }
  public var height: CGFloat? {
    switch self {
    case .composers, .comments: nil
    case .status, .priority, .people, .labels: 440
    case .day: 480
    case .confirm: 262
    case .newTask, .newTaskFilled: 560
    default: 780
    }
  }
}
public struct SurfaceSample: View {
  let surface: Surface
  @LocalState private var text = ""
  @LocalState private var on = false
  @LocalState private var tools = Set(NewProjectForm.allTools.dropLast())
  @LocalState private var chosen: Set<String> = ["dev", "robin"]
  public init(_ surface: Surface) { self.surface = surface }
  public var body: some View {
    content.foregroundStyle(Tokens.ink.color).roomType()
  }
  @ViewBuilder private var content: some View {
    switch surface {
    case .composers: composers
    case .newTask, .newTaskFilled: newTask(filled: surface == .newTaskFilled)
    case .newProject:
      NewProjectForm(name: .constant("Autumn menu"), tools: $tools)
    case .newChannel, .newDirect:
      NewConversationForm(
        direct: .constant(surface == .newDirect), name: .constant(""), chosen: $chosen,
        people: Self.people)
    case .status:
      ChoiceList(
        choices: SampleData.statuses.map { .init(id: $0.name, title: $0.name, mark: .status($0)) },
        selected: [SampleData.statuses[2].name], pick: { _ in })
    case .priority:
      ChoiceList(
        choices: DisplayPriority.allCases.map {
          .init(id: $0.rawValue, title: $0.title, mark: .priority($0))
        }, selected: [], none: .init(id: "", title: NativeWords.noPriority, mark: .priority(nil)),
        pick: { _ in })
    case .people:
      ChoiceList(choices: Self.people, selected: chosen, many: true, pick: { chosen = $0 })
    case .labels:
      ChoiceList(
        choices: SampleData.labels.map { .init(id: $0.id, title: $0.name, mark: .label($0)) },
        selected: [SampleData.labels[0].id], many: true, make: { _ in }, pick: { _ in })
    case .day: DayPicker(day: SampleData.today, today: SampleData.today, pick: { _ in })
    case .words:
      WordsEditor(text: .constant(SampleData.taskBody), prompt: NativeWords.description)
    case .conflict:
      WordsEditor(
        text: .constant(SampleData.taskTitle), prompt: NativeWords.title, isTitle: true,
        theirs: "Write the allergen card for the autumn menu")
    case .comments:
      ScrollView {
        VStack(spacing: Metrics.medium) {
          CommentThread(
            comment: SampleData.comments[0], answers: [SampleData.comments[1]],
            actions: SampleData.offering)
          CommentThread(comment: SampleData.comments[2], actions: SampleData.offering)
        }.padding(Metrics.gutter)
      }.safeAreaInset(edge: .bottom) {
        PlainComposer(
          text: $text, state: .init(placeholder: NativeWords.addComment), calls: .init()
        ).padding(Metrics.medium)
      }
    case .confirm:
      ConfirmForm(
        title: Words.Channels.CHANNELS.deleteChannel,
        words: Words.Channels.CHANNELS.deleteChannelAsk("website-main"),
        confirm: Words.Channels.CHANNELS.deleteChannel, destroys: true, close: {}, act: {})
    }
  }
  static let people = SampleData.faces.map {
    FieldChoice(id: $0.id, title: $0.name, mark: .face($0))
  }
  private func newTask(filled: Bool) -> some View {
    NewTaskForm(
      title: .constant(filled ? SampleData.taskTitle : ""), createMore: $on,
      project: SampleData.projects[0],
      fields: filled
        ? SampleData.fields
        : [
          .init(.status, status: SampleData.statuses[0]), .init(.assignee), .init(.due),
          .init(.priority), .init(.labels),
        ], attachments: filled ? [.init(id: "a", name: SampleData.fileName)] : [],
      pickProject: {}, pickField: { _ in }, attach: {}
    ) {
      Text(filled ? SampleData.taskBody : Words.Common.MAKE.whatIsThisAbout)
        .foregroundStyle(filled ? Tokens.ink.color : Tokens.ink3.color)
    }
  }
  private func composer(
    _ words: String = "", writing: Bool = false, _ change: (inout ComposerState) -> Void = { _ in }
  ) -> some View {
    var state = ComposerState(placeholder: NativeWords.messagePlaceholder)
    state.canSend = !words.isEmpty
    change(&state)
    return Composer(state: state, calls: .init(), writing: writing) {
      Text(words.isEmpty ? state.placeholder : words)
        .foregroundStyle(words.isEmpty ? Tokens.ink3.color : Tokens.ink.color)
    }
  }
  private var composers: some View {
    ScrollView {
      VStack(spacing: Metrics.medium) {
        composer()
        composer(writing: true)
        composer("The kitchen has signed off every ingredient, so the card can go to print.",
          writing: true
        ) {
          $0.note = .replying(name: "Sam", excerpt: "Is the allergen card ready for the printer?")
          $0.showsFormats = true
          $0.formats = [.bold]
        }
        composer("Here are the plates.", writing: true) {
          $0.attachments = [
            .init(id: "1", name: "Plates.jpg", isPicture: true, state: .landing(0.6)),
            .init(id: "2", name: SampleData.fileName),
            .init(id: "3", name: "Menu.png", isPicture: true, state: .failed),
          ]
        }
        composer("Ask @Ro", writing: true) {
          $0.suggestionsTitle = NativeWords.members
          $0.suggestions = [
            .init(id: "robin", title: "Robin", detail: "Designer", face: SampleData.faces[1]),
            .init(id: "rowan", title: "Rowan", face: SampleData.faces[4]),
          ]
        }
        composer("I’ll bring the samples.") { $0.phase = .held(NativeWords.offlineSend) }
        composer { $0.phase = .readOnly(NativeWords.readOnly) }
      }.padding(Metrics.medium)
    }
  }
}
