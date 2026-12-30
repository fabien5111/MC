const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, storageState: 'state.json' });
  const p = await c.newPage();
  await p.goto('https://dev.jepatisse.com/recette/8c2a2041-3e2d-4d8a-85de-30fdc4d3ff51', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  const btns = await p.$$eval('button, a[role=button], [role=button]', els => els.map(e => (e.innerText||e.getAttribute('aria-label')||e.title||'').trim().replace(/\n/g,' ')).filter(Boolean));
  console.log([...new Set(btns)].join(' | '));
  const t = await p.innerText('body');
  for (const k of ['Dupliquer','Lancer une fournée','Quantité','Coefficient','Moule']) console.log(k, t.includes(k));
  await p.screenshot({ path: 'fiche.png' });
  await b.close();
})();
