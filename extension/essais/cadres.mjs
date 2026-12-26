// Cadres de toutes sortes et documents PDF. LIRE=… VUES=… node cadres.mjs
import { ouvrir, serveur, lire, verifier, bilan, pause } from './nav.mjs';
const s = await serveur(new URL('./pages/', import.meta.url).pathname);
const n = await ouvrir({ ext: new URL('..', import.meta.url).pathname, vp: { width: 960, height: 700 }, echelle: 2 });
await n.sw.evaluate(() => chrome.storage.local.set({ noms: 'Jean Fictif' }));
const p = await n.c.newPage();
const mots = ['un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze'].map((x) => x + 'zut');
await p.goto(s.u + '/cadres.html'); await pause(500);
const v0 = await lire(p, 'cadres-coupe'); verifier(`témoin, mode coupé : ${mots.filter((x) => v0.includes(x)).length}/${mots.length} données lues dans les cadres`, mots.filter((x) => v0.includes(x)).length >= 9, v0);
await n.clic('cadres'); await pause(300);
const v1 = await lire(p, 'cadres-allume'); verifier('allumage : plus rien de lisible dans les cadres déjà ouverts', !/zut|0612|345678/.test(v1) && v1.includes('textenet'), v1);
await p.reload(); await pause(500);
const v2 = await lire(p, 'cadres-recharge'); verifier('page rechargée : rien de lisible dans aucun cadre', !/zut|0612|345678/.test(v2) && v2.includes('textenet'), v2);
await n.clic('cadres'); await pause(300);
const v3 = await lire(p, 'cadres-recoupe'); verifier('coupure : tous les cadres redeviennent lisibles', mots.filter((x) => v3.includes(x)).length >= 9, v3);
// PDF
await p.goto(s.u + '/pdfs.html'); await pause(1500);
const f0 = await lire(p, 'pdf-coupe'), nb = (t) => t.split('jeanfictif').length - 1; verifier(`témoin, mode coupé : PDF lus ${nb(f0)}/3`, nb(f0) === 3, f0);
await n.clic('pdfs'); await pause(500);
const f1 = await lire(p, 'pdf-allume'); verifier('PDF dans une page : illisibles', !/jean|fictif|1250/.test(f1) && f1.includes('textenet'), f1);
await p.goto(s.u + '/faux.pdf'); await pause(1500);
const f2 = await lire(p, 'pdf-direct'); verifier('PDF ouvert directement : illisible', !/jean|fictif|1250/.test(f2), f2);
await n.clic('faux.pdf'); await pause(500);
const f3 = await lire(p, 'pdf-direct-coupe'); verifier('coupure : le PDF se relit', /jeanfictif/.test(f3), f3);
bilan('cadres et PDF'); await n.fin(); s.s.close(); process.exit(0);
