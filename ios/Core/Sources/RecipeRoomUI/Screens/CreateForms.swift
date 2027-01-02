import SwiftUI

// What New task, New project and New conversation ask. Each is the inside of a
// `RoomSheet`: words in, answers out, nothing sent from here.

/// One fact, answered or not. The same chip stands on a task's page, in a new
/// task and on a card in a message.
struct FieldChip: View {
  let field: TaskField
  /// Nothing known yet: a dashed edge in a form, no box at all on a page.
  var outlined = false
  var body: some View {
    Group {
      if !field.isSet {
        HStack(spacing: 6) {
          Glyph(field.kind.icon, size: 16)
          Text(field.kind.title).roomType(.row).foregroundStyle(Tokens.ink3.color)
        }
        .padding(.horizontal, outlined ? 10 : 2).frame(minHeight: Metrics.control)
        .overlay {
          if outlined {
            RoundedRectangle(cornerRadius: Tokens.rField).strokeBorder(
              Tokens.lineStrong.color, lineWidth: Metrics.line)
          }
        }.pressable()
      } else if !field.labels.isEmpty {
        // A label is never cut: a long one takes a second line of its own.
        Flow(spacing: 6, line: 6) { ForEach(field.labels) { LabelPill(label: $0) } }
          .frame(minHeight: Metrics.control).pressable()
      } else {
        Chip(text: text, late: field.isLate) { mark }
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(field.isSet ? field.kind.title + ", " + said : field.kind.title)
  }
  private var said: String {
    field.labels.isEmpty ? text : field.labels.map(\.name).joined(separator: ", ")
  }
  private var text: String {
    if !field.text.isEmpty { return field.text }
    if let status = field.status { return status.name }
    if let priority = field.priority { return priority.title }
    return field.faces.count == 1 ? field.faces[0].name : NativeWords.people(field.faces.count)
  }
  @ViewBuilder private var mark: some View {
    if let status = field.status {
      StatusMark(status: status, size: 16)
    } else if let priority = field.priority {
      PriorityMark(priority: priority)
    } else if field.faces.count == 1 {
      Avatar(face: field.faces[0], size: 20)
    } else if !field.faces.isEmpty {
      Faces(faces: field.faces, size: 20)
    } else {
      Glyph(field.kind.icon, size: 16, color: field.isLate ? Tokens.due.color : Tokens.ink3.color)
    }
  }
}

/// Title, then what it is about; its facts stand over the keyboard, where a
/// thumb is. `words` is the description's editor, plain or rich.
struct NewTaskForm<Description: View>: View {
  @Binding var title: String
  @Binding var createMore: Bool
  /// Where it will land: the project's name and mark.
  let project: DisplayRow
  let fields: [TaskField]
  var attachments: [ComposerAttachment] = []
  var failure: String?
  var retry: (() -> Void)?
  let pickProject: () -> Void
  var canPickProject = true
  let pickField: (TaskField.Kind) -> Void
  var attach: (() -> Void)?
  var removeAttachment: (String) -> Void = { _ in }
  var retryAttachment: (String) -> Void = { _ in }
  @ViewBuilder let description: Description
  @FocusState private var naming: Bool
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: Metrics.medium) {
        Button(action: pickProject) {
          HStack(spacing: Metrics.small) {
            Tile(icon: project.mark ?? project.icon, tint: project.tint, size: 22)
            Text(project.title).roomType(.small).fontWeight(.medium)
              .multilineTextAlignment(.leading)
            Glyph(.choose, size: 13)
          }.frame(minHeight: Metrics.control).pressable()
        }.buttonStyle(SoftPress()).disabled(!canPickProject)
        if let failure { FailureLine(text: failure, retry: retry) }
        TextField(
          "", text: $title,
          prompt: Text(NativeWords.taskTitle).foregroundStyle(Tokens.ink3.color), axis: .vertical
        )
        .textFieldStyle(.plain).roomType(.heading).fontWeight(.semibold).focused($naming)
        .accessibilityLabel(NativeWords.taskTitle)
        description
        if !attachments.isEmpty {
          Flow {
            ForEach(attachments) { item in
              AttachmentTile(
                item: item, remove: { removeAttachment(item.id) },
                retry: { retryAttachment(item.id) })
            }
          }
        }
      }.padding(.horizontal, Metrics.gutter).padding(.bottom, Metrics.medium).sheetPart()
    }
    .safeAreaInset(edge: .bottom, spacing: 0) { foot.sheetPart() }
    .onAppear { naming = true }
  }
  private var foot: some View {
    VStack(spacing: 0) {
      Rule()
      ScrollView(.horizontal) {
        HStack(spacing: Metrics.small) {
          ForEach(fields) { field in
            Button {
              pickField(field.kind)
            } label: {
              FieldChip(field: field, outlined: true)
            }.buttonStyle(SoftPress()).fixedSize()
          }
        }.padding(.horizontal, Metrics.gutter).padding(.vertical, 10)
      }.scrollIndicators(.hidden)
      HStack {
        if let attach {
          IconButton(icon: .attachment, label: Words.Common.MAKE.attachAFile, action: attach)
            .padding(.leading, -Metrics.medium)
        }
        Spacer()
        Toggle(NativeWords.createMore, isOn: $createMore).toggleStyle(.switch)
          .controlSize(.mini).fixedSize().roomType(.small).foregroundStyle(Tokens.ink2.color)
      }.padding(.horizontal, Metrics.gutter).padding(.bottom, Metrics.small)
    }.background(Tokens.surface.color)
  }
}

