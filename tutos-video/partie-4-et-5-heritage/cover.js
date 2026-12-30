const { chromium } = require('playwright'); const fs = require('fs');
const F = '/home/user/MC/app/fonts'; const b64 = f => 'data:font/woff2;base64,' + fs.readFileSync(`${F}/${f}`).toString('base64');
const IMG = 'data:image/webp;base64,' + fs.readFileSync('/tmp/claude-0/-home-user-MC/c9a5c111-062b-5cbc-a912-4f201b3c44e0/images/10.webp').toString('base64');
const css = `
@font-face{font-family:PF;src:url(${b64('playfair-display-latin.woff2')});font-weight:400 900}
@font-face{font-family:WS;src:url(${b64('work-sans-latin.woff2')});font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{width:1920px;height:1080px;background:#f9dde0 url(${IMG}) center/cover no-repeat;color:#300a12;font-family:WS,sans-serif;position:relative;overflow:hidden}
.t{position:absolute;left:110px;top:64px;width:980px}
.kicker{font-size:26px;letter-spacing:.26em;text-transform:uppercase;color:#7b5056;margin-bottom:18px}
h1{font-family:PF;font-weight:600;font-size:76px;line-height:1.08}
.rule{width:130px;height:8px;background:#4a1e26;margin:26px 0 22px;border-radius:4px;opacity:.85}
h2{font-family:PF;font-weight:500;font-size:46px;line-height:1.2;color:#4a1e26}
.dans{font-size:22px;letter-spacing:.2em;text-transform:uppercase;color:#7b5056;margin:28px 0 8px}
ul{list-style:none;font-size:34px;line-height:1.5}
li:before{content:"";display:inline-block;width:16px;height:16px;border-radius:50%;background:#ffc6ce;border:3px solid #4a1e26;margin-right:24px;vertical-align:middle}
`;
const covers = {
  cover4: ['Partie 4 sur 8', 'Le calendrier des étapes', ['Le jour de préparation', "La préparation à l'avance"]],
  cover5: ['Partie 5 sur 8', "L'ajustement des quantités", ["La méthode de chaque étape", 'Le résultat avec un autre moule']],
};
(async () => {
  const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const [k, [kick, sub, items]] of Object.entries(covers)) {
    await p.setContent(`<style>${css}</style><div class="t"><div class="kicker">${kick}</div><h1>Création / modification d'une recette</h1><div class="rule"></div><h2>${sub}</h2><div class="dans">Dans cette partie</div><ul>${items.map(i => `<li>${i}</li>`).join('')}</ul></div>`);
    await p.waitForTimeout(700); await p.screenshot({ path: `cards/${k}.png` }); console.log('ok', k);
  }
  await br.close();
})();
