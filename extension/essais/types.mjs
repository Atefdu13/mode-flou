// Chaque type de donnée, contenu ajouté après coup, activation puis coupure.
// La lecture se fait sur la capture d'écran, comme un spectateur : LIRE=… VUES=… node types.mjs [156]
import { execFileSync } from 'node:child_process';
import { ouvrir, serveur, ecart as pixels, CHROME159, ESSAI } from './nav.mjs';
const { LIRE: lire, VUES: sorties } = process.env, version = process.argv[2] ?? '159';
const ici = new URL('.', import.meta.url).pathname;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const plat = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');

const s = await serveur(ici + 'pages/');
const n = await ouvrir({ exe: version === '156' ? ESSAI : CHROME159, ext: ici + '..', vp: { width: 1290, height: 1180 }, echelle: 2 });
await n.sw.evaluate(() => chrome.storage.local.set({ noms: 'Jean Fictif\nÉlodie Inventée\nZorglub' }));
const p = await n.c.newPage();
const erreurs = []; p.on('pageerror', (e) => erreurs.push(String(e))); p.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
await p.goto(s.u + '/donnees.html');

// Tout ce qui doit être illisible, relevé dans la page elle-même.
const secrets = () => p.evaluate(() => {
  const dans = (r) => [...r.querySelectorAll('[data-s]')].map((e) => e.dataset.texte ?? (e.localName === 'select' ? e.selectedOptions[0].text : e.value || e.placeholder || e.textContent));
  return [...dans(document), ...dans(document.querySelector('mon-compte').shadowRoot), ...dans(racineFermee), ...(window.rempli ? ['ombre@exemple.fr'] : [])];
});
const vue = async (nom) => {
  const f = `${sorties}/${version}-${nom}.png`;
  await p.screenshot({ path: f, caret: 'initial' });
  return { f, texte: plat(JSON.parse(execFileSync(lire, [f], { encoding: 'utf8' })).lignes.join(' ')) };
};
// Une donnée est « lue » si on en retrouve six caractères de suite (ou tout, si elle est plus courte).
const banal = plat('exemple.fr exemple.org exemple.com exemple.net societe compte token https postgres base prod');
const lus = (liste, texte) => liste.filter((x) => { const m = plat(x), l = Math.min(6, m.length); for (let i = 0; i + l <= m.length; i++) { const bout = m.slice(i, i + l); if (!banal.includes(bout) && texte.includes(bout)) return true; } return false; });
const etat = () => p.evaluate(() => ({ html: document.documentElement.outerHTML, titre: document.title, flous: CSS.highlights.size, animations: document.getAnimations().length }));

const avant = await etat(), v0 = await vue('1-coupe');
const s0 = await secrets(), ok = await p.evaluate(() => [...document.querySelectorAll('[data-ok]')].map((e) => e.value || e.textContent));
console.log(`[${version}] mode coupé : ${lus(s0, v0.texte).length}/${s0.length} données lues sur la capture${lus(s0, v0.texte).length < s0.length ? ' (non lues : ' + s0.filter((x) => !lus([x], v0.texte).length).join(' | ') + ')' : ''}`);

await n.clic('donnees'); await pause(300);
const v1 = await vue('2-allume');
console.log(`[${version}] mode allumé : lues = ${JSON.stringify(lus(s0, v1.texte))} ; textes ordinaires lisibles = ${ok.filter((x) => v1.texte.includes(plat(x))).length}/${ok.length}${ok.filter((x) => !v1.texte.includes(plat(x))).map((x) => ' ✗ ' + x).join('')}`);
console.log(`[${version}] titre de l'onglet : ${await p.title()} ; pastille : ${await n.sw.evaluate(async () => { const [t] = await chrome.tabs.query({ active: true }); return chrome.action.getBadgeText({ tabId: t.id }); })}`);

await n.clic('donnees'); await pause(300);
const apres = await etat(), v2 = await vue('3-recoupe');
const ecart = [...avant.html].findIndex((c, i) => c !== apres.html[i]);
console.log(`[${version}] mode coupé de nouveau : page identique = ${apres.html === avant.html}${apres.html === avant.html ? '' : ` (écart : « ${avant.html.slice(ecart - 20, ecart + 40)} » / « ${apres.html.slice(ecart - 20, ecart + 40)} »)`}, titre rendu = ${apres.titre === avant.titre}, restes = ${apres.flous + apres.animations}, pixels changés = ${await pixels(v0.f, v2.f)}`);

await n.clic('donnees'); await pause(200);
await p.evaluate(() => ajouter()); await pause(150);
const v3 = await vue('4-apres-coup'), s2 = await secrets();
console.log(`[${version}] contenu ajouté après coup : ${s2.length} données, lues = ${JSON.stringify(lus(s2, v3.texte))}`);

await p.reload(); await pause(200);
const v4 = await vue('5-recharge'), s3 = await secrets();
console.log(`[${version}] page rechargée mode allumé : ${s3.length} données, lues = ${JSON.stringify(lus(s3, v4.texte))}`);
console.log(`[${version}] erreurs : ${erreurs.length ? erreurs.slice(0, 5).join(' / ') : 'aucune'}`);
await n.fin(); s.s.close(); process.exit(0);