struct NewProjectForm: View {
  @Binding var name: String
  /// Which of the tools it starts with.
  @Binding var tools: Set<ScreenID>
  var failure: String?
  @FocusState private var naming: Bool
  static let allTools: [ScreenID] = [.taskList, .conversation, .calendar, .files, .announcements]
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: Metrics.medium) {
        if let failure { FailureLine(text: failure) }
        TextField(
          "", text: $name, prompt: Text(NativeWords.projectName).foregroundStyle(Tokens.ink3.color)
        )
        .textFieldStyle(.plain).roomType(.heading).fontWeight(.semibold).focused($naming)
        .frame(minHeight: Metrics.touch).accessibilityLabel(NativeWords.projectName)
        SectionLabel(text: Words.Common.HEADS.tools)
        Panel {
          ForEach(Self.allTools) { tool in
            Toggle(
              isOn: Binding(
                get: { tools.contains(tool) },
                set: { if $0 { tools.insert(tool) } else { tools.remove(tool) } })
            ) {
              HStack(spacing: Metrics.medium) {
                Glyph(tool.glyph, size: 20, color: Tokens.ink2.color)
                Text(tool.title).roomType(.row)
              }.frame(maxWidth: .infinity, alignment: .leading)
            }.toggleStyle(.switch).padding(.horizontal, Metrics.medium)
              .frame(minHeight: 48)
            if tool != Self.allTools.last { Rule(inset: Metrics.medium * 2 + 20) }
          }
        }
      }.padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.small).sheetPart()
    }.onAppear { naming = true }
  }
}

/// A channel has a name; a direct message has people. Both say who is in it.
struct NewConversationForm: View {
  @Binding var direct: Bool
  @Binding var name: String
  @Binding var chosen: Set<String>
  let people: [FieldChoice]
  var failure: String?
  var body: some View {
    VStack(spacing: 0) {
      VStack(alignment: .leading, spacing: Metrics.medium) {
        Segments(
          options: [
            (false, NativeWords.channel, .channel), (true, NativeWords.direct, .person),
          ], selection: $direct, fills: true)
        if let failure { FailureLine(text: failure) }
        if !direct {
          LineField(prompt: NativeWords.channelName, text: $name, icon: .channel)
        }
        HStack {
          SectionLabel(
            text: direct
              ? Words.Channels.CHANNELS.whoToMessage : Words.Common.HEADS.whoIsOnIt,
            count: chosen.isEmpty ? nil : chosen.count)
          QuietButton(
            title: chosen.isEmpty
              ? Words.Channels.CHANNELS.selectAll : Words.Channels.CHANNELS.clear
          ) { chosen = chosen.isEmpty ? Set(people.map(\.id)) : [] }
        }
      }.padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.small).sheetPart()
      ChoiceList(choices: people, selected: chosen, many: true) { chosen = $0 }
    }
  }
}
