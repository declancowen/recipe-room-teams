import SwiftUI

// MARK: Tasks in a list

struct TaskListContent: View {
  let screen: ScreenID
  let data: ScreenData
  let actions: ScreenActions
  @LocalState private var tab = ""
  var body: some View {
    VStack(spacing: 0) {
      if screen == .myTasks {
        Segments(
          options: [
            ("assigned", Words.MyTasks.MY_TASKS.assigned, nil),
            ("created", Words.MyTasks.MY_TASKS.created, nil),
            ("subscribed", Words.MyTasks.MY_TASKS.subscribed, nil),
          ],
          selection: Binding(
            get: { tab.isEmpty ? data.selectedTab : tab },
            set: {
              tab = $0
              actions.myTab($0)
            }), fills: true
        ).frame(maxWidth: Metrics.inspector).padding(.horizontal, Metrics.gutter)
          .padding(.vertical, Metrics.small).frame(maxWidth: .infinity, alignment: .leading)
      }
      // A group's name scrolls with its tasks, as on the web. Held under the
      // clear bar it stood across them, with more tasks showing above it.
      LazyVStack(alignment: .leading, spacing: 0) {
        ForEach(groups) { group in
          Section {
            let rows = rows(group)
            ForEach(rows) { row in
              TaskRow(row: row, actions: actions)
              if row.id != rows.last?.id { Rule(inset: TaskRow.inset) }
            }
          } header: {
            if !group.title.isEmpty { head(group) }
          }
        }
      }
    }
  }
  private func head(_ group: DisplayRow) -> some View {
    HStack(spacing: Metrics.small) {
      if let status = group.status {
        StatusMark(status: status, size: 16)
      } else {
        Glyph(group.icon, size: 16)
      }
      Text(group.title).roomType(.small).fontWeight(.semibold)
      Text(String(rows(group).count)).roomType(.meta).monospacedDigit()
        .foregroundStyle(Tokens.ink3.color)
      Spacer(minLength: 0)
    }
    .padding(.horizontal, Metrics.gutter).frame(minHeight: Metrics.control)
    .background(Tokens.sunken.color).accessibilityAddTraits(.isHeader)
  }
  private var groups: [DisplayRow] {
    data.groups.isEmpty
      ? [.init(id: "all", title: NativeWords.backlog, icon: .statusBacklog)] : data.groups
  }
  private func rows(_ group: DisplayRow) -> [DisplayRow] {
    data.groups.isEmpty ? data.rows : data.rows.filter { $0.group == group.id }
  }
}
/// One task: where it has got to, its name, and only the facts it has.
struct TaskRow: View {
  let row: DisplayRow
  let actions: ScreenActions
  /// The mark stands under its group's own, and the rules start at the names.
  static let edge: CGFloat = Metrics.gutter - (Metrics.touch - 20) / 2
  static let inset: CGFloat = edge + Metrics.touch
  @Environment(\.form) private var form
  @Environment(\.roomTextScale) private var scale
  @Environment(\.dynamicTypeSize) private var size
  @ScaledMetric(relativeTo: .body) private var line = Tokens.textMd * 1.3
  /// With facts under the name the mark stands by its first line. Otherwise all
  /// of the row is one line, and everything is in the middle of it.
  private var stacked: Bool { form == .compact && row.hasFacts }
  var body: some View {
    HStack(alignment: stacked ? .top : .center, spacing: 0) {
      TaskMark(
        row: row, actions: actions,
        middle: stacked ? Metrics.small + line * scale / 2 : Metrics.touch / 2)
        .padding(.leading, Self.edge + (row.isStep ? Metrics.large : 0))
      Button {
        actions.open(.task, row.id)
      } label: {
        HStack(alignment: .center, spacing: Metrics.medium) {
          let layout =
            form == .compact
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 3))
            : AnyLayout(HStackLayout(spacing: Metrics.medium))
          layout {
            // Two lines on a phone, as the web's. The task itself has it all.
            Text(row.title).roomType(.row)
              .lineLimit(form == .compact && !size.isAccessibilitySize ? 2 : nil)
              .foregroundStyle(row.completed ? Tokens.ink3.color : Tokens.ink.color)
              .multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
              .frame(maxWidth: .infinity, alignment: .leading)
            TaskFacts(row: row)
          }
          Faces(faces: row.faces)
        }
        .padding(.vertical, Metrics.small).padding(.trailing, Metrics.gutter)
        .frame(maxWidth: .infinity, minHeight: Metrics.touch, alignment: .leading)
        .contentShape(Rectangle())
      }.buttonStyle(RowPress())
    }
    .background(Tokens.chrome.color)
    .rowActions(
      row.id, leading: [.complete], trailing: [.assignee, .due],
      menu: [.complete, .status, .assignee, .due, .priority, .labels, .copyLink, .delete], actions)
  }
}
/// The mark that says where a task is. Pressing it finishes the task, where
/// that can be done; otherwise it is only a mark.
struct TaskMark: View {
  let row: DisplayRow
  let actions: ScreenActions
  /// How far down it has its own middle.
  let middle: CGFloat
  var body: some View {
    let mark = Group {
      if row.completed {
        Glyph(.task, size: 20, color: Tokens.tint3.color)
      } else if let status = row.status {
        StatusMark(status: status, size: 20)
      } else {
        Glyph(row.icon, size: 20)
      }
    }.frame(width: Metrics.touch, height: middle * 2).frame(minHeight: Metrics.touch, alignment: .top)
      .contentShape(Rectangle())
    if actions.offers.contains(.complete), actions.canOffer(.complete, row.id) {
      Button {
        actions.row(.complete, row.id)
      } label: {
        mark
      }.buttonStyle(SoftPress())
        .accessibilityLabel(row.completed ? NativeWords.reopen : NativeWords.markDone)
        .sensoryFeedback(.success, trigger: row.completed) { _, done in done }
    } else {
      mark.accessibilityHidden(true)
    }
  }
}
extension DisplayRow {
  fileprivate var said: String { handle.isEmpty && due == nil ? detail : handle }
  fileprivate var hasFacts: Bool {
    !said.isEmpty || due != nil || priority != nil || progress != nil || !labels.isEmpty
  }
}
struct TaskFacts: View {
  let row: DisplayRow
  var body: some View {
    let said = row.said
    if row.hasFacts {
      // A fact that does not fit goes to a line of its own; none is ever cut.
      Flow(spacing: Metrics.small, line: 4) {
        if !said.isEmpty {
          Text(said).roomType(.mono).foregroundStyle(Tokens.ink3.color)
        }
        if let due = row.due {
          HStack(spacing: 4) {
            Glyph(.calendar, size: 13, color: nil)
            Text(due.text).roomType(.meta)
          }.foregroundStyle(due.isLate ? Tokens.due.color : Tokens.ink3.color)
        }
        if let priority = row.priority { PriorityMark(priority: priority, size: 14) }
        if let steps = row.progress {
          Text("\(steps.done)/\(steps.total)").roomType(.meta).foregroundStyle(Tokens.ink3.color)
        }
        ForEach(DisplayLabel.readable(row.labels)) { LabelPill(label: $0) }
      }
    }
  }
}

