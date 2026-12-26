import AppKit
import ScreenCaptureKit

/// La fenêtre « Écran flouté » montre l'écran, flouté, avec un léger retard. C'est elle qu'on partage en réunion.
final class Application: NSObject, NSApplicationDelegate, NSWindowDelegate, SCStreamOutput, SCStreamDelegate {
    private let mesure: Bool                                          // --mesure : trente secondes de chiffres, sans fenêtre
    private var fenetre: NSWindow!, vue = NSView(), souris = CALayer(), message = NSTextField(wrappingLabelWithString: ""), icone: NSStatusItem!
    private var flux: SCStream?, horloge: Timer?, activite: NSObjectProtocol?, ecran = CGRect.zero, bureau = CGRect.zero, echelle: CGFloat = 2
    private let arrivee = DispatchQueue(label: "arrivee", autoreleaseFrequency: .workItem), travail = DispatchQueue(label: "travail", qos: .userInteractive, autoreleaseFrequency: .workItem)
    private let verrou = NSLock(); private var suivante: (image: Image, lieux: Lieux, heure: Date)?, occupe = false, tour = 0
    private var moteur: Moteur!, retards: [Double] = [], parts: [Double] = []
    private var fichierNoms: URL { FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Mode flou/noms.txt") }

    init(mesure: Bool) { self.mesure = mesure }

    func applicationDidFinishLaunching(_ n: Notification) {
        if mesure { commencer(); DispatchQueue.main.asyncAfter(deadline: .now() + 30) { self.bilan() }; return }
        icone = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength); fabriquerMenus(); fabriquerFenetre(); commencer()
        if !UserDefaults.standard.bool(forKey: "aideVue") { UserDefaults.standard.set(true, forKey: "aideVue"); aider() }
    }
    func applicationShouldHandleReopen(_ a: NSApplication, hasVisibleWindows v: Bool) -> Bool { fenetre.makeKeyAndOrderFront(nil); if flux == nil { commencer() }; return true }

    // MARK: marche et arrêt

