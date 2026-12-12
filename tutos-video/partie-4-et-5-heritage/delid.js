const { chromium } = require('playwright');
const DEL = process.argv[2];
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, storageState: 'state.json' }); const p = await c.newPage();
  await p.goto('https://dev.jepatisse.com/carnet?scope=mine&q=copie', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Refuser' }).click({ timeout: 1500 }).catch(()=>{}); await p.waitForTimeout(800);
  const h = await p.evaluateHandle(id => { const a = document.querySelector(`a[href^="/recette/${id}"]`); let n = a; while (n && n.querySelectorAll('button[title="Supprimer"]').length !== 1) n = n.parentElement; return n ? n.querySelector('button[title="Supprimer"]') : null; }, DEL);
  const el = h.asElement(); if (!el) { console.log('ARRÊT : bouton introuvable'); await b.close(); return; }
  const titre = await p.evaluate(id => (document.querySelector(`a[href^="/recette/${id}"]`)?.innerText || '').trim(), DEL); console.log('suppression de', DEL, '→', JSON.stringify(titre));
  await el.click(); await p.waitForTimeout(800);
  await p.getByRole('button', { name: /^(Confirmer|Supprimer)$/ }).last().click(); await p.waitForTimeout(3500);
  await p.goto('https://dev.jepatisse.com/carnet?scope=mine&q=copie', { waitUntil: 'networkidle' });
  console.log('cartes restantes:', JSON.stringify(await p.$$eval('a[href^="/recette/"]', e => [...new Set(e.map(x => x.getAttribute('href').split('?')[0]))].filter(h => h.length > 20))));
  await b.close();
})();
