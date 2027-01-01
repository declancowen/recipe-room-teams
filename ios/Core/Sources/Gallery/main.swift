import AppKit
import SwiftUI
import RecipeRoomUI

@main struct Gallery {
    @MainActor static func main() throws {
        NSApplication.shared.setActivationPolicy(.prohibited)
        Type.registerFonts()
        let directory = CommandLine.arguments.dropFirst().first ?? "renders"
        try FileManager.default.createDirectory(atPath: directory, withIntermediateDirectories: true)
        let args = Array(CommandLine.arguments.dropFirst())
        let requested = args.firstIndex(of: "--screen").flatMap { args.indices.contains($0+1) ? ScreenID(rawValue:args[$0+1]) : nil }
        let screens = requested.map { [$0] } ?? ScreenID.allCases
        let sizes: [(String,CGFloat,CGFloat)] = [("iphone",393,852),("iphone-small",375,667),("ipad-landscape",1194,834),("ipad-portrait",834,1194),("ipad-narrow",507,834)]
        for screen in screens {
            for (name,width,height) in sizes {
                for dark in [false,true] {
                    try autoreleasepool {
                        let form=RecipeRoomUI.Form.at(width:width)
                        try shot(GalleryChrome(screen:screen,state:.ready,form:form),width:width,height:height,dark:dark,file:directory+"/\(name)-\(dark ? "dark" : "light")-\(screen.rawValue).png")
                    }
                }
            }
        }
        FileHandle.standardOutput.write(Data("Rendered \(screens.count) screens at five widths in both themes.\n".utf8))
    }
    @MainActor static func shot<V: View>(_ view: V, width: CGFloat, height: CGFloat, dark: Bool, file: String) throws {
        let host = NSHostingView(rootView: ZStack { Tokens.chrome.color; view.frame(maxWidth: .infinity, maxHeight: .infinity) }.frame(width: width, height: height).ignoresSafeArea())
        let window = NSWindow(contentRect: NSRect(x: -20000, y: -20000, width: width, height: height), styleMask: [.borderless], backing: .buffered, defer: false)
        window.appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
        host.sizingOptions = []
        window.contentView = host
        window.setContentSize(NSSize(width: width, height: height))
        host.frame = NSRect(x: 0, y: 0, width: width, height: height)
        window.orderBack(nil)
        defer { window.orderOut(nil) }
        host.layoutSubtreeIfNeeded()
        RunLoop.main.run(until: Date().addingTimeInterval(0.55))
        host.layoutSubtreeIfNeeded()
        guard let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(width * 2), pixelsHigh: Int(height * 2), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0) else { throw CocoaError(.fileWriteUnknown) }
        bitmap.size = NSSize(width: width, height: height)
        host.cacheDisplay(in: host.bounds, to: bitmap)
        guard let png = bitmap.representation(using: .png, properties: [:]) else { throw CocoaError(.fileWriteUnknown) }
        try png.write(to: URL(fileURLWithPath: file))
    }
}
