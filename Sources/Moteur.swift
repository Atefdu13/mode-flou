import CoreGraphics
import Foundation
import Vision

struct Texte {
    let zone: CGRect, chaine: String, sur: Float, penche: Bool
    var mauvais: Bool { sur < 0.4 && chaine.filter(\.isLetter).count >= 8 }
    fileprivate let lu: VNRecognizedText, cadre: CGRect

    /// Place d'un morceau du texte, élargi aux mots entiers.
    func zone(de: Int, a: Int) -> CGRect {
        if penche { return zone }                                         // texte en biais : tout flouter
        let n = chaine.utf16.count
        guard var p = Range(NSRange(location: max(0, de), length: min(n, a) - max(0, de)), in: chaine) else { return zone }
        while p.lowerBound > chaine.startIndex, !chaine[chaine.index(before: p.lowerBound)].isWhitespace { p = chaine.index(before: p.lowerBound)..<p.upperBound }
        while p.upperBound < chaine.endIndex, !chaine[p.upperBound].isWhitespace { p = p.lowerBound..<chaine.index(after: p.upperBound) }
        guard let b = try? lu.boundingBox(for: p)?.boundingBox else { return zone }
        let r = Texte.placer(b, cadre); return CGRect(x: r.minX, y: zone.minY, width: r.width, height: zone.height)
    }
    fileprivate static func placer(_ b: CGRect, _ c: CGRect) -> CGRect {
        CGRect(x: c.minX + b.minX * c.width, y: c.minY + (1 - b.maxY) * c.height, width: b.width * c.width, height: b.height * c.height)
    }
}

/// Lit une image de l'écran, trouve ce qui est confidentiel et rend une copie floutée. Une image n'est jamais rendue sans avoir été lue.
final class Moteur {
    private let reperage: Reperage
    private var avant: Image?, textes: [Texte] = [], lieuxAvant = Lieux()
    private(set) var nombreFlous = 0, partLue = 0.0

    init(reperage: Reperage) { self.reperage = reperage }

    func traiter(_ image: Image, _ lieux: Lieux) -> Image {
        var zones = [image.bord]
        if let a = avant, a.largeur == image.largeur, a.hauteur == image.hauteur { zones = image.changements(depuis: a) } else { textes = [] }
        relire(image, zones); avant = image
        let tous = lieux.avec(lieuxAvant); lieuxAvant = lieux     // une fenêtre peut avoir bougé entre l'image et la liste
        let flous = reperage.zones(textes, tous), photos = photos(image, tous.prives)
        nombreFlous = flous.count + photos.count
        let sortie = image.copie(), c = sortie.contexte()
        for z in flous { flouter(image, c, z.insetBy(dx: -8, dy: -5), 44) }
        for z in photos { flouter(image, c, z, 88) }
        return sortie
    }

    /// Relit seulement ce qui a changé, avec les textes voisins en entier.
    private func relire(_ image: Image, _ zones: [CGRect]) {
        // Agrandir jusqu'à ne couper aucun texte connu : un texte coupé serait oublié, donc montré.
        var aLire = zones.map { $0.insetBy(dx: -60, dy: -40) }, stable = false
        while !stable {
            stable = true
            for i in aLire.indices { for t in textes { let c = t.zone.insetBy(dx: -6, dy: -6); if c.intersects(aLire[i]) && !aLire[i].contains(c) { aLire[i] = aLire[i].union(c); stable = false } } }
            var groupes: [CGRect] = []
            for var z in aLire { while let i = groupes.firstIndex(where: { $0.intersects(z) }) { z = z.union(groupes.remove(at: i)); stable = false }; groupes.append(z) }
            aLire = groupes
        }
        aLire = aLire.map { $0.intersection(image.bord).integral.intersection(image.bord) }
        partLue = aLire.reduce(0) { $0 + $1.width * $1.height } / (image.bord.width * image.bord.height)
        for z in aLire {
            textes.removeAll { z.contains(CGPoint(x: $0.zone.midX, y: $0.zone.midY)) }
            textes += Moteur.lire(image.extrait(z), z)
        }
    }

