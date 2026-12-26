import AppKit
import ScreenCaptureKit

let regles = Bundle.main.url(forResource: "motifs", withExtension: "js") ?? URL(fileURLWithPath: "Ressources/motifs.js")
let arguments = CommandLine.arguments

// Essais sans écran : --images dossier sortie [prive|fichiers][:x,y,largeur,hauteur]… traite une suite d'images PNG comme si elles défilaient à l'écran.
if let i = arguments.firstIndex(of: "--images"), arguments.count > i + 2 {
    let noms = ProcessInfo.processInfo.environment["NOMS"] ?? ""
    var lieux = Lieux()
    for a in arguments.dropFirst(i + 3) {
        let p = a.split(separator: ":"), n = p.count > 1 ? p[1].split(separator: ",").compactMap { Double($0) } : [0, 0, 20000, 20000], z = CGRect(x: n[0], y: n[1], width: n[2], height: n[3])
        if p[0] == "prive" { lieux.prives.append(z) } else { lieux.fichiers.append(z) }
    }
    let moteur = Moteur(reperage: Reperage(regles: regles, noms: noms))
    for f in try! FileManager.default.contentsOfDirectory(atPath: arguments[i + 1]).filter({ $0.hasSuffix(".png") }).sorted() {
        let image = Image(NSImage(contentsOfFile: arguments[i + 1] + "/" + f)!.cgImage(forProposedRect: nil, context: nil, hints: nil)!)
        let d = Date(), r = moteur.traiter(image, lieux), ms = Int(Date().timeIntervalSince(d) * 1000)
        try! NSBitmapImageRep(cgImage: r.extrait(r.bord)).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: arguments[i + 2] + "/" + f))
        print(f, ms, "ms, part relue", Int(moteur.partLue * 100), "%, flous", moteur.nombreFlous)
    }
    exit(0)
}

let application = NSApplication.shared, delegue = Application(mesure: arguments.contains("--mesure"))
application.delegate = delegue
application.setActivationPolicy(.regular)
application.run()
