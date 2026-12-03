// Crée state.json : session Playwright du compte de démonstration (DEMO_EMAIL / DEMO_PASSWORD, dans
// l'environnement — ne jamais les écrire dans un fichier ni les afficher). Refuse aussi le bandeau de cookies.
// Usage : node connexion.js [https://dev.jepatisse.com]
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'https://dev.jepatisse.com';
(async () => {
  const b = await chromium.launch({ args: ['--lang=fr-FR'], env: { ...process.env, LANG: 'fr_FR.UTF-8', LANGUAGE: 'fr_FR' } }); const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'fr-FR', timezoneId: 'Europe/Zurich' }); const p = await c.newPage();
  await p.goto(`${BASE}/connexion`, { waitUntil: 'networkidle' });
  await p.fill('input[type=email]', process.env.DEMO_EMAIL); await p.fill('input[type=password]', process.env.DEMO_PASSWORD);
  await p.click('button[type=submit]'); await p.waitForTimeout(5000);
  await p.goto(`${BASE}/reglages`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Refuser' }).click({ timeout: 1500 }).catch(() => {});
  console.log('connecté :', !/connexion/.test(p.url()), p.url());
  await c.storageState({ path: process.env.TUTO_STATE || 'state.json' }); await b.close();
})();
