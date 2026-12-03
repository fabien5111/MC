// Tournage de « Les fournées », partie 5 : organiser sa fournée (tarte au chocolat, fournée de fournee-id.txt).
// Usage : ./reset.sh puis node chap.js <plan> | all. Les plans s'enchaînent : OA déplace la pâte sucrée, OC la rétablit,
// OD la coche « déjà réalisée », OF garde la cuisson, OG décoche ; OJ crée la liste « Tarte au chocolat ».
const { clip, glide, glideTo } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const F = fs.readFileSync('fournee-id.txt', 'utf8').trim(); const URL = F + '?mode=preparer';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const centrer = async (p, loc, bloc = 'center') => { await loc.evaluate((e, b) => e.scrollIntoView({ block: b }), bloc); await p.waitForTimeout(500); };
const repos = async p => { await p.waitForTimeout(500); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(500); };
const E1 = p => p.locator('#etape-572');
const haut = async p => { await centrer(p, E1(p), 'start'); await p.evaluate(() => window.scrollBy(0, -110)); await p.waitForTimeout(300); };
const date = p => E1(p).locator('input[type=date]');
const deja = p => E1(p).getByText('Déjà réalisée avant la fournée', { exact: true }).first();
const planning = p => p.locator('h2, h3', { hasText: 'Planning de préparation' }).first();
const cuisson = p => E1(p).getByText(/Déposer le cercle sur un tapis cuisson/).first();
const coursesTitre = p => p.getByText('Ajouter à une liste de courses').filter({ visible: true }).first();
const courses = p => coursesTitre(p).locator('xpath=ancestor::*[self::section or self::details or self::div][2]');
(async () => {
  await run('OA', { url: URL, prep: haut,
    act: async (p, { at }) => { const L = D('OA', 'q03');
      await at(L + 0.6); await glideTo(p, date(p), 700);
      await at(L + 3.6); await date(p).click(); await date(p).fill('2026-12-05'); await date(p).dispatchEvent('change'); await repos(p);
      await glideTo(p, date(p), 400);
      await at(LEN('OA')); } });
  await run('OB', { url: URL, prep: async p => { await centrer(p, planning(p), 'start'); await p.evaluate(() => window.scrollBy(0, -120)); },
    act: async (p, { at }) => { const L = D('OB', 'q04'); const bloc = planning(p).locator('xpath=..');
      await at(L + 0.8); await glideTo(p, bloc.getByText(/SAM\. 5 DÉC\./).first(), 600);
      await at(L + 2.2); await glideTo(p, bloc.getByText('La Pâte Sucrée').first(), 600);
      await at(LEN('OB')); } });
  await run('OC', { url: URL, prep: haut,
    act: async (p, { at }) => { const L = D('OC', 'q05'); const u = E1(p).locator('button[title="Rétablir le jour de la recette"]');
      await at(L + 0.4); await glideTo(p, E1(p).getByText(/recette : DIM\. 6 DÉC\./).first(), 600);
      await at(L + 2.2); await glideTo(p, u, 500); await u.click(); await repos(p); await glideTo(p, date(p), 400);
      await at(LEN('OC')); } });
  await run('OD', { url: URL, prep: haut,
    act: async (p, { at }) => { const L = D('OD', 'q07');
      await at(L + 4.0); await glideTo(p, deja(p), 700); await deja(p).click(); await repos(p);
      await glideTo(p, E1(p).getByText('PRÉPARATION DÉJÀ RÉALISÉE', { exact: false }).first(), 500).catch(() => {});
      await at(LEN('OD')); } });
  await run('OE', { url: URL, prep: haut,
    act: async (p, { at }) => { const L = D('OE', 'q08');
      await at(L + 0.4); await glideTo(p, E1(p).getByText(/préparation déjà réalisée/i).first(), 600);
      await at(L + 2.4); const lt = p.locator('h2, h3', { hasText: 'Liste totale des ingrédients' }).first(); await centrer(p, lt, 'start'); await p.evaluate(() => window.scrollBy(0, -110)); await glide(p, 760, 450, 700);
      await at(LEN('OE')); } });
  await run('OF', { url: URL, prep: async p => { await haut(p); await E1(p).locator('button', { hasText: 'expand_more' }).first().click(); await p.waitForTimeout(600); await haut(p); },
    act: async (p, { at }) => { const L = D('OF', 'q09');
      await at(L + 0.8); await glideTo(p, E1(p).getByText(/déjà pris en compte sont grisés et barrés/).first(), 600);
      await at(L + 2.4); await centrer(p, cuisson(p)); const cb = cuisson(p).locator('xpath=ancestor::*[.//input[@type="checkbox"]][1]').locator('input[type=checkbox]').first();
      await glideTo(p, cuisson(p), 500, -150);
      await at(L + 3.6); await glideTo(p, cb, 400); await cb.click(); await repos(p); await glideTo(p, cuisson(p), 500).catch(() => {});
      await at(LEN('OF')); } });
  await run('OG', { url: URL, prep: haut,
    act: async (p, { at }) => { const L = D('OG', 'q10');
      await at(L + 0.8); await glideTo(p, deja(p), 700); await deja(p).click(); await repos(p); await glideTo(p, date(p), 400).catch(() => {});
      await at(LEN('OG')); } });
  await run('OH', { url: URL, prep: async p => { await centrer(p, coursesTitre(p), 'start'); await p.evaluate(() => window.scrollBy(0, -140)); },
    act: async (p, { at }) => { const L = D('OH', 'q12');
      await at(L + 0.4); await glideTo(p, coursesTitre(p), 600); await coursesTitre(p).click(); await p.waitForTimeout(600);
      await at(L + 2.2); await glide(p, 620, 520, 500); await glide(p, 620, 860, 1600);
      await at(LEN('OH')); } });
  const ouvrir = async p => { await centrer(p, coursesTitre(p), 'start'); await p.evaluate(() => window.scrollBy(0, -140)); await coursesTitre(p).click(); await p.waitForTimeout(600); };
  const ligne = (p, n) => p.getByText(n, { exact: true }).filter({ visible: true }).first().locator('xpath=ancestor::li[1]').locator('input[type=checkbox]').first();
  const nom = p => p.locator('label').filter({ hasText: /nom de la nouvelle liste/i }).first().locator('input');
  await run('OI', { url: URL, prep: ouvrir,
    act: async (p, { at }) => { const L = D('OI', 'q13');
      for (const [n, dt] of [['Sel', 0.6], ['Poudre de vanille', 1.6]]) { await at(L + dt); await glideTo(p, ligne(p, n), 500); await ligne(p, n).click(); }
      await at(L + 3.0); await centrer(p, nom(p)); await glideTo(p, p.locator('select').filter({ has: p.locator('option', { hasText: 'Nouvelle liste' }) }).first(), 400);
      await at(L + 4.0); await glideTo(p, nom(p), 400); await nom(p).click(); await p.keyboard.press('Control+A'); await p.keyboard.type('Tarte au chocolat', { delay: 45 });
      await at(LEN('OI')); } });
  await run('OJ', { url: URL, prep: async p => { await ouvrir(p); for (const n of ['Sel', 'Poudre de vanille']) await ligne(p, n).click(); await nom(p).fill('Tarte au chocolat'); await centrer(p, nom(p)); },
    act: async (p, { at }) => { const L = D('OJ', 'q14'); const v = p.getByRole('button', { name: 'Valider', exact: true }).filter({ visible: true }).first();
      await at(L + 0.4); await glideTo(p, v, 600); await v.click(); await repos(p);
      await at(L + 3.0); await glide(p, 900, 500, 800);
      await at(LEN('OJ')); } });
  await run('OK', { url: URL, prep: async p => { await centrer(p, planning(p), 'start'); await p.evaluate(() => window.scrollBy(0, -120)); },
    act: async (p, { at }) => { await at(1.0); await glide(p, 760, 450, 1200); await at(LEN('OK')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
