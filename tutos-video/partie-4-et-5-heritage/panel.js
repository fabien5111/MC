const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, storageState: 'state.json' });
  const p = await c.newPage();
  await p.goto('https://dev.jepatisse.com/recette/087b7eb7-dc78-496f-ad20-052b89d8de18', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Refuser' }).click().catch(()=>{});
  await p.getByRole('button', { name: /Lancer une fournée/ }).first().click();
  await p.waitForTimeout(1500);
  await p.screenshot({ path: 'panel1.png' });
  const t = await p.$$eval('label, select, button, input', els => els.map(e => (e.tagName + ':' + (e.innerText||e.placeholder||e.getAttribute('aria-label')||e.name||'')).trim().replace(/\n/g,' ').slice(0,60)));
  console.log([...new Set(t)].filter(x=>!/^BUTTON:(Refuser|Accepter|search)/.test(x)).slice(0,70).join(' | '));
  await b.close();
})();
