import SwiftUI

public struct ScreenActions {
  public var writesOnWeb: Bool
  public var open: (ScreenID, String?) -> Void
  public var complete: () -> Void
  public var newer: () -> Void
  public var recent: () -> Void
  public var more: () -> Void
  public var readLatest: () -> Void
  public var earlier: () -> Void
  public var myTab: (String) -> Void
  public var future: () -> Void
  public var taskControl: (String, String?) -> Void
  public init(
    open: @escaping (ScreenID, String?) -> Void = { _, _ in }, complete: @escaping () -> Void = {},
    future: @escaping () -> Void = {}, earlier: @escaping () -> Void = {},
    myTab: @escaping (String) -> Void = { _ in }, readLatest: @escaping () -> Void = {},
    more: @escaping () -> Void = {}, newer: @escaping () -> Void = {},
    recent: @escaping () -> Void = {}, writesOnWeb: Bool = false,
    taskControl: @escaping (String, String?) -> Void = { _, _ in }
  ) {
    self.taskControl = taskControl
    self.writesOnWeb = writesOnWeb
    self.open = open
    self.complete = complete
    self.future = future
    self.earlier = earlier
    self.myTab = myTab
    self.readLatest = readLatest
    self.more = more
    self.newer = newer
    self.recent = recent
  }
}
struct Panel<Content: View>: View {
  @ViewBuilder var content: Content
  var body: some View {
    VStack(alignment: .leading, spacing: 0) { content }
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(Tokens.surface.color)
      .clipShape(RoundedRectangle(cornerRadius: Tokens.rCard))
      .overlay(
        RoundedRectangle(cornerRadius: Tokens.rCard).stroke(
          Tokens.line.color, lineWidth: Metrics.line))
  }
}
struct Rule: View {
  var body: some View { Rectangle().fill(Tokens.line.color).frame(height: Metrics.line) }
}
struct IconButton: View {
  let icon: Icon
  let label: String
  var action: () -> Void = {}
  var body: some View {
    Button(action: action) { Glyph(icon).frame(minWidth: Metrics.touch, minHeight: Metrics.touch) }
      .buttonStyle(.plain).accessibilityLabel(label)
  }
}
struct RoomButton: View {
  let title: String
  var icon: Icon? = nil
  var primary = false
  var action: () -> Void = {}
  var body: some View {
    Button(action: action) {
      HStack(spacing: Metrics.small) {
        if let icon { Image(systemName: icon.symbol) }
        Text(title).fixedSize(horizontal: false, vertical: true)
      }
      .padding(.horizontal, Metrics.medium).frame(minHeight: Metrics.touch)
      .foregroundStyle(primary ? Tokens.onAccent.color : Tokens.ink.color)
      .background(primary ? Tokens.accent.color : Tokens.control.color)
      .clipShape(RoundedRectangle(cornerRadius: Tokens.rRow))
      .overlay(
        RoundedRectangle(cornerRadius: Tokens.rRow).stroke(
          primary ? Tokens.accent.color : Tokens.lineStrong.color, lineWidth: Metrics.line))
    }.buttonStyle(.plain)
  }
}
struct Chip: View {
  let text: String
  var icon: Icon = .label
  var body: some View {
    HStack(spacing: Metrics.small) {
      Glyph(icon)
      Text(text).fixedSize(horizontal: false, vertical: true)
    }
    .roomType(.small).padding(.horizontal, Metrics.medium).padding(.vertical, Metrics.small)
    .frame(minHeight: Metrics.touch)
    .background(Tokens.track.color).clipShape(RoundedRectangle(cornerRadius: Tokens.rPill))
  }
}
struct Avatar: View {
  let initials: String
  var tint: Int = 9
  var large = false
  var body: some View {
    Text(initials).roomType(large ? .heading : .caption).fontWeight(.semibold)
      .foregroundStyle(tone.color).frame(
        width: large ? Metrics.avatar * 2 : Metrics.avatar,
        height: large ? Metrics.avatar * 2 : Metrics.avatar
      )
      .background(tone.color.opacity(0.16)).clipShape(Circle())
  }
  private var tone: ThemeColor {
    switch tint {
    case 0: Tokens.tint0Ink
    case 1: Tokens.tint1Ink
    case 2: Tokens.tint2Ink
    case 3: Tokens.tint3Ink
    case 5: Tokens.tint5Ink
    case 7: Tokens.tint7Ink
    default: Tokens.ink2
    }
  }
}
struct DisplayRowContent: View {
  let row: DisplayRow
  var action: () -> Void = {}
  var body: some View {
    Button(action: action) {
      HStack(alignment: .center, spacing: Metrics.medium) {
        if row.icon == .person {
          Avatar(initials: String(row.title.prefix(2)).uppercased(), tint: row.tint)
        } else {
          Glyph(row.completed ? .task : row.icon).frame(
            width: Metrics.avatar, height: Metrics.avatar)
        }
        VStack(alignment: .leading, spacing: Metrics.tiny) {
          Text(row.title).foregroundStyle(Tokens.ink.color).fixedSize(
            horizontal: false, vertical: true)
          if !row.detail.isEmpty {
            Text(row.detail).roomType(.small).foregroundStyle(Tokens.ink3.color).fixedSize(
              horizontal: false, vertical: true)
          }
        }
        if !row.labels.isEmpty { WholeLabels(labels: row.labels).frame(maxWidth: Metrics.sidebar) }
        Spacer(minLength: Metrics.tiny)
        if !row.badge.isEmpty {
          Text(row.badge).roomType(.caption).foregroundStyle(Tokens.ink3.color).padding(
            Metrics.tiny
          ).background(Tokens.track.color).clipShape(RoundedRectangle(cornerRadius: Tokens.rPill))
        }
        if row.destination != nil { Glyph(.next).roomType(.caption) }
      }.padding(Metrics.medium).frame(minHeight: Metrics.touch, alignment: .leading).contentShape(
        Rectangle())
    }.buttonStyle(.plain)
      .accessibilityElement(children: .combine)
  }
}
struct RecordRows: View {
  let rows: [DisplayRow]
  var actions: ScreenActions
  var body: some View {
    Panel {
      ForEach(rows) { row in
        DisplayRowContent(row: row) {
          if let target = row.destination { actions.open(target, row.id) }
        }
        if row.id != rows.last?.id { Rule() }
      }
    }
  }
}
struct SectionLabel: View {
  let text: String
  var body: some View {
    Text(text).roomType(.small).fontWeight(.semibold).foregroundStyle(Tokens.ink3.color).padding(
      .top, Metrics.medium)
  }
}
struct EmptyContent: View {
  let title: String
  let bodyText: String
  var icon: Icon = .projects
  var body: some View {
    VStack(spacing: Metrics.large) {
      Image(systemName: icon.symbol).font(.system(size: Metrics.touch * 1.5, weight: .ultraLight))
        .foregroundStyle(Tokens.artEdge.color)
      Text(title).roomType(.heading).fontWeight(.semibold).multilineTextAlignment(.center)
      if !bodyText.isEmpty {
        Text(bodyText).foregroundStyle(Tokens.ink3.color).multilineTextAlignment(.center).fixedSize(
          horizontal: false, vertical: true)
      }
    }.padding(Metrics.section).frame(maxWidth: .infinity).padding(.vertical, Metrics.section)
  }
}
public struct OfflineBand: View {
  public init() {}
  public var body: some View {
    HStack(alignment: .top, spacing: Metrics.small) {
      Glyph(.warning)
      Text(Words.OfflineBand.OFFLINE_BAND.offline).fixedSize(horizontal: false, vertical: true)
    }
    .roomType(.caption).padding(Metrics.small).frame(maxWidth: .infinity, alignment: .leading)
    .background(Tokens.sunken.color).foregroundStyle(Tokens.ink2.color)
  }
}
struct StateContent<Content: View>: View {
  @Environment(\.roomShowsOfflineBand) private var showsOfflineBand
  let state: ContentState
  var errorMessage: String?
  var available = true
  let emptyTitle: String
  let emptyBody: String
  let retry: () -> Void
  @ViewBuilder var content: Content
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      if state == .offline && showsOfflineBand { OfflineBand() }
      if state == .error {
        HStack {
          Glyph(.warning)
          Text(errorMessage ?? NativeWords.error).fixedSize(horizontal: false, vertical: true)
          Spacer()
          Button(NativeWords.retry, action: retry)
        }.padding(Metrics.gutter).foregroundStyle(Tokens.danger.color)
      }
      if state == .loading {
        Text(NativeWords.loading).roomType(.small).foregroundStyle(Tokens.ink3.color).padding(
          Metrics.gutter)
      }
      if state == .empty || !available && state != .loading {
        EmptyContent(title: emptyTitle, bodyText: emptyBody)
      } else if state != .loading {
        content
      }
    }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }
}

