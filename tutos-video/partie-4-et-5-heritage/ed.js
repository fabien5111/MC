const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, storageState: 'state.json' });
  const p = await c.newPage();
  await p.goto('https://dev.jepatisse.com/creer?id=8c2a2041-3e2d-4d8a-85de-30fdc4d3ff51', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  const labels = await p.$$eval('label, h2', els => els.map(e => e.innerText.trim().replace(/\n/g,' ')).filter(Boolean));
  console.log([...new Set(labels)].slice(0,60).join(' | '));
  const nb = await p.$$eval('[id^="etape-"], [id^="sec-etape"]', e => e.length);
  console.log('ancres étape:', nb);
  console.log(/Coefficient|coefficient/.test(await p.innerText('body')) ? 'mot coefficient présent' : 'pas de coefficient sur /creer');
  await p.screenshot({ path: 'ed-top.png' });
  await b.close();
})();
