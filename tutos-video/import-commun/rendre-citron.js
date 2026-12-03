const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:900,height:560}});
await p.goto('file://'+__dirname+'/sources/citron.svg');await p.waitForTimeout(300);await p.screenshot({path:__dirname+'/sources/citron.jpg',type:'jpeg',quality:90});await b.close();})();
