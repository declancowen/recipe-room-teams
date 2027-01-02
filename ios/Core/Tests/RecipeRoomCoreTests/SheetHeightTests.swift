#if canImport(AppKit)
  import AppKit
  import SwiftUI
  import Testing

  @testable import RecipeRoomUI

  /// What a sheet is told its form needs, at a phone's width.
  @MainActor private func height<Form: View>(_ form: Form) -> CGFloat {
    var held: CGFloat = 0
    let host = NSHostingView(rootView: form.onSheetHeight { held = $0 })
    host.frame = .init(x: 0, y: 0, width: 393, height: 700)
    host.layoutSubtreeIfNeeded()
    return held
  }
  @MainActor private func newTask(_ title: String, fields: [TaskField] = []) -> some View {
    NewTaskForm(
      title: .constant(title), createMore: .constant(false),
      project: .init(id: "p", title: "Project", icon: .projects), fields: fields, pickProject: {},
      pickField: { _ in }
    ) { WordsEditor(text: .constant(""), prompt: "Description", inline: true) }
  }

  @Test @MainActor func aSheetIsAsTallAsItsFormAndGrowsWithIt() {
    let line = height(WordsEditor(text: .constant("One line"), prompt: "Title", isTitle: true))
    let many = String(repeating: "A name that goes on ", count: 12)
    #expect(line > 30 && line < 90)
    #expect(
      height(WordsEditor(text: .constant(many), prompt: "Title", isTitle: true)) > line + 60)
    let choices = (1...4).map { FieldChoice(id: String($0), title: "Choice", mark: .icon(.task)) }
    let four = height(ChoiceList(choices: choices, selected: []) { _ in })
    #expect(four > 4 * Metrics.touch && four < 5 * Metrics.touch + Metrics.gutter)
    // Its foot stays still under what scrolls, and is counted once.
    let short = height(newTask(""))
    #expect(short > 180)
    #expect(short < 420)
    #expect(height(newTask(many)) > short + 60)
  }

  /// Left to itself the bar draws a long name whole and folds the actions away.
  @Test @MainActor func aLongNameLeavesThePageItsActions() {
    var data = ScreenData()
    data.title = String(repeating: "A project with a long name ", count: 4)
    data.canCreate = true
    for width in [320, 375, 402, 440] as [CGFloat] {
      let room = ScreenBar.room(in: width, .taskList, data)
      let host = NSHostingView(
        rootView: PageTitle(screen: .taskList, data: data, actions: .init(), width: room))
      #expect(host.fittingSize.width <= room)
      #expect(host.fittingSize.height <= 54)
      // The way back, two looks and a plus, at least a finger wide each.
      #expect(room + 4 * Metrics.touch <= width)
      #expect(room < ScreenBar.room(in: width, .files, data))
    }
    // Between an iPad's edge and its own tabs, past the way back.
    for width in [744, 820, 1032, 1376] as [CGFloat] {
      let room = ScreenBar.room(in: width, .taskList, data, wide: true, tabs: true)
      #expect(room == 80 || room + 56 <= (width - 500) / 2)
      #expect(room <= ScreenBar.room(in: width, .myTasks, data, wide: true, tabs: true))
      let long = NSHostingView(
        rootView: UpTo(most: room) { PageTitle(screen: .taskList, data: data, actions: .init()) })
      #expect(long.fittingSize.width == room)
      #expect(long.fittingSize.height <= 54)
    }
  }
#endif
