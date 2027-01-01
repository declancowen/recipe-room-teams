import RecipeRoomCore
import SwiftUI

/// Behavior seam: the designer supplies columns/rows and their appearance.
/// Each column's ForEach uses `.reorderable(collectionID: columnID)`.
public struct BoardReorderBoundary<Content: View>: View {
  let rows: [BoardOrder.Row]
  let enabled: Bool
  let onMove: (BoardMove) -> Void
  let content: Content
  public init(rows: [BoardOrder.Row], enabled: Bool, onMove: @escaping (BoardMove) -> Void,
              @ViewBuilder content: () -> Content) {
    self.rows = rows; self.enabled = enabled; self.onMove = onMove; self.content = content()
  }
  public var body: some View {
    content.reorderContainer(for: DisplayRow.self, in: String.self, isEnabled: enabled) { difference in
      // Multiple selection is a later phase. A rejected/no-op gesture sends nothing.
      guard difference.sources.count == 1, let id = difference.sources.first else { return }
      let before: String?
      switch difference.destination.position {
      case .before(let id): before = id
      case .end: before = nil
      @unknown default: return
      }
      let list = difference.destination.collectionID
      if let move = BoardOrder.move(task: id, list: list.isEmpty ? nil : list, before: before, rows: rows) {
        onMove(move)
      }
    }
  }
}
