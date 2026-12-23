const { chromium } = require('playwright');
const fs = require('fs'); const F = '/home/user/MC/app/fonts'; const b64 = f => 'data:font/woff2;base64,' + fs.readFileSync(`${F}/${f}`).toString('base64');
const css = `
@font-face{font-family:PF;src:url(${b64('playfair-display-latin.woff2')});font-weight:400 900}
@font-face{font-family:WS;src:url(${b64('work-sans-latin.woff2')});font-weight:100 900}
@font-face{font-family:PA;src:url(${b64('parisienne-latin.woff2')})}
*{box-sizing:border-box;margin:0}
body{width:1920px;height:1080px;background:#fff8f7;color:#300a12;font-family:WS,sans-serif;position:relative;overflow:hidden}
.logo{position:absolute;top:56px;left:80px;font-family:PA;font-size:64px;color:#4a1e26}
.band{position:absolute;left:0;right:0;top:0;height:14px;background:#ffc6ce}
.main{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 160px}
.num{font-family:PF;font-size:150px;color:#ffc6ce;line-height:1.25;margin-bottom:34px;-webkit-text-stroke:3px #4a1e26}
.kicker{font-size:32px;letter-spacing:.28em;text-transform:uppercase;color:#7b5056;margin-bottom:30px}
h1{font-family:PF;font-weight:600;font-size:112px;line-height:1.1;max-width:1500px}
.rule{width:140px;height:8px;background:#ffc6ce;margin:46px auto 0;border-radius:4px}
ul{list-style:none;margin-top:60px;font-size:50px;line-height:1.7;text-align:left}
li:before{content:"";display:inline-block;width:18px;height:18px;border-radius:50%;background:#ffc6ce;border:3px solid #4a1e26;margin-right:28px;vertical-align:middle}
`;
const pages = {
  intro: `<div class="band"></div><div class="logo">Je pâtisse !</div><div class="main"><div class="kicker">Tutoriel</div><h1>Planifier sa recette</h1><div class="rule"></div><ul><li>Le jour de préparation</li><li>La préparation à l'avance</li><li>Les méthodes d'ajustement</li></ul></div>`,
  card1: ['1', 'Le jour de préparation'], card2: ['2', "Préparer à l'avance"], card3: ['1', "Les méthodes d'ajustement"], card4: ['2', 'Le résultat sur une fournée'],
};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const [k, v] of Object.entries(pages)) {
    const body = typeof v === 'string' ? v : `<div class="band"></div><div class="logo">Je pâtisse !</div><div class="main"><div class="num">${v[0]}</div><div class="kicker">Création / modification d'une recette</div><h1>${v[1]}</h1><div class="rule"></div></div>`;
    await p.setContent(`<style>${css}</style>${body}`); await p.waitForTimeout(600);
    await p.screenshot({ path: `cards/${k}.png` }); console.log('carte', k);
  }
  await b.close();
})();