// MARK: Projects

struct ProjectsContent: View {
  let data: ScreenData
  let actions: ScreenActions
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.large) {
      if !data.rows.isEmpty { group(data.rows) }
      if !data.archived.isEmpty {
        VStack(alignment: .leading, spacing: Metrics.small) {
          SectionLabel(text: NativeWords.archived, count: data.archived.count)
            .padding(.leading, Metrics.medium)
          group(data.archived).opacity(0.75)
        }
      }
    }.padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.small)
      .frame(maxWidth: Tokens.measure, alignment: .leading).frame(maxWidth: .infinity)
  }
  private func group(_ rows: [DisplayRow]) -> some View {
    Panel {
      ForEach(rows) { row in
        Button {
          actions.open(.taskList, row.id)
        } label: {
          ProjectRow(row: row)
        }.buttonStyle(RowPress())
          .rowActions(row.id, menu: [.copyLink], actions)
        if row.id != rows.last?.id { Rule(inset: Metrics.medium * 2 + 32) }
      }
    }
  }
}
struct ProjectRow: View {
  let row: DisplayRow
  var body: some View {
    HStack(spacing: Metrics.medium) {
      Tile(
        icon: row.mark ?? Hashed.mark(row.id), tint: row.tint == 9 ? Hashed.tint(row.id) : row.tint,
        size: 32)
      VStack(alignment: .leading, spacing: 5) {
        HStack(alignment: .firstTextBaseline, spacing: Metrics.small) {
          Text(row.title).roomType(.row).fontWeight(.medium).multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
          Spacer(minLength: 0)
          Text(row.badge).roomType(.mono).foregroundStyle(Tokens.ink3.color).fixedSize()
        }
        if let progress = row.progress, progress.total > 0 {
          HStack(spacing: 10) {
            ProgressLine(share: progress.share).frame(maxWidth: 120)
            Text(NativeWords.of(progress.done, progress.total)).foregroundStyle(Tokens.ink3.color)
            if progress.late > 0 {
              Text(NativeWords.late(progress.late)).foregroundStyle(Tokens.due.color)
            }
          }.roomType(.meta)
        } else if !row.detail.isEmpty {
          Text(row.detail).roomType(.meta).foregroundStyle(Tokens.ink3.color)
        }
      }
      if row.unread > 0 { CountPill(count: row.unread) }
      Glyph(.next, size: 14)
    }
    .padding(.horizontal, Metrics.medium).padding(.vertical, 11)
    .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading).contentShape(Rectangle())
    .accessibilityElement(children: .combine)
  }
}

