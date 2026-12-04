// Couverture YouTube verticale (1080 × 1920), même mise en page que la série : kicker, titre, filet, sous-titre, « Dans cette partie ».
// Usage : NODE_PATH=$(npm root -g) node couverture.js   (fond : couverture/fond-vertical.png = fond du visuel sans le texte du haut)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const POL = path.resolve(__dirname, '../../app/fonts'); const b64 = f => 'data:font/woff2;base64,' + fs.readFileSync(path.join(POL, f)).toString('base64');
const fond = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, 'couverture/fond-vertical.png')).toString('base64');
const C = { kicker: 'Prise en main', titre: "Installer l'application", sous: "Sur l'écran d'accueil de votre téléphone", points: ['Android, avec Chrome', 'Samsung Internet', 'iPhone, avec Safari'] };
const html = `<style>
@font-face{font-family:PF;src:url(${b64('playfair-display-latin.woff2')});font-weight:400 900}
@font-face{font-family:WS;src:url(${b64('work-sans-latin.woff2')});font-weight:100 900}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;background:url(${fond}) no-repeat;color:#300a12;font-family:WS,sans-serif;text-align:center;position:relative}
.k{position:absolute;top:148px;left:0;right:0;font-size:25px;letter-spacing:.3em;text-transform:uppercase;color:#7b5056}
h1{position:absolute;top:196px;left:0;right:0;font-family:PF;font-weight:600;font-size:76px;line-height:1.1}
.r{position:absolute;top:316px;left:50%;margin-left:-62px;width:124px;height:8px;border-radius:4px;background:#4a1e26;opacity:.9}
h2{position:absolute;top:346px;left:0;right:0;font-family:PF;font-weight:500;font-size:44px;color:#4a1e26}
.d{position:absolute;top:428px;left:0;right:0;font-size:21px;letter-spacing:.22em;text-transform:uppercase;color:#7b5056}
ul{position:absolute;top:464px;left:0;right:0;list-style:none;font-size:33px;line-height:51px}
ul div{display:inline-block;text-align:left}
li:before{content:"";display:inline-block;width:15px;height:15px;border-radius:50%;background:#ffc6ce;border:3px solid #4a1e26;margin-right:24px;vertical-align:middle}
</style><body><div class="k">${C.kicker}</div><h1>${C.titre}</h1><div class="r"></div><h2>${C.sous}</h2><div class="d">Dans cette partie</div>
<ul><div>${C.points.map(p => `<li>${p}</li>`).join('')}</div></ul></body>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html); await p.waitForTimeout(600); await p.screenshot({ path: path.join(__dirname, 'couverture/couverture-youtube.png') }); await b.close(); })();
