public struct Can: Sendable {
  private let actions: Set<String>
  public init(_ actions: [String]) { self.actions = Set(actions) }
  public func allows(_ action: String) -> Bool { actions.contains(action) }
}
