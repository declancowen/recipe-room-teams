import SwiftUI
#if os(iOS)
import UIKit
#else
import AppKit
#endif

public struct ThemeColor: Sendable {
    let light: [Double]
    let dark: [Double]
    public init(light: [Double], dark: [Double]) { self.light = light; self.dark = dark }
    public var color: Color {
        #if os(iOS)
        Color(uiColor: UIColor { traits in
            let c = traits.userInterfaceStyle == .dark ? dark : light
            return UIColor(red: c[0], green: c[1], blue: c[2], alpha: c[3])
        })
        #else
        Color(nsColor: NSColor(name: nil) { appearance in
            let c = appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? dark : light
            return NSColor(srgbRed: c[0], green: c[1], blue: c[2], alpha: c[3])
        })
        #endif
    }
}
public extension View {
    @ViewBuilder func roomTitleMode() -> some View {
        #if os(iOS)
        self.navigationBarTitleDisplayMode(.inline)
        #else
        self
        #endif
    }
    @ViewBuilder func roomEmailInput() -> some View {
        #if os(iOS)
        self.keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
        #else
        self
        #endif
    }
}

@MainActor enum PlatformBrand {
    static var image: Image {
        guard let url = Bundle.module.url(forResource: "brandmark", withExtension: "png", subdirectory: "Resources") else { return Image(systemName: "bubble.left") }
        #if os(iOS)
        guard let image = UIImage(contentsOfFile: url.path) else { return Image(systemName: "bubble.left") }
        return Image(uiImage: image).renderingMode(.template)
        #else
        guard let image = NSImage(contentsOf: url) else { return Image(systemName: "bubble.left") }
        image.isTemplate = true
        return Image(nsImage: image).renderingMode(.template)
        #endif
    }
}
