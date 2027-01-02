import SwiftUI

// The frame every window stands in, and the short ones a task's facts open. On
// a phone a window is a sheet from the foot of the screen, never a card in the
// middle of it; a wide window centres the same form.

/// How tall a form is with nothing in its way: what it scrolls, and what it
/// keeps still over and under that, added up.
struct SheetHeight: PreferenceKey {
  nonisolated static let defaultValue: CGFloat = 0
  nonisolated static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
    value += nextValue()
  }
}
extension View {
  /// One part of a form in a sheet. Mark what is inside a scroller, not the
  /// scroller: that is as tall as it is given.
  func sheetPart() -> some View {
    background {
      GeometryReader { Color.clear.preference(key: SheetHeight.self, value: $0.size.height) }
    }
  }
  public func onSheetHeight(_ act: @escaping (CGFloat) -> Void) -> some View {
    onPreferenceChange(SheetHeight.self) { act($0) }
  }
}

/// Apple's sheet and bar round one of our forms. It is as tall as what it
/// holds, as the web's is, and grows with it: the system lifts that off the
/// keys and stops it at the top of the screen, and past there the form scrolls.
/// The form is its own view, so Gallery can draw it without a window to present
/// from.
struct RoomSheet<Content: View>: View {
  let title: String
  var confirm: String?
  var canConfirm = true
  var busy = false
  let close: () -> Void
  var act: () -> Void = {}
  @ViewBuilder let content: Content
  @LocalState private var held: CGFloat = 0
  @LocalState private var bar: CGFloat = 0
  var body: some View {
    NavigationStack {
      content.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .onSheetHeight { held = $0 }
        .onGeometryChange(for: CGFloat.self) { $0.safeAreaInsets.top } action: { bar = $0 }
        .scrollBounceBehavior(.basedOnSize)
        .background(Tokens.surface.color)
        .navigationTitle(title).roomTitleMode()
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button(action: close) {
              IconLabel(title: NativeWords.cancel, icon: .close)
            }.accessibilityLabel(NativeWords.cancel)
          }
          if let confirm {
            ToolbarItem(placement: .confirmationAction) {
              if busy {
                ProgressView()
              } else {
                Button(confirm, action: act).disabled(!canConfirm)
              }
            }
          }
        }
    }
    // The phone lifts it from its foot; a wide window centres the same form.
    .presentationDetents(held > 0 ? [.height(held + bar)] : [.medium])
    .presentationDragIndicator(.visible).presentationSizing(.form)
    .presentationBackground(Tokens.surface.color)
    .tint(Tokens.accent.color).foregroundStyle(Tokens.ink.color).roomType()
  }
}

/// A form's own field: no box until it needs one, a line under it, its words at
/// reading size so the phone never zooms.
struct LineField: View {
  let prompt: String
  @Binding var text: String
  var icon: Icon?
  var body: some View {
    HStack(spacing: 10) {
      if let icon { Glyph(icon) }
      TextField(
        "", text: $text, prompt: Text(prompt).foregroundStyle(Tokens.ink3.color)
      ).textFieldStyle(.plain).roomType(.body).accessibilityLabel(prompt)
      if !text.isEmpty {
        IconButton(icon: .close, label: NativeWords.clear, size: 14) { text = "" }
          .padding(.trailing, -10)
      }
    }.padding(.horizontal, Metrics.medium).frame(minHeight: Metrics.touch)
      .background(Tokens.sunken.color, in: RoundedRectangle(cornerRadius: Tokens.rCard))
  }
}

