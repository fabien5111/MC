const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();
await p.goto(`file://${__dirname}/sources/livre-illustre.html`);await p.waitForTimeout(800);
await p.pdf({path:`${__dirname}/sources/tarte-citron-meringuee-illustre.pdf`,width:'1240px',height:'1754px',printBackground:true});await b.close();})();
