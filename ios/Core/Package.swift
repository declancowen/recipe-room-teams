// swift-tools-version: 6.2
import PackageDescription
let package = Package(
    name: "RecipeRoom",
    platforms: [.iOS("27.0"), .macOS("27.0")],
    products: [.library(name: "RecipeRoomCore", targets: ["RecipeRoomCore"]),
               .library(name: "RecipeRoomUI", targets: ["RecipeRoomUI"]),
               .executable(name: "Gallery", targets: ["Gallery"]),
               .executable(name: "Probe", targets: ["Probe"])],
    targets: [
        .target(name: "RecipeRoomCore"),
        .target(name: "RecipeRoomUI", dependencies: ["RecipeRoomCore"], resources: [.process("Resources")],
                swiftSettings: [.defaultIsolation(MainActor.self)]),
        .executableTarget(name: "Gallery", dependencies: ["RecipeRoomUI"], swiftSettings: [.defaultIsolation(MainActor.self)]),
        .executableTarget(name: "Probe", dependencies: ["RecipeRoomCore"]),
        .testTarget(name: "RecipeRoomCoreTests", dependencies: ["RecipeRoomCore", "RecipeRoomUI"], resources: [.copy("Fixtures")])
    ], swiftLanguageModes: [.v6])
