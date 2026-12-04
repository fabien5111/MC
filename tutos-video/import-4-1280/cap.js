// Capture dans la vue de tournage (1280×720 rendue en 1920×1080) : node cap.js <url> <sortie.png> [scrollY] [clic:texte]
const { chromium } = require('playwright');
(async () => {
  const [url, out, y, clic] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--lang=fr-FR', '--force-device-scale-factor=1.5', '--window-size=1280,720'] });
  const c = await b.newContext({ viewport: null, locale: 'fr-FR', storageState: 'state.json' });
  const p = await c.newPage(); await p.goto(url, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Refuser' }).click({ timeout: 1500 }).catch(() => {});
  await p.waitForTimeout(1200);
  if (y) { await p.evaluate(v => window.scrollTo(0, +v), y); await p.waitForTimeout(600); }
  if (clic) { await p.getByText(new RegExp(clic)).first().click(); await p.waitForTimeout(700); }
  console.log(JSON.stringify(await p.evaluate(() => ({ iw: innerWidth, ih: innerHeight, dpr: devicePixelRatio, hauteurPage: document.documentElement.scrollHeight }))));
  await p.screenshot({ path: out });
  await b.close();
})();
