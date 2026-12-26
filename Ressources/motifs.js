// Reconnaît les données confidentielles dans un texte. Aucun accès à la page ni au réseau ici.
//   trouverDonnees(texte, noms, saisie) -> [[début, fin], …] sans chevauchement, dans l'ordre
//   noms   : résultat de preparerNoms()
//   saisie : true si quelqu'un est en train de taper ce texte ; on masque alors dès les premiers caractères
// Principe : dans le doute, masquer. Une donnée masquée à tort gêne moins qu'une donnée lue à l'écran.
(() => {
  // Chaque motif : [expression, filtre facultatif]. Si l'expression a un groupe, seul ce groupe est masqué.
  // Les (?<!…) en tête évitent de recommencer la recherche au milieu d'un mot : le temps reste proportionnel au texte.
  const E = '[^\\S\\n]'; // une espace, y compris insécable, mais pas un retour à la ligne
  const m = (source, drapeaux = '') => new RegExp(source, 'dg' + drapeaux);

  // Une suite de caractères tirée au hasard (clé, jeton, identifiant secret), et non un mot ou une date.
  const ressembleACle = (mot) =>
    /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/i.test(mot) ||
    mot.split(/[^A-Za-z0-9]+/).some((s) => {
      if (s.length < 16) return false;
      const melange = (s.match(/\d(?=[A-Za-z])|[A-Za-z](?=\d)/g) || []).length;
      const casse = (s.match(/[a-z](?=[A-Z])|[A-Z](?=[a-z])/g) || []).length;
      return melange >= 3 || (s.length >= 20 && casse / s.length > 0.3 && /[A-Z]{2}/.test(s));
    });

  const urlSecrete = (url) =>
    /:\/\/[^/\s@]+@/.test(url) || // utilisateur:motdepasse@serveur
    /[?&#;][\w.-]*(?:key|token|secret|pass|pwd|auth|sig|code|jwt|session|otp|hash|credential|jeton)[\w.-]*=[^&\s]{4,}/i.test(url) ||
    /hooks?\.[\w.-]+\/|\/webhooks?\//i.test(url) ||
    ressembleACle(url);

  const luhn = (texte) => {
    let somme = 0;
    [...texte.replace(/\D/g, '')].reverse().forEach((c, i) => { const n = c * (i % 2 ? 2 : 1); somme += n > 9 ? n - 9 : n; });
    return somme % 10 === 0;
  };
  // « code : que » ou « password is required » n'annoncent pas un secret.
  const BANAL = /^(?:https?:|(?:oubli|incorrect|inval|requi|obligat|expir|erron|manqu|missing|limit|utilis|n[ée]cess|diff[ée]r|identi)|(?:trop|too|pas|not|non|faux|wrong|vide|empty|used|sent|stored|hashed|faible|weak|fort|strong|court|long|correct|valide?|d[ée]j[àa]|already|bien|celui|the|une?|your|votre|dans|in|on|sur|to|only|also)(?![\p{L}\p{N}]))/iu;
  const valeurSecrete = (valeur, [tout]) => {
    const etiquette = tout.slice(0, -valeur.length);
    if (/^(?:codes?(?: de \S+)?|cl[ée]s?)["']?\s*(?:[:=]|est|is)/i.test(etiquette)) return /\d|^[A-Z-]{4,}$/.test(valeur);
    return !BANAL.test(valeur);
  };
  const chiffres = (texte) => texte.replace(/\D/g, '').length;
  const pasUneAnnee = (texte) => !/^(?:19|20)\d\d$/.test(texte);

  const DEVISE = `(?:€|\\$|£|(?:[kKM]€)|(?:EUR|USD|GBP|CHF|MAD|TND|DZD|[eE]uros?|[dD]ollars?|[dD]irhams?|HT|TTC)(?![\\p{L}\\p{N}]))`;
  const NOMBRE = `\\d(?:[\\d.,'’]|${E}(?=\\d))*`;

  const SIGNES = '[^\\s"\'`«»/<>(){}\\[\\]]';

  const MOTIFS = [
    // Adresses de courriel
    [m(`(?<![\\p{L}\\p{N}._%+'’*•-])[\\p{L}\\p{N}._%+'’*•-]+@[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)*\\.\\p{L}{2,}`, 'u')],

    // Téléphones : français, +33 / 0033 / 33, international, format américain
    [m(`(?<![\\d+])(?!\\d\\d([.-])\\d\\d\\1\\d{4})(0[1-9](?:[ .\\-‑–\\u00a0\\u202f\\u2009]?\\d){8})(?!\\d)`)],
    [m(`(?<![\\w+])(?:\\+|00)${E}?[1-9]\\d{0,2}(?:[ .()/\\-‑–\\u00a0\\u202f\\u2009]{0,3}\\d){6,13}(?!\\d)`)],
    [m(`(?<![\\d+])33[ .]?[1-9](?:[ .-]?\\d){8}(?!\\d)`)],
    [m(`(?<![\\d.])\\(?\\d{3}\\)?[ .-]\\d{3}[ .-]\\d{4}(?![\\d])`)],

    // Adresses web qui contiennent une clé (avec ou sans https://)
    [m(`(?<![\\w@.-])(?:[a-z][a-z+.-]*:\\/\\/|(?:[\\w-]+\\.)+[a-z]{2,}[/?#])[^\\s"'<>\`]+`, 'i'), urlSecrete],

    // Clés et jetons : préfixes connus, puis toute longue suite tirée au hasard
    [m('(?<![A-Za-z0-9])(?:(?:sk|pk|rk)[-_][\\w-]{8,}|(?:gh[pousr]|github_pat|hf|gsk|r8|npm|sbp|sb_secret|sb_publishable|vcp|ntn|whsec|lin_api|secret)_\\w{10,}|(?:glpat|xox[a-z]|xapp|xai|pplx|xkeysib|xsmtpsib|GOCSPX)-[\\w-]{8,}|(?:AKIA|ASIA)[A-Z0-9]{12,}|AIza[\\w-]{20,}|ya29\\.[\\w-]+|SG\\.[\\w-]+\\.[\\w-]+|eyJ[\\w-]{8,}(?:\\.[\\w-]*)*|\\d{8,10}:[\\w-]{30,})')],
    [m('-----BEGIN [A-Z ]*PRIVATE KEY-----[\\s\\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)')],
    [m('(?<![\\w+/=.~-])[\\w+/=.~-]{16,}'), ressembleACle],

    // Mot de passe, clé ou code annoncé : « Mot de passe : … », « api_key = … », « Password\n… »
    [m(`(?<![\\p{L}])(?:mots? de passe|mdp|password|passwd|passphrase|pwd|secret|token|jeton|api[ _-]?key|access[ _-]?key|client[ _-]?secret|cl[ée]s?(?: d['’]acc[èe]s| api| secr[èe]tes?| priv[ée]es?)?|codes?(?: d['’]acc[èe]s| pin| secret| confidentiel| de [\\p{L}'’]+)?|pin|otp)["']?${E}*(?:[:=]|est|is)${E}*["']?((?:\\d[\\d -]{2,10}\\d|[^\\s"',;<>]{3,}))`, 'iu'), valeurSecrete],
    [m('(?:mot de passe|mdp|password|pwd|secret|token|jeton|api[ _-]?key|cl[ée] (?:api|secr[èe]te|d[\'’]acc[èe]s))[^\\S\\n]{0,10}:?\\s{1,40}["\']?([^\\s"\',;<>]{5,})', 'i'), (v) => /\d/.test(v)],

    [m(`(?<![^\\s"'\`«(:=])${['[a-z]', '[A-Z]', '\\d', '(?:[!@$^&*?]|#\\w)'].map((c) => `(?=${SIGNES}{0,40}${c})`).join('')}${SIGNES}{8,40}(?![^\\s"'\`»),;.])`)], // mot de passe solide écrit sans étiquette

    // Codes reçus : « votre code est 123 456 », « 482913 est votre code de vérification »
    [m(`(?<!(?:qr|vs|claude)[ -])(?<![\\p{L}])(?:code|otp|pin)(?![\\p{L}])(?! (?:postal|insee|naf|ape|rncp|rs|barres?|source|couleur|produit|article|promo|html|css|erreur))[^\\n\\d]{0,60}?(?<![\\d.,€$])(\\d{3}[ -]?\\d{3}|\\d{4,8})(?![\\d%€$]|[.,]\\d|${E}[€$%])`, 'iu'), pasUneAnnee],
    [m(`(?<![\\d.,])(\\d{3}[ -]?\\d{3}|\\d{4,8})(?!\\d)[^\\n\\d]{0,40}(?:est|is)(?![\\p{L}])[^\\n\\d]{0,30}(?:code|otp|mot de passe|password)`, 'iu')],

    // IBAN, cartes, numéro de sécurité sociale
    [m(`(?<![A-Za-z0-9])[A-Z]{2}\\d{2}${E}?(?:[A-Z0-9]{4}${E}?){2,7}[A-Z0-9]{0,4}(?![A-Za-z0-9])`), (v) => chiffres(v) >= 10],
    [m('(?<!\\d)(?:\\d{4}[ \\u00a0\\u202f-]){3}\\d{1,7}(?!\\d)')],
    [m('(?<!\\d)3[47]\\d{2}[ -]?\\d{6}[ -]?\\d{5}(?!\\d)')],
    [m('(?<!\\w)\\d{13,19}(?!\\w)'), luhn],
    [m('(?<!\\w)[12][ .\\u00a0]?\\d{2}[ .\\u00a0]?(?:0[1-9]|1[0-2])[ .\\u00a0]?(?:\\d{2}|2[AB])[ .\\u00a0]?\\d{3}[ .\\u00a0]?\\d{3}(?:[ .\\u00a0]?\\d{2})?(?!\\d)')],

    // Montants : « 1 500 € », « € 35 », « 12 k€ », et les nombres à deux décimales « 1 500,00 »
    [m(`(?<![\\p{L}\\p{N}.,]|\\d${E})(?:[-–−+]${E}?)?${NOMBRE}\\s{0,40}${DEVISE}`, 'u')],
    [m(`(?<!\\d\\s{0,3})(?:€|£|\\$|(?<![\\p{L}\\p{N}])(?:EUR|USD|GBP|CHF))${E}{0,3}${NOMBRE}(?:${E}?[kKM](?![\\p{L}\\p{N}]))?`, 'u')],
    [m(`(?<![\\d.,])\\d{1,3}(?:[ .\\u00a0\\u202f\\u2009]?\\d{3})*,\\d{2}(?![\\d.,]*\\d|${E}?%)`)],
    [m('(?<![\\d.,])\\d{1,3}(?:,\\d{3})+\\.\\d{2}(?!\\d)')],
  ];

  // En cours de frappe : on n'attend pas que la donnée soit complète.
  const SAISIE = [
    [m('(?<![^\\s@])[^\\s@]+@\\S*')],
    [m(`(?<!\\d)(?:(?:\\+|00)\\d|0[1-9])(?:[ .()\\-]{0,2}\\d){2,}`)],
    [m(`(?<![A-Za-z0-9])[A-Za-z]{2}\\d{2}(?: ?[A-Za-z0-9]){2,}`), (v) => chiffres(v) >= 4],
    [m('\\d(?:[ -]?\\d){5,}')],
    [m('(?<![A-Za-z0-9])(?:sk|pk|rk)[-_]\\S*')],
  ];

  const simplifier = (texte) => texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const MOT = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu;

  // Une ligne = un nom. Majuscules et accents ne comptent pas ; « Jean Dupont » trouve aussi « DUPONT Jean ».
  function preparerNoms(liste) {
    const index = new Map(); // premier mot -> listes de mots
    for (const ligne of (liste || '').split('\n')) {
      const mots = simplifier(ligne).match(MOT);
      if (!mots || mots.join('').length < 2) continue;
      for (const suite of mots.length > 1 ? [mots, [...mots.slice(1), mots[0]]] : [mots]) {
        if (!index.has(suite[0])) index.set(suite[0], []);
        index.get(suite[0]).push(suite);
      }
    }
    return index;
  }

  const connus = new Map(); // mot -> mot simplifié, pour ne pas refaire le même calcul
  function trouverNoms(texte, noms, ajouter) {
    const mots = [...texte.matchAll(MOT)];
    const simple = (i) => {
      const mot = mots[i]?.[0];
      if (mot === undefined) return undefined;
      let s = connus.get(mot);
      if (s === undefined) { if (connus.size > 20000) connus.clear(); connus.set(mot, (s = simplifier(mot))); }
      return s;
    };
    const fin = (i) => mots[i].index + mots[i][0].length;
    for (let i = 0; i < mots.length; i++) {
      for (const suite of noms.get(simple(i)) || []) {
        const n = suite.length - 1;
        if (suite.every((mot, k) => simple(i + k) === mot && (!k || mots[i + k].index - fin(i + k - 1) <= 3))) ajouter(mots[i].index, fin(i + n));
      }
    }
  }

  function trouverDonnees(texte, noms, saisie = false) {
    const trouves = [];
    const ajouter = (debut, fin) => { if (fin > debut) trouves.push([debut, fin]); };
    if (saisie || /[\d@]|[A-Za-z]{16}|mot|pass|mdp|pwd|code|secret|token|jeton|key|cl[ée]|KEY-|:\/\//i.test(texte)) {
      for (const [motif, filtre] of saisie ? [...MOTIFS, ...SAISIE] : MOTIFS) {
        for (const r of texte.matchAll(motif)) {
          const g = r.length > 1 && r.at(-1) !== undefined ? r.length - 1 : 0;
          if (!filtre || filtre(r[g], r)) ajouter(...r.indices[g]);
        }
      }
    }
    if (noms?.size) trouverNoms(texte, noms, ajouter);
    trouves.sort((a, b) => a[0] - b[0]);
    const fusion = [];
    for (const [d, f] of trouves) {
      const avant = fusion.at(-1);
      if (avant && d <= avant[1]) avant[1] = Math.max(avant[1], f); else fusion.push([d, f]);
    }
    return fusion;
  }

  // Messageries (WhatsApp, Telegram) : tout texte est privé, sauf les mots de l'interface, les heures et les dates.
  const INTERFACE = new Set(`whatsapp|whatsapp web|whatsapp business|telegram|telegram web
discussion|discussions|échange|échanges|chat|chats|appel|appels|calls|statut|statuts|status|actus|updates|communauté|communautés|communities|chaîne|chaînes|canaux|channels|contacts|outils
paramètre|paramètres|réglages|settings|profil|profile|médias|media|photos|vidéos|videos|documents|fichiers|files|liens|links|musique|music|médias, liens et documents
toutes|tous|tout|all|non lues|non lus|unread|favoris|favorites|favourites|groupe|groupes|groups|archivées|archivés|archived|échanges archivés|chats archivés|archived chats
rechercher|recherche|search|chercher|rechercher ou démarrer une discussion|rechercher ou démarrer une nouvelle discussion|search or start a new chat|rechercher un nom ou un numéro
nouvelle discussion|new chat|nouveau groupe|new group|nouvelle communauté|messages importants|starred messages|messages enregistrés|saved messages
entrez un message|taper un message|tapez un message|écrire un message|écrire un message...|type a message|message|menu
modifier|edit|fermer|close|annuler|cancel|envoyer|send|voir tout|voir plus|lire la suite|read more|infos du contact|contact info|infos du groupe|group info|se déconnecter|déconnexion|log out
aujourd'hui|today|hier|yesterday|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|monday|tuesday|wednesday|thursday|friday|saturday|sunday|lun.|mar.|mer.|jeu.|ven.|sam.|dim.|mon|tue|wed|thu|fri|sat|sun
en ligne|online|messages non lus|unread messages`.split(/[|\n]/));
  const HEURE_OU_DATE = /^(?:\d{1,2}[:h]\d{2}(?: ?[ap]\.?m\.?)?|\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?)$/i;
  // Tout ce qui n'est pas reconnu ici est masqué : un mot d'interface oublié est flouté, jamais l'inverse.
  function texteInterface(texte) {
    const t = texte.replace(/[\u200e\u200f]/g, '').replace(/\s+/g, ' ').replace(/…/g, '...').replace(/’/g, "'").trim().toLowerCase();
    return !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(t) || HEURE_OU_DATE.test(t) || INTERFACE.has(t);
  }

  globalThis.texteInterface = texteInterface;
  globalThis.trouverDonnees = trouverDonnees;
  globalThis.preparerNoms = preparerNoms;
})();
