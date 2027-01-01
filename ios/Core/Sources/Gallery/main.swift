import AppKit
import RecipeRoomUI
import SwiftUI

@main struct Gallery {
  @MainActor static func main() async throws {
    let prepared = try await RecordedGallery.prepare(Array(CommandLine.arguments.dropFirst()))
    try render(prepared)
  }
  @MainActor static func render(_ prepared: [ScreenID: ScreenData]) throws {
    NSApplication.shared.setActivationPolicy(.prohibited)
    Type.registerFonts()
    let directory = CommandLine.arguments.dropFirst().first ?? "renders"
    try FileManager.default.createDirectory(atPath: directory, withIntermediateDirectories: true)
    let args = Array(CommandLine.arguments.dropFirst())
    if args.contains("--contacts") {
      try contacts(directory)
      return
    }
    if args.contains("--surfaces") {
      let named = args.firstIndex(of: "--surfaces").flatMap {
        args.indices.contains($0 + 1) ? Surface(rawValue: args[$0 + 1]) : nil
      }
      for surface in named.map({ [$0] }) ?? Surface.allCases {
        for dark in [false, true] {
          try autoreleasepool {
            try shot(
              SheetStandIn(surface: surface).environment(
                \.roomTextScale, args.contains("--large-type") ? 2 : 1), width: 393, height: 852,
              dark: dark,
              file: directory + "/surface-\(dark ? "dark" : "light")-\(surface.rawValue).png")
          }
        }
      }
      return
    }
    let requested = args.firstIndex(of: "--screen").flatMap {
      args.indices.contains($0 + 1) ? ScreenID(rawValue: args[$0 + 1]) : nil
    }
    let screens =
      requested.map { [$0] } ?? ScreenID.allCases.filter { prepared.isEmpty || prepared[$0] != nil }
    let variants = args.contains("--variants")
    let full = args.contains("--full")
    let scale: CGFloat = args.contains("--large-type") ? 2 : 1
    let state =
      args.firstIndex(of: "--state").flatMap {
        args.indices.contains($0 + 1) ? ContentState(rawValue: args[$0 + 1]) : nil
      } ?? .ready
    let sizes: [(String, CGFloat, CGFloat)] = [
      ("iphone", 393, 852), ("iphone-small", 375, 667), ("ipad-landscape", 1194, 834),
      ("ipad-portrait", 834, 1194), ("ipad-narrow", 507, 834),
    ]
    for screen in screens {
      if !variants && !full {
        for (name, width, height) in sizes {
          for dark in [false, true] {
            try autoreleasepool {
              let form = RecipeRoomUI.Form.at(width: width)
              try shot(
                GalleryChrome(screen: screen, state: state, form: form, projected: prepared[screen])
                  .environment(
                    \.roomTextScale, scale), width: width, height: height, dark: dark,
                file: directory + "/\(name)-\(dark ? "dark" : "light")-\(screen.rawValue).png")
            }
          }
        }
      }
      if variants {
        for variant in ContentState.allCases where variant != .ready {
          for dark in [false, true] {
            try autoreleasepool {
              try shot(
                GalleryChrome(screen: screen, state: variant, form: .compact), width: 393,
                height: 852, dark: dark,
                file: directory
                  + "/iphone-\(dark ? "dark" : "light")-\(screen.rawValue)-\(variant.rawValue).png")
            }
          }
        }
      }
      if full {
        try autoreleasepool {
          let view = ScreenContent(
            screen: screen, data: SampleData.data(for: screen, state: .long), scrolls: false
          ).environment(\.form, .compact).roomType().frame(width: 393).fixedSize(
            horizontal: false, vertical: true)
          let measuring = NSHostingView(rootView: view)
          let height = min(24000, max(852, ceil(measuring.fittingSize.height)))
          for dark in [false, true] {
            try shot(
              view, width: 393, height: height, dark: dark,
              file: directory
                + "/iphone-\(dark ? "dark" : "light")-\(screen.rawValue)-long-full.png")
          }
        }
      }
      FileHandle.standardOutput.write(Data("Rendered \(screen.rawValue).\n".utf8))
    }
    FileHandle.standardOutput.write(
      Data("Rendered \(screens.count) screens at five widths in both themes.\n".utf8))
  }
  @MainActor static func shot<V: View>(
    _ view: V, width: CGFloat, height: CGFloat, dark: Bool, file: String
  ) throws {
    let host = NSHostingView(
      rootView: ZStack {
        Tokens.chrome.color
        view.frame(maxWidth: .infinity, maxHeight: .infinity)
      }.frame(width: width, height: height).ignoresSafeArea())
    let window = NSWindow(
      contentRect: NSRect(x: -20000, y: -20000, width: width, height: height),
      styleMask: [.borderless], backing: .buffered, defer: false)
    window.isReleasedWhenClosed = false
    window.appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
    host.sizingOptions = []
    window.contentView = host
    window.setContentSize(NSSize(width: width, height: height))
    host.frame = NSRect(x: 0, y: 0, width: width, height: height)
    window.orderBack(nil)
    defer {
      window.contentView = nil
      window.close()
    }
    host.layoutSubtreeIfNeeded()
    RunLoop.main.run(until: Date().addingTimeInterval(0.55))
    host.layoutSubtreeIfNeeded()
    guard
      let bitmap = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: Int(width * 2), pixelsHigh: Int(height * 2),
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)
    else { throw CocoaError(.fileWriteUnknown) }
    bitmap.size = NSSize(width: width, height: height)
    host.cacheDisplay(in: host.bounds, to: bitmap)
    guard let png = bitmap.representation(using: .png, properties: [:]) else {
      throw CocoaError(.fileWriteUnknown)
    }
    try png.write(to: URL(fileURLWithPath: file))
  }
  @MainActor static func contacts(_ directory: String) throws {
    let output = URL(fileURLWithPath: directory).appendingPathComponent("review")
    try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
    let forms = ["iphone", "iphone-small", "ipad-landscape", "ipad-portrait", "ipad-narrow"]
    for screen in ScreenID.allCases {
      for set in ["ready", "states"] {
        let files = ["light", "dark"].flatMap { theme in
          set == "ready"
            ? forms.map { "\($0)-\(theme)-\(screen.rawValue).png" }
            : ["empty", "loading", "offline", "error", "long"].map {
              "iphone-\(theme)-\(screen.rawValue)-\($0).png"
            }
        }
        try autoreleasepool {
          guard
            let bitmap = NSBitmapImageRep(
              bitmapDataPlanes: nil, pixelsWide: 1800, pixelsHigh: 1160, bitsPerSample: 8,
              samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
              bytesPerRow: 0, bitsPerPixel: 0),
            let context = NSGraphicsContext(bitmapImageRep: bitmap)
          else { throw CocoaError(.fileWriteUnknown) }
          NSGraphicsContext.saveGraphicsState()
          NSGraphicsContext.current = context
          defer { NSGraphicsContext.restoreGraphicsState() }
          NSColor.textBackgroundColor.setFill()
          NSRect(x: 0, y: 0, width: 1800, height: 1160).fill()
          for (index, name) in files.enumerated() {
            try autoreleasepool {
              let label = NSAttributedString(
                string: name,
                attributes: [
                  .font: NSFont.systemFont(ofSize: 12), .foregroundColor: NSColor.textColor,
                ])
              let x = CGFloat(index % 5) * 360
              let y = 1160 - CGFloat(index / 5 + 1) * 580
              label.draw(at: NSPoint(x: x + 10, y: y + 558))
              guard let image = NSImage(contentsOfFile: directory + "/" + name) else {
                throw CocoaError(.fileReadNoSuchFile)
              }
              let scale = min(340 / image.size.width, 530 / image.size.height)
              image.draw(
                in: NSRect(
                  x: x + 10 + (340 - image.size.width * scale) / 2, y: y + 15,
                  width: image.size.width * scale, height: image.size.height * scale))
            }
          }
          guard let data = bitmap.representation(using: .png, properties: [:]) else {
            throw CocoaError(.fileWriteUnknown)
          }
          try data.write(to: output.appendingPathComponent(screen.rawValue + "-" + set + ".png"))
        }
      }
    }
    FileHandle.standardOutput.write(
      Data("Built review sheets from every ready and state PNG.\n".utf8))
  }

}
