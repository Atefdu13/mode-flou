// Fabrique docs/demo.gif et docs/avant-apres.png : un faux écran, puis ce que l'application en fait. Tout y est inventé.
// npm install playwright-core && node essais/demo.mjs (il faut aussi ffmpeg)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'flou-demo-')), ici = new URL('.', import.meta.url).pathname, N = 32, ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
fs.mkdirSync(T + '/net'); fs.mkdirSync(T + '/flou');
const n = await chromium.launch({ channel: 'chrome' }), p = await (await n.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
await p.goto('file://' + ici + 'pages/demo.html');
for (let k = 0; k < N; k++) { await p.evaluate((k) => etape(k), k); await p.screenshot({ path: `${T}/net/${String(k).padStart(2, '0')}.png` }); }
for (const [f, t, c] of [['a', 'Ton écran', '#1d2521'], ['b', 'Ce que voient les autres', '#14663a']]) { await p.setContent(`<meta charset=utf-8><body style="margin:0;background:transparent"><span style="display:inline-block;font:600 30px system-ui,sans-serif;color:#fff;background:${c};padding:12px 24px;border-radius:30px">${t}</span>`); await p.locator('span').screenshot({ path: `${T}/${f}.png`, omitBackground: true }); }
await n.close();
execFileSync(ici + '../Mode flou.app/Contents/MacOS/mode-flou', ['--images', T + '/net', T + '/flou', 'prive:2000,200,800,1044', 'fichiers:2040,1350,700,300'], { env: { ...process.env, NOMS: 'Jean Fictif\nÉlodie Inventée\nMarc Bidon\nZoé Imaginaire\nPaul Factice\nNina Exemple' }, stdio: 'ignore' });
// Le rideau passe de gauche à droite : à sa gauche, l'image rendue par l'application au même instant.
const r = "2880*if(lt(T\\,1)\\,0\\,if(lt(T\\,2)\\,(T-1)\\,1))", rideau = `[1][0]blend=all_expr='if(lt(X\\,${r})\\,A\\,B)'[v];[v][2]overlay=(W-w)/2:1630:enable='lt(t\\,1.5)'[x];[x][3]overlay=(W-w)/2:1630:enable='gte(t\\,1.5)'`;
ff('-framerate', '7', '-i', T + '/net/%02d.png', '-framerate', '7', '-i', T + '/flou/%02d.png', '-i', T + '/a.png', '-i', T + '/b.png', '-filter_complex', `${rideau},tpad=stop_mode=clone:stop_duration=1.5,scale=1200:-1:flags=lanczos,split[s][t];[s]palettegen=max_colors=160[q];[t][q]paletteuse=dither=bayer:bayer_scale=4`, ici + '../docs/demo.gif');
ff('-i', T + '/net/31.png', '-i', T + '/flou/31.png', '-filter_complex', '[0]scale=1200:-1[a];[1]scale=1200:-1[b];[a][b]hstack', '-frames:v', '1', ici + '../docs/avant-apres.png');
console.log(T);
