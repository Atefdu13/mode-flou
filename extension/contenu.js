// Moteur présent dans chaque page et chaque cadre. Il dort tant que le mode est coupé.
// Le texte est masqué par un surlignage CSS, les champs et dessins par une animation figée :
// la page n'est pas réécrite, et couper le mode la rend telle quelle.
(() => {
  if (globalThis.modeFlouPret !== undefined) return; // déjà chargé
  globalThis.modeFlouPret = false;

  // Sur ces sites, noms, messages et photos sont tous privés : chaque texte est masqué, sauf les mots de l'interface (motifs.js),
  // et chaque image est floutée (contenu.css). Les menus, boutons et couleurs restent nets.
  const MESSAGERIES = ['web.whatsapp.com', 'web.telegram.org'];
  const SANS_TEXTE = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA', 'TITLE']);
  const EN_LIGNE = new Set(['A', 'ABBR', 'B', 'BDI', 'BDO', 'BIG', 'CITE', 'CODE', 'DEL', 'DFN', 'EM', 'FONT', 'I', 'INS', 'KBD', 'LABEL', 'MARK', 'Q', 'S', 'SAMP', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP', 'TIME', 'TT', 'U', 'VAR', 'tspan', 'textPath', 'a']);
  const SVG = 'http://www.w3.org/2000/svg';

  // Champs dont le contenu est confidentiel quel qu'il soit, d'après leur nom ou leur étiquette.
  const CHAMP_SENSIBLE = new RegExp(`(?:^| )(?:${[
    'e ?mails?', 'mails?', 'courriels?', 'cc', 'cci', 'bcc', 'tel', 'telephones?', 'phones?',
    'pass', 'password', 'passwd', 'passphrase', 'passcode', 'pwd', 'mdp', 'mots? de passe', 'secret', 'token', 'jeton', 'otp', 'totp', 'pin', 'credentials?',
    '(?:api|access|secret|private|license|licence) ?key', 'cles? (?:api|secrete|privee|d acces|de licence)', 'key', 'cle',
    'iban', 'bic', 'rib', 'swift', 'card ?number', 'cc ?(?:number|num|csc|exp)', 'numero de carte', 'carte bancaire', 'cvc', 'cvv',
    'montants?', 'amount', 'prix', 'price', 'tarifs?', 'total', 'solde', 'balance', 'salaire', 'salary', 'remise', 'acompte', 'budget', 'couts?', 'cost', 'ht', 'ttc', 'chiffre d affaires', 'sous total', 'subtotal',
  ].join('|')})(?: |$)`);
  const PAS_UN_SECRET = /(?:mots?|key) ?(?:cles?|words?)/g; // « mot clé », « keyword »
  const CODE = /(?:^| )code(?: |$)/, CODE_BANAL = /postal|zip|pays|country|promo|coupon|article|produit|produ[ck]t|langue?|naf|ape|cours|formation|source|couleur|colou?r|qr/;

  const racineDe = (el) => (el instanceof HTMLElement ? chrome.dom.openOrClosedShadowRoot(el) : null);

  function champSensible(el) {
    if (['email', 'tel', 'password'].includes(el.type)) return true;
    if (el.localName === 'input' && el.maxLength === 1) return true; // code reçu, une case par chiffre
    const indices = [el.name, el.id, el.autocomplete, el.placeholder, el.getAttribute('aria-label'), ...[...(el.labels ?? [])].map((l) => l.textContent.slice(0, 80))];
    return indices.some((brut) => {
      if (!brut) return false;
      const mots = brut.replace(/([a-z])([A-Z])/g, '$1 $2').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(PAS_UN_SECRET, '');
      return CHAMP_SENSIBLE.test(mots) || (el.localName === 'input' && CODE.test(mots) && !CODE_BANAL.test(mots));
    });
  }

  // Allume le flou dans ce document et rend la fonction qui le coupe.
  function lancer(listeNoms) {
    const noms = preparerNoms(listeNoms);
    const trouver = (texte, saisie) => trouverDonnees(texte, noms, saisie);
    const pageEntiere = document.contentType === 'application/pdf';
    const messagerie = MESSAGERIES.includes(location.hostname);
    const masque = new Highlight();
    masque.priority = 1e6;
    const plages = new WeakMap(); // nœud de texte -> plages masquées
    const flous = new WeakMap(); // élément -> animation qui le floute
    const animations = []; // les mêmes, pour tout annuler à la coupure
    const champs = new Map(); // champ affiché -> dernière valeur lue
    const motsDePasse = new WeakSet(); // champs qui ont été de type « mot de passe » (bouton « œil »)
    const racines = new WeakSet(); // document et racines Shadow déjà suivis
    const attentes = new Set(); // éléments personnalisés dont la racine Shadow peut encore arriver
    const listes = new Set(); // listes déroulantes marquées
    const enCours = new Map(); // texte qui s'écrit au fil de l'eau -> heure de la dernière lettre
    const observateur = new MutationObserver(surChangement);

    // Floute un élément entier. Une animation terminée garde son effet sans rien écrire dans la page.
    function flouter(el, oui, rayon = '.45em') {
      const avant = flous.get(el);
      if (oui && avant?.playState !== 'finished') {
        const flou = el.animate({ filter: `blur(${rayon})` }, { fill: 'forwards' });
        flou.finish();
        flous.set(el, flou);
        animations.push(new WeakRef(flou));
      } else if (!oui && avant) {
        avant.cancel();
        flous.delete(el);
      }
    }

    function examinerChamp(el) {
      const { value = '', type } = el;
      champs.set(el, value);
      if (type === 'password') motsDePasse.add(el);
      if (el.localName === 'select') {
        const sensible = (o) => trouver(o.text).length > 0;
        flouter(el, champSensible(el) || [...el.selectedOptions].some(sensible));
        const marquer = [...el.options].some(sensible);
        if (marquer !== el.hasAttribute('data-mode-flou')) el.toggleAttribute('data-mode-flou', marquer);
        if (marquer) listes.add(el);
        return;
      }
      const bouton = ['button', 'submit', 'reset', 'file'].includes(type);
      flouter(el, motsDePasse.has(el) || (messagerie && value !== '') || (!bouton && champSensible(el)) || trouver(value || el.placeholder || '', !bouton && value !== '').length > 0);
    }

    const lisible = (n) => /\S/.test(n.data) && !SANS_TEXTE.has(n.parentNode?.nodeName);

    // Parcourt un morceau de page : range ses textes dans `textes`, s'occupe des champs, dessins et racines Shadow.
    function explorer(base, textes) {
      if (base.nodeType === Node.TEXT_NODE) { if (lisible(base)) textes.add(base); return; }
      if (!base.querySelectorAll) return;
      const marche = document.createTreeWalker(base, NodeFilter.SHOW_TEXT);
      while (marche.nextNode()) if (lisible(marche.currentNode)) textes.add(marche.currentNode);
      if (base.nodeType === Node.ELEMENT_NODE) inspecter(base);
      for (const el of base.querySelectorAll('*')) inspecter(el);
    }

    function inspecter(el) {
      const nom = el.localName;
      if (nom === 'textarea' || nom === 'select' || (nom === 'input' && !['hidden', 'checkbox', 'radio', 'range', 'color', 'image'].includes(el.type))) examinerChamp(el);
      else if (nom === 'canvas') flouter(el, true, '20px'); // texte dessiné (Google Docs, Sheets, graphiques) : illisible pour nous
      else if (nom === 'label' && champs.has(el.control)) examinerChamp(el.control);
      const racine = racineDe(el);
      if (racine) suivre(racine);
      else if (nom.includes('-')) attentes.add(el);
    }

    function suivre(racine) {
      if (racines.has(racine)) return;
      racines.add(racine);
      observateur.observe(racine, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['type', 'placeholder'] });
      const textes = new Set();
      explorer(racine, textes);
      analyser([...textes], textes);
      if (racine === document) masquerBout();
    }

    // Cherche les données dans une suite de nœuds de texte, puis masque. Une donnée peut être coupée entre plusieurs nœuds.
    function analyser(suite, nouveaux, saisie = false) {
      if (messagerie) { for (const n of suite) masquer(n, texteInterface(n.data) ? [] : [[0, n.data.length]], nouveaux.has(n)); return; }
      const zones = new Map(suite.map((n) => [n, []]));
      const lire = (noeuds, separer) => {
        const debuts = [];
        let texte = '', i = 0;
        noeuds.forEach((n, k) => { debuts.push(texte.length); texte += n.data; if (k + 1 < noeuds.length) texte += separer(n, noeuds[k + 1]); });
        for (const [d, f] of trouver(texte, saisie)) {
          while (i + 1 < noeuds.length && debuts[i + 1] <= d) i++;
          for (let k = i; k < noeuds.length && debuts[k] < f; k++) {
            const de = Math.max(0, d - debuts[k]), a = Math.min(noeuds[k].data.length, f - debuts[k]);
            if (a > de) zones.get(noeuds[k]).push([de, a]);
          }
        }
      };
      lire(suite, () => '\n');
      // Mots collés à l'affichage mais séparés dans la page : <b>jean</b>@<b>exemple.fr</b>
      const bloc = (n) => { let p = n.parentNode; while (p && EN_LIGNE.has(p.nodeName)) p = p.parentNode; return p; };
      for (let i = 0, j; i < suite.length; i = j) {
        const b = bloc(suite[i]);
        for (j = i + 1; j < suite.length && bloc(suite[j]) === b;) j++;
        if (j > i + 1) lire(suite.slice(i, j), entreDeux);
      }
      for (const [n, liste] of zones) masquer(n, liste, nouveaux.has(n));
    }

    // Ce qui sépare à l'écran deux textes voisins d'un même paragraphe : rien, une espace ou un retour à la ligne.
    function entreDeux(a, b) {
      const marche = document.createTreeWalker(a.getRootNode());
      let vide = '';
      marche.currentNode = a;
      for (let x = marche.nextNode(); x && x !== b; x = marche.nextNode()) {
        if (x.nodeName === 'BR') return '\n';
        if (x.nodeType === Node.TEXT_NODE) vide = ' ';
      }
      return vide;
    }

    function masquer(n, liste, remplacer) {
      if (remplacer) oublier(n);
      if (liste.length) {
        const connues = plages.get(n) ?? [];
        for (const [de, a] of liste) {
          if (connues.some((p) => p.startOffset === de && p.endOffset === a)) continue;
          const plage = new StaticRange({ startContainer: n, startOffset: de, endContainer: n, endOffset: a });
          connues.push(plage);
          masque.add(plage);
        }
        plages.set(n, connues);
      }
      if (n.parentNode?.namespaceURI === SVG) { // le surlignage n'agit pas dans un dessin SVG : on floute l'étiquette entière
        const etiquette = n.parentNode.closest('text') ?? n.parentNode;
        const marche = document.createTreeWalker(etiquette, NodeFilter.SHOW_TEXT);
        let sensible = false;
        while (!sensible && marche.nextNode()) sensible = plages.has(marche.currentNode);
        flouter(etiquette, sensible);
      }
    }

    function oublier(n) {
      for (const plage of plages.get(n) ?? []) masque.delete(plage);
      plages.delete(n);
    }

    // Pendant le chargement, le dernier texte reçu peut être une donnée coupée en deux : il reste masqué jusqu'à la suite.
    let bout = null;
    function masquerBout() {
      if (document.readyState !== 'loading') return;
      let n = document.body;
      while (n?.lastChild) n = n.lastChild;
      if (n?.nodeType !== Node.TEXT_NODE || !lisible(n)) return;
      bout = n;
      masquer(n, [[0, n.data.length]], false);
    }

    // Appelé par Chrome après chaque changement de la page et avant son affichage.
    function surChangement(changements) {
      const nouveaux = new Set(); // textes à lire
      const ecrits = new Set(); // ceux qui s'écrivent au fil de l'eau
      if (bout?.isConnected) nouveaux.add(bout);
      bout = null;
      for (const { type, target, addedNodes, removedNodes } of changements) {
        if (type === 'characterData') { if (!target.isConnected) continue; if (lisible(target)) { nouveaux.add(target); if (document.readyState !== 'loading') { ecrits.add(target); enCours.set(target, performance.now()); } } else oublier(target); }
        else if (type === 'attributes') { if (champs.has(target)) examinerChamp(target); }
        else {
          for (const n of removedNodes) {
            if (n.isConnected) continue;
            const marche = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
            do oublier(marche.currentNode); while (marche.nextNode());
          }
          for (const n of addedNodes) if (n.isConnected) explorer(n, nouveaux);
        }
        const liste = target.parentElement?.closest('select') ?? (target.localName === 'select' ? target : null);
        if (liste) examinerChamp(liste);
      }
      relire(nouveaux, ecrits);
      masquerBout();
      masquerTitre();
    }

    // Page reçue en entier : le dernier texte est complet, et les étiquettes des champs sont toutes là.
    function finDeChargement() {
      surChangement([]);
      for (const el of champs.keys()) examinerChamp(el);
    }

    // Relit les textes nouveaux avec trois voisins de chaque côté.
    function relire(nouveaux, ecrits) {
      const faits = new Set();
      for (const n of nouveaux) {
        if (faits.has(n)) continue;
        const marche = document.createTreeWalker(n.getRootNode(), NodeFilter.SHOW_TEXT);
        marche.currentNode = n;
        for (let voisins = 0, pas = 0; voisins < 3 && pas < 60 && marche.previousNode(); pas++) if (lisible(marche.currentNode)) voisins++;
        const suite = [];
        let marge = 3;
        for (let x = marche.currentNode, pas = 0; x && marge >= 0 && pas < 60; x = marche.nextNode(), pas++) {
          if (x.nodeType !== Node.TEXT_NODE || !lisible(x)) continue;
          if (nouveaux.has(x)) { faits.add(x); marge = 3; pas = 0; } else marge--;
          if (marge >= 0) suite.push(x);
        }
        analyser(suite, nouveaux, ecrits.has(n) || n.parentElement?.isContentEditable);
      }
    }

    // Titre de l'onglet
    let titre = null;
    function masquerTitre() {
      if (window !== top) return;
      const el = document.head?.querySelector('title');
      const vrai = el?.textContent;
      if (!vrai || vrai === titre?.masque) return;
      const zones = pageEntiere || (messagerie && !texteInterface(vrai)) ? [[0, vrai.length]] : trouver(vrai);
      titre = null;
      if (!zones.length) return;
      const cache = zones.reduceRight((t, [d, f]) => t.slice(0, d) + '•••' + t.slice(f), vrai);
      titre = { el, vrai, masque: cache };
      el.textContent = cache;
    }

    // Infobulles et adresse du lien en bas de la fenêtre : Chrome les dessine lui-même, hors de la page.
    // Elles ne se floutent pas : on vide celles qui montrent une donnée le temps du survol, et on les rend avant tout clic.
    let survol = [], cible = [], videes = []; // éléments sous la souris, élément actif au clavier, attributs vidés
    function rendreBulles() {
      for (const { el, nom, vrai, vide } of videes) if (el.getAttribute(nom) === vide) el.setAttribute(nom, vrai);
      videes = [];
    }
    function viderBulles() {
      for (const el of [...survol, ...cible]) {
        if (!(el instanceof HTMLElement)) continue;
        for (const [nom, vide] of [['title', ''], ['href', '#']]) {
          const vrai = el.getAttribute(nom);
          if (!vrai || (nom === 'href' && el.localName !== 'a')) continue;
          let texte = vrai;
          try { texte = decodeURIComponent(vrai); } catch { /* adresse mal formée : lue telle quelle */ }
          if (!pageEntiere && !messagerie && !/^(?:mailto|tel|sms):/i.test(texte) && !trouver(texte).length) continue;
          videes.push({ el, nom, vrai, vide });
          el.setAttribute(nom, vide);
        }
      }
    }
    const avantClic = () => { rendreBulles(); setTimeout(viderBulles); };
    const ecoutes = [
      ['mouseover', (e) => { rendreBulles(); survol = e.composedPath(); viderBulles(); }],
      ['focusin', (e) => { rendreBulles(); cible = e.composedPath(); viderBulles(); }],
      ...['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'auxclick', 'contextmenu', 'dragstart'].map((nom) => [nom, avantClic]),
    ];

    // Chrome signale tout changement de texte, mais pas la valeur d'un champ ni une racine Shadow ajoutée après coup.
    // On les relit à chaque image dans un ResizeObserver : c'est la dernière étape avant l'affichage, après les scripts de la page.
    const derniereEtape = new ResizeObserver(avantAffichage);
    const tous = document.getElementsByTagName('*');
    let image = 0, curseur = 0;
    function chaqueImage() {
      if (!chrome.runtime?.id) { synchroniser(); return; } // extension retirée ou rechargée
      image = requestAnimationFrame(chaqueImage);
      derniereEtape.disconnect();
      if (document.documentElement) derniereEtape.observe(document.documentElement);
    }
    function avantAffichage() {
      if (!CSS.highlights.has('mode-flou')) CSS.highlights.set('mode-flou', masque);
      for (const [el, vue] of champs) {
        if (!el.isConnected) champs.delete(el);
        else if (el.value !== vue || flous.get(el)?.playState === 'idle') examinerChamp(el);
      }
      // Texte complet depuis deux secondes : relu avec les règles normales, moins sévères que pendant l'écriture.
      const finis = new Set();
      for (const [n, heure] of enCours) if (performance.now() - heure > 2000) { enCours.delete(n); if (n.isConnected && lisible(n)) finis.add(n); }
      relire(finis, new Set());
      const verifier = (el) => { const racine = racineDe(el); if (racine) { attentes.delete(el); suivre(racine); } };
      for (const el of attentes) if (el.isConnected) verifier(el); else attentes.delete(el);
      for (let k = Math.min(400, tous.length); k > 0; k--) verifier(tous[curseur = (curseur + 1) % tous.length]);
    }

    CSS.highlights.set('mode-flou', masque);
    if (pageEntiere) flouter(document.documentElement, true, '12px');
    if (messagerie) document.documentElement.setAttribute('data-mode-flou-images', '');
    suivre(document);
    masquerTitre();
    document.addEventListener('DOMContentLoaded', finDeChargement);
    for (const [nom, action] of ecoutes) window.addEventListener(nom, action, true);
    chaqueImage();

    return () => {
      cancelAnimationFrame(image);
      derniereEtape.disconnect();
      document.removeEventListener('DOMContentLoaded', finDeChargement);
      for (const [nom, action] of ecoutes) window.removeEventListener(nom, action, true);
      rendreBulles();
      observateur.disconnect();
      if (CSS.highlights.get('mode-flou') === masque) CSS.highlights.delete('mode-flou');
      for (const animation of animations) animation.deref()?.cancel();
      for (const liste of listes) liste.removeAttribute('data-mode-flou');
      document.documentElement.removeAttribute('data-mode-flou-images');
      if (titre?.el.textContent === titre?.masque && titre) titre.el.textContent = titre.vrai;
    };
  }

  let couper = null, nomsEnPlace;
  async function synchroniser() {
    let actif = false, noms = '';
    try { ({ actif = false, noms = '' } = await chrome.storage.local.get(['actif', 'noms'])); } catch { /* extension retirée : on coupe */ }
    if (couper && (!actif || noms !== nomsEnPlace)) { couper(); couper = null; }
    if (actif && !couper) { couper = lancer(noms); nomsEnPlace = noms; }
    globalThis.modeFlouPret = true;
    if (actif) document.documentElement.setAttribute('data-mode-flou', '');
    else document.documentElement.removeAttribute('data-mode-flou');
    if (actif && window === top) try { await chrome.runtime.sendMessage('page floutée'); } catch { /* extension rechargée */ }
  }

  chrome.storage.onChanged.addListener((c) => { if (c.actif || c.noms) synchroniser(); });
  // Onglet gelé par Chrome : il revient caché, le temps de relire l'état.
  // Page gardée en réserve pour « Retour » : elle n'a rien à cacher, Chrome l'oublie à l'allumage (voir fond.js).
  let enReserve = false;
  window.addEventListener('pagehide', (e) => { enReserve = e.persisted; });
  window.addEventListener('pageshow', (e) => { enReserve = false; if (e.persisted) synchroniser(); });
  document.addEventListener('freeze', () => { if (!enReserve && chrome.runtime?.id) document.documentElement.setAttribute('data-mode-flou', 'attente'); });
  document.addEventListener('resume', synchroniser);
  document.addEventListener('prerenderingchange', synchroniser);
  synchroniser();
})();