    @objc private func basculer() { flux == nil ? commencer() : arreter("Le flou est arrêté.") }
    private func commencer() {
        guard CGPreflightScreenCaptureAccess() || CGRequestScreenCaptureAccess() else {
            return dire("Autorise « Mode flou » dans Réglages Système, « Confidentialité et sécurité », « Enregistrement de l'écran ». Puis quitte et rouvre l'application.") }
        let noms = (try? String(contentsOf: fichierNoms, encoding: .utf8))?.split(separator: "\n").filter { !$0.hasPrefix("#") }.joined(separator: "\n") ?? ""
        travail.async { self.moteur = Moteur(reperage: Reperage(regles: regles, noms: noms)) }
        tour += 1; let mien = tour
        Task { @MainActor in
            do {
                let contenu = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
                guard let e = contenu.displays.first(where: { $0.displayID == CGMainDisplayID() }) ?? contenu.displays.first, mien == tour else { return }
                let moi = contenu.applications.filter { $0.processID == getpid() }, filtre = SCContentFilter(display: e, excludingApplications: moi, exceptingWindows: [])
                ecran = CGDisplayBounds(e.displayID); echelle = CGFloat(filtre.pointPixelScale)
                let v = (NSScreen.screens.first { $0.frame.size == ecran.size } ?? NSScreen.screens[0]).visibleFrame; bureau = CGRect(x: v.minX, y: NSScreen.screens[0].frame.height - v.maxY, width: v.width, height: v.height)     // sans la barre des menus ni le Dock
                let c = SCStreamConfiguration(); c.width = Int(ecran.width * echelle); c.height = Int(ecran.height * echelle); c.pixelFormat = kCVPixelFormatType_32BGRA; c.colorSpaceName = CGColorSpace.sRGB
                c.minimumFrameInterval = CMTime(value: 1, timescale: 20); c.queueDepth = 4; c.showsCursor = false                 // la souris est redessinée à part : elle cacherait des lettres à la lecture
                let f = SCStream(filter: filtre, configuration: c, delegate: self); try f.addStreamOutput(self, type: .screen, sampleHandlerQueue: arrivee); try await f.startCapture()
                flux = f; activite = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .latencyCritical], reason: "flou de l'écran")
                if !mesure { suivreSouris(); fabriquerMenus() }
            } catch { dire("Impossible de lire l'écran : \(error.localizedDescription)") }
        }
    }
    private func arreter(_ texte: String) {
        tour += 1; let f = flux; flux = nil; Task { try? await f?.stopCapture() }
        horloge?.invalidate(); activite.map(ProcessInfo.processInfo.endActivity); activite = nil; verrou.withLock { suivante = nil }
        vue.layer?.contents = nil; souris.isHidden = true; dire(texte); fabriquerMenus()
    }
    func stream(_ s: SCStream, didStopWithError e: Error) { DispatchQueue.main.async { if s === self.flux { self.arreter("Le flou s'est arrêté. Relance-le avec l'œil, en haut de l'écran.") } } }

    // MARK: images

    func stream(_ s: SCStream, didOutputSampleBuffer b: CMSampleBuffer, of t: SCStreamOutputType) {
        guard let tampon = b.imageBuffer, let infos = (CMSampleBufferGetSampleAttachmentsArray(b, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]])?.first, infos[.status] as? Int == SCFrameStatus.complete.rawValue else { return }
        let i = (Image(tampon), Applications.lieux(ecran: ecran, bureau: bureau, echelle: echelle), Date())
        verrou.withLock { suivante = i; if !occupe { occupe = true; travail.async(execute: vider) } }         // une image en retard est remplacée par la plus récente
    }
    private func vider() {
        guard let (image, lieux, heure) = verrou.withLock({ () -> (Image, Lieux, Date)? in let s = suivante; suivante = nil; if s == nil { occupe = false }; return s }) else { return }
        let mien = tour, r = moteur.traiter(image, lieux), cg = r.extrait(r.bord)
        if mesure { retards.append(Date().timeIntervalSince(heure) * 1000); parts.append(moteur.partLue) }
        DispatchQueue.main.async {
            guard self.flux != nil, mien == self.tour, !self.mesure else { return }
            CATransaction.begin(); CATransaction.setDisableActions(true); self.message.isHidden = true; self.vue.layer?.contents = cg; CATransaction.commit()
        }
        travail.async(execute: vider)
    }
    private func bilan() {
        travail.async { let r = self.retards.sorted(); if r.isEmpty { print("aucune image") } else { print(r.count, "images en 30 s ; retard médian", Int(r[r.count / 2]), "ms, le pire sur 20", Int(r[r.count * 19 / 20]), "ms ; part relue en moyenne", Int(self.parts.reduce(0, +) / Double(r.count) * 100), "%") }
            var u = rusage(); getrusage(RUSAGE_SELF, &u); print("processeur :", u.ru_utime.tv_sec + u.ru_stime.tv_sec, "s, démarrage compris"); exit(0) }
    }

    // MARK: fenêtre et menus

    private func fabriquerFenetre() {
        let e = NSScreen.main!.frame, l = e.width * 0.62
        fenetre = NSWindow(contentRect: CGRect(x: 0, y: 0, width: l, height: l * e.height / e.width), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        fenetre.title = "Écran flouté"; fenetre.subtitle = "C'est cette fenêtre que tu partages en réunion"; fenetre.contentAspectRatio = e.size; fenetre.isReleasedWhenClosed = false; fenetre.delegate = self; fenetre.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]; fenetre.backgroundColor = .black
        vue.wantsLayer = true; vue.layer!.contentsGravity = .resizeAspect; vue.layer!.addSublayer(souris); vue.layer!.masksToBounds = true; fenetre.contentView = vue
        message.textColor = .white; message.font = .systemFont(ofSize: 18); message.alignment = .center; message.translatesAutoresizingMaskIntoConstraints = false; vue.addSubview(message)
        NSLayoutConstraint.activate([message.centerXAnchor.constraint(equalTo: vue.centerXAnchor), message.centerYAnchor.constraint(equalTo: vue.centerYAnchor), message.widthAnchor.constraint(lessThanOrEqualTo: vue.widthAnchor, multiplier: 0.75)])
        dire("Le flou démarre… La toute première fois, compte une trentaine de secondes."); fenetre.center(); fenetre.makeKeyAndOrderFront(nil); NSApp.activate()
    }
    func windowWillClose(_ n: Notification) { arreter("Le flou est arrêté.") }
    private func dire(_ t: String) { if mesure { print(t); exit(1) }; message.stringValue = t; message.isHidden = false }

    private func fabriquerMenus() {
        icone.button?.image = NSImage(systemSymbolName: flux == nil ? "eye" : "eye.slash.fill", accessibilityDescription: "Mode flou")
        let m = NSMenu(); for (t, a) in [(flux == nil ? "Lancer le flou" : "Arrêter le flou", #selector(basculer)), ("Montrer la fenêtre à partager", #selector(montrer)), ("Noms à flouter…", #selector(ouvrirNoms)), ("Comment l'utiliser", #selector(aider))] { m.addItem(withTitle: t, action: a, keyEquivalent: "").target = self }
        m.addItem(.separator()); m.addItem(withTitle: "Quitter", action: #selector(NSApplication.terminate), keyEquivalent: "q"); icone.menu = m
        let barre = NSMenu(), premier = NSMenuItem(title: "", action: nil, keyEquivalent: ""), sous = NSMenu(); sous.addItem(withTitle: "Quitter Mode flou", action: #selector(NSApplication.terminate), keyEquivalent: "q"); premier.submenu = sous; barre.addItem(premier); NSApp.mainMenu = barre
    }
    @objc private func montrer() { fenetre.makeKeyAndOrderFront(nil); NSApp.activate(); if flux == nil { commencer() } }
    @objc private func aider() {
        let a = NSAlert(); a.messageText = "Ton écran à toi ne change pas. Cette fenêtre en montre une copie floutée."
        a.informativeText = "1. En réunion, choisis de partager une fenêtre.\n\n2. Prends « Écran flouté », pas l'écran entier.\n\n3. Travaille normalement. La fenêtre peut rester cachée derrière les autres, mais ne la réduis pas dans le Dock."
        a.addButton(withTitle: "Compris"); fenetre.makeKeyAndOrderFront(nil); NSApp.activate(); a.beginSheetModal(for: fenetre)
    }
    @objc private func ouvrirNoms() {
        try? FileManager.default.createDirectory(at: fichierNoms.deletingLastPathComponent(), withIntermediateDirectories: true)
        if !FileManager.default.fileExists(atPath: fichierNoms.path) { try? "# Un nom à flouter par ligne. Enregistre, puis arrête et relance le flou avec l'œil.\n".write(to: fichierNoms, atomically: true, encoding: .utf8) }
        NSWorkspace.shared.open([fichierNoms], withApplicationAt: URL(fileURLWithPath: "/System/Applications/TextEdit.app"), configuration: NSWorkspace.OpenConfiguration())
    }
    private func suivreSouris() {
        horloge?.invalidate(); horloge = Timer.scheduledTimer(withTimeInterval: 1 / 30, repeats: true) { [weak self] _ in
            guard let s = self, s.vue.layer?.contents != nil else { return }
            let c = NSCursor.currentSystem ?? .arrow, p = NSEvent.mouseLocation, k = s.vue.bounds.width / s.ecran.width, h = NSScreen.screens[0].frame.height
            CATransaction.begin(); CATransaction.setDisableActions(true); s.souris.isHidden = false; s.souris.contents = c.image.cgImage(forProposedRect: nil, context: nil, hints: nil)
            s.souris.frame = CGRect(x: (p.x - s.ecran.minX - c.hotSpot.x) * k, y: s.vue.bounds.height - (h - p.y - s.ecran.minY - c.hotSpot.y + c.image.size.height) * k, width: c.image.size.width * k, height: c.image.size.height * k); CATransaction.commit()
        }
    }
}