// Each candidate has an intrinsic width. A pill is either whole or omitted.
// The final count always remains reachable, including at accessibility sizes.
struct WholeLabels: View {
  let labels: [DisplayLabel]
  var readable: [DisplayLabel] { DisplayLabel.readable(labels) }
  var body: some View {
    if !readable.isEmpty {
      ViewThatFits(in: .horizontal) {
        candidate(2)
        candidate(1)
        count(readable.count)
      }.accessibilityLabel(readable.map(\.name).joined(separator: ", "))
    }
  }
  private func candidate(_ limit: Int) -> some View {
    HStack(spacing: Metrics.tiny) {
      ForEach(Array(readable.prefix(limit))) { label in
        Text(label.name).roomType(.caption).fixedSize().padding(.horizontal, Metrics.small)
          .padding(.vertical, Metrics.tiny).foregroundStyle(ink(label.tint).color)
          .background(ink(label.tint).color.opacity(0.12))
          .clipShape(RoundedRectangle(cornerRadius: Tokens.rPill))
      }
      if readable.count > limit { count(readable.count - limit) }
    }.fixedSize()
  }
  private func count(_ value: Int) -> some View {
    Text("+\(value)").roomType(.caption).foregroundStyle(Tokens.ink3.color).fixedSize()
  }
  private func ink(_ tint: Int) -> ThemeColor {
    switch tint {
    case 0: Tokens.tint0Ink
    case 1: Tokens.tint1Ink
    case 2: Tokens.tint2Ink
    case 3: Tokens.tint3Ink
    case 4: Tokens.tint4Ink
    case 5: Tokens.tint5Ink
    case 6: Tokens.tint6Ink
    case 7: Tokens.tint7Ink
    case 8: Tokens.tint8Ink
    default: Tokens.tint9Ink
    }
  }
}
