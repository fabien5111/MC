// Tournage de « Les fournées », partie 7 : mode Pâtisser sur téléphone (430 × 932, cadre téléphone), fournée n° 232 (macarons).
// Usage : node chap.js <plan> | all | reset. QG coche l'étape 1, QH la décoche (QF décoche ses cases dans `after`).
const { clip, glide, glideTo } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const { chromium } = require('playwright');
const fs = require('fs'); const PL = require('./plan.json');
const URL = 'https://dev.jepatisse.com/fournee/232?mode=patisser';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, { mobile: true, ...o }); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const repos = async p => { await p.waitForTimeout(600); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(800); };
const defiler = (p, dy, ms) => p.evaluate(([dy, ms]) => new Promise(r => { const s = scrollY, t0 = performance.now(); const f = () => { const t = Math.min(1, (performance.now() - t0) / ms); scrollTo(0, s + dy * t); t < 1 ? requestAnimationFrame(f) : r(); }; f(); }), [dy, ms]);
const vers = (p, loc, haut = 120) => loc.evaluate((e, h) => scrollTo(0, scrollY + e.getBoundingClientRect().top - h), haut).then(() => p.waitForTimeout(500));
const segment = (p, n) => p.getByRole('button', { name: new RegExp('^Étape ' + n + ' :') });
const titreCase = p => p.locator('input[type=checkbox][aria-label^="Marquer « Coques"]').first();
const ing = (p, n) => p.locator('label', { hasText: n }).first();
const geste = (p, t) => p.getByText(new RegExp('^' + t)).first();
const suivante = p => p.locator('button', { hasText: 'Suivante' }).first(), precedente = p => p.locator('button', { hasText: 'Précédente' }).first();
async function glisse(p, x0, x1, y, ms) { const cdp = p.__cdp || (p.__cdp = await p.context().newCDPSession(p)); const t = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await glide(p, x0, y, 250); await t('touchStart', x0); const t0 = Date.now(); for (;;) { const k = Math.min(1, (Date.now() - t0) / ms); const x = x0 + (x1 - x0) * k; await t('touchMove', x); await p.mouse.move(x, y); if (k >= 1) break; } await t('touchEnd'); }
async function reset() {
  const b = await chromium.launch({ args: ['--lang=fr-FR'] }); const c = await b.newContext({ storageState: 'state.json', locale: 'fr-FR', viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true }); const p = await c.newPage();
  await p.goto(URL, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  for (let i = 0; i < 2; i++) { if (await titreCase(p).isChecked()) { await titreCase(p).click(); await repos(p); } }
  const n = await p.locator('input[type=checkbox]:checked').count(); console.log('cases cochées :', n); await b.close();
}
(async () => {
  if (which === 'reset') return reset();
  await run('QA', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('QA', 'q03');
      await at(L + 0.8); await glideTo(p, p.getByText("Pour l'anniversaire de Chloé"), 600);
      await at(L + 2.8); await glideTo(p, p.getByText('Goûter du dimanche'), 600);
      await at(L + 4.4); await vers(p, segment(p, 1), 300); await at(L + 5.2); await glideTo(p, segment(p, 1), 600);
      await at(L + 6.8); await glideTo(p, segment(p, 2), 500);
      await at(LEN('QA')); } });
  await run('QB', { url: URL, prep: async p => { await p.waitForTimeout(500); await vers(p, segment(p, 1), 300); },
    act: async (p, { at }) => { const L = D('QB', 'q04');
      await at(L + 0.4); await glideTo(p, segment(p, 2), 500); await segment(p, 2).click(); await p.waitForTimeout(120); await segment(p, 1).evaluate(e => scrollTo(0, scrollY + e.getBoundingClientRect().top - 300)); await p.waitForTimeout(300);
      await at(L + 1.9); await glideTo(p, segment(p, 1), 400); await segment(p, 1).click(); await p.waitForTimeout(120); await segment(p, 1).evaluate(e => scrollTo(0, scrollY + e.getBoundingClientRect().top - 300)); await p.waitForTimeout(300);
      const tab = p.locator('.recipe-toc-tab').first(); await at(L + 3.0); await glideTo(p, tab, 500); await tab.click(); await p.waitForTimeout(700);
      await at(LEN('QB')); } });
  await run('QC', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('QC', 'q05'); await at(L + 0.3); await defiler(p, 760, 5000); await at(LEN('QC')); } });
  await run('QD', { url: URL, prep: async p => { await vers(p, p.locator('h3', { hasText: 'Ingrédients' }).first(), 100); },
    act: async (p, { at }) => { const L = D('QD', 'q06'); await at(L + 0.3); await defiler(p, 900, 4600); await at(LEN('QD')); } });
  await run('QE', { url: URL, prep: async p => { await vers(p, geste(p, 'Monter les blancs'), 240); },
    act: async (p, { at }) => { const L = D('QE', 'q07'), M = D('QE', 'q08');
      await at(L + 1.6); await glideTo(p, p.getByText(/^Sucre semoule — 47 g/).first(), 600);
      await at(L + 3.8); await glideTo(p, p.getByText(/^Blancs d.œufs — 141 g/).first(), 600);
      await at(M + 0.8); await glide(p, 215, 574, 800);
      await at(M + 4.4); await defiler(p, 160, 1500);
      await at(LEN('QE')); } });
  await run('QF', { url: URL, prep: async p => { await vers(p, p.locator('h3', { hasText: 'Ingrédients' }).first(), 130); },
    act: async (p, { at }) => { const L = D('QF', 'q10');
      await at(L + 0.4); await glideTo(p, ing(p, 'Sucre glace'), 500); await ing(p, 'Sucre glace').click(); await p.waitForTimeout(700);
      await at(L + 1.6); await glideTo(p, ing(p, 'Sucre semoule'), 500); await ing(p, 'Sucre semoule').click(); await p.waitForTimeout(700);
      const g = geste(p, 'Tamiser ensemble'); await at(L + 2.8); await glideTo(p, g, 500); await g.click(); await p.waitForTimeout(700);
      await at(LEN('QF')); return { after: async p2 => { for (const n of ['Sucre glace', 'Sucre semoule']) { await ing(p2, n).click(); await repos(p2); } await geste(p2, 'Tamiser ensemble').click(); await repos(p2); } }; } });
  await run('QG', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('QG', 'q11');
      await at(L + 1.0); await vers(p, titreCase(p), 260); await glideTo(p, titreCase(p), 600); await titreCase(p).click(); await repos(p); await vers(p, titreCase(p), 330);
      await at(L + 4.6); await glideTo(p, segment(p, 1), 600);
      await at(LEN('QG')); } });
  await run('QH', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('QH', 'q12');
      await at(L + 0.3); await glideTo(p, segment(p, 1), 500); await segment(p, 1).click(); await repos(p);
      await at(L + 2.0); await vers(p, titreCase(p), 260); await glideTo(p, titreCase(p), 500); await titreCase(p).click(); await repos(p);
      await at(LEN('QH')); } });
  await run('QI', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('QI', 'q14');
      await at(L + 0.6); await glideTo(p, precedente(p), 500);
      await at(L + 1.8); await glideTo(p, suivante(p), 500);
      await at(L + 3.4); await suivante(p).click(); await repos(p); await glideTo(p, precedente(p), 500);
      await at(LEN('QI')); } });
  await run('QJ', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('QJ', 'q15');
      await at(L + 0.6); await glisse(p, 330, 90, 525, 800); await repos(p);
      await at(L + 2.8); await glisse(p, 90, 330, 525, 800); await repos(p);
      await at(LEN('QJ')); } });
  await run('QK', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { await at(0.8); await defiler(p, 260, 2200); await at(LEN('QK')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n').slice(0, 7).join(' | ')); process.exit(1); });
