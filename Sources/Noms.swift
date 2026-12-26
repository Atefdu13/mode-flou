import Foundation
import NaturalLanguage

/// Repère un prénom suivi d'un nom, même absent de la liste, avec la reconnaissance de noms de macOS. Tout se passe sur le Mac.
final class Noms {
    private var dejaVus: [String: [NSRange]] = [:]       // les mêmes lignes reviennent d'une image à l'autre
    private let moi = Set(NSFullUserName().lowercased().split(separator: " ").map(String.init))      // le nom de la personne qui présente reste net

    private static let capitales = try! NSRegularExpression(pattern: #"\b\p{Lu}[\p{Lu}'’-]{2,}\b"#)
    /// Bouts de ligne relus seuls : une case de tableau, puis « DUPONT Jean » et « Jean DUPONT », courants dans les listes et les factures.
    private static let bouts = [#"[^\d|•·✓:;()\[\]<>€/]{5,}"#, #"\b\p{Lu}[\p{Lu}'’-]{2,} \p{Lu}\p{Ll}+(?:-\p{Lu}\p{Ll}+)?\b"#, #"\b\p{Lu}\p{Ll}+(?:-\p{Lu}\p{Ll}+)? \p{Lu}[\p{Lu}'’-]{2,}\b"#].map { try! NSRegularExpression(pattern: $0) }
    private static let particules: Set<String> = ["le", "la", "de", "du", "des", "ben", "el", "al", "van", "von", "da", "dos"]
    /// Mots d'interface et noms d'outils que macOS prend parfois pour des personnes.
    private static let ecartes: Set<String> = ["claude", "java", "bouton", "fichier", "ouvrir", "ouvre", "quitter", "masquer", "arrêter", "aide", "réglages", "logo", "cd", "thème", "auto"]

    func plages(_ texte: NSString) -> [(Int, Int)] {
        if dejaVus.count > 5000 { dejaVus.removeAll() }
        var r: [(Int, Int)] = [], debut = 0
        for ligne in texte.components(separatedBy: "\n") {
            let connues = dejaVus[ligne] ?? chercher(ligne); dejaVus[ligne] = connues
            r += connues.map { (debut + $0.location, debut + $0.upperBound) }
            debut += ligne.utf16.count + 1
        }
        return r
    }

    private func chercher(_ ligne: String) -> [NSRange] {
        guard ligne.count >= 5, ligne.contains(" ") else { return [] }
        // « DUPONT » est mieux reconnu écrit « Dupont ».
        let x = NSMutableString(string: ligne)
        for m in Noms.capitales.matches(in: ligne, range: NSRange(location: 0, length: x.length)) {
            let c = x.substring(with: m.range).capitalized
            if c.utf16.count == m.range.length { x.replaceCharacters(in: m.range, with: c) }
        }
        var r = lire(x as String)
        for m in Noms.bouts.flatMap({ $0.matches(in: ligne, range: NSRange(location: 0, length: x.length)) }) where m.range.length < x.length {
            r += lire(x.substring(with: m.range)).map { NSRange(location: m.range.location + $0.location, length: $0.length) }
        }
        return r
    }

    private func lire(_ texte: String) -> [NSRange] {
        var r: [NSRange] = []
        for (avant, apres) in [("", ""), ("Je parle avec ", ".")] {      // seul dans une case, un nom est mieux reconnu au milieu d'une phrase
            let phrase = avant + texte + apres, decalage = avant.utf16.count, lecteur = NLTagger(tagSchemes: [.nameType])
            lecteur.string = phrase; lecteur.setLanguage(.french, range: phrase.startIndex..<phrase.endIndex)
            lecteur.enumerateTags(in: phrase.startIndex..<phrase.endIndex, unit: .word, scheme: .nameType, options: [.omitPunctuation, .omitWhitespace, .joinNames]) { genre, z in
                let n = NSRange(z, in: phrase)
                if genre == .personalName, n.location >= decalage, nomComplet(String(phrase[z])) { r.append(NSRange(location: n.location - decalage, length: n.length)) }
                return true
            }
        }
        return r
    }

    private func nomComplet(_ nom: String) -> Bool {
        let mots = nom.split { !$0.isLetter && !"'’.".contains($0) }.map(String.init).filter { $0.count > 1 }, bas = mots.map { $0.lowercased() }
        let autres = moi.isSubset(of: bas) ? bas.filter { !moi.contains($0) } : bas      // la personne qui présente reste nette, mais pas quelqu'un qui porte le même nom de famille
        return autres.count >= 2 && mots.allSatisfy { $0.first!.isUppercase || Noms.particules.contains($0) } && !bas.contains { Noms.ecartes.contains($0) }
    }
}
