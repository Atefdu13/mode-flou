import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { execFileSync } from 'child_process';

export const { chromium } = createRequire(import.meta.url)('playwright-core');
export const CHROME159 = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const ESSAI = chromium.executablePath();

// Ouvre un Chrome séparé (profil jetable), le plus proche possible d'un Chrome normal, et y charge une extension.
export async function ouvrir({ exe = CHROME159, ext, dir, garder = false, args = [], headless = true, vp = { width: 1000, height: 640 }, echelle = 1 } = {}) {
  dir ??= fs.mkdtempSync(path.join(os.tmpdir(), 'essai-flou-'));
  const c = await chromium.launchPersistentContext(dir, {
    headless, executablePath: exe, viewport: vp, deviceScaleFactor: vp ? echelle : undefined, ignoreDefaultArgs: true,
    args: ['--remote-debugging-pipe', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--enable-unsafe-extension-debugging', '--use-mock-keychain', '--password-store=basic', '--lang=fr',
      ...(headless ? ['--headless=new', '--hide-scrollbars', '--mute-audio'] : []), ...args, 'about:blank'],
  });
  c.setDefaultTimeout(8000); c.setDefaultNavigationTimeout(8000);
  const cdp = await c.browser().newBrowserCDPSession();
  let id, sw;
  if (ext) {
    id = (await cdp.send('Extensions.loadUnpacked', { path: path.resolve(ext) })).id;
    for (let i = 0; i < 80 && !(sw = c.serviceWorkers().find((w) => w.url().includes(id))); i++) await new Promise((r) => setTimeout(r, 50));
    if (!sw) throw new Error('service worker introuvable');
    // À la première installation, la page des noms s'ouvre toute seule : on l'attend et on la ferme.
    for (let i = 0, q; i < 60 && !garder; i++) { if ((q = c.pages().find((x) => x.url().includes('reglages.html')))) { await c.newPage(); await q.close(); break; } await new Promise((r) => setTimeout(r, 50)); }
  }
  // Clic réel sur l'icône de l'extension pour l'onglet dont l'adresse contient « morceau ».
  const clic = async (morceau) => {
    const { targetInfos } = await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] });
    const t = targetInfos.find((t) => t.url.includes(morceau)) ?? targetInfos[0];
    const avant = await etat();
    await cdp.send('Extensions.triggerAction', { id, targetId: t.targetId });
    for (let i = 0; i < 100 && (await etat()) === avant; i++) await new Promise((r) => setTimeout(r, 10));
  };
  const etat = () => sw.evaluate(async () => (await chrome.storage.local.get('actif')).actif === true);
  return { c, cdp, id, sw, dir, clic, async fin() { await c.close().catch(() => {}); if (!garder) fs.rmSync(dir, { recursive: true, force: true }); } };
}

const TYPES = { '.pdf': 'application/pdf', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
export async function serveur(racine, extra) {
  const s = http.createServer(async (q, r) => {
    if (await extra?.(q, r)) return;
    const f = path.join(racine, decodeURIComponent(q.url.split('?')[0]));
    try { const d = fs.readFileSync(f); r.setHeader('content-type', TYPES[path.extname(f)] || 'text/plain; charset=utf-8'); r.end(d); } catch { r.statusCode = 404; r.end('404'); }
  }).listen(0);
  await new Promise((r) => s.once('listening', r));
  return { u: 'http://localhost:' + s.address().port, port: s.address().port, s };
}

// Lecture d'une capture comme par un spectateur (voir lire.swift), et comparaison sans accents ni espaces.
export const plat = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export async function lire(p, nom, options = {}) {
  const f = path.join(process.env.VUES ?? os.tmpdir(), nom + '.png');
  await p.screenshot({ path: f, caret: 'initial', ...options });
  return plat(JSON.parse(execFileSync(process.env.LIRE, [f], { encoding: 'utf8' })).lignes.join(' '));
}
// Nombre de pixels qui changent pour de bon entre deux captures (un écart de 8/255 ou moins ne se voit pas).
export async function ecart(f1, f2) {
  const sharp = createRequire(import.meta.url)('sharp');
  const [a, b] = await Promise.all([f1, f2].map((f) => sharp(f).raw().toBuffer()));
  let n = a.length === b.length ? 0 : Infinity;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 8) n++;
  return n;
}
let rates = 0, faits = 0;
export function verifier(quoi, ok, detail = '') { faits++; if (!ok) rates++; console.log(`${ok ? '✓' : '✗ RATÉ'} ${quoi}${ok || !detail ? '' : ' → ' + detail}`); }
export const bilan = (nom) => console.log(`— ${nom} : ${faits - rates}/${faits}`);
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));
