// Vérifie que la fenêtre « Écran flouté » se partage comme dans une réunion : compte ses images pendant 6 s et garde la dernière.
// swiftc essais/partage.swift -o /tmp/partage && /tmp/partage image.png
import AppKit
import ScreenCaptureKit
final class Compteur: NSObject, SCStreamOutput {
    var n = 0, derniere: CIImage?
    func stream(_ s: SCStream, didOutputSampleBuffer b: CMSampleBuffer, of t: SCStreamOutputType) {
        guard let i = b.imageBuffer, let a = (CMSampleBufferGetSampleAttachmentsArray(b, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]])?.first, a[.status] as? Int == SCFrameStatus.complete.rawValue else { return }
        n += 1; derniere = CIImage(cvImageBuffer: i)
    }
}
_ = NSApplication.shared
let c = try await SCShareableContent.excludingDesktopWindows(true, onScreenWindowsOnly: false)
guard let f = c.windows.first(where: { $0.title == "Écran flouté" && $0.frame.height > 200 }) else { print("fenêtre introuvable"); exit(1) }
print("fenêtre", Int(f.frame.width), "x", Int(f.frame.height), "à l'écran :", f.isOnScreen)
let r = SCStreamConfiguration(); r.width = Int(f.frame.width) * 2; r.height = Int(f.frame.height) * 2; r.minimumFrameInterval = CMTime(value: 1, timescale: 30)
let k = Compteur(), s = SCStream(filter: SCContentFilter(desktopIndependentWindow: f), configuration: r, delegate: nil)
try s.addStreamOutput(k, type: .screen, sampleHandlerQueue: DispatchQueue(label: "images")); try await s.startCapture()
try await Task.sleep(nanoseconds: 6_000_000_000); try await s.stopCapture()
print(k.n, "images en 6 s")
if let d = k.derniere, CommandLine.arguments.count > 1 { try CIContext().writePNGRepresentation(of: d, to: URL(fileURLWithPath: CommandLine.arguments[1]), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!) }
