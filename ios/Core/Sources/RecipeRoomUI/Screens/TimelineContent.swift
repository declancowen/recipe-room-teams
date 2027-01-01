import SwiftUI

struct TimelineContent: View {
  let data: ScreenData
  let actions: ScreenActions
  @Environment(\.form) private var form
  var body: some View {
    if form == .compact {
      EmptyContent(
        title: ScreenID.timeline.title, bodyText: NativeWords.timelineWide, icon: .timeline)
    } else {
      VStack(alignment: .leading, spacing: Metrics.large) {
        HStack {
          Text(NativeWords.sampleMonth).roomType(.heading).fontWeight(.semibold)
          Spacer()
          Chip(text: NativeWords.timelineHint, icon: .calendar)
        }
        ScrollView(.horizontal) {
          VStack(spacing: 0) {
            HStack(spacing: 0) {
              Text(Words.Common.HEADS.tasks).frame(width: Metrics.sidebar, alignment: .leading)
              ForEach(SampleData.timelineDays, id: \.self) { day in
                Text(day).frame(width: Metrics.touch * 2)
              }
            }.padding(.vertical, Metrics.medium).background(Tokens.band.color)
            ForEach(Array(data.rows.enumerated()), id: \.element.id) { index, row in
              HStack(spacing: 0) {
                Button(row.title) { actions.open(.task, row.id) }.buttonStyle(.plain).lineLimit(2)
                  .frame(width: Metrics.sidebar, alignment: .leading)
                ZStack(alignment: .leading) {
                  HStack(spacing: 0) {
                    ForEach(SampleData.timelineDays, id: \.self) { _ in
                      Rectangle().fill(Tokens.line.color).frame(width: Metrics.line).frame(
                        width: Metrics.touch * 2, alignment: .leading)
                    }
                  }
                  Capsule().fill(Tokens.accentSoft.color).frame(
                    width: Metrics.touch * CGFloat(2 + index % 3), height: Metrics.avatar
                  ).overlay(Capsule().stroke(Tokens.accent.color, lineWidth: Metrics.line)).padding(
                    .leading, Metrics.touch * CGFloat(index % 5))
                }.frame(width: Metrics.touch * 14, height: Metrics.touch * 1.5)
              }
              Rule()
            }
          }.padding(Metrics.medium)
        }
      }.padding(Metrics.gutter)
    }
  }
}
