const { clip, glide, glideTo, sleep } = require('./rec');
const fs = require('fs');
const ID = '5ec561b4-61b8-449b-b09a-0bd8478d2e01';
(async () => {
  let fUrl = null;
  const d1 = await clip('D1', {
    url: `https://dev.jepatisse.com/recette/${ID}`,
    prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => {
      await at(0.3); await glideTo(p, p.getByRole('button', { name: /Lancer une fournée/ }).first(), 600);
      await p.getByRole('button', { name: /Lancer une fournée/ }).first().click();
      await at(1.4);
      const dia = p.locator('label', { hasText: /diamètre/i }).locator('xpath=following::input[1]');
      await glideTo(p, dia, 600); await dia.click(); await p.keyboard.type('28', { delay: 140 });
      await at(3.0);
      const hau = p.locator('label', { hasText: /hauteur/i }).locator('xpath=following::input[1]');
      await glideTo(p, hau, 500); await hau.click(); await p.keyboard.type('2', { delay: 140 });
      await at(4.2);
      const go = p.getByRole('button', { name: /LANCER LA FOURNÉE/i });
      await glideTo(p, go, 600); await go.click();
      await at(7.0);
      return { after: async pg => { await pg.getByRole('button', { name: 'Confirmer' }).click(); await pg.waitForURL(/\/fournee\//, { timeout: 30000 }); await pg.waitForTimeout(1500); fUrl = pg.url(); fs.writeFileSync('fournee-url.txt', fUrl); } };
    },
  });
  console.log('D1', JSON.stringify(d1), 'fournée:', fUrl);
  const d2 = await clip('D2', {
    url: fUrl,
    prep: async p => { await p.waitForTimeout(800); await p.screenshot({ path: 'D2-top.png' }); },
    act: async (p, { at }) => {
      await at(1.2); await p.mouse.wheel(0, 500);
      await at(3.0); await p.mouse.wheel(0, 500);
      await at(5.0); await p.mouse.wheel(0, 500);
      await at(7.34);
    },
  });
  console.log('D2', JSON.stringify(d2));
})().catch(e => { console.error('ERREUR D', e.message.split('\n')[0]); process.exit(1); });
