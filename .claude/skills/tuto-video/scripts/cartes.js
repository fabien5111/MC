// Génère les pages de garde et les écrans de chapitre (PNG 1920×1080) avec les polices du site.
// Usage : node cartes.js <cartes.json> <dossier_sortie>
// cartes.json = { "fond": "visuel.webp", "kicker_chapitre": "Création / modification d'une recette",
//   "cartes": [ { "nom":"garde4", "type":"garde", "kicker":"Partie 4 sur 8", "titre":"Création / modification d'une recette",
//                 "sous_titre":"Le calendrier des étapes", "points":["Le jour de préparation","…"] },
//               { "nom":"chap1", "type":"chapitre", "numero":"1", "titre":"Le jour de préparation" } ] }
// Page de garde : le TEXTE reste dans la zone libre, AU-DESSUS du logo du visuel (vérifier à l'œil à chaque nouveau visuel).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); const out = process.argv[3] || '.';
const POLICES = path.resolve(__dirname, '../../../../app/fonts');
const b64 = f => 'data:font/woff2;base64,' + fs.readFileSync(path.join(POLICES, f)).toString('base64');
const FOND = spec.fond ? 'data:image/' + path.extname(spec.fond).slice(1) + ';base64,' + fs.readFileSync(spec.fond).toString('base64') : '';
const V = spec.format === '9x16'; const [CW, CH] = V ? [1080, 1920] : [1920, 1080];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const css = `
@font-face{font-family:PF;src:url(${b64('playfair-display-latin.woff2')});font-weight:400 900}
@font-face{font-family:WS;src:url(${b64('work-sans-latin.woff2')});font-weight:100 900}
@font-face{font-family:PA;src:url(${b64('parisienne-latin.woff2')})}
*{box-sizing:border-box;margin:0}
body{width:${CW}px;height:${CH}px;color:#300a12;font-family:WS,sans-serif;position:relative;overflow:hidden}
.garde{background:#f9dde0 url(${FOND}) center/cover no-repeat}.chap{background:#fff8f7}
.t{position:absolute;left:110px;top:64px;width:980px}
.kicker{font-size:26px;letter-spacing:.26em;text-transform:uppercase;color:#7b5056;margin-bottom:18px}
h1{font-family:PF;font-weight:600;font-size:76px;line-height:1.08}
.rule{width:130px;height:8px;background:#4a1e26;margin:26px 0 22px;border-radius:4px;opacity:.85}
h2{font-family:PF;font-weight:500;font-size:46px;line-height:1.2;color:#4a1e26}
.dans{font-size:22px;letter-spacing:.2em;text-transform:uppercase;color:#7b5056;margin:28px 0 8px}
ul{list-style:none;font-size:34px;line-height:1.5}
li:before{content:"";display:inline-block;width:16px;height:16px;border-radius:50%;background:#ffc6ce;border:3px solid #4a1e26;margin-right:24px;vertical-align:middle}
.band{position:absolute;left:0;right:0;top:0;height:14px;background:#ffc6ce}.logo{position:absolute;top:56px;left:80px;font-family:PA;font-size:64px;color:#4a1e26}
.main{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 160px}
.num{font-family:PF;font-size:150px;color:#ffc6ce;line-height:1.25;margin-bottom:34px;-webkit-text-stroke:3px #4a1e26}
.main .kicker{font-size:32px;margin-bottom:30px}.main h1{font-size:112px;max-width:1500px}.main .rule{width:140px;margin:46px auto 0;opacity:1;background:#ffc6ce}
`+(V?`
.garde{background-size:auto 1920px;background-position:19% 100%}.t{left:0;top:150px;width:1080px;text-align:center}.t ul{display:inline-block;text-align:left}.rule{margin-left:auto;margin-right:auto}h1{font-size:68px}h2{font-size:42px}ul{font-size:34px}.kicker{font-size:24px}.main{padding:0 90px}.main h1{font-size:92px;max-width:900px}.num{font-size:170px}.logo{left:60px}
`:'');
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: CW, height: CH } });
  for (const c of spec.cartes) {
    const html = c.type === 'garde'
      ? `<body class="garde"><div class="t"><div class="kicker">${esc(c.kicker)}</div><h1>${esc(c.titre)}</h1><div class="rule"></div><h2>${esc(c.sous_titre || '')}</h2><div class="dans">Dans cette partie</div><ul>${(c.points || []).map(i => `<li>${esc(i)}</li>`).join('')}</ul></div></body>`
      : `<body class="chap"><div class="band"></div><div class="logo">Je pâtisse !</div><div class="main"><div class="num">${esc(c.numero)}</div><div class="kicker">${esc(spec.kicker_chapitre || '')}</div><h1>${esc(c.titre)}</h1><div class="rule"></div></div></body>`;
    await p.setContent(`<style>${css}</style>${html}`); await p.waitForTimeout(700);
    await p.screenshot({ path: path.join(out, `${c.nom}.png`) }); console.log('carte', c.nom);
  }
  await br.close();
})();
