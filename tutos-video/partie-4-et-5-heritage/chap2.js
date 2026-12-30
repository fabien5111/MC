const { clip, glide, glideTo, sleep } = require('./rec'); const fs = require('fs');
const nd = require('./seg/ndurations.json'); const L = 0.3, TAIL_RES = 2.0;
const ID = fs.readFileSync('copie-id.txt', 'utf8').trim(); const LEN = L + nd[1] + TAIL_RES;
(async () => {
  const r = await clip('C2c', {
    url: `https://dev.jepatisse.com/recette/${ID}`,
    prep: async p => { await p.waitForTimeout(600); },
    act: async (p, { at }) => {
      await at(L + 0.4);
      await p.evaluate(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => /Planning de préparation/i.test(e.textContent)); window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - 150, behavior: 'smooth' }); });
      await at(L + 3.6); await glide(p, 800, 560, 900);
      await at(L + 5.6); await glide(p, 1000, 560, 900);
      await at(L + 7.6);
      await p.evaluate(() => { const n = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && /^\s*À l'avance\s*:?\s*$/.test(e.textContent)); if (n) window.scrollTo({ top: n.getBoundingClientRect().top + window.scrollY - 350, behavior: 'smooth' }); });
      await at(LEN);
    },
  });
  console.log('C2c prévu', LEN.toFixed(2), 'filmé', r.dur.toFixed(2));
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
