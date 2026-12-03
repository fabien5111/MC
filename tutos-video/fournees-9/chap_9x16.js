// Tournage de « Les fournées », partie 9 : clôturer et donner son avis (vue téléphone), fournée n° 232 (macarons).
// Enchaînement d'états : ./reset.sh (en cours) → RA RB RC RD RE RF(termine) RH(reprend) RJ(termine) RK RL RM RN. Chaque plan ne s'enchaîne qu'à celui qui précède.
const { clip, glide, glideTo } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const PL = require('./plan.json');
const URL = 'https://dev.jepatisse.com/fournee/232?mode=preparer';
const DEMO = process.env.DEMO_PHOTO;
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, { mobile: true, ...o }); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const repos = async p => { await p.waitForTimeout(600); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(800); };
const defileEcran = (p, y) => p.evaluate(y => { const e = [...document.querySelectorAll('*')].filter(x => getComputedStyle(x).overflowY == 'auto' && x.scrollHeight > x.clientHeight + 50).pop(); if (e) e.scrollTo({ top: y, behavior: 'smooth' }); }, y).then(() => p.waitForTimeout(900));
const ouvrir = async p => { await p.locator('button', { hasText: 'Clôturer' }).first().click(); await p.waitForTimeout(1200); };
const bouton = (p, t) => p.getByRole('button', { name: t, exact: true });
(async () => {
  await run('RA', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('RA', 'q03'); const b = p.locator('button', { hasText: 'Clôturer' }).first();
      await at(L + 1.2); await glideTo(p, p.getByText('Fournée prête à être clôturée'), 700);
      await at(L + 6.5); await glideTo(p, b, 600); await b.click(); await p.waitForTimeout(1000);
      await at(LEN('RA')); } });
  await run('RB', { url: URL, prep: ouvrir,
    act: async (p, { at }) => { const L = D('RB', 'q04'); const t = p.locator('textarea').first();
      await at(L + 1.0); await glideTo(p, t, 600); await t.click(); await t.pressSequentially('Baisser le four de 10 °C la prochaine fois.', { delay: 70 });
      await at(LEN('RB')); } });
  await run('RC', { url: URL, prep: async p => { await ouvrir(p); await defileEcran(p, 260); },
    act: async (p, { at }) => { const L = D('RC', 'q05'); await at(L + 1.0); await glide(p, 215, 271, 700); await at(L + 3.4); await defileEcran(p, 330); await at(LEN('RC')); } });
  await run('RD', { url: URL, prep: async p => { await ouvrir(p); await defileEcran(p, 260); },
    act: async (p, { at }) => { const L = D('RD', 'q06'); const pin = p.getByRole('button', { name: /Rappelée aux prochaines/ }).first();
      await at(L + 1.0); await glideTo(p, pin, 700); await at(L + 3.6); await glide(p, 215, 312, 600); await at(LEN('RD')); } });
  await run('RE', { url: URL, prep: async p => { await ouvrir(p); await defileEcran(p, 700); },
    act: async (p, { at }) => { const L = D('RE', 'q07'); const t = p.locator('[aria-label="Ajouter des photos"]').first();
      await at(L + 1.0); await glideTo(p, t, 600); await t.click(); await p.waitForTimeout(500);
      const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('button', { name: /Choisir dans la galerie/ }).click()]);
      await fc.setFiles(DEMO); await repos(p); await p.waitForTimeout(2500);
      await at(LEN('RE')); } });
  await run('RF', { url: URL, prep: async p => { await ouvrir(p); await defileEcran(p, 2000); },
    act: async (p, { at }) => { const A = D('RF', 'q09'), B = D('RF', 'q10'); const c = p.getByText(/Fournée validée/).first();
      await at(A + 1.0); await glideTo(p, c, 600); await c.click(); await p.waitForTimeout(800);
      await at(A + 5.0); await defileEcran(p, 2400);
      await at(B + 0.5); const t = bouton(p, 'Terminer la fournée'); await glideTo(p, t, 600); await t.click(); await repos(p); await p.waitForTimeout(2500);
      await at(LEN('RF')); } });
  await run('RH', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('RH', 'q11'); const r = p.getByRole('button', { name: /Reprendre cette fournée/ });
      await at(L + 1.0); await glideTo(p, p.getByText(/Cette fournée est terminée/), 600);
      await at(L + 3.6); await glideTo(p, r, 600); await r.click(); await p.waitForTimeout(800);
      await at(L + 5.6); const ok = bouton(p, 'Confirmer'); await glideTo(p, ok, 500); await ok.click(); await repos(p);
      await at(LEN('RH')); } });
  await run('RJ', { url: URL, prep: async p => { await ouvrir(p); await defileEcran(p, 2400); },
    act: async (p, { at }) => { const L = D('RJ', 'q13'); const t = bouton(p, 'Terminer et donner mon avis');
      await at(L + 1.5); await glideTo(p, t, 600); await t.click(); await repos(p); await p.waitForTimeout(2500);
      await at(LEN('RJ')); } });
  await run('RK', { url: URL, prep: async p => { await p.evaluate(() => document.querySelector('#sec-avis')?.scrollIntoView()); await p.waitForTimeout(800); },
    act: async (p, { at }) => { const L = D('RK', 'q14'); const etoiles = p.locator('#sec-avis button').filter({ hasText: 'star' });
      await at(L + 0.6); const e2 = etoiles.nth(1); await glideTo(p, e2, 500); await e2.click(); await p.waitForTimeout(500);
      const t = p.locator('#sec-avis textarea').first(); await at(L + 2.0); await glideTo(p, t, 500); await t.click(); await t.pressSequentially('Un peu trop sucrées à mon goût.', { delay: 60 });
      await at(L + 5.0); await glide(p, 215, 508, 800);
      await at(LEN('RK')); } });
  await run('RL', { url: URL, prep: async p => { await p.evaluate(() => document.querySelector('#sec-avis')?.scrollIntoView()); await p.waitForTimeout(800); },
    act: async (p, { at }) => { const L = D('RL', 'q15'); await at(L + 0.8); await glide(p, 215, 459, 800); await at(L + 2.8); await glide(p, 215, 558, 800); await at(LEN('RL')); } });
  await run('RM', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('RM', 'q16'); await at(L + 1.0); await glideTo(p, p.getByText('Terminée', { exact: true }).first(), 600); await at(L + 3.4); await glide(p, 215, 459, 800); await at(LEN('RM')); } });
  await run('RN', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { await at(1.0); await glide(p, 215, 271, 800); await at(LEN('RN')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n').slice(0, 7).join(' | ')); process.exit(1); });
