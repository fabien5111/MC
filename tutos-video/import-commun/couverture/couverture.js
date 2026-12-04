const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const R = '/home/user/MC/'; const b64 = f => 'data:font/woff2;base64,' + fs.readFileSync(R + 'app/fonts/' + f).toString('base64');
const FOND = 'data:image/webp;base64,' + fs.readFileSync(R + '.claude/skills/tuto-video/assets/fond-garde.webp').toString('base64');
const variantes = {
  'une-ligne': { lignes: ["Import d'une recette"], taille: 112, cx: 570, y: 262 },
  'deux-lignes': { lignes: ['Import', "d'une recette"], taille: 138, cx: 570, y: 190 },
};
(async () => {
  const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const [nom, v] of Object.entries(variantes)) {
    const html = `<style>
@font-face{font-family:PF;src:url(${b64('playfair-display-latin.woff2')});font-weight:400 900}
*{margin:0;box-sizing:border-box}body{width:1920px;height:1080px;position:relative;overflow:hidden;background:#f9dde0 url(${FOND}) center/cover no-repeat}
.t{position:absolute;left:${v.cx - 480}px;width:960px;top:${v.y}px;text-align:center;font-family:PF;font-weight:600;font-size:${v.taille}px;line-height:1.12;color:#300a12;white-space:nowrap}
.rule{position:absolute;left:${v.cx - 100}px;width:200px;height:8px;border-radius:4px;background:#4a1e26;opacity:.85}
</style><body><div class="t" id="t">${v.lignes.join('<br>')}</div><div class="rule" id="r"></div></body>`;
    await p.setContent(html); await p.waitForTimeout(500);
    const h = await p.$eval('#t', e => e.getBoundingClientRect().height); const bas = v.y + h;
    await p.$eval('#r', (e, y) => { e.style.top = y + 'px'; }, Math.round(bas + 38));
    const larg = await p.$eval('#t', e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; });
    console.log(nom, 'largeur texte', Math.round(larg), 'px, bas du bloc', Math.round(bas + 46), 'px (logo vers y ≈ 590)');
    await p.screenshot({ path: `${nom}.png` });
  }
  await br.close();
})();
