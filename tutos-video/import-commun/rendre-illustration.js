const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:675}});
await p.goto('file://'+__dirname+'/sources/tarte-illustration.svg');await p.waitForTimeout(400);await p.screenshot({path:__dirname+'/sources/tarte-illustration.jpg',type:'jpeg',quality:90});await b.close();})();
