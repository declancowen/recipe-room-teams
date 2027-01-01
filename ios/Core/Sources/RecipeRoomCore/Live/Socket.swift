import Foundation

public struct Change: Sendable {
  public let path: Path
  public let event: API.RealtimeEvent?
  public let reconnect: Bool
  public init(path: Path, event: API.RealtimeEvent? = nil, reconnect: Bool = false) {
    self.path = path
    self.event = event
    self.reconnect = reconnect
  }
}
actor Socket {
  let path: Path
  let client: Client
  let tab: String
  let heard: @Sendable (Change) async -> Void
  private let networking = URLTransport.makeSession()
  private var connection: URLSessionWebSocketTask?
  private var runner: Task<Void, Never>?
  private var watch: Task<Void, Never>?
  private var stopped = false
  private var lastWord = Date()
  private var lastHere = Date.distantPast
  init(path: Path, client: Client, tab: String, heard: @escaping @Sendable (Change) async -> Void) {
    self.path = path
    self.client = client
    self.tab = tab
    self.heard = heard
  }
  func start() {
    guard runner == nil else { return }
    stopped = false
    runner = Task { await self.run() }
    watch = Task { await self.watchConnection() }
  }
  func stop() {
    stopped = true
    runner?.cancel()
    watch?.cancel()
    connection?.cancel(with: .goingAway, reason: nil)
    runner = nil
    watch = nil
    connection = nil
  }
  private func run() async {
    var delay: Double = 1
    while !stopped && !Task.isCancelled {
      var socket: URLSessionWebSocketTask?
      do {
        let request = try await client.socketRequest(path, tab: tab)
        guard !stopped, !Task.isCancelled else { break }
        let next = networking.webSocketTask(with: request)
        socket = next
        connection = next
        lastWord = Date()
        next.resume()
        await heard(Change(path: path, reconnect: true))
        while !stopped && !Task.isCancelled {
          let message = try await next.receive()
          lastWord = Date()
          delay = 1
          let data: Data
          switch message {
          case .data(let value): data = value
          case .string(let value):
            if value == "tick" { continue }
            data = Data(value.utf8)
          @unknown default: continue
          }
          if let event = try? JSONDecoder().decode(API.RealtimeEvent.self, from: data) {
            await heard(Change(path: path, event: event))
          } else {
            await heard(Change(path: path, reconnect: true))
          }
        }
      } catch Failure.signedOut {
        await heard(Change(path: path, reconnect: true))
        break
      } catch {}
      guard !stopped, !Task.isCancelled else { break }
      let code = socket?.closeCode.rawValue
      if code == 4404 { break }
      if code == 4401 { try? await client.renewAfterSocketRefusal() }
      connection = nil
      do { try await Task.sleep(for: .seconds(delay * Double.random(in: 1...1.5))) } catch { break }
      delay = min(15, delay * 2)
    }
    connection = nil
  }
  private func watchConnection() async {
    while !stopped && !Task.isCancelled {
      do { try await Task.sleep(for: .seconds(10)) } catch { break }
      if Date().timeIntervalSince(lastWord) > 60 {
        connection?.cancel(with: .goingAway, reason: nil)
      }
      if path.value == "/ws/me", Date().timeIntervalSince(lastHere) >= 60, let connection {
        try? await connection.send(.string("here"))
        lastHere = Date()
      }
    }
  }
}
