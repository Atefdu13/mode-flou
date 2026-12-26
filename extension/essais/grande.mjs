// Grande page : 20 000 lignes, un tiers avec des données. Temps d'allumage, défilement, ajouts, coût au repos.
import { ouvrir, serveur, verifier, bilan, pause } from './nav.mjs';
const ligne = (i) => `<tr><td>${i}</td><td>Client ${i}</td><td>${i % 3 ? 'à rappeler' : `client${i}@exemple.fr`}</td><td>${i % 3 ? 'en attente' : `06 ${String(10000000 + i).match(/../g).join(' ')}`}</td><td>${i % 3 ? 'aucun' : `${(i * 7) % 9000 + 100},50 €`}</td><td>Formation du mois de décembre</td></tr>`;
const s = await serveur('/', (q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(`<!doctype html><html lang="fr"><meta charset="utf-8"><link rel="icon" href="data:,"><title>grande</title><style>td{padding:2px 12px;font:15px system-ui}</style><table><tbody id="t">${Array.from({ length: q.url.includes('petite') ? 50 : 20000 }, (_, i) => ligne(i)).join('')}</tbody></table></html>`); return true; });
const n = await ouvrir({ ext: new URL('..', import.meta.url).pathname, vp: { width: 1100, height: 800 } });
await n.sw.evaluate(() => chrome.storage.local.set({ noms: Array.from({ length: 300 }, (_, i) => `Prenom${i} Nomdefamille${i}`).join('\n') }));
const p = await n.c.newPage(); await p.goto(s.u + '/grande');
const noeuds = await p.evaluate(() => document.getElementsByTagName('*').length);

// Durée des images pendant un défilement continu de 1,5 s
const defiler = () => p.evaluate(() => new Promise((fin) => { const d = []; let avant = performance.now(); const t0 = avant; scrollTo(0, 0); const pas = (t) => { d.push(t - avant); avant = t; scrollBy(0, 90); if (t - t0 < 1500) requestAnimationFrame(pas); else { d.sort((x, y) => x - y); fin({ images: d.length, median: +d[d.length >> 1].toFixed(1), pire: +d.at(-1).toFixed(1), lentes: d.filter((x) => x > 50).length }); } }; requestAnimationFrame(pas); }));
// Part du temps occupée au repos
const cdp = await n.c.newCDPSession(p); await cdp.send('Performance.enable');
const occupation = async () => { const lire = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])); const a = await lire(); await pause(2000); const b = await lire(); return +(100 * (b.TaskDuration - a.TaskDuration) / 2).toFixed(1); };
// Plus longue attente de la page pendant une action
const gel = async (action) => { await p.evaluate(() => { window.pireGel = 0; let a = performance.now(); window.boucle = setInterval(() => { const t = performance.now(); pireGel = Math.max(pireGel, t - a); a = t; }, 1); }); await action(); await pause(500); return p.evaluate(() => { clearInterval(boucle); return Math.round(pireGel); }); };

const d0 = await defiler(), r0 = await occupation();
const allumage = await gel(() => n.clic('grande'));
const plages = await p.evaluate(() => CSS.highlights.get('mode-flou').size);
verifier(`allumage sur ${noeuds} éléments : ${allumage} ms, ${plages} données masquées (attendu ${3 * 6667})`, allumage < 1200 && plages === 3 * 6667);
const d1 = await defiler(), r1 = await occupation();
verifier(`défilement : ${d1.median} ms par image (coupé : ${d0.median}), pire ${d1.pire} (coupé : ${d0.pire})`, d1.median <= d0.median + 4 && d1.lentes <= d0.lentes + 2, JSON.stringify([d0, d1]));
verifier(`au repos sur cette page : ${r1} % d'un cœur (coupé : ${r0} %)`, r1 < 12);
const ajout = await gel(() => p.evaluate(() => { const m = t.rows[0].cloneNode(true); for (let i = 0; i < 500; i++) { const l = m.cloneNode(true); l.cells[2].textContent = `ajout${i}@exemple.fr`; t.append(l); } }));
const apres = await p.evaluate(() => CSS.highlights.get('mode-flou').size); verifier(`500 lignes ajoutées d'un coup : ${ajout} ms, ${apres - plages} données masquées`, ajout < 250 && apres - plages === 1500, String(apres - plages));
const retrait = await gel(() => p.evaluate(() => { while (t.rows.length > 100) t.lastChild.remove(); })); const reste = await p.evaluate(() => CSS.highlights.get('mode-flou').size);
verifier(`lignes retirées : ${retrait} ms, mémoire rendue (${reste} plages gardées)`, reste === 102, String(reste));
const coupure = await gel(() => n.clic('grande')); verifier(`coupure : ${coupure} ms, plus aucune trace`, (await p.evaluate(() => CSS.highlights.size)) === 0);
await p.goto(s.u + '/petite'); const p0 = await occupation(); await n.clic('petite'); await pause(200); const p1 = await occupation(); verifier(`au repos sur une petite page : ${p1} % d'un cœur (coupé : ${p0} %)`, p1 < 6);
bilan('grande page'); await n.fin(); s.s.close(); process.exit(0);
