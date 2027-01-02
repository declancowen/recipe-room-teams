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
#endif
