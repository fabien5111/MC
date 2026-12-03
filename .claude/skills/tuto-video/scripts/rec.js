// Prise de vue d'un plan de tutoriel : curseur visible, déplacements calés sur l'horloge,
// éclair magenta de synchronisation (détecté ensuite dans la vidéo pour couper au bon instant).
// Variables : TUTO_STATE = fichier de session Playwright (défaut ./state.json, voir connexion.js).
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const CUR = `(() => { const d = document.createElement('div'); d.id='__cur'; d.style.cssText='position:fixed;z-index:2147483647;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(190,30,70,.35);border:2px solid rgb(120,10,40);pointer-events:none;left:-50px;top:-50px;transition:transform .08s'; const add=()=>document.documentElement.appendChild(d); (document.documentElement?add():addEventListener('DOMContentLoaded',add)); addEventListener('mousemove',e=>{d.style.left=e.clientX+'px';d.style.top=e.clientY+'px';},true); addEventListener('mousedown',()=>d.style.transform='scale(.7)',true); addEventListener('mouseup',()=>d.style.transform='scale(1)',true); })();`;
function flashTime(v) {
  const buf = execSync(`ffmpeg -loglevel error -i ${v} -vf fps=25,scale=8:4,format=rgb24 -f rawvideo -`, { maxBuffer: 1 << 28 });
  const fs_ = 8 * 4 * 3;
  for (let i = 0; i < buf.length / fs_; i++) { let r = 0, g = 0, b = 0; for (let j = 0; j < 32; j++) { r += buf[i*fs_+j*3]; g += buf[i*fs_+j*3+1]; b += buf[i*fs_+j*3+2]; } r/=32; g/=32; b/=32; if (r > 200 && g < 60 && b > 200) return i / 25; }
  return null;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pos = { x: 960, y: 540 };
async function glide(p, x, y, ms = 700) {
  const sx = pos.x, sy = pos.y, t0 = Date.now();
  for (;;) {
    const t = Math.min(1, (Date.now() - t0) / ms), e = t < .5 ? 2*t*t : 1 - Math.pow(-2*t+2,2)/2;
    await p.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e);
    if (t >= 1) break;
  }
  pos = { x, y };
}
async function glideTo(p, loc, ms = 700, dx = 0, dy = 0) { const b = await loc.boundingBox(); await glide(p, b.x + b.width/2 + dx, b.y + b.height/2 + dy, ms); }
async function clip(name, { url, prep, act, mobile }) {
  const browser = await chromium.launch({ args: ['--lang=fr-FR'], env: { ...process.env, LANG: 'fr_FR.UTF-8', LANGUAGE: 'fr_FR' } });
  const dir = `vid/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync('clips', { recursive: true });
  // mobile : téléphone 430 × 932 (tactile), filmé en 430 × 932 (pixels CSS, la vidéo n'est pas mise à l'échelle) puis posé au centre d'un fond 1920 × 1080 au montage de ce clip.
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Zurich', storageState: process.env.TUTO_STATE || 'state.json', recordVideo: { dir, size: { width: 430, height: 932 } } }
    : { viewport: { width: 1920, height: 1080 }, locale: 'fr-FR', timezoneId: 'Europe/Zurich', storageState: process.env.TUTO_STATE || 'state.json', recordVideo: { dir, size: { width: 1920, height: 1080 } } });
  await ctx.addInitScript(CUR);
  const t0 = Date.now(); const p = await ctx.newPage();
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Refuser' }).click({ timeout: 1500 }).catch(() => {});
  pos = mobile ? { x: 215, y: 466 } : { x: 960, y: 540 }; await p.mouse.move(pos.x, pos.y);
  if (prep) await prep(p);
  const ready = (Date.now() - t0) / 1000;
  await p.evaluate(() => { const f = document.createElement('div'); f.id='__flash'; f.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#ff00ff'; document.documentElement.appendChild(f); setTimeout(() => f.remove(), 120); });
  await sleep(140);
  const ts = Date.now();
  const t = () => (Date.now() - ts) / 1000;
  const at = async s => { const w = s - t(); if (w > 0) await sleep(w * 1000); };
  const info = await act(p, { at, t });
  const dur = (Date.now() - ts) / 1000;
  const vpath = await p.video().path().catch(() => null);
  if (info && info.after) await info.after(p);
  await ctx.close(); await browser.close();
  const v = await (async () => fs.readdirSync(dir).map(f => `${dir}/${f}`)[0])();
  const ft = flashTime(v); const ss = ft !== null ? ft + 0.14 : ready; console.log(name, 'éclair à', ft, 's (repli', ready.toFixed(2), ')');
  // mobile : le téléphone (hauteur 1000) est centré sur le fond crème du montage, cerclé d'un filet bordeaux.
  const vf = mobile ? '-vf "scale=-2:1000,drawbox=0:0:iw:ih:color=0x3d0a14:t=6,pad=1920:1080:(ow-iw)/2:40:color=0xfff8f7,setsar=1"' : '';
  execSync(`ffmpeg -y -loglevel error -i ${v} -ss ${ss.toFixed(2)} -t ${dur.toFixed(2)} -r 25 ${vf} -c:v libx264 -pix_fmt yuv420p -an clips/${name}.mp4`);
  return { ready, dur };
}
module.exports = { clip, glide, glideTo, sleep };
