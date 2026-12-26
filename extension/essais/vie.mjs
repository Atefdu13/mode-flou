// Onglets, nouveaux onglets, réglages, retour arrière, onglet gelé, redémarrage, rechargement et retrait de l'extension.
// LIRE=… VUES=… node vie.mjs
import fs from 'node:fs';
import { ouvrir, serveur, lire, verifier, bilan, pause } from './nav.mjs';
const ext = new URL('..', import.meta.url).pathname;
const page = (t) => `<!doctype html><html lang="fr"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Page ${t}</title><p style="font:22px system-ui">Page ${t} net : ${t}.zut@exemple.fr et 06 12 34 56 78, Paul Nouveau</p><input value="champ.zut@exemple.fr" style="font:22px system-ui;width:400px"></html>`;
const s = await serveur('/', (q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); if (q.url === '/fichier-en-cache') r.setHeader('cache-control', 'max-age=3600'); r.end(page(q.url.slice(1))); return true; });
let n = await ouvrir({ ext, vp: { width: 900, height: 300 }, echelle: 2 });
const cache = (t) => !/zut|061234|345678/.test(t) && t.includes('net');
const net = (t) => /zut/.test(t) && /061234/.test(t);
const voir = async (p, nom) => { await p.bringToFront(); await pause(120); return lire(p, 'vie-' + nom); };
const pastille = (morceau) => n.sw.evaluate(async (m) => { const t = (await chrome.tabs.query({})).find((t) => (t.url ?? t.pendingUrl ?? '').includes(m) || (!m && !t.url)); return [await chrome.action.getBadgeText({ tabId: t.id }), await chrome.action.getTitle({ tabId: t.id })].join(' | '); }, morceau);

const [a, b, c] = [await n.c.newPage(), await n.c.newPage(), await n.c.newPage()];
await Promise.all([a.goto(s.u + '/un'), b.goto(s.u + '/deux'), c.goto(s.u + '/trois')]);
verifier('témoin : tout est lisible au départ', net(await voir(a, 'a0')));
await n.clic('/un'); await pause(200);
verifier('un clic floute les trois onglets', cache(await voir(a, 'a1')) && cache(await voir(b, 'b1')) && cache(await voir(c, 'c1')));
verifier('pastille « FLOU »', (await pastille('/un')).startsWith('FLOU | Mode flou allumé'), await pastille('/un'));
const d = await n.c.newPage(); await d.goto(s.u + '/quatre'); verifier('nouvel onglet : flouté', cache(await voir(d, 'd1')));

// Réglages : ajouter un nom agit tout de suite partout
const o = await n.c.newPage(); await o.goto(`chrome-extension://${n.id}/reglages.html`); await pause(150);
verifier('page des noms : zone de saisie floutée en mode allumé', await o.evaluate(() => getComputedStyle(noms).filter.includes('blur')));
verifier('page des noms : le vrai raccourci est affiché', (await o.innerText('main p')).includes('⌥⇧F'), await o.innerText('main p'));
await o.fill('#noms', 'Paul Nouveau'); await pause(200);
verifier('nom ajouté : enregistré', (await n.sw.evaluate(async () => (await chrome.storage.local.get('noms')).noms)) === 'Paul Nouveau' && (await o.textContent('#etat')) === 'Enregistré');
const va = await voir(a, 'a2'); verifier('nom ajouté : flouté aussitôt dans les autres onglets', cache(va) && !va.includes('nouveau'), va);

// Nom ajouté mode allumé : une page déjà quittée revient avec ce nom flouté
await a.goto(s.u + '/cinq'); await o.fill('#noms', 'Paul Nouveau\nPage Un'); await pause(250);
await a.evaluate(() => { setTimeout(() => history.back(), 20); }); await pause(500);
const vn = await voir(a, 'a2b'); verifier('nom ajouté puis « Retour » : flouté aussi sur la page précédente', !/pageun|nouveau|zut/.test(vn) && vn.includes('net'), vn);
await o.fill('#noms', 'Paul Nouveau'); await pause(200);

