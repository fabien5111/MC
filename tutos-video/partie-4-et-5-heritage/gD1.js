const { clip, glide, glideTo, sleep } = require('./rec');
const ID = 'f988e9f7-0db4-46ed-8de5-943912dab7ec';
(async () => {
  const d1 = await clip('D1', {
    url: `https://dev.jepatisse.com/recette/${ID}`,
    prep: async p => {
      await p.getByRole('button', { name: /Lancer une fournée/ }).first().click();
      await p.getByText('Ajuster par moule').waitFor();
      await p.locator('label', { hasText: /diamètre/i }).first().evaluate(e => e.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(800);
    },
    act: async (p, { at }) => {
      const dia = p.locator('label', { hasText: /diamètre/i }).locator('xpath=following::input[1]');
      const hau = p.locator('label', { hasText: /hauteur/i }).locator('xpath=following::input[1]');
      await at(0.3); await glideTo(p, dia, 600); await dia.click(); await p.keyboard.type('28', { delay: 120 });
      await at(1.6); await glideTo(p, hau, 450); await hau.click(); await p.keyboard.type('2', { delay: 120 });
      await at(2.8);
      const go = p.getByRole('button', { name: /LANCER LA FOURNÉE/i });
      await glideTo(p, go, 600); await go.click();
      await at(7.0);
    },
  });
  console.log('D1', JSON.stringify(d1));
})().catch(e => { console.error('ERREUR D1', e.message.split('\n')[0]); process.exit(1); });