// MARK: One task

struct TaskContent: View {
  let data: ScreenData
  let actions: ScreenActions
  @Environment(\.form) private var form
  var body: some View {
    VStack(alignment: .leading, spacing: form == .compact ? Metrics.gutter : Metrics.large) {
      VStack(alignment: .leading, spacing: 10) {
        Text(data.subtitle).roomType(.heading).fontWeight(.semibold)
          .strikethrough(data.completed, color: Tokens.ink3.color)
          .fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
        // What is known first. What is not is offered after it, in no box, and
        // only where pressing it does something.
        let fields = data.shownFields
        let known = fields.filter(\.isSet)
        if !known.isEmpty { Flow { ForEach(known) { fact($0) } } }
        let unknown = actions.field == nil ? [] : fields.filter { !$0.isSet && actions.canField($0.kind) }
        if !unknown.isEmpty {
          Flow(spacing: Metrics.medium, line: 0) { ForEach(unknown) { fact($0) } }
        }
      }
      if data.blocks.isEmpty {
        if let edit = actions.editWords, actions.canEditWords(false) {
          QuietButton(title: Words.Common.MAKE.whatIsThisAbout, color: Tokens.ink3.color) {
            edit(false)
          }
        }
      } else {
        RichContent(blocks: data.blocks, actions: actions)
      }
      if !data.steps.isEmpty { steps }
      if let create = actions.createStep {
        QuietButton(title: NativeWords.addStep, icon: .plus, action: create)
      }
      if !data.related.isEmpty { RecordRows(rows: data.related, actions: actions) }
      if !data.details.isEmpty { RecordRows(rows: data.details, actions: actions) }
      if !data.messages.isEmpty || form != .compact {
        VStack(alignment: .leading, spacing: Metrics.medium) {
          SectionLabel(
            text: Words.Common.HEADS.comments,
            count: data.messages.isEmpty ? nil : data.messages.count)
          CommentList(messages: data.messages, actions: actions)
          // A phone keeps it at the foot of the screen, under the thumb.
          if form != .compact {
            ComposerContent(placeholder: NativeWords.addComment, actions: actions)
          }
        }
      }
    }.padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.medium)
      .frame(maxWidth: Tokens.measure, alignment: .leading)
      .frame(maxWidth: .infinity, alignment: .top)
  }
  @ViewBuilder private func fact(_ field: TaskField) -> some View {
    if let press = actions.field, actions.canField(field.kind) {
      Button {
        press(field.kind)
      } label: {
        FieldChip(field: field)
      }.buttonStyle(SoftPress())
    } else {
      FieldChip(field: field)
    }
  }
  private var steps: some View {
    VStack(alignment: .leading, spacing: Metrics.small) {
      HStack(spacing: Metrics.small) {
        SectionLabel(text: Words.Common.MORE.subTasks).fixedSize()
        let done = data.steps.filter(\.completed).count
        ProgressLine(share: Double(done) / Double(data.steps.count)).frame(width: 48)
        Text("\(done)/\(data.steps.count)").roomType(.meta).monospacedDigit()
          .foregroundStyle(Tokens.ink3.color)
      }
      Panel {
        ForEach(data.steps) { row in
          TaskRow(row: row, actions: actions)
          if row.id != data.steps.last?.id { Rule(inset: TaskRow.inset) }
        }
      }
    }
  }
}
/// Where the thumb is: finish it, or say something about it.
struct TaskFoot: View {
  let data: ScreenData
  let actions: ScreenActions
  var body: some View {
    HStack(alignment: .bottom, spacing: Metrics.small) {
      if data.canComplete {
        Button(action: actions.complete) {
          Glyph(.check, size: 20, color: data.completed ? Tokens.onAccent.color : Tokens.ink.color)
            .frame(width: Metrics.touch, height: Metrics.touch)
            .background(data.completed ? Tokens.tint3.color : Tokens.control.color, in: Circle())
            .overlay {
              if !data.completed {
                Circle().strokeBorder(Tokens.lineStrong.color, lineWidth: Metrics.line)
              }
            }
        }.buttonStyle(SoftPress())
          .accessibilityLabel(data.completed ? NativeWords.reopen : NativeWords.markDone)
          .sensoryFeedback(.success, trigger: data.completed) { _, done in done }
      }
      ComposerContent(placeholder: NativeWords.addComment, actions: actions)
    }.padding(.horizontal, Metrics.medium).padding(.vertical, Metrics.small)
      .background(Tokens.chrome.color).overlay(alignment: .top) { Rule() }
  }
}
extension ScreenData {
  /// The task's facts, or what can be told from the plain words of an older
  /// projection: those five come in this order, and a fact that is not set
  /// carries its own name.
  var shownFields: [TaskField] {
    if !fields.isEmpty { return fields }
    return zip([TaskField.Kind.status, .assignee, .labels, .priority, .due], facts).map {
      kind, words in
      guard words != kind.title, !words.isEmpty else { return .init(kind) }
      switch kind {
      case .priority:
        return .init(kind, text: words.capitalized, priority: DisplayPriority(rawValue: words))
      case .due:
        let day = DisplayDate.day(words, done: completed)
        return .init(kind, text: day?.text ?? words, isLate: day?.isLate ?? false)
      default: return .init(kind, text: words)
      }
    }
  }
}

