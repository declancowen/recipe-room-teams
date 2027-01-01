import Foundation

public actor LiveHub {
  private struct Listener {
    let paths: Set<Path>
    let tab: String
    let stream: AsyncStream<Change>.Continuation
  }
  private let client: Client
  private var listeners = [UUID: Listener]()
  private var sockets = [Path: Socket]()
  private var active = false
  private var reconciliation = 0
  private var sources = [Path: UUID]()
  public init(client: Client) { self.client = client }
  public func listen(paths: Set<Path>, tab: String) async -> AsyncStream<Change> {
    let id = UUID()
    let (stream, continuation) = AsyncStream<Change>.makeStream(
      bufferingPolicy: .bufferingNewest(64))
    continuation.onTermination = { [weak self] _ in Task { await self?.remove(id) } }
    listeners[id] = Listener(paths: paths, tab: tab, stream: continuation)
    await reconcile()
    return stream
  }
  public func setActive(_ active: Bool) async {
    self.active = active
    await reconcile()
  }
  public func close() async {
    reconciliation += 1
    let held = sockets
    sockets.removeAll()
    sources.removeAll()
    for socket in held.values { await socket.stop() }
    for listener in listeners.values { listener.stream.finish() }
    listeners.removeAll()
  }
  private func remove(_ id: UUID) async {
    listeners[id] = nil
    await reconcile()
  }
  private func reconcile() async {
    reconciliation += 1
    let expected = reconciliation
    let wanted = active ? listeners.values.reduce(into: Set<Path>()) { $0.formUnion($1.paths) } : []
    for (path, socket) in sockets where !wanted.contains(path) {
      sockets[path] = nil
      sources[path] = nil
      await socket.stop()
    }
    for path in wanted where sockets[path] == nil {
      guard reconciliation == expected else { return }
      let source = UUID()
      sources[path] = source
      let tab = listeners.values.first(where: { $0.paths.contains(path) })?.tab ?? "live"
      let socket = Socket(path: path, client: client, tab: tab) { [weak self] change in
        await self?.relay(change, source: source)
      }
      sockets[path] = socket
      await socket.start()
    }
  }
  private func relay(_ change: Change, source: UUID) {
    guard sources[change.path] == source else { return }
    for listener in listeners.values where listener.paths.contains(change.path) {
      if let tab = change.event?.payload?.tab, tab == listener.tab { continue }
      listener.stream.yield(change)
    }
  }
}
