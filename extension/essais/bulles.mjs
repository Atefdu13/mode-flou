// Infobulles et adresse des liens : vidées au survol, rendues avant le clic, page rendue telle quelle. node bulles.mjs
import { ouvrir, serveur, verifier, bilan, pause } from './nav.mjs';
const s = await serveur(new URL('./pages/', import.meta.url).pathname, (q, r) => { if (!q.url.startsWith('/recu')) return false; r.setHeader('content-type', 'text/html'); r.end('<title>recu</title>ok'); return true; });
const n = await ouvrir({ ext: new URL('..', import.meta.url).pathname, vp: { width: 900, height: 500 } });
await n.sw.evaluate(() => chrome.storage.local.set({ noms: 'Jean Fictif' }));
const p = await n.c.newPage(); await p.goto(s.u + '/bulles.html');
const html = await p.evaluate(() => document.documentElement.outerHTML), att = (id, a) => p.evaluate(([id, a]) => document.getElementById(id).getAttribute(a), [id, a]);
await n.clic('bulles'); await pause(150);
await p.hover('#courriel'); verifier('lien de courriel survolé : adresse et infobulle vidées', (await att('courriel', 'href')) === '#' && (await att('courriel', 'title')) === '');
await p.hover('#nom'); verifier('infobulle avec un nom : vidée', (await att('nom', 'title')) === ''); verifier('lien quitté : adresse rendue', (await att('courriel', 'href')) === 'mailto:bulle.zut@exemple.fr' && (await att('courriel', 'title')).includes('bulle.zut'));
await p.hover('#simple'); verifier('lien et infobulle ordinaires : inchangés', (await att('simple', 'href')) === '/recu?page=2' && (await att('simple', 'title')) === 'Page suivante');
await p.focus('#secret'); verifier('lien atteint au clavier : adresse vidée', (await att('secret', 'href')) === '#');
await p.evaluate(() => { window.vues = {}; for (const t of ['click', 'auxclick', 'contextmenu']) secret.addEventListener(t, (e) => { vues[t] = secret.getAttribute('href'); if (t === 'contextmenu') e.preventDefault(); }); });
await p.click('#secret', { button: 'right' }); verifier('clic droit : la vraie adresse est là pour « Copier l’adresse du lien »', (await p.evaluate(() => vues.contextmenu)) === '/recu?token=Kp83hVbn29Zz&a=1');
const [onglet] = await Promise.all([n.c.waitForEvent('page'), p.click('#secret', { modifiers: ['Meta'] })]); await onglet.waitForLoadState(); verifier('⌘ + clic : bon lien dans un nouvel onglet', onglet.url().endsWith('/recu?token=Kp83hVbn29Zz&a=1'), onglet.url()); await onglet.close();
const [milieu] = await Promise.all([n.c.waitForEvent('page'), p.click('#secret', { button: 'middle' })]); await milieu.waitForLoadState(); verifier('clic du milieu : bon lien', milieu.url().endsWith('/recu?token=Kp83hVbn29Zz&a=1'), milieu.url()); await milieu.close();
await pause(50); verifier('toujours vidée après le clic, souris encore dessus', (await att('secret', 'href')) === '#');
await n.clic('bulles'); await pause(150); verifier('mode coupé pendant le survol : page identique', (await p.evaluate(() => document.documentElement.outerHTML)) === html);
await n.clic('bulles'); await pause(150); await p.hover('#secret'); await p.click('#secret'); await p.waitForURL('**/recu**'); verifier('clic simple : bonne page', p.url().endsWith('/recu?token=Kp83hVbn29Zz&a=1'), p.url());
await p.goto(s.u + '/bulles.html'); await p.focus('#secret'); await p.keyboard.press('Enter'); await p.waitForURL('**/recu**'); verifier('touche Entrée sur le lien : bonne page', p.url().endsWith('/recu?token=Kp83hVbn29Zz&a=1'), p.url());
await p.goto(s.u + '/bulles.html'); await p.hover('#courriel'); await p.focus('#simple'); verifier('souris sur un lien, clavier sur un autre : le premier reste vidé', (await att('courriel', 'href')) === '#');
// Certains sites réécrivent l'adresse au moment où l'on appuie (résultats de recherche, messageries)
await p.goto(s.u + '/bulles.html'); await p.evaluate(() => { secret.addEventListener('mousedown', () => { secret.href = secret.href.replace('a=1', 'a=2'); }); });
await p.click('#secret'); await p.waitForURL('**/recu**'); verifier('adresse réécrite par la page à l’appui : respectée', p.url().endsWith('/recu?token=Kp83hVbn29Zz&a=2'), p.url());
bilan('bulles'); await n.fin(); s.s.close(); process.exit(0);
