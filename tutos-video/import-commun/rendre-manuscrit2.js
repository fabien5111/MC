const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1240,height:1754}});
for(const n of [1,2]){await p.goto(`file://${__dirname}/sources/manuscrit2-${n}.html`);await p.waitForTimeout(600);await p.screenshot({path:`sources/manuscrit2-${n}.png`});}
await b.close();})();
