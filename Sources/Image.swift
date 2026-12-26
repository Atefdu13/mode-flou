import CoreGraphics
import CoreVideo
import Foundation

/// Une image de l'écran en mémoire, 4 octets par point (bleu, vert, rouge, inutilisé). Origine en haut à gauche.
final class Image {
    let largeur: Int, hauteur: Int, pas: Int
    let octets: UnsafeMutablePointer<UInt8>
    static let couleurs = CGColorSpace(name: CGColorSpace.sRGB)!
    static let format = CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue

    init(largeur: Int, hauteur: Int) {
        self.largeur = largeur; self.hauteur = hauteur; pas = largeur * 4
        octets = .allocate(capacity: pas * hauteur)
    }
    deinit { octets.deallocate() }

    convenience init(_ tampon: CVPixelBuffer) {
        self.init(largeur: CVPixelBufferGetWidth(tampon), hauteur: CVPixelBufferGetHeight(tampon))
        CVPixelBufferLockBaseAddress(tampon, .readOnly); defer { CVPixelBufferUnlockBaseAddress(tampon, .readOnly) }
        let source = CVPixelBufferGetBaseAddress(tampon)!, pasSource = CVPixelBufferGetBytesPerRow(tampon)
        for y in 0..<hauteur { memcpy(octets + y * pas, source + y * pasSource, pas) }
    }
    convenience init(_ image: CGImage) {
        self.init(largeur: image.width, hauteur: image.height)
        contexte().draw(image, in: CGRect(x: 0, y: 0, width: largeur, height: hauteur))
    }

    func copie() -> Image { let i = Image(largeur: largeur, hauteur: hauteur); memcpy(i.octets, octets, pas * hauteur); return i }
    func contexte() -> CGContext {
        CGContext(data: octets, width: largeur, height: hauteur, bitsPerComponent: 8, bytesPerRow: pas, space: Image.couleurs, bitmapInfo: Image.format)!
    }
    /// Copie d'une partie de l'image, pour la lecture ou l'affichage.
    func extrait(_ zone: CGRect) -> CGImage {
        let x = Int(zone.minX), y = Int(zone.minY), l = Int(zone.width), h = Int(zone.height)
        let donnees = NSMutableData(length: l * 4 * h)!
        for k in 0..<h { memcpy(donnees.mutableBytes + k * l * 4, octets + (y + k) * pas + x * 4, l * 4) }
        return CGImage(width: l, height: h, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: l * 4, space: Image.couleurs,
                       bitmapInfo: CGBitmapInfo(rawValue: Image.format), provider: CGDataProvider(data: donnees)!, decode: nil, shouldInterpolate: true, intent: .defaultIntent)!
    }
    var bord: CGRect { CGRect(x: 0, y: 0, width: largeur, height: hauteur) }

    /// Zones qui ont changé depuis une image précédente, en peu de rectangles.
    func changements(depuis avant: Image) -> [CGRect] {
        let c = 32, nx = (largeur + c - 1) / c, ny = (hauteur + c - 1) / c
        var change = [Bool](repeating: false, count: nx * ny), n = 0
        for j in 0..<ny { for i in 0..<nx {
            let x = i * c * 4, l = min(c * 4, pas - x)
            for y in j * c..<min((j + 1) * c, hauteur) where memcmp(octets + y * pas + x, avant.octets + y * pas + x, l) != 0 { change[j * nx + i] = true; n += 1; break }
        } }
        if n == 0 { return [] }
        if n > nx * ny / 2 { return [bord] }
        return grouper(change, nx, ny, ecart: 2).map { CGRect(x: $0.x0 * c, y: $0.y0 * c, width: ($0.x1 - $0.x0) * c, height: ($0.y1 - $0.y0) * c).intersection(bord) }
    }
}

struct Groupe { var x0: Int, y0: Int, x1: Int, y1: Int, cases: [(Int, Int)] }

/// Réunit les cases voisines (à `ecart` près) d'une grille.
func grouper(_ grille: [Bool], _ nx: Int, _ ny: Int, ecart: Int) -> [Groupe] {
    var reste = grille, r: [Groupe] = []
    for j in 0..<ny { for i in 0..<nx where reste[j * nx + i] {
        var g = Groupe(x0: i, y0: j, x1: i + 1, y1: j + 1, cases: []), pile = [(i, j)]
        reste[j * nx + i] = false
        while let (x, y) = pile.popLast() {
            g.cases.append((x, y)); g.x0 = min(g.x0, x); g.x1 = max(g.x1, x + 1); g.y0 = min(g.y0, y); g.y1 = max(g.y1, y + 1)
            for v in max(0, y - ecart)...min(ny - 1, y + ecart) { for u in max(0, x - ecart)...min(nx - 1, x + ecart) where reste[v * nx + u] { reste[v * nx + u] = false; pile.append((u, v)) } }
        }
        r.append(g)
    } }
    return r
}
