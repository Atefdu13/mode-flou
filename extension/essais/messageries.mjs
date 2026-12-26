// WhatsApp Web et Telegram Web (imitations) : noms, messages et photos flous, interface nette, coupure sans trace.
import fs from 'node:fs';
import { ouvrir, lire, plat, pause, verifier, bilan, ecart } from './nav.mjs';

const page = fs.readFileSync(new URL('pages/messagerie.html', import.meta.url), 'utf8');
const n = await ouvrir({ ext: new URL('..', import.meta.url).pathname, vp: { width: 1100, height: 640 }, echelle: 2 });
await n.c.route(/^https:\/\/web\.(whatsapp\.com|telegram\.org)\//, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: page }));

const lus = (liste, texte) => liste.filter((x) => { const m = plat(x); for (let i = 0; i + 6 <= m.length; i++) if (texte.includes(m.slice(i, i + 6))) return true; return false; });
// Plus grand contraste restant au milieu d'une photo (damier noir et blanc) : proche de 0, il n'y a plus de détail.
const contraste = (p, fichier) => p.evaluate(async (src) => {
  const i = new Image(); i.src = src; await i.decode();
  const x = new OffscreenCanvas(i.width, i.height).getContext('2d'); x.drawImage(i, 0, 0);
  return Math.max(...[...document.querySelectorAll('.photo')].map((e) => {
    const r = e.getBoundingClientRect(), d = x.getImageData((r.x + r.width / 2 - 12) * 2, (r.y + r.height / 2 - 12) * 2, 48, 48).data;
    let bas = 255, haut = 0;
    for (let k = 0; k < d.length; k += 4) { bas = Math.min(bas, d[k]); haut = Math.max(haut, d[k]); }
    return haut - bas;
  }));
}, 'data:image/png;base64,' + fs.readFileSync(fichier).toString('base64'));

for (const site of ['web.whatsapp.com', 'web.telegram.org']) {
  const p = await n.c.newPage(), f = (k) => `${process.env.VUES}/${site}-${k}.png`;
  await p.goto(`https://${site}/`); await pause(200);
  const secrets = await p.$$eval('[data-s]', (l) => l.map((e) => e.textContent)), nets = await p.$$eval('[data-ok]', (l) => l.map((e) => e.textContent));
  const html = await p.evaluate(() => document.documentElement.outerHTML), v0 = await lire(p, `${site}-0`);
  verifier(`${site} coupé : tout se lit`, lus(secrets, v0).length >= secrets.length - 1, `${lus(secrets, v0).length}/${secrets.length}`);
  await n.clic(site); await pause(400);
  const v1 = await lire(p, `${site}-1`), perdus = nets.filter((x) => !v1.includes(plat(x.split('/').pop()))), c1 = await contraste(p, f(1));
  verifier(`${site} allumé : aucun nom ni message lisible`, !lus(secrets, v1).length, lus(secrets, v1).join(' | '));
  verifier(`${site} allumé : interface nette`, !perdus.length, perdus.join(' | '));
  verifier(`${site} allumé : photos floues`, c1 < 40, String(c1));
  verifier(`${site} allumé : nom caché dans le titre`, !/camille/i.test(await p.title()), await p.title());
  await p.evaluate(() => arrive('Le code de la porte est tombé'));
  await p.click('#zone'); await p.keyboard.type('Je vends mon appartement');
  await p.fill('input', 'Ursule Chimère'); await p.hover('.rang'); await pause(200);
  const tous = [...secrets, 'Le code de la porte est tombé', 'Je vends mon appartement', 'Ursule Chimère'], v2 = await lire(p, `${site}-2`), c2 = await contraste(p, f(2));
  verifier(`${site} message reçu, message tapé, recherche : flous`, !lus(tous, v2).length && c2 < 40, `${lus(tous, v2).join(' | ')} ${c2}`);
  verifier(`${site} infobulle vidée au survol`, (await p.getAttribute('.rang', 'title')) === '');
  verifier(`${site} saisie intacte`, (await p.textContent('#zone')) === 'Je vends mon appartement');
  await p.mouse.move(700, 3); await p.reload(); await pause(300);
  verifier(`${site} rechargé, mode allumé : flou`, !lus(secrets, await lire(p, `${site}-3`)).length);
  await n.clic(site); await pause(300); await lire(p, `${site}-4`);
  const reste = await p.evaluate(() => document.documentElement.outerHTML);
  verifier(`${site} coupé : page identique`, reste === html && (await ecart(f(0), f(4))) === 0, `${reste === html} ${await ecart(f(0), f(4))}`);
  await p.close();
}
bilan('messageries');
await n.fin();
