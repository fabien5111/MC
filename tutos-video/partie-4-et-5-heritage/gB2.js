const { clip, glide, glideTo, sleep } = require('./rec');
const ID = 'f988e9f7-0db4-46ed-8de5-943912dab7ec';
(async () => {
  const b1 = await clip('B1', {
    url: 'https://dev.jepatisse.com/carnet?scope=mine&q=copie',
    prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => {
      const card = p.locator(`a[href^="/recette/${ID}"]`).last();
      await at(0.2); await glideTo(p, card, 700, 0, -60);
      const pic = p.locator('article, div').filter({ has: card }).locator('text=45 min').first();
      await at(2.4);
    },
  });
  console.log('B1', JSON.stringify(b1));
  const b2 = await clip('B2', {
    url: `https://dev.jepatisse.com/recette/${ID}`,
    prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => {
      await at(0.2);
      const note = p.getByText('3 jours au frais').first();
      await note.evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      await at(2.0);
      await p.screenshot({ path: 'B2-fin.png' });
    },
  });
  console.log('B2', JSON.stringify(b2));
})().catch(e => { console.error('ERREUR B', e.message.split('\n')[0]); process.exit(1); });