    /// Lecture précise, contrôlée par une lecture rapide : il arrive que la précise saute une ligne, ou croie l'image à l'envers et ne rende presque rien.
    private static func lire(_ image: CGImage, _ cadre: CGRect) -> [Texte] {
        let precise = VNRecognizeTextRequest(), rapide = VNRecognizeTextRequest()
        precise.recognitionLevel = .accurate; precise.recognitionLanguages = ["fr-FR", "en-US"]
        rapide.recognitionLevel = .fast; rapide.recognitionLanguages = ["fr-FR"]
        for d in [precise, rapide] { d.usesLanguageCorrection = false; d.minimumTextHeight = 0 }
        try? VNImageRequestHandler(cgImage: image).perform([precise, rapide])
        let textes = { (d: VNRecognizeTextRequest) in
            (d.results ?? []).filter { $0.topLeft.y > $0.bottomLeft.y && $0.topRight.x > $0.topLeft.x }.compactMap { o in
                o.topCandidates(1).first.map { Texte(zone: Texte.placer(o.boundingBox, cadre), chaine: $0.string, sur: $0.confidence, penche: abs(o.topLeft.y - o.topRight.y) * cadre.height > 0.3 * (o.topLeft.y - o.bottomLeft.y) * cadre.height, lu: $0, cadre: cadre) } }
        }
        let lettres = { (l: [Texte]) in l.reduce(0) { $0 + $1.chaine.filter { $0.isLetter || $0.isNumber }.count } }
        let sures = textes(precise), secours = textes(rapide)
        if lettres(secours) > 40, lettres(sures) * 10 < lettres(secours) * 6, image.height > 160 {              // lecture ratée : recommencer par moitiés, coupées entre deux lignes
            let milieu = cadre.midY, ligne = secours.first { $0.zone.minY < milieu && $0.zone.maxY > milieu }, h = min(max(((ligne?.zone.minY ?? milieu) - 4 - cadre.minY).rounded(), 60), cadre.height - 60)
            let (haut, bas) = CGRect(x: 0, y: 0, width: cadre.width, height: cadre.height).divided(atDistance: h, from: .minYEdge)
            return [haut, bas].flatMap { lire(image.cropping(to: $0)!, $0.offsetBy(dx: cadre.minX, dy: cadre.minY)) }
        }
        return sures + secours.filter { t in
            let vu = sures.reduce(0) { $0 + { $0.isNull ? 0 : $0.width * $0.height }(t.zone.intersection($1.zone)) }
            return vu < 0.4 * t.zone.width * t.zone.height && t.chaine.filter { $0.isLetter || $0.isNumber }.count >= 4
        }
    }

    /// Photos dans une application privée : endroits aux couleurs très variées, hors des textes.
    private func photos(_ image: Image, _ privees: [CGRect]) -> [CGRect] {
        let c = 24; var r: [CGRect] = []
        for p in privees {
            let p = p.intersection(image.bord).integral.intersection(image.bord), nx = Int(p.width) / c, ny = Int(p.height) / c; if nx < 2 || ny < 2 { continue }
            var grille = [Bool](repeating: false, count: nx * ny)
            for j in 0..<ny { for i in 0..<nx {
                var vues = Set<Int>(), sauts = 0, y = Int(p.minY) + j * c
                let y1 = y + c, x0 = Int(p.minX) + i * c
                while y < y1 && vues.count < 12 {
                    var avant = -1
                    for x in stride(from: x0, to: x0 + c, by: 3) {
                        let o = image.octets + y * image.pas + x * 4, vert = Int(o[1])
                        vues.insert(Int(o[0] >> 4) << 8 | (vert >> 4) << 4 | Int(o[2] >> 4)); if avant >= 0 && abs(vert - avant) > 80 { sauts += 1 }; avant = vert
                    }
                    y += 3
                }
                grille[j * nx + i] = vues.count >= 12 || sauts >= 10         // beaucoup de couleurs, ou un motif serré (QR code)
            } }
            for t in textes { let z = t.zone.offsetBy(dx: -p.minX, dy: -p.minY); for j in max(0, Int(z.minY) / c)..<max(max(0, Int(z.minY) / c), min(ny, Int(z.maxY) / c + 1)) { for i in max(0, Int(z.minX) / c)..<max(max(0, Int(z.minX) / c), min(nx, Int(z.maxX) / c + 1)) { grille[j * nx + i] = false } } }
            for g in grouper(grille, nx, ny, ecart: 1) where g.cases.count >= 3 { r.append(CGRect(x: Int(p.minX) + g.x0 * c, y: Int(p.minY) + g.y0 * c, width: (g.x1 - g.x0) * c, height: (g.y1 - g.y0) * c).insetBy(dx: -18, dy: -18).intersection(p)) }
        }
        return r
    }

    /// Remplace une zone par quelques couleurs moyennes, fondues entre elles : les lettres ne peuvent pas être retrouvées.
    private func flouter(_ image: Image, _ c: CGContext, _ zone: CGRect, _ taille: Int) {
        let z = zone.integral.intersection(image.bord); guard z.width >= 2, z.height >= 2 else { return }
        let nx = max(1, Int(z.width) / taille), ny = max(1, Int(z.height) / taille), petite = Image(largeur: nx, hauteur: ny)
        for j in 0..<ny { for i in 0..<nx {
            let x0 = Int(z.minX) + i * Int(z.width) / nx, x1 = Int(z.minX) + (i + 1) * Int(z.width) / nx, y0 = Int(z.minY) + j * Int(z.height) / ny, y1 = Int(z.minY) + (j + 1) * Int(z.height) / ny
            var s = (0, 0, 0), n = 0
            for y in stride(from: y0, to: y1, by: 2) { var o = image.octets + y * image.pas + x0 * 4; for _ in stride(from: x0, to: x1, by: 2) { s.0 += Int(o[0]); s.1 += Int(o[1]); s.2 += Int(o[2]); n += 1; o += 8 } }
            let p = petite.octets + j * petite.pas + i * 4; p[0] = UInt8(s.0 / n); p[1] = UInt8(s.1 / n); p[2] = UInt8(s.2 / n); p[3] = 255
        } }
        let r = CGRect(x: z.minX, y: CGFloat(image.hauteur) - z.maxY, width: z.width, height: z.height)
        c.saveGState(); c.addPath(CGPath(roundedRect: r, cornerWidth: min(8, r.width / 2), cornerHeight: min(8, r.height / 2), transform: nil)); c.clip()
        c.interpolationQuality = .high; c.draw(petite.contexte().makeImage()!, in: r); c.restoreGState()
    }
}
