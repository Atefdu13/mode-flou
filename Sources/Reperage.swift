import AppKit
import JavaScriptCore

/// Décide quels textes sont confidentiels, avec les mêmes règles que l'extension Chrome « Mode flou » (Ressources/motifs.js).
final class Reperage {
    private let js = JSContext()!
    private let personnes = Noms()
    private var recents: [(cle: [Character], vu: Date, nom: Bool)] = []       // données vues depuis peu : reconnues même si une image est mal lue

    init(regles: URL, noms: String) {
        js.exceptionHandler = { _, e in NSLog("règles : %@", e?.toString() ?? "") }
        js.evaluateScript(try! String(contentsOf: regles, encoding: .utf8))
        js.setObject(noms, forKeyedSubscript: "listeNoms" as NSString)
        js.evaluateScript("var noms = preparerNoms(listeNoms); var chercher = (t) => trouverDonnees(t, noms, false).flat();")
        precondition(js.objectForKeyedSubscript("chercher").isObject, "règles illisibles")
    }

    // Fenêtres de fichiers et bureau : tout est masqué, sauf ces mots, les tailles et les dates.
    private static let finder: NSRegularExpression = {
        let mots = """
            récents|recents|applications|bureau|desktop|documents|téléchargements|downloads|airdrop|icloud drive|partagés?|shared|favoris|favorites|emplacements|locations|tags|réseau|network|corbeille|images|pictures|musique|music|vidéos|movies|\
            nom|name|date de modification|date modified|date d'ajout|date added|date de création|dernière ouverture|taille|size|type|kind|dossier|folder|rechercher|search|ouvrir|open|annuler|cancel|enregistrer|save|nouveau dossier|new folder|\
            aujourd'hui|today|hier|yesterday|7 derniers jours|previous 7 days|30 derniers jours|previous 30 days|macintosh hd|finder|\
            présentation|grouper|partager|action|modifier les tags|précédent|suivant|précédent/suivant|tous les tags|rouge|orange|jaune|vert|bleu|violet|gris|pages|numbers|keynote|\
            mon drive|my drive|drive|google|chrome|nouveau|new|accueil|home|agenda|ordinateurs|computers|partagés avec moi|shared with me|spam|stockage|storage|propriétaire|owner|moi|me|à|at
            """.split(separator: "|").sorted { $0.count > $1.count }.joined(separator: "|")
        let dates = #"\d{1,2} \p{L}{3,9}\.?(?: \d{4})?|\d{1,2}:\d{2}|\d{1,2}/\d{1,2}/\d{2,4}|zéro octet|[\d.,]+ ?(?:octets?|[kmgt][ob])|\d+ (?:éléments?|items?|disponibles?)"#
        return try! NSRegularExpression(pattern: #"(?<![\p{L}\d._-])(?:"# + dates + "|" + mots + #")(?![\p{L}\d_-]|\.\p{L})"#, options: .caseInsensitive)
    }()
    func interfaceFichiers(_ texte: String) -> Bool {
        let t = texte.replacingOccurrences(of: "’", with: "'")
        return !Reperage.finder.stringByReplacingMatches(in: t, range: NSRange(t.startIndex..., in: t), withTemplate: "").contains { $0.isLetter || $0.isNumber }
    }
    func interface(_ texte: String) -> Bool { js.objectForKeyedSubscript("texteInterface").call(withArguments: [texte]).toBool() }

    /// Textes d'un écran -> zones à flouter.
    func zones(_ textes: [Texte], _ lieux: Lieux) -> [CGRect] {
        var r: [CGRect] = [], ouverts: [Texte] = []
        for t in textes {
            let milieu = CGPoint(x: t.zone.midX, y: t.zone.midY)
            if lieux.prives.contains(where: { $0.contains(milieu) }) { if !interface(t.chaine) { r.append(t.zone) } }
            else if lieux.fichiers.contains(where: { $0.contains(milieu) }) { if !interfaceFichiers(t.chaine) { r.append(t.zone) } }
            else { ouverts.append(t) }
        }
        // Les textes d'une même ligne se lisent ensemble : une donnée peut être coupée en deux par la lecture.
        var lignes: [[Texte]] = []
        for t in ouverts.sorted(by: { $0.zone.midY < $1.zone.midY }) {
            if let u = lignes.last?.last, abs(u.zone.midY - t.zone.midY) < min(u.zone.height, t.zone.height) * 0.5 { lignes[lignes.count - 1].append(t) } else { lignes.append([t]) }
        }
        var tout = "" as NSMutableString, debuts: [(Int, Texte)] = []
        tout = NSMutableString()
        for l in lignes {
            var avant: Texte?
            for t in l.sorted(by: { $0.zone.minX < $1.zone.minX }) {
                if let a = avant { tout.append(t.zone.minX - a.zone.maxX < 2.5 * t.zone.height ? " " : "\n") } else if tout.length > 0 { tout.append("\n") }
                debuts.append((tout.length, t)); tout.append(t.chaine); avant = t
            }
        }
        let bornes = js.objectForKeyedSubscript("chercher").call(withArguments: [tout]).toArray() as? [Int] ?? []
        var plages = stride(from: 0, to: bornes.count - 1, by: 2).map { (bornes[$0], bornes[$0 + 1]) }
        let entier = NSRange(location: 0, length: tout.length)
        plages += Reperage.reglage.matches(in: tout as String, range: entier).map { ($0.range(at: 1).location, $0.range(at: 1).upperBound) }
        plages += Reperage.morceau.matches(in: tout as String, range: entier).filter { Reperage.hasard(tout.substring(with: $0.range)) }.map { ($0.range.location, $0.range.upperBound) }
        let chemins = Reperage.chemin.matches(in: tout as String, range: entier).map { ($0.range.location, $0.range.upperBound) }
        plages += Reperage.adresse.matches(in: tout as String, range: entier).map { ($0.range.location, $0.range.upperBound) }
        let noms = personnes.plages(tout)
        for (d, f) in noms { retenir(tout.substring(with: NSRange(location: d, length: f - d)), nom: true) }
        for (d, f) in plages { retenir(tout.substring(with: NSRange(location: d, length: f - d))) }
        for (d, f) in plages + noms {
            for (debut, t) in debuts where debut < f && debut + t.chaine.utf16.count > d { r.append(t.zone(de: d - debut, a: f - debut)) }
        }
        for (d, f) in chemins { for (debut, t) in debuts where debut < f && debut + t.chaine.utf16.count > d { r.append(t.zone(de: d - debut, a: f - debut)) } }
        for t in ouverts where t.mauvais { r.append(t.zone) }                  // ligne coupée ou mal lue : dans le doute, flouter
        // Formulaires : la valeur écrite juste sous une étiquette sensible (« Montant », « Mot de passe »…).
        for e in ouverts where e.chaine.count < 40 && Reperage.etiquette.firstMatch(in: e.chaine, range: NSRange(e.chaine.startIndex..., in: e.chaine)) != nil {
            for v in ouverts where v.zone.minY > e.zone.midY && v.zone.minY - e.zone.maxY < 1.6 * e.zone.height && abs(v.zone.minX - e.zone.minX) < 1.5 * e.zone.height { r.append(v.zone) }
        }
        let limite = Date(timeIntervalSinceNow: -30); recents.removeAll { $0.vu < limite }
        for (debut, t) in debuts where !recents.isEmpty {
            // Un nom bien lu est déjà masqué seul : on ne cherche que dans le reste de la ligne, pour ne pas la flouter en entier.
            let reste = NSMutableString(string: t.chaine)
            for (d, f) in noms { let z = NSIntersectionRange(NSRange(location: d - debut, length: f - d), NSRange(location: 0, length: reste.length)); if d - debut < reste.length, f > debut { reste.replaceCharacters(in: z, with: String(repeating: " ", count: z.length)) } }
            let c = Reperage.cle(t.chaine), sansNoms = Reperage.cle(reste as String)
            if recents.contains(where: { communs($0.cle, $0.nom ? sansNoms : c) * 10 >= $0.cle.count * 6 }) { r.append(t.zone) }
        }
        return r
    }

    private static let adresse = try! NSRegularExpression(pattern: #"[^\s@]{2,}@\S*|[^\s@]{2,}\s?@\s?[^\s@]{3,}"#)     // courriel mal lu ou coupé : dans le doute, flouter
    private static let reglage = try! NSRegularExpression(pattern: #"\b(?:\w*(?:key|token|secret|pass(?:w(?:or)?d|e|phrase)|jeton|mdp)\w*|(?:\w*_)?cl[ée](?:_\w*)?)\s?=\s?(\S+)"#, options: .caseInsensitive)     // CLE_API=…, dès la première lettre
    private static let morceau = try! NSRegularExpression(pattern: "[A-Za-z0-9]{8,}")
    /// Début de clé coupé par le bord d'une fenêtre : majuscules, minuscules et chiffres qui alternent.
    private static func hasard(_ t: String) -> Bool {
        let u = Array(t.utf8), chiffre = { (c: UInt8) in c < 58 }
        return zip(u, u.dropFirst()).filter { chiffre($0) != chiffre($1) }.count >= 3 && u.contains { $0 > 64 && $0 < 91 } && u.contains { $0 > 96 }
    }
    private static let chemin = try! NSRegularExpression(pattern: #"(?<![\w.:/])(?:~|[/\\|lI]?(?:U?sers|V?olumes|home|root|private|var|tmp|opt))(?:/[^\s/"'`,;:)]+)+/?"#, options: .caseInsensitive)     // chemin d'un dossier
    private static let etiquette = try! NSRegularExpression(pattern: #"^\W*(?:(?:votre |nouveau |confirmer le |adresse )?(?:e-?mail|courriel|mot de passe|password|code secret|code pin|pin|cl[ée] (?:api|secr[eè]te|d.acc[eè]s)|api key|secret|token|jeton|iban|bic|num[ée]ro de (?:carte|t[ée]l[ée]phone|s[ée]curit[ée] sociale)|t[ée]l[ée]phone|t[ée]l|mobile|phone|montant|amount|prix|total|solde|salaire|chiffre d.affaires|total (?:ht|ttc)))\W*$"#, options: .caseInsensitive)
    private static func cle(_ t: String) -> [Character] { Array(t.lowercased().filter { $0.isLetter || $0.isNumber }) }
    private func retenir(_ t: String, nom: Bool = false) {
        let c = Reperage.cle(t); guard c.count >= 8 else { return }
        if let i = recents.firstIndex(where: { $0.cle == c }) { recents[i].vu = Date() } else { recents.append((c, Date(), nom)); if recents.count > 150 { recents.removeFirst() } }
    }
    /// Longueur de la plus longue suite commune.
    private func communs(_ a: [Character], _ b: [Character]) -> Int {
        guard b.count * 10 >= a.count * 6 else { return 0 }
        var ligne = [Int](repeating: 0, count: b.count + 1), max = 0
        for x in a { var diag = 0; for j in 1...b.count { let haut = ligne[j]; ligne[j] = x == b[j - 1] ? diag + 1 : 0; diag = haut; if ligne[j] > max { max = ligne[j] } } }
        return max
    }
}

/// Endroits de l'écran à traiter à part.
struct Lieux: Equatable {
    var prives: [CGRect] = [], fichiers: [CGRect] = []
    func avec(_ a: Lieux) -> Lieux { Lieux(prives: prives + a.prives.filter { !prives.contains($0) }, fichiers: fichiers + a.fichiers.filter { !fichiers.contains($0) }) }
}

/// Messageries, courriel, mots de passe, presse-papiers : tout y est privé, sauf les mots de l'interface.
enum Applications {
    static let privees: Set<String> = [
        "net.whatsapp.WhatsApp", "ru.keepcoder.Telegram", "org.telegram.desktop", "com.tdesktop.Telegram", "com.apple.MobileSMS", "com.apple.mail", "com.apple.FaceTime", "com.apple.AddressBook",
        "org.whispersystems.signal-desktop", "com.facebook.archon", "com.tinyspeck.slackmacgap", "com.hnc.Discord", "com.microsoft.Outlook", "com.readdle.smartemail-Mac",
        "org.p0deje.Maccy", "com.apple.Passwords", "com.apple.keychainaccess", "com.bitwarden.desktop", "com.1password.1password", "com.apple.notificationcenterui",
    ]
    /// Noms de dossiers et de fichiers : le Finder, le bureau, les fenêtres « Ouvrir » et « Enregistrer ».
    static let fichiers: Set<String> = ["com.apple.finder", "com.apple.appkit.xpc.openAndSavePanelService"]
    /// Pages ouvertes dans un navigateur, reconnues au titre de la fenêtre.
    private static let navigateurs: Set<String> = ["com.google.Chrome", "com.apple.Safari", "org.mozilla.firefox", "com.microsoft.edgemac", "com.brave.Browser", "company.thebrowser.Browser", "company.thebrowser.dia"]
    private static func page(_ titre: String) -> (privee: Bool, fichiers: Bool) {
        (["WhatsApp", "Telegram", "Messenger"].contains { titre.contains($0) }, ["Google Drive", "Dropbox", "OneDrive"].contains { titre.contains($0) })
    }
    /// Endroits de l'écran où ces applications sont visibles, en points d'image.
    static func lieux(ecran: CGRect, bureau: CGRect, echelle: CGFloat) -> Lieux {
        guard let l = CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]] else { return Lieux(prives: [CGRect(x: 0, y: 0, width: ecran.width * echelle, height: ecran.height * echelle)]) }
        var devant: [CGRect] = [], dessus: [CGRect] = [], barres = Set<pid_t>(), r = Lieux()
        let points = { (z: CGRect) in CGRect(x: (z.minX - ecran.minX) * echelle, y: (z.minY - ecran.minY) * echelle, width: z.width * echelle, height: z.height * echelle) }
        let reste = { (z: CGRect, caches: [CGRect]) in caches.reduce([z]) { r, d in r.flatMap { enlever(d, de: $0) } }.map(points) }
        for f in l {                                                // de l'avant vers l'arrière
            guard let b = f[kCGWindowBounds as String] as? NSDictionary, let z = CGRect(dictionaryRepresentation: b)?.intersection(ecran), !z.isEmpty, let pid = f[kCGWindowOwnerPID as String] as? pid_t, pid != getpid() else { continue }
            let couche = f[kCGWindowLayer as String] as? Int ?? 0, normale = couche == 0, grande = z.width * z.height > ecran.width * ecran.height * 0.6, app = NSRunningApplication(processIdentifier: pid)?.bundleIdentifier ?? ""
            let titre = f[kCGWindowName as String] as? String ?? ""
            if normale, navigateurs.contains(app) {
                if titre.isEmpty { barres.insert(pid); continue }          // en plein écran, la barre du navigateur est une fenêtre à part
                let p = page(titre), h = barres.contains(pid) ? 0 : min(88, z.height), corps = CGRect(x: z.minX, y: z.minY + h, width: z.width, height: z.height - h)      // sous les onglets et l'adresse
                if p.privee { r.prives += reste(corps, devant) } else if p.fichiers { r.fichiers += reste(corps, devant) }
            }
            if privees.contains(app) {
                if !normale && grande { continue }     // voile transparent du centre de notifications
                r.prives += reste(z, devant)
            } else if fichiers.contains(app) { r.fichiers += couche < 0 ? reste(z.intersection(bureau), devant + dessus) : reste(z, devant) }     // couche négative : le bureau, sans le Dock
            if (f[kCGWindowAlpha as String] as? Double ?? 1) > 0.95 { if normale { devant.append(z) } else if couche > 0 && !grande { dessus.append(z) } }
        }
        return r
    }
    private static func enlever(_ d: CGRect, de z: CGRect) -> [CGRect] {
        let i = z.intersection(d); if i.isEmpty { return [z] }
        return [CGRect(x: z.minX, y: z.minY, width: z.width, height: i.minY - z.minY), CGRect(x: z.minX, y: i.maxY, width: z.width, height: z.maxY - i.maxY),
                CGRect(x: z.minX, y: i.minY, width: i.minX - z.minX, height: i.height), CGRect(x: i.maxX, y: i.minY, width: z.maxX - i.maxX, height: i.height)].filter { $0.width >= 1 && $0.height >= 1 }
    }
}