// Page précédente : Chrome la garde en réserve. À l'allumage il l'oublie et la recharge floutée ; à la coupure elle revient nette.
await n.clic('/un'); await pause(200); verifier('coupure : tous les onglets redeviennent nets', net(await voir(a, 'a3')) && net(await voir(b, 'b3')) && net(await voir(d, 'd3')));
await a.bringToFront(); await a.evaluate(() => { window.temoin = 'gardée'; }); await a.evaluate(() => fetch('/fichier-en-cache')); await pause(100);
const enCache = () => a.evaluate(() => fetch('/fichier-en-cache', { cache: 'only-if-cached', mode: 'same-origin' }).then((r) => r.ok, () => false));
verifier('témoin : fichier en cache avant l’allumage', await enCache());
await a.goto(s.u + '/cinq'); await n.clic('/cinq'); await pause(150);
await a.evaluate(() => { setTimeout(() => history.back(), 20); }); await pause(500);
const vr = await voir(a, 'a4'); verifier('page précédente après allumage : rechargée et floutée', cache(vr) && (await a.evaluate(() => window.temoin === undefined)), vr);
verifier('le cache de Chrome n’a pas été vidé', await enCache());
verifier('pastille juste après le retour arrière', (await pastille('/un')).startsWith('FLOU'), await pastille('/un'));
await a.evaluate(() => { window.temoin = 'gardée'; setTimeout(() => history.forward(), 20); }); await pause(400); await n.clic('/cinq'); await pause(150);
await a.evaluate(() => { setTimeout(() => history.back(), 20); }); await pause(500); verifier('page précédente après coupure : la même, et nette', net(await voir(a, 'a5')) && (await a.evaluate(() => window.temoin === 'gardée')));

// Double clic rapide : deux changements, donc état de départ
const { targetInfos } = await n.cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] }), t = targetInfos.find((x) => x.url.includes('/un')).targetId;
await Promise.all([1, 2].map(() => n.cdp.send('Extensions.triggerAction', { id: n.id, targetId: t }))); await pause(400);
verifier('deux clics de suite : mode coupé, comme au départ', !(await n.sw.evaluate(async () => (await chrome.storage.local.get('actif')).actif)) && net(await voir(a, 'a6')));

// Page interdite aux extensions
await n.clic('/un'); await d.goto('chrome://version'); await pause(200); verifier('page interne de Chrome : pastille « ! »', (await pastille('')).startsWith('! | Attention'), await pastille(''));

// L'extension est rechargée, puis retirée, mode allumé
await n.cdp.send('Extensions.loadUnpacked', { path: ext }).catch(() => {}); await pause(900);
n.sw = n.c.serviceWorkers().filter((w) => w.url().includes(n.id)).at(-1);
verifier('extension rechargée : les onglets restent floutés', cache(await voir(a, 'a7')) && cache(await voir(b, 'b7')));
await n.cdp.send('Extensions.uninstall', { id: n.id }); await pause(400);
verifier('extension retirée : la page redevient nette toute seule', net(await voir(a, 'a8')) && (await a.evaluate(() => CSS.highlights.size + document.getAnimations().length + +!!document.querySelector('[data-mode-flou]'))) === 0);
await n.fin();

// Redémarrage de Chrome, mode allumé
n = await ouvrir({ ext, garder: false, vp: { width: 900, height: 300 }, echelle: 2 }); const { dir } = n;
const e = await n.c.newPage(); await e.goto(s.u + '/six'); await n.clic('/six'); await pause(200); await n.c.close();
n = await ouvrir({ ext, dir, garder: true, vp: { width: 900, height: 300 }, echelle: 2 });
const f = await n.c.newPage(); await f.goto(s.u + '/sept'); verifier('Chrome relancé : le mode est resté allumé', cache(await voir(f, 'f1')) && (await pastille('/sept')).startsWith('FLOU'), await pastille('/sept'));
await n.c.close(); fs.rmSync(dir, { recursive: true, force: true });
bilan('vie de l’extension'); s.s.close(); process.exit(0);
