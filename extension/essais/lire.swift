// Lit le texte visible sur des images, comme le ferait un spectateur (reconnaissance de texte de macOS, sans réseau).
// swiftc -O lire.swift -o /chemin/temporaire/lire ; ./lire image1.png image2.png  ->  une ligne JSON par image
import Foundation
import Vision
import AppKit

for chemin in CommandLine.arguments.dropFirst() {
  guard let image = NSImage(contentsOfFile: chemin)?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("{\"erreur\":\"\(chemin)\"}"); continue }
  let demande = VNRecognizeTextRequest()
  demande.recognitionLevel = .fast // le niveau précis échoue sur ce Mac
  demande.usesLanguageCorrection = false
  demande.minimumTextHeight = 0.004
  do { try VNImageRequestHandler(cgImage: image).perform([demande]) } catch { print("{\"erreur\":\"\(error)\"}"); exit(1) }
  let lignes = (demande.results ?? []).compactMap { $0.topCandidates(1).first?.string }
  let json = try! JSONSerialization.data(withJSONObject: ["fichier": (chemin as NSString).lastPathComponent, "lignes": lignes])
  print(String(data: json, encoding: .utf8)!)
}