// MARK: The board

struct BoardContent: View {
  let data: ScreenData
  let actions: ScreenActions
  @Environment(\.form) private var form
  var body: some View {
    BoardReorderBoundary(rows: actions.boardRows, enabled: actions.moveTask != nil, onMove: { actions.moveTask?($0) }) {
    ScrollView(.horizontal) {
      HStack(alignment: .top, spacing: Metrics.medium) {
        ForEach(groups) { group in
          let rows = rows(group)
          VStack(alignment: .leading, spacing: Metrics.small) {
            HStack(spacing: Metrics.small) {
              if let status = group.status {
                StatusMark(status: status, size: 16)
              } else {
                Glyph(group.icon, size: 16)
              }
              Text(group.title).roomType(.small).fontWeight(.semibold)
              Text(String(rows.count)).roomType(.meta).foregroundStyle(Tokens.ink3.color)
              Spacer(minLength: 0)
            }.padding(.horizontal, 6).frame(minHeight: 32)
            ForEach(rows) { row in BoardCard(row: row, actions: actions) }
              .reorderable(collectionID: group.id == "none" ? "" : group.id)
          }
          .padding(Metrics.small).frame(width: form == .compact ? 300 : 272, alignment: .top)
          .background(Tokens.sunken.color, in: RoundedRectangle(cornerRadius: Tokens.rPanel))
        }
      }.scrollTargetLayout().padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.small)
    }.scrollIndicators(.hidden).scrollTargetBehavior(.viewAligned)
    }
  }
  private var groups: [DisplayRow] {
    data.groups.isEmpty
      ? [NativeWords.backlog, NativeWords.doing, NativeWords.done].enumerated().map {
        .init(id: String($0.offset), title: $0.element, icon: .statusBacklog)
      } : data.groups
  }
  private func rows(_ group: DisplayRow) -> [DisplayRow] {
    data.groups.isEmpty
      ? (group.id == "0" ? data.rows : []) : data.rows.filter { $0.group == group.id }
  }
}
struct BoardCard: View {
  let row: DisplayRow
  let actions: ScreenActions
  var body: some View {
    Button {
      actions.open(.task, row.id)
    } label: {
      Panel {
        VStack(alignment: .leading, spacing: Metrics.small) {
          Text(row.title).roomType(.row).multilineTextAlignment(.leading)
            .foregroundStyle(row.completed ? Tokens.ink3.color : Tokens.ink.color)
            .fixedSize(horizontal: false, vertical: true)
          HStack(alignment: .bottom, spacing: Metrics.small) {
            TaskFacts(row: row)
            Spacer(minLength: 0)
            Faces(faces: row.faces, size: 22)
          }
        }.padding(Metrics.medium)
      }
    }.buttonStyle(SoftPress())
      .rowActions(
        row.id, menu: [.complete, .status, .assignee, .due, .priority, .labels, .copyLink, .delete],
        actions)
  }
}

// MARK: Reading

