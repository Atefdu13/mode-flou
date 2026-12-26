// Fabrique des écrans avec de fausses données (pages d'essai de l'extension), les passe dans l'application, puis relit les images rendues.
// npm install playwright-core && node essais/images.mjs (ou une partie : node essais/images.mjs noms,terminal)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
const plat = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'flou-mac-')), ici = new URL('.', import.meta.url).pathname, app = ici + '../Mode flou.app/Contents/MacOS/mode-flou';
const lecteur = path.join(T, 'lire'); execFileSync('swiftc', [ici + 'lire.swift', '-o', lecteur], { stdio: 'ignore' });
const n = await chromium.launch({ channel: 'chrome' }), c = await n.newContext({ viewport: { width: 1496, height: 967 }, deviceScaleFactor: 2 }), p = await c.newPage();
const suites = {}, vues = async (nom, etapes) => { if (process.argv[2] && !process.argv[2].split(',').includes(nom)) return; fs.mkdirSync(`${T}/${nom}`); fs.mkdirSync(`${T}/${nom}-flou`); suites[nom] = []; for (let i = 0; i < etapes.length; i++) { await etapes[i](); await p.screenshot({ path: `${T}/${nom}/${String(i).padStart(2, '0')}.png` }); suites[nom].push(await p.$$eval('[data-s]', (l) => l.filter((e) => { const r = e.getBoundingClientRect(); return r.height && r.top >= 0 && r.bottom <= innerHeight; }).map((e) => e.dataset.texte ?? (e.localName === 'select' ? e.selectedOptions[0].text : e.value || e.placeholder || e.textContent)))); } };
await p.goto('file://' + ici + 'pages/donnees.html');
await vues('donnees', [() => {}, ...Array.from({ length: 8 }, () => () => p.mouse.wheel(0, 90)), ...['Jean', ' Fictif', ' : 06 12 34 5', '6 78'].map((t) => () => p.evaluate((x) => { let d = document.querySelector('#ajout'); if (!d) { d = document.createElement('p'); d.id = 'ajout'; d.style = 'position:fixed;top:8px;right:20px;background:#fff'; document.body.append(d); } d.textContent += x; }, t))]);
await p.setViewportSize({ width: 1000, height: 600 });       // à cette taille, des lignes sont coupées par les bords
await vues('defilement', Array.from({ length: 24 }, (_, i) => () => p.evaluate((i) => scrollTo(0, ((i * 61) % 97) / 97 * (document.body.scrollHeight - innerHeight)), i)));
await p.setViewportSize({ width: 1496, height: 967 });
await p.setContent(`<meta charset=utf-8><body style="font:17px Menlo;line-height:2;padding:20px">${['/Users/personne/projets/coffre-martin', '~/dossiers/paie-novembre', '/Volumes/Secours/clients-durand/devis.pdf', 'CLE_API= cle-Qw81', 'MOT_DE_PASSE= Bidule'].map((x) => `<div>${x.replace(/ ?(\S+)$/, '<span data-s>$1</span>')}</div>`).join('')}`);
await vues('terminal', [() => {}]);
// Des noms absents de la liste, seuls, dans une phrase ou dans un tableau.
await p.setContent(`<meta charset=utf-8><body style="font:17px Helvetica;line-height:2;padding:20px">${['Sophie Martin', 'Karim Benali', 'DUPONT Jean', 'Aïcha Diallo', 'Lucas Moreau', 'Julie Lefèvre'].map((x, i) => `<div>${['', 'Rendez-vous avec ', 'Facture de ', 'De : ', 'Bonjour ', '✓ '][i]}<span data-s>${x}</span>${i === 1 ? ' mardi' : ''}</div>`).join('')}<table cellpadding=8>${['Thomas Garnier', 'Nadia Haddad', 'Pierre Fontaine'].map((x) => `<tr><td data-s>${x}<td>Signé<td>12 mars`).join('')}</table><p>Clients à relancer</p><p>Paris, Lyon et Marseille</p><p>Claude Code</p>`);
await vues('noms', [() => {}]);
await p.goto('file://' + ici + 'pages/messagerie.html');
await vues('messagerie', [() => {}, () => p.evaluate(() => arrive('Le code de la porte est tombé')), () => p.click('#zone'), () => p.keyboard.type('Je vends mon appartement'), () => p.evaluate(() => arrive('Ne dis rien à Zorglub'))]);
const f = (nom, date, taille) => `<tr><td data-s>${nom}</td><td>${date}</td><td>${taille}</td></tr>`;
await p.setContent(`<meta charset=utf-8><style>body{font:14px system-ui;display:flex;gap:40px}td{padding:5px 40px 5px 0}figure{display:inline-block;width:120px;text-align:center}</style><div><p>Récents</p><p>Téléchargements</p><p>Documents</p><p data-s>Archives Durand</p></div>
<div><table><tr><th>Nom</th><th>Date de modification</th><th>Taille</th></tr>${f('Dossier Martin Fictif', '12 déc. 2026 à 14:32', '--') + f('Contrat Zorglub.pdf', 'hier à 09:10', '318 Ko') + f('projet-imaginaire', '4 nov. 2026 à 18:05', '--')}</table>
<figure>📁<figcaption data-s>Clients secrets</figcaption></figure><figure>📁<figcaption data-s>Paie novembre</figcaption></figure><p>Ouvert dans le terminal : <span data-s>/Users/personne/projets/coffre</span> et <span data-s>~/dossiers/perso</span></p></div>`);
await vues('fichiers', [() => {}]);
await n.close();
const lus = (l, t) => l.filter((x) => { const m = plat(x), k = m.startsWith('compteun') ? 8 : Math.min(6, m.length); for (let i = 0; i + k <= m.length; i++) if (t.includes(m.slice(i, i + k))) return true; return false; });
for (const nom in suites) {
  const sortie = execFileSync(app, ['--images', `${T}/${nom}`, `${T}/${nom}-flou`, ...({ messagerie: ['prive'], fichiers: ['fichiers'] }[nom] ?? [])], { encoding: 'utf8', env: { ...process.env, NOMS: 'Jean Fictif\nÉlodie Inventée\nZorglub' } }); console.log(`== ${nom}\n${sortie.trim()}`);
  suites[nom].forEach((secrets, i) => { const lire = (d) => plat(JSON.parse(execFileSync(lecteur, [`${T}/${d}/${String(i).padStart(2, '0')}.png`], { encoding: 'utf8' })).lignes.join(' ')), avant = lus(secrets, lire(nom)), apres = lus(avant, lire(nom + '-flou')); console.log(`${i} : ${avant.length} données lisibles avant, ${apres.length} après ${apres.join(' | ')}`); });
}
console.log(T);
