const { clip, glide, glideTo, sleep } = require('./rec');
const ID = 'f988e9f7-0db4-46ed-8de5-943912dab7ec';
const D = [3.76, 4.18, 3.00, 4.02]; const G = 0.5;
const S = []; let c = 0; for (const d of D) { S.push(c); c += d + G; }
const ENDC = c - G + 0.4;
const smooth = (p, loc) => loc.evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' }));
(async () => {
  const rC = await clip('C', {
    url: `https://dev.jepatisse.com/creer?id=${ID}`,
    prep: async p => {
      await p.getByText('Tout déplier').click(); await p.waitForTimeout(1800);
      const sels = p.locator('select').filter({ hasText: /Pas d'ajustement pour cette/ });
      await sels.nth(0).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(700);
    },
    act: async (p, { at }) => {
      const sels = p.locator('select').filter({ hasText: /Pas d'ajustement pour cette/ });
      // L05 : les trois sélecteurs d'ajustement, du premier au dernier
      await at(0.3); await glideTo(p, sels.nth(0), 600);
      // L06 : étape 2 (volume)
      await at(S[1] + 0.1); await smooth(p, sels.nth(1)); await sleep(900); await glideTo(p, sels.nth(1), 700);
      // L07 : étape 1 (surface)
      await at(S[2] + 0.1); await smooth(p, sels.nth(0)); await sleep(900); await glideTo(p, sels.nth(0), 600);
      // L08 : étape 3 -> pas d'ajustement (non enregistré)
      await at(S[3] + 0.1); await smooth(p, sels.nth(2)); await sleep(1000); await glideTo(p, sels.nth(2), 500);
      await sels.nth(2).selectOption('aucun').catch(async () => { await sels.nth(2).selectOption({ index: 2 }); });
      await at(ENDC);
    },
  });
  console.log('C:', JSON.stringify(rC), 'attendu', ENDC.toFixed(2));
})().catch(e => { console.error('ERREUR C', e.message.split('\n')[0]); process.exit(1); });
