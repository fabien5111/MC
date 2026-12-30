const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, storageState: 'state.json' });
  const p = await c.newPage();
  await p.goto('https://dev.jepatisse.com/recette/087b7eb7-dc78-496f-ad20-052b89d8de18', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Refuser' }).click().catch(()=>{});
  await p.getByRole('button', { name: /Lancer une fournée/ }).first().click();
  await p.waitForTimeout(800);
  const nb = p.locator('input').filter({ has: p.locator('xpath=self::*') });
  const dia = p.locator('label:has-text("DIAMÈTRE") ~ * input, input').nth(0);
  // champs diamètre / hauteur repérés par leur ordre dans le panneau
  const champs = p.locator('label', { hasText: /diamètre/i }).locator('xpath=following::input[1]');
  await champs.first().fill('28');
  await p.locator('label', { hasText: /hauteur/i }).locator('xpath=following::input[1]').fill('2');
  await p.waitForTimeout(1500);
  await p.screenshot({ path: 'panel2.png' });
  await p.mouse.wheel(0, 1400);
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'panel3.png' });
  console.log((await p.innerText('body')).match(/[^\n]*(coefficient|Coefficient|×1[,.]\d+)[^\n]*/g)?.slice(0,6).join('\n') || 'aucune mention de coefficient');
  await b.close();
})();
