import Foundation
@main struct Probe { static func main() { FileHandle.standardOutput.write(Data("Probe is being connected to the local API.\n".utf8)) } }
