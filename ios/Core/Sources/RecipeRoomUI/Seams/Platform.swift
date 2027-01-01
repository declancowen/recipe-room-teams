import SwiftUI

#if os(iOS)
  import UIKit
#else
  import AppKit
#endif

public struct ThemeColor: Sendable {
  let light: [Double]
  let dark: [Double]
  public init(light: [Double], dark: [Double]) {
    self.light = light
    self.dark = dark
  }
  public var color: Color {
    // System materials resolve colors on background rendering queues too.
    // Capture immutable palettes without inheriting the UI actor.
    #if os(iOS)
      Color(
        uiColor: UIColor { @Sendable [light, dark] traits in
          let c = traits.userInterfaceStyle == .dark ? dark : light
          return UIColor(red: c[0], green: c[1], blue: c[2], alpha: c[3])
        })
    #else
      Color(
        nsColor: NSColor(name: nil) { @Sendable [light, dark] appearance in
          let c = appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? dark : light
          return NSColor(srgbRed: c[0], green: c[1], blue: c[2], alpha: c[3])
        })
    #endif
  }
}
extension View {
  @ViewBuilder public func roomTitleMode() -> some View {
    #if os(iOS)
      self.navigationBarTitleDisplayMode(.inline)
    #else
      self
    #endif
  }
  /// A password or a code: kept as it is typed.
  @ViewBuilder public func roomExactInput() -> some View {
    #if os(iOS)
      self.textInputAutocapitalization(.never).autocorrectionDisabled()
    #else
      self
    #endif
  }
  @ViewBuilder public func roomEmailInput() -> some View {
    #if os(iOS)
      self.keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
    #else
      self
    #endif
  }
}

@MainActor enum PlatformBrand {
  static var image: Image {
    guard
      let url = Bundle.module.url(
        forResource: "brandmark", withExtension: "png")
    else { return Image(systemName: "bubble.left") }
    #if os(iOS)
      guard let image = UIImage(contentsOfFile: url.path) else {
        return Image(systemName: "bubble.left")
      }
      return Image(uiImage: image).renderingMode(.template)
    #else
      guard let image = NSImage(contentsOf: url) else { return Image(systemName: "bubble.left") }
      image.isTemplate = true
      return Image(nsImage: image).renderingMode(.template)
    #endif
  }
}

#if os(iOS)
  import SafariServices
  private struct SafariPage: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> SFSafariViewController {
      SFSafariViewController(url: url)
    }
    func updateUIViewController(_ controller: SFSafariViewController, context: Context) {}
  }
#else
  import WebKit
  private struct SafariPage: NSViewRepresentable {
    let url: URL
    func makeNSView(context: Context) -> WKWebView {
      let view = WKWebView()
      view.load(URLRequest(url: url))
      return view
    }
    func updateNSView(_ view: WKWebView, context: Context) {}
  }
#endif
extension View {
  public func roomWebSheet(url: Binding<URL?>) -> some View {
    sheet(
      isPresented: Binding(
        get: { url.wrappedValue != nil }, set: { if !$0 { url.wrappedValue = nil } })
    ) {
      if let value = url.wrappedValue { SafariPage(url: value) }
    }
  }
}

#if os(iOS)
  import QuickLook
#endif
extension View {
  @ViewBuilder public func roomQuickLook(url: Binding<URL?>) -> some View {
    #if os(iOS)
      self.quickLookPreview(url)
    #else
      self.sheet(
        isPresented: Binding(
          get: { url.wrappedValue != nil }, set: { if !$0 { url.wrappedValue = nil } })
      ) {
        if let file = url.wrappedValue {
          Text(file.lastPathComponent).padding().textSelection(.enabled)
        }
      }
    #endif
  }
}
