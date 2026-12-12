const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, storageState: 'state.json' });
  const p = await c.newPage();
  await p.goto('https://dev.jepatisse.com/carnet?scope=mine&q=copie', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Refuser' }).click({ timeout: 1500 }).catch(()=>{});
  const nb = await p.locator('button[title="Supprimer"]').count();
  const titres = await p.$$eval('a[href^="/recette/"]', els => [...new Set(els.map(e => (e.innerText||'').trim()).filter(x => x.length > 5))]);
  console.log('boutons Supprimer:', nb, '| titres:', JSON.stringify(titres));
  if (nb !== 1 || titres.length !== 1 || !/ - copie$/.test(titres[0])) { console.log('ARRÊT : pas exactement une copie'); await b.close(); return; }
  await p.locator('button[title="Supprimer"]').click();
  await p.waitForTimeout(800);
  const dlg = await p.$$eval('button', els => els.map(e => e.innerText.trim()).filter(t => /Confirmer|Supprimer|Annuler/.test(t)));
  console.log('boutons de dialogue:', dlg.join(' | '));
  await p.getByRole('button', { name: /^(Confirmer|Supprimer)$/ }).last().click();
  await p.waitForTimeout(3000);
  await p.goto('https://dev.jepatisse.com/carnet?scope=mine&q=copie', { waitUntil: 'networkidle' });
  console.log('restant:', await p.locator('button[title="Supprimer"]').count());
  await b.close();
})();
