// Taper, coller, copier, cliquer, sélectionner, choisir dans une liste : tout doit marcher, et rien ne doit se lire.
// LIRE=<programme lire> VUES=<dossier> node gestes.mjs
import { ouvrir, serveur, lire, plat, verifier, bilan, pause } from './nav.mjs';
const recus = [];
const s = await serveur(new URL('./pages/', import.meta.url).pathname, (q, r) => { if (!q.url.startsWith('/recu')) return false; recus.push(Object.fromEntries(new URL(q.url, 'http://x').searchParams)); r.end('ok'); return true; });
const n = await ouvrir({ ext: new URL('..', import.meta.url).pathname, vp: { width: 960, height: 760 }, echelle: 2 });
await n.sw.evaluate(() => chrome.storage.local.set({ noms: 'Jean Fictif' }));
await n.c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: s.u });
const p = await n.c.newPage(); await p.goto(s.u + '/gestes.html');
const flou = (id) => p.evaluate((id) => getComputedStyle(document.getElementById(id)).filter.includes('blur'), id);
const valeur = (id) => p.evaluate((id) => document.getElementById(id).value, id);
const listeNormale = await p.evaluate(() => getComputedStyle(liste).appearance + liste.offsetWidth + 'x' + liste.offsetHeight);
await n.clic('gestes'); await pause(200);

// Taper
await p.click('#a'); await p.keyboard.type('bonjour'); verifier('un mot ordinaire tapé reste net', !(await flou('a')));
await p.keyboard.type(' jean@'); await pause(50); verifier('le champ se floute dès le « @ »', await flou('a'));
await p.keyboard.type('exemple.fr'); verifier('le texte tapé est intact', (await valeur('a')) === 'bonjour jean@exemple.fr', await valeur('a'));
await p.keyboard.press('Meta+a'); await p.keyboard.press('Backspace'); await pause(50); verifier('champ vidé : il redevient net', !(await flou('a')) && (await valeur('a')) === '');
await p.keyboard.type('Jean Fictif'); await pause(50); verifier('un nom de la liste floute le champ', await flou('a'));
await p.click('#b'); await p.keyboard.type('rappeler 06 12'); await pause(50); verifier('téléphone à moitié tapé : déjà flouté', await flou('b'));
await p.keyboard.type(' 34 56 78');
await p.click('#d'); await p.keyboard.type('Appelle Jean Fictif au 07 98 76 54 32 pour la réunion de demain matin');
await p.evaluate(() => d.blur()); let vue = await lire(p, 'gestes-tape'); verifier('zone de texte riche : données illisibles, reste lisible', !/fictif|987654/.test(vue) && vue.includes('appelle') && vue.includes('reunion'), vue);
verifier('zone de texte riche : contenu intact', (await p.evaluate(() => d.textContent)) === 'Appelle Jean Fictif au 07 98 76 54 32 pour la réunion de demain matin');
await p.focus('#d'); await p.keyboard.press('Meta+z'); await pause(50); verifier('annuler (⌘Z) marche', (await p.evaluate(() => d.textContent)) !== 'Appelle Jean Fictif au 07 98 76 54 32 pour la réunion de demain matin');

// Copier et coller, avec le vrai raccourci
await p.dblclick('#lien'); await p.evaluate(() => { const r = document.createRange(); r.selectNodeContents(lien); getSelection().removeAllRanges(); getSelection().addRange(r); });
await pause(100); vue = await lire(p, 'gestes-selection'); verifier('texte sélectionné : toujours illisible', !/lienfictif|fictifexe/.test(vue), vue);
await p.keyboard.press('Meta+c'); verifier('copier (⌘C) donne le vrai texte', (await p.evaluate(() => navigator.clipboard.readText())) === 'lien.fictif@exemple.fr');
await p.click('#b'); await p.keyboard.press('Meta+a'); await p.keyboard.press('Meta+v'); await pause(50);
verifier('coller (⌘V) : vrai texte dans le champ, et flouté', (await valeur('b')) === 'lien.fictif@exemple.fr' && (await flou('b')), await valeur('b'));

// Mot de passe et bouton « œil »
await p.click('#mdp'); await p.keyboard.type('Nuage-bleu'); await p.click('#oeil'); await pause(50);
verifier('mot de passe affiché par « Voir » : reste flouté', (await p.evaluate(() => mdp.type)) === 'text' && (await flou('mdp')));
vue = await lire(p, 'gestes-oeil'); verifier('mot de passe illisible à l\'écran', !/nuage|bleu/.test(vue), vue);

// Cliquer
const clics = () => p.evaluate(() => window.clics ?? 0), c0 = await clics(); await p.click('#lien'); verifier('un lien flouté se clique', (await clics()) === c0 + 1 && p.url().endsWith('#ok'));

// Listes déroulantes
await p.click('#liste'); await pause(250); vue = await lire(p, 'gestes-liste'); verifier('liste ouverte dans la page, données illisibles', (await p.evaluate(() => liste.matches(':open'))) && !/premierzut|deuxiemezut/.test(vue), vue);
await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await pause(150);
verifier('choix au clavier', (await valeur('liste')) === 'deuxieme.zut@exemple.fr', await valeur('liste')); verifier('liste fermée floutée', await flou('liste'));
await p.click('#liste'); await pause(200); await p.click('#liste option:nth-child(2)'); await pause(150); verifier('choix à la souris', (await valeur('liste')) === 'premier.zut@exemple.fr', await valeur('liste'));
verifier('liste ordinaire inchangée', await p.evaluate(() => !simple.hasAttribute('data-mode-flou') && !getComputedStyle(simple).filter.includes('blur')));

// Envoyer
await p.click('#a'); await p.keyboard.press('Meta+a'); await p.keyboard.type('jean.envoi@exemple.fr'); await p.click('#envoyer'); await p.waitForURL('**/recu**');
verifier('formulaire envoyé avec les vraies valeurs', recus[0]?.recherche === 'jean.envoi@exemple.fr' && recus[0]?.note === 'lien.fictif@exemple.fr', JSON.stringify(recus));

// Couper
await p.goto(s.u + '/gestes.html'); await pause(150); await n.clic('gestes'); await pause(200);
verifier('mode coupé : liste et champs comme avant', (await p.evaluate(() => getComputedStyle(liste).appearance + liste.offsetWidth + 'x' + liste.offsetHeight)) === listeNormale && !(await p.evaluate(() => document.querySelector('[data-mode-flou]') || document.getAnimations().length || CSS.highlights.size)));
vue = await lire(p, 'gestes-coupe'); verifier('mode coupé : tout se relit', vue.includes('0612345678'), vue);
bilan('gestes'); await n.fin(); s.s.close(); process.exit(0);
