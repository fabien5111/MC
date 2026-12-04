// Page de garde de la playlist « Les fournées » (1920×1080), titre seul, centré au-dessus du logo du visuel.
// Usage : node playlist.js <sortie.png>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const POL = path.resolve(__dirname, '../../app/fonts');
const b64 = f => 'data:font/woff2;base64,' + fs.readFileSync(path.join(POL, f)).toString('base64');
const FOND = 'data:image/webp;base64,' + fs.readFileSync(path.resolve(__dirname, '../assets/fond-garde.webp')).toString('base64');
const css = `@font-face{font-family:PF;src:url(${b64('playfair-display-latin.woff2')});font-weight:400 900}
*{margin:0;box-sizing:border-box}body{width:1920px;height:1080px;position:relative;overflow:hidden;color:#300a12;background:#f9dde0 url(${FOND}) center/cover no-repeat}
.t{position:absolute;left:0;width:1140px;top:230px;text-align:center}
h1{font-family:PF;font-weight:600;font-size:140px;line-height:1.1}
.rule{width:200px;height:10px;background:#4a1e26;margin:34px auto 0;border-radius:5px;opacity:.85}`;
(async () => { const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.setContent(`<style>${css}</style><body><div class="t"><h1>Les fournées</h1><div class="rule"></div></div></body>`); await p.waitForTimeout(700);
  await p.screenshot({ path: process.argv[2] }); await br.close(); })();
