// « Rien en clair, même un court instant » : on filme la page image par image.
// Les données d'essai sont en magenta pur ; un seul pixel magenta = une donnée lisible à l'écran.
// node chargement.mjs flux|navigations|retour|reserve|ajouts|cadres [coupe]   (coupe = témoin : mode éteint, on doit voir du magenta)
import { createRequire } from 'node:module';
import { ouvrir, serveur } from './nav.mjs';
const sharp = createRequire(import.meta.url)('sharp');
const [scenario, temoin] = process.argv.slice(2);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const DONNEES = ['jean.fictif@exemple.fr', '06 12 34 56 78', '+33 7 98 76 54 32', 'sk-proj-Zx81QwErTy72AbCdEf', 'FR76 3000 1000 0100 0000 0000 123', '4111 1111 1111 1111', '12 480,50 €', 'Jean Fictif', 'https://exemple.fr/api?token=Kp83hVbn29', 'aB3dE5fG7hJ9kL2mN4pQ6rS8'];
const m = (x) => `<b class="s">${x}</b>`;
const TETE = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><link rel="icon" href="data:,"><title>Essai</title><style>body{font:18px/1.6 system-ui;margin:12px}.s,.s *{color:#f0f;font-weight:700}input.s{font:700 18px system-ui;width:300px}</style></head><body>';
const lignes = (n, k = 0) => Array.from({ length: n }, (_, i) => `<p>Ligne ${i} ${m(DONNEES[(i + k) % DONNEES.length])} suite</p>`).join('');

const s = await serveur(new URL('./pages/', import.meta.url).pathname, async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (!['/flux', '/page', '/ajouts', '/cadres'].includes(u.pathname)) return false;
  r.setHeader('content-type', 'text/html; charset=utf-8');
  if (u.pathname === '/page') { r.end(TETE + `<h1>Page ${u.searchParams.get('n')}</h1><p><input class="s" value="champ@exemple.fr"></p>` + lignes(12, +u.searchParams.get('n')) + '<script>setTimeout(()=>document.body.insertAdjacentHTML("afterbegin","<p class=s>plus.tard@exemple.fr</p>"),30)</script>'); return true; }
  if (u.pathname === '/flux') { // envoi au compte-gouttes, coupé n'importe où, y compris au milieu d'une donnée
    const html = Buffer.from(TETE + lignes(14) + `<p><input class="s" value="0612345678"></p><script>document.write('<p class=s>ecrit@exemple.fr</p>')</script>` + lignes(4, 3));
    let i = 0; const pas = [83, 41, 127, 59, 71, 97];
    for (let k = 0; i < html.length; k++) { const n = i < TETE.length ? TETE.length : pas[k % pas.length]; r.write(html.subarray(i, i + n)); i += n; await pause(28); }
    r.end(); return true;
  }
  if (u.pathname === '/cadres') { r.end(TETE + `<iframe src="/page?n=1" width="440" height="180"></iframe><iframe src="/flux" width="440" height="180"></iframe><iframe src="http://127.0.0.1:${s.port}/page?n=4" width="440" height="180"></iframe><iframe sandbox srcdoc='<b style="color:#f0f">bac@exemple.fr</b>' width="440" height="60"></iframe><div id="z"></div><script>let k=0;const t=setInterval(()=>{const f=document.createElement('iframe');f.width=280;f.height=60;f.srcdoc='<b style="color:#f0f">cadre'+k+'@exemple.fr</b>';z.prepend(f);const g=document.createElement('iframe');g.width=280;g.height=60;z.prepend(g);g.contentDocument.body.innerHTML='<b style="color:#f0f">vide'+k+'@exemple.fr</b>';if(++k>20)clearInterval(t)},70)</script>`); return true; }
  r.end(TETE + `<div id="z"></div><div id="fixe" hidden>${m('cache@exemple.fr')}</div><tard-venu>${m('')}</tard-venu><div id="hote"></div><script>
    const D=${JSON.stringify(DONNEES)}; let k=0; const d=()=>D[k++%D.length], el=(h)=>{const t=document.createElement('template');t.innerHTML=h;return t.content.firstChild.cloneNode(true)};
    const mettre=(n)=>{z.prepend(n);while(z.children.length>12)z.lastChild.remove()};
    const facons=[
      ()=>mettre(el('<p class=s>'+d()+'</p>')),
      ()=>{const p=el('<p class=s>&nbsp;</p>');mettre(p);setTimeout(()=>{p.firstChild.data=d()},5)},
      ()=>requestAnimationFrame(()=>mettre(el('<p class=s>'+d()+'</p>'))),
      ()=>{const i=el('<input class=s>');mettre(i);requestAnimationFrame(()=>{i.value='rempli'+k+'@exemple.fr'})},
      ()=>{const i=el('<input class=s>');mettre(i);setTimeout(()=>{i.value='0644556677'},7)},
      ()=>{const h=document.createElement('div');mettre(h);h.attachShadow({mode:'closed'}).innerHTML='<b style="color:#f0f">ombre'+k+'@exemple.fr</b>'},
      ()=>{const p=el('<p><span class=s>jean</span><span class=s>@</span></p>');mettre(p);p.append(Object.assign(document.createElement('span'),{className:'s',textContent:'exemple.fr'}))},
      ()=>{const c=new MessageChannel();c.port1.onmessage=()=>mettre(el('<p class=s>'+d()+'</p>'));c.port2.postMessage(0)},
      ()=>{const p=el('<p class=s></p>');mettre(p);p.insertAdjacentHTML('beforeend',d());},
      ()=>{fixe.hidden=!fixe.hidden},
      ()=>{const g=document.createElement('dialog');g.innerHTML='<b class=s>'+d()+'</b>';document.body.append(g);g.showModal();setTimeout(()=>g.remove(),40)},
      ()=>{z.replaceChildren(...[1,2,3].map(()=>el('<p class=s>'+d()+'</p>')))},
    ];
    let tour=0; const t=setInterval(()=>{facons[tour++%facons.length]()},16); setTimeout(()=>clearInterval(t),5000);
    setTimeout(()=>customElements.define('tard-venu',class extends HTMLElement{connectedCallback(){this.attachShadow({mode:'open'}).innerHTML='<b style="color:#f0f">venu.tard@exemple.fr</b>'}}),1500);
    let j=0; const pas=(t)=>{if(++j<200)requestAnimationFrame(pas);if(j===120)hote.attachShadow({mode:'open'}).innerHTML='<b style="color:#f0f">hote.tardif@exemple.fr</b>'}; requestAnimationFrame(pas);
  </script>`); return true;
});

