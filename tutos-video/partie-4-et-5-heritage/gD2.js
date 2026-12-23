const { clip } = require('./rec'); const fs = require('fs');
(async () => {
  const url = fs.readFileSync('fournee-url.txt', 'utf8').trim();
  const d2 = await clip('D2', {
    url, prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => {
      await at(1.4); await p.evaluate(() => window.scrollBy({ top: 330, behavior: 'smooth' }));
      await at(4.2); await p.evaluate(() => window.scrollBy({ top: 650, behavior: 'smooth' }));
      await at(7.34);
    },
  });
  console.log('D2', JSON.stringify(d2));
})().catch(e => { console.error('ERREUR D2', e.message.split('\n')[0]); process.exit(1); });
