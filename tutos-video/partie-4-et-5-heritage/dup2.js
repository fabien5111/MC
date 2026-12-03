const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, storageState: 'state.json' });
  const p = await c.newPage();
  await p.goto('https://dev.jepatisse.com/recette/8c2a2041-3e2d-4d8a-85de-30fdc4d3ff51', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: /Dupliquer la recette/ }).first().click();
  await p.getByRole('button', { name: 'Confirmer' }).click();
  await p.waitForURL(/\/creer\?id=|\/recette\//, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(3000);
  console.log('url après duplication:', p.url());
  await p.waitForSelector('input[placeholder*="Saint-Honoré"], input', { timeout: 15000 }).catch(() => {});
  const titre = await p.$eval('input[placeholder="Le Saint-Honoré Traditionnel"]', e => e.value).catch(() => 'n/a');
  console.log('titre de la copie:', titre);
  await c.storageState({ path: 'state.json' });
  await b.close();
})();