struct FieldChoice: Identifiable, Hashable, Sendable {
  enum Mark: Hashable, Sendable {
    case status(DisplayStatus)
    case priority(DisplayPriority?)
    case face(DisplayFace)
    case label(DisplayLabel)
    case tile(Icon, Int)
    case icon(Icon)
  }
  let id: String
  var title: String
  var detail = ""
  var mark: Mark
}
/// Status, priority, people, labels, sprint, "blocked by": one list with a tick.
/// One answer closes the sheet; several are ticked and the caller told each time.
struct ChoiceList: View {
  let choices: [FieldChoice]
  let selected: Set<String>
  var many = false
  /// The row for "no answer", first.
  var none: FieldChoice?
  /// "Create “kitchen”", for labels; nil where the person may not.
  var make: ((String) -> Void)?
  let pick: (Set<String>) -> Void
  @LocalState private var typed = ""
  private var found: [FieldChoice] {
    let words = typed.trimmingCharacters(in: .whitespaces)
    return words.isEmpty ? choices : choices.filter { $0.title.localizedStandardContains(words) }
  }
  var body: some View {
    VStack(spacing: 0) {
      // Only once there are more than one look can take in.
      if choices.count > 7 {
        LineField(prompt: NativeWords.find, text: $typed, icon: .search)
          .padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.small).sheetPart()
      }
      ScrollView {
        LazyVStack(spacing: 0) {
          if let none, typed.isEmpty { line(none, on: selected.isEmpty) { pick([]) } }
          ForEach(found) { choice in
            line(choice, on: selected.contains(choice.id)) {
              if many {
                pick(selected.symmetricDifference([choice.id]))
              } else {
                pick([choice.id])
              }
            }
          }
          if let make, !typed.isEmpty, !choices.contains(where: { $0.title == typed }) {
            line(
              .init(id: "make", title: NativeWords.create + " “" + typed + "”", mark: .icon(.plus)),
              on: false
            ) { make(typed) }
          } else if found.isEmpty {
            Text(NativeWords.noMatches).roomType(.small).foregroundStyle(Tokens.ink3.color)
              .frame(maxWidth: .infinity, minHeight: Metrics.touch * 2)
          }
        }.padding(.bottom, Metrics.small).sheetPart()
      }.scrollDismissesKeyboard(.immediately)
    }.sensoryFeedback(.selection, trigger: selected)
  }
  private func line(_ choice: FieldChoice, on: Bool, act: @escaping () -> Void) -> some View {
    Button(action: act) {
      HStack(spacing: Metrics.medium) {
        mark(choice.mark).frame(width: Metrics.tile)
        VStack(alignment: .leading, spacing: 1) {
          Text(choice.title).roomType(.row).fixedSize(horizontal: false, vertical: true)
          if !choice.detail.isEmpty {
            Text(choice.detail).roomType(.meta).foregroundStyle(Tokens.ink3.color)
          }
        }
        Spacer(minLength: 0)
        if on { Glyph(.check, size: 16, color: Tokens.ink.color) }
      }.padding(.horizontal, Metrics.gutter).padding(.vertical, 6)
        .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
        .contentShape(Rectangle())
    }.buttonStyle(RowPress()).accessibilityAddTraits(on ? .isSelected : [])
  }
  @ViewBuilder private func mark(_ mark: FieldChoice.Mark) -> some View {
    switch mark {
    case .status(let status): StatusMark(status: status, size: 20)
    case .priority(let priority): PriorityMark(priority: priority, size: 18)
    case .face(let face): Avatar(face: face, size: Metrics.tile)
    case .label(let label):
      Circle().fill(Tokens.tintOf(label.tint).color).frame(width: 10, height: 10)
    case .tile(let icon, let tint): Tile(icon: icon, tint: tint)
    case .icon(let icon): Glyph(icon, size: 20)
    }
  }
}
/// A day: the three anybody wants first, then the month.
struct DayPicker: View {
  let day: Date?
  let today: Date
  let pick: (Date?) -> Void
  @LocalState private var shown: Date
  init(day: Date?, today: Date = .now, pick: @escaping (Date?) -> Void) {
    self.day = day
    self.today = today
    self.pick = pick
    _shown = LocalState(initialValue: day ?? today)
  }
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: Metrics.medium) {
        Flow {
          ForEach(quick, id: \.title) { option in
            Button {
              pick(option.day)
            } label: {
              Chip(text: option.title) { EmptyView() }
            }.buttonStyle(SoftPress())
          }
          if day != nil {
            QuietButton(title: NativeWords.clearDate, icon: .close) { pick(nil) }
          }
        }
        DatePicker(
          NativeWords.pickDate, selection: Binding(get: { shown }, set: { shown = $0; pick($0) }),
          displayedComponents: .date
        ).datePickerStyle(.graphical).labelsHidden().tint(Tokens.accent.color)
      }.padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.small).sheetPart()
    }
  }
  private var quick: [(title: String, day: Date)] {
    let calendar = Calendar.current
    func after(_ days: Int) -> Date { calendar.date(byAdding: .day, value: days, to: today) ?? today }
    let monday = (9 - calendar.component(.weekday, from: today)) % 7
    return [
      (NativeWords.today, today), (NativeWords.tomorrow, after(1)),
      (NativeWords.nextWeek, after(monday == 0 ? 7 : monday)),
    ]
  }
}
/// A title or a description on its own sheet. When somebody else changed it in
/// the meantime both are shown, and nothing typed here is ever thrown away.
struct WordsEditor: View {
  @Binding var text: String
  let prompt: String
  var isTitle = false
  var inline = false
  var failure: String?
  var theirs: String?
  var takeTheirs: () -> Void = {}
  var keepMine: () -> Void = {}
  @FocusState private var focused: Bool
  var body: some View {
    if inline { contents }
    else {
    ScrollView {
      contents.padding(.horizontal, Metrics.gutter).padding(.vertical, Metrics.medium).sheetPart()
    }.onAppear { focused = true }
    }
  }
  private var contents: some View {
      VStack(alignment: .leading, spacing: Metrics.medium) {
        if let theirs { conflict(theirs) }
        if let failure { FailureLine(text: failure) }
        TextField(
          "", text: $text, prompt: Text(prompt).foregroundStyle(Tokens.ink3.color), axis: .vertical
        )
        .textFieldStyle(.plain).roomType(isTitle ? .heading : .body)
        .fontWeight(isTitle ? .semibold : .regular).focused($focused).accessibilityLabel(prompt)
        // A description is a place to write in, not one line to hit. Behind the
        // field, so the field keeps every press that is its own.
        .frame(minHeight: isTitle ? nil : Metrics.touch * 2, alignment: .top)
        .background { Color.clear.contentShape(Rectangle()).onTapGesture { focused = true } }
      }
  }
  private func conflict(_ theirs: String) -> some View {
    Panel {
      VStack(alignment: .leading, spacing: Metrics.small) {
        Text(NativeWords.changedMeanwhile).roomType(.small).fontWeight(.medium)
          .fixedSize(horizontal: false, vertical: true)
        Text(theirs).roomType(.small).foregroundStyle(Tokens.ink2.color).lineLimit(6)
        Flow {
          RoomButton(title: NativeWords.keepMine, primary: true, action: keepMine)
          RoomButton(title: NativeWords.takeTheirs, action: takeTheirs)
        }.padding(.top, 2)
      }.padding(Metrics.medium)
    }
  }
}
/// Why a form could not do what it was asked, above what was typed.
struct FailureLine: View {
  let text: String
  /// Where trying again is the person's to decide.
  var retry: (() -> Void)?
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .firstTextBaseline, spacing: 6) {
        Glyph(.warning, size: 15, color: nil)
        Text(text).fixedSize(horizontal: false, vertical: true)
      }.roomType(.small).foregroundStyle(Tokens.danger.color)
      if let retry {
        QuietButton(title: NativeWords.retry, icon: .cycle, color: Tokens.ink.color, action: retry)
      }
    }
  }
}
/// "Are you sure", when it has something to say. It is only as tall as that.
struct ConfirmForm: View {
  let title: String
  let words: String
  let confirm: String
  var destroys = false
  var busy = false
  var failure: String?
  let close: () -> Void
  let act: () -> Void
  @LocalState private var height: CGFloat = 220
  var body: some View {
    VStack(alignment: .leading, spacing: Metrics.small) {
      Text(title).roomType(.heading).fontWeight(.semibold)
      Text(words).foregroundStyle(Tokens.ink2.color).fixedSize(horizontal: false, vertical: true)
      if let failure { FailureLine(text: failure) }
      VStack(spacing: Metrics.small) {
        Button(action: act) {
          Group {
            if busy { ProgressView().controlSize(.small) } else { Text(confirm) }
          }.roomType(.body).fontWeight(.medium)
            .frame(maxWidth: .infinity, minHeight: Metrics.field)
            .foregroundStyle(destroys ? Tokens.canvas.color : Tokens.onAccent.color)
            .background(
              destroys ? Tokens.danger.color : Tokens.accent.color,
              in: RoundedRectangle(cornerRadius: Tokens.rPanel))
        }.buttonStyle(SoftPress()).disabled(busy)
        RoomButton(title: NativeWords.cancel, wide: true, action: close)
      }.padding(.top, Metrics.medium)
    }
    .padding(Metrics.large).frame(maxWidth: .infinity, alignment: .leading).sheetPart()
    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height = $0 }
    .foregroundStyle(Tokens.ink.color).roomType()
    .presentationDetents([.height(height)]).presentationDragIndicator(.visible)
    .presentationBackground(Tokens.surface.color)
  }
}