const n = await ouvrir({ ext: new URL('..', import.meta.url).pathname, vp: { width: 960, height: 640 } });
await n.sw.evaluate(() => chrome.storage.local.set({ noms: 'Jean Fictif' }));
const p = await n.c.newPage();
await p.goto('about:blank');
if (scenario === 'reserve') { await p.goto(s.u + '/page?n=1'); await pause(200); await p.goto(s.u + '/page?n=2'); await pause(200); await p.evaluate(() => { document.body.innerHTML = 'page neutre'; }); }
if (!temoin) await n.clic(scenario === 'reserve' ? '/page' : 'about:blank');

const images = [];
const ecran = await n.c.newCDPSession(p);
ecran.on('Page.screencastFrame', ({ data, sessionId, metadata }) => { images.push({ data, t: metadata.timestamp }); ecran.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); });
await ecran.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });

if (scenario === 'flux') for (let i = 0; i < 3; i++) { await p.goto(s.u + '/flux?i=' + i); await pause(100); }
if (scenario === 'navigations') for (let i = 0; i < 25; i++) { await p.goto(s.u + '/page?n=' + i); await pause(90); }
if (scenario === 'cadres') for (let i = 0; i < 2; i++) { await p.goto(s.u + '/cadres?i=' + i); await pause(1800); }
if (scenario === 'ajouts') { await p.goto(s.u + '/ajouts'); await pause(5200); }
const allume = []; // moments où le mode est allumé de façon certaine (secondes)
if (scenario === 'reserve') for (let i = 0; i < 8; i++) { // page ouverte mode coupé, gardée en réserve par Chrome, puis rappelée mode allumé
  if (i) { if (!temoin) await n.clic('/page'); await p.goto(s.u + '/page?n=1&i=' + i); await pause(120); await p.goto(s.u + '/page?n=2&i=' + i); await p.evaluate(() => { document.body.innerHTML = 'page neutre'; }); await pause(120); if (!temoin) await n.clic('/page'); }
  await pause(120); const debut = Date.now() / 1000;
  await p.evaluate(() => { setTimeout(() => history.back(), 10); }); await pause(450);
  allume.push([debut, Date.now() / 1000]);
  if (!(await p.evaluate(() => location.search.startsWith('?n=1') && document.querySelectorAll('.s').length > 12))) console.log('page non revenue au tour', i);
}
if (scenario === 'retour') {
  await p.goto(s.u + '/page?n=1'); await pause(150); await p.goto(s.u + '/page?n=2'); await pause(150);
  for (let i = 0; i < 12; i++) { await p.evaluate((k) => { setTimeout(() => history.go(k), 10); }, i % 2 ? 1 : -1); await pause(260); }
}
await ecran.send('Page.stopScreencast'); await pause(200);

const compter = async ({ data }) => { const { data: px, info } = await sharp(Buffer.from(data, 'base64')).raw().toBuffer({ resolveWithObject: true }); let c = 0; for (let i = 0; i < px.length; i += info.channels) if (px[i] > 225 && px[i + 1] < 60 && px[i + 2] > 225) c++; return c; };
if (allume.length) for (let i = images.length - 1; i >= 0; i--) if (!allume.some(([d, f]) => images[i].t > d && images[i].t < f)) images.splice(i, 1);
const comptes = await Promise.all(images.map(compter));
const claires = comptes.map((c, i) => [i, c]).filter(([, c]) => c > 0);
console.log(`${scenario}${temoin ? ' (témoin, mode coupé)' : ''} : ${images.length} images, ${claires.length} avec une donnée en clair${claires.length && !temoin ? ' ' + JSON.stringify(claires.slice(0, 12)) : ''}`);
if (claires.length && !temoin) { const { writeFileSync } = await import('node:fs'); claires.slice(0, 3).forEach(([i]) => writeFileSync(`${process.env.VUES ?? '.'}/clair-${scenario}-${i}.png`, Buffer.from(images[i].data, 'base64'))); }
await n.fin(); s.s.close(); process.exit(0);
