const { clip, glide, glideTo, sleep } = require('./rec');
(async () => {
  const rB = await clip('B', {
    url: 'https://dev.jepatisse.com/carnet?scope=mine&q=copie',
    prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => {
      const card = p.locator('a[href^="/recette/5ec561b4"]').last();
      await at(0.3); await glideTo(p, card, 800);
      await at(1.6); await card.click();
      await p.waitForLoadState('networkidle');
      await at(3.0);
      const note = p.getByText('3 jours au frais').first();
      await note.evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' })).catch(() => {});
      await at(4.4);
    },
  });
  console.log('B:', JSON.stringify(rB));
})().catch(e => { console.error('ERREUR B', e.message.split('\n')[0]); process.exit(1); });