struct RichContent: View {
  let blocks: [ReadBlock]
  let actions: ScreenActions
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.small) {
      ForEach(blocks) { block in
        switch block {
        case .styled(_, let text): words(Text(text))
        case .paragraph(_, let text): words(Text(text))
        case .heading(_, let text):
          Text(text).roomType(.heading).fontWeight(.semibold)
            .fixedSize(horizontal: false, vertical: true).padding(.top, Metrics.medium)
            .accessibilityAddTraits(.isHeader)
        case .bullet(_, let text):
          HStack(alignment: .firstTextBaseline, spacing: 10) {
            Text("•").foregroundStyle(Tokens.ink3.color)
            words(Text(text))
          }.padding(.leading, 4).accessibilityElement(children: .combine)
        case .quote(_, let text):
          words(Text(text)).foregroundStyle(Tokens.ink2.color).padding(.leading, 14)
            .overlay(alignment: .leading) {
              Capsule().fill(Tokens.lineStrong.color).frame(width: 3)
            }.padding(.vertical, 2)
        case .code(_, let text):
          ScrollView(.horizontal) {
            Text(text).roomType(.mono).lineSpacing(3).textSelection(.enabled)
              .padding(Metrics.medium)
          }.scrollIndicators(.hidden).frame(maxWidth: .infinity, alignment: .leading)
            .background(Tokens.sunken.color, in: RoundedRectangle(cornerRadius: Tokens.rField))
        case .table(_, let rows):
          ScrollView(.horizontal) {
            Grid(alignment: .topLeading, horizontalSpacing: 0, verticalSpacing: 0) {
              ForEach(rows.indices, id: \.self) { index in
                GridRow(alignment: .top) {
                  ForEach(rows[index].indices, id: \.self) { column in
                    Text(rows[index][column]).roomType(.body)
                      .fontWeight(index == 0 ? .semibold : .regular)
                      .fixedSize(horizontal: false, vertical: true)
                      .frame(width: 180, alignment: .topLeading)
                      .padding(Metrics.small)
                      .background(index == 0 ? Tokens.sunken.color : Tokens.surface.color)
                      .overlay { Rectangle().strokeBorder(Tokens.line.color, lineWidth: Metrics.line) }
                  }
                }
              }
            }
          }.fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
        case .reference(let id, let text, let target):
          RoomButton(title: text, icon: target == .task ? .task : .doc) { actions.open(target, id) }
        case .attachment(let id, let name):
          Button {
            actions.open(.filePreview, id)
          } label: {
            HStack(spacing: 10) {
              Tile(icon: .doc)
              Text(name).roomType(.row).multilineTextAlignment(.leading)
              Spacer(minLength: 0)
            }.padding(10).frame(maxWidth: 360)
              .background(Tokens.sunken.color, in: RoundedRectangle(cornerRadius: Tokens.rField))
              .contentShape(Rectangle())
          }.buttonStyle(SoftPress())
        case .unknown(_, _):
          Button(action: actions.future) {
            HStack(spacing: Metrics.small) {
              Glyph(.globe, size: 16)
              Text(NativeWords.webEditor).foregroundStyle(Tokens.ink2.color)
              Spacer(minLength: 0)
              Text(NativeWords.openWeb).fontWeight(.medium)
            }.roomType(.small).padding(.horizontal, Metrics.medium)
              .frame(minHeight: Metrics.touch).contentShape(Rectangle())
              .overlay {
                RoundedRectangle(cornerRadius: Tokens.rField).strokeBorder(
                  Tokens.line.color, lineWidth: Metrics.line)
              }
          }.buttonStyle(SoftPress())
        }
      }
    }.foregroundStyle(Tokens.ink.color)
  }
  /// The web reads at 16 on 25.6.
  private func words(_ text: Text) -> some View {
    text.lineSpacing(5).fixedSize(horizontal: false, vertical: true)
  }
}
struct ReadingContent: View {
  let data: ScreenData
  let actions: ScreenActions
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.gutter) {
      Text(data.title).roomType(.title).fontWeight(.semibold)
        .fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
      if !data.subtitle.isEmpty || data.author != nil {
        HStack(spacing: Metrics.small) {
          Avatar(face: data.author ?? .init(id: data.subtitle, name: data.subtitle), size: 22)
          Text(
            [data.author?.name ?? data.subtitle, data.writtenAt].filter { !$0.isEmpty }
              .joined(separator: " · ")
          ).roomType(.small).foregroundStyle(Tokens.ink3.color)
        }
      }
      RichContent(blocks: data.blocks, actions: actions).padding(.top, Metrics.small)
      if !data.messages.isEmpty {
        SectionLabel(text: NativeWords.discussion, count: data.messages.count)
          .padding(.top, Metrics.large)
        CommentList(messages: data.messages, actions: actions)
      }
    }.padding(Metrics.gutter).frame(maxWidth: Tokens.measure, alignment: .leading)
      .frame(maxWidth: .infinity)
  }
}
