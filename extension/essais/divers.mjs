// Texte qui s'écrit au fil de l'eau, onglet gelé, impression, trafic réseau. LIRE=… VUES=… node divers.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { ouvrir, serveur, lire, plat, verifier, bilan, pause } from './nav.mjs';
const ext = new URL('..', import.meta.url).pathname;
const demandes = [];
const s = await serveur(new URL('./pages/', import.meta.url).pathname, (q, r) => {
  demandes.push(q.url); if (!q.url.startsWith('/brut')) return false;
  const t = 'brut.zut@exemple.fr sk-proj-Zx81QwErTy72AbCdEf';
  if (q.url.endsWith('xml')) { r.setHeader('content-type', 'application/xml'); r.end(`<?xml version="1.0"?><liste><a>${t}</a></liste>`); return true; }
  if (q.url.endsWith('svg')) { r.setHeader('content-type', 'image/svg+xml'); r.end(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="100"><text y="40">${t}</text></svg>`); return true; }
  r.setHeader('content-type', q.url.endsWith('json') ? 'application/json' : 'text/plain'); r.end(JSON.stringify({ courriel: 'brut.zut@exemple.fr', cle: 'sk-proj-Zx81QwErTy72AbCdEf' }, null, 2)); return true;
});
const n = await ouvrir({ ext, vp: { width: 1290, height: 1180 }, echelle: 2 });
// Trafic : tout ce que demandent la page, les cadres et le moteur de l'extension
const reseau = []; n.c.on('request', (r) => { const de = r.serviceWorker()?.url() ?? ''; if (!de || de.includes(n.id)) reseau.push(r.url()); }); // hors « Google Docs hors connexion », livrée avec Chrome
await n.sw.evaluate(() => chrome.storage.local.set({ noms: 'Jean Fictif' }));
const p = await n.c.newPage(); await p.goto(s.u + '/simple.html'); await n.clic('simple'); await pause(150);

// Réponse d'IA écrite morceau par morceau : combien de caractères de la donnée ont été visibles au pire ?
const visible = (donnee, pas) => p.evaluate(async ([donnee, pas]) => {
  const t = document.body.appendChild(document.createElement('p')).appendChild(document.createTextNode('Voici : ')); let pire = 0;
  for (let i = pas; i < donnee.length + pas; i += pas) {
    t.data = 'Voici : ' + donnee.slice(0, i); await new Promise(requestAnimationFrame);
    let vus = t.data.length - 8; for (const r of CSS.highlights.get('mode-flou')) if (r.startContainer === t) vus -= r.endOffset - Math.max(8, r.startOffset);
    pire = Math.max(pire, vus);
  } return pire;
}, [donnee, pas]);
for (const [quoi, d, max] of [['téléphone', '06 12 34 56 78', 5], ['carte', '4111 1111 1111 1111', 7], ['IBAN', 'FR76 3000 1000 0100 0000 0000 123', 6], ['clé', 'sk-proj-Zx81QwErTy72AbCdEf', 3], ['courriel', 'jean.fictif@exemple.fr', 11]]) { const v = await visible(d, 1); verifier(`au fil de l'eau, ${quoi} : ${v} caractères visibles au pire sur ${d.length}`, v <= max, String(v)); }

const phrase = 'Il y a 1 500 000 entreprises, appelez le 06 12 34 56 78'; await visible(phrase, 3); await pause(2300);
const reste = await p.evaluate(() => { const t = document.body.lastChild.firstChild; return [...CSS.highlights.get('mode-flou')].filter((r) => r.startContainer === t).map((r) => t.data.slice(r.startOffset, r.endOffset)).join('|'); });
verifier('texte terminé : seul le téléphone reste masqué', reste === '06 12 34 56 78', reste);

// Onglet gelé par Chrome, mode changé pendant ce temps
const g = await n.c.newPage(); await g.goto(s.u + '/simple.html'); const cdp = await n.c.newCDPSession(g);
await n.clic('simple'); await pause(150); await cdp.send('Page.setWebLifecycleState', { state: 'frozen' }); await n.clic('simple'); await pause(150);
await cdp.send('Page.setWebLifecycleState', { state: 'active' }); await pause(200); let v = await lire(g, 'divers-gele'); verifier('onglet gelé puis réveillé après allumage : flouté', !/zut|0612/.test(v) && v.includes('autresite'), v);

// Champs : un nom qui ressemble (« mobile-composer », « textareaCode ») ne suffit pas à flouter
const champs = await p.evaluate(async () => {
  const faire = (h) => { const d = document.createElement('div'); d.innerHTML = h; return document.body.appendChild(d).firstChild; };
  const l = { prompt: faire('<textarea id="mobile-composer-prompt" placeholder="Demander à ChatGPT"></textarea>'), editeur: faire('<textarea id="textareaCode"></textarea>'), recherche: faire('<input name="q" placeholder="Rechercher un mot clé">'), recu: faire('<input name="code">'), cle: faire('<input aria-label="Clé API">'), case1: faire('<input maxlength="1" inputmode="numeric">'), budget: faire('<input id="budgetMensuel">'), nom: faire('<input name="prenom" maxlength="40">') };
  await new Promise((r) => setTimeout(r, 100));
  return Object.entries(l).map(([k, e]) => k + (getComputedStyle(e).filter !== 'none' ? ' flou' : ' net')).join(', ');
});
verifier('champs ordinaires nets, champs sensibles floutés', champs === 'prompt net, editeur net, recherche net, recu flou, cle flou, case1 flou, budget flou, nom net', champs);

// Fenêtre surgissante vide remplie par la page, page réécrite après coup, fichiers bruts, fenêtre flottante
const masques = (d) => { const l = [...(d.defaultView.CSS.highlights.get('mode-flou') ?? [])].map((r) => r.startContainer.data.slice(r.startOffset, r.endOffset)); return l.join('|'); };
const f = await n.c.newPage(); await f.goto(s.u + '/simple.html');
const [bulle] = await Promise.all([n.c.waitForEvent('page'), f.evaluate(() => { const w = open('', '', 'width=300,height=200'); w.document.write('<p>bulle.zut@exemple.fr</p>'); w.document.close(); setTimeout(() => { w.document.body.append('plus.tard.zut@exemple.fr'); }, 100); })]);
await pause(400); let t = await bulle.evaluate(masques, await bulle.evaluateHandle(() => document)); verifier('fenêtre surgissante vide : floutée', t.includes('bulle.zut') && t.includes('plus.tard.zut'), t); await bulle.close();
await f.evaluate(() => { document.open(); document.write('<!doctype html><title>x</title><p>reecrite.zut@exemple.fr</p>'); document.close(); setTimeout(() => { document.body.append('ensuite.zut@exemple.fr'); }, 100); });
await pause(400); t = await f.evaluate(masques, await f.evaluateHandle(() => document)); verifier('page réécrite après coup : floutée', t.includes('reecrite.zut') && t.includes('ensuite.zut'), t);
for (const [nom, type] of [['brut.txt', 'texte'], ['brut.json', 'JSON'], ['brut.xml', 'XML'], ['brut.svg', 'SVG']]) { await f.goto(s.u + '/' + nom); await pause(200); t = await f.evaluate(masques, await f.evaluateHandle(() => document)); verifier(`fichier ${type} ouvert dans Chrome : flouté`, t.includes('brut.zut@exemple.fr') && t.includes('sk-proj-Zx81QwErTy72AbCdEf'), t); }
await f.goto(s.u + '/simple.html'); await f.bringToFront();
await f.evaluate(() => { document.body.addEventListener('click', async () => { const w = await documentPictureInPicture.requestWindow({ width: 300, height: 200 }); window.flottante = w; w.document.body.append('flottante.zut@exemple.fr'); }, { once: true }); });
await f.click('p'); await pause(600); t = await f.evaluate((m) => (window.flottante ? eval(m)(window.flottante.document) : 'pas ouverte'), `(${masques})`); verifier('fenêtre flottante : floutée', t.includes('flottante.zut'), t);

// Impression : l'aperçu montre-t-il les données ?
await p.goto(s.u + '/donnees.html'); await pause(300);
const pdf = `${process.env.VUES}/divers-impression.pdf`; await p.pdf({ path: pdf, width: '1300px', height: '1300px', printBackground: false });
execFileSync('/usr/bin/sips', ['-s', 'format', 'png', '-Z', '2400', pdf, '--out', pdf.replace('.pdf', '.png')], { stdio: 'ignore' });
v = plat(JSON.parse(execFileSync(process.env.LIRE, [pdf.replace('.pdf', '.png')], { encoding: 'utf8' })).lignes.join(' '));
verifier('impression : données illisibles', !/jeanfictif|boitefictive|98765432|3000100|4111/.test(v), v.slice(0, 400));

// Réseau
const autres = reseau.filter((u) => !u.startsWith(s.u) && !/^(?:data|blob|chrome-extension):/.test(u));
verifier(`aucun appel réseau en dehors du site d'essai (${reseau.length} demandes vues)`, autres.length === 0, JSON.stringify(autres.slice(0, 5)));
const bloque = await n.sw.evaluate(async (u) => { try { await fetch(u); return 'parti'; } catch { return 'bloqué'; } }, s.u + '/sortie-interdite');
verifier('même en le demandant exprès, l’extension ne peut rien envoyer', bloque === 'bloqué' && !demandes.some((u) => u.includes('sortie-interdite')), bloque);
const code = readdirSync(ext).filter((f) => /\.(js|html|css|json)$/.test(f)).map((f) => [f, readFileSync(ext + f, 'utf8')]);
const suspects = code.filter(([, t]) => /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(t.replace(/\/\/.*$/gm, (l) => (l.startsWith('//www.w3') ? l : '')))).map(([f]) => f);
verifier('aucune adresse ni fonction d’envoi dans le code', suspects.length === 0, suspects.join(', '));
bilan('divers'); await n.fin(); s.s.close(); process.exit(0);
