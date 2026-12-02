// Tournage de « Les fournées », partie 4 : remplacer un ingrédient ou une étape par une recette (fournée de fournee-id.txt).
// Usage : node chap.js reset | <plan> | all. « reset » annule tout remplacement actif (hors caméra).
const { clip, glide, glideTo } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const { chromium } = require('playwright');
const fs = require('fs'); const PL = require('./plan.json');
const F = fs.readFileSync('fournee-id.txt', 'utf8').trim(); const URL = F + '?mode=preparer';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const centrer = async (p, loc, bloc = 'center') => { await loc.evaluate((e, b) => e.scrollIntoView({ block: b }), bloc); await p.waitForTimeout(500); };
const etapes = p => p.locator('[id^="etape-"]');
const etapeTitre = (p, t) => etapes(p).filter({ has: p.getByText(t, { exact: false }) }).first();
const lignePistache = p => etapeTitre(p, 'Ganache à la pistache').getByText('Pâte de pistache', { exact: true }).first().locator('xpath=ancestor::*[.//button][1]');
const fen = p => p.locator('[role=dialog][aria-label^="Remplacer"]').last();
const ANNULER = 'button[title="Annuler le remplacement et retirer les étapes ajoutées"]';
const confirmerAnnulation = async (p, glisser = false) => { const d = p.locator('[role=alertdialog]').filter({ hasText: 'Annuler le remplacement' }).last(); await d.waitFor({ timeout: 5000 });
  const ok = d.locator('button:not([aria-label])').last(); if (glisser) { await glideTo(p, ok, 400); await p.waitForTimeout(300); } await ok.click(); };
const ouvrirIng = async p => { await centrer(p, lignePistache(p)); await lignePistache(p).locator('button[title^="Remplacer"]').click(); await fen(p).waitFor(); await p.waitForTimeout(800); };
const choisirPistache = async p => { await fen(p).getByText('Toutes les recettes').click(); await fen(p).locator('button', { hasText: 'Par Fabien' }).filter({ hasText: 'Pâte de pistache' }).first().waitFor({ timeout: 15000 }); await fen(p).locator('button', { hasText: 'Par Fabien' }).filter({ hasText: 'Pâte de pistache' }).first().click(); await fen(p).getByText('Où insérer les étapes', { exact: false }).waitFor(); await p.waitForTimeout(500); };
const iconeEtape = p => etapeTitre(p, 'Coques en meringue française').locator('button[title^="Remplacer cette étape"]').first();
const ouvrirEtape = async p => { await centrer(p, iconeEtape(p)); await iconeEtape(p).click(); await fen(p).waitFor(); await p.waitForTimeout(800); };
const rechercheEtape = p => fen(p).locator('input:not([type=checkbox])').first();
const resultatItalienne = p => fen(p).locator('button', { hasText: 'Coques de macarons à la meringue italienne' }).first();
const toutes = async p => { const c = fen(p).getByLabel('Toutes les recettes'); if (!(await c.isChecked())) await c.check(); };
const choisirItalienne = async p => { await toutes(p); await rechercheEtape(p).fill('meringue italienne'); await resultatItalienne(p).waitFor({ timeout: 15000 }); await resultatItalienne(p).click(); await fen(p).getByText('Où insérer les étapes', { exact: false }).waitFor(); await p.waitForTimeout(500); };
const qteEtape = p => fen(p).locator('input[type=number]').first();
const inserer = p => fen(p).getByRole('button', { name: /Insérer les étapes/i });
async function reset() {
  const b = await chromium.launch(); const c = await b.newContext({ storageState: 'state.json', viewport: { width: 1920, height: 1080 } }); const p = await c.newPage();
  await p.goto(URL, { waitUntil: 'networkidle' });
  for (let i = 0; i < 4; i++) { const a = p.locator(ANNULER).first(); if (!(await a.count())) break; await a.scrollIntoViewIfNeeded(); await a.click(); await confirmerAnnulation(p); await p.waitForTimeout(6000); await p.reload({ waitUntil: 'networkidle' }); }
  console.log('remplacements actifs :', await p.locator(ANNULER).count(), '— étapes :', await etapes(p).count()); await b.close();
}
(async () => {
  if (which === 'reset') return reset();
  await run('RA', { url: URL, prep: async p => { await centrer(p, lignePistache(p)); },
    act: async (p, { at }) => { const L = D('RA', 'q03'); const b = lignePistache(p).locator('button[title^="Remplacer"]');
      await at(L + 0.8); await glideTo(p, lignePistache(p).getByText('Pâte de pistache', { exact: true }), 600);
      await at(L + 3.2); await glideTo(p, b, 600); await b.click(); await fen(p).waitFor();
      await at(LEN('RA')); } });
  await run('RB', { url: URL, prep: ouvrirIng,
    act: async (p, { at }) => { const L = D('RB', 'q04');
      await at(L + 0.6); await glideTo(p, rechercheEtape(p), 600);
      const t = fen(p).getByText('Toutes les recettes'); await at(L + 3.0); await glideTo(p, t, 600); await t.click();
      const r = fen(p).locator('button', { hasText: 'Par Fabien' }).filter({ hasText: 'Pâte de pistache' }).first(); await r.waitFor({ timeout: 15000 });
      await at(L + 6.0); await glideTo(p, r, 600); await r.click(); await fen(p).getByText('Où insérer les étapes', { exact: false }).waitFor();
      await at(LEN('RB')); } });
  await run('RC', { url: URL, prep: async p => { await ouvrirIng(p); await choisirPistache(p); },
    act: async (p, { at }) => { const L = D('RC', 'q05'), M = D('RC', 'q06');
      const q = fen(p).getByText('Quantité à produire', { exact: false }).first().locator('xpath=following::input[1]');
      await at(L + 1.5); await glideTo(p, q, 600);
      await at(L + 5.0); await glideTo(p, fen(p).getByText(/multipliées par/).first(), 600);
      await at(L + 8.0); await glideTo(p, q, 500);
      const sels = fen(p).locator('select');
      await at(M + 0.8); await glideTo(p, sels.nth(0), 600);
      await at(M + 2.6); await glideTo(p, sels.nth(1), 600);
      await at(M + 5.5); await glideTo(p, fen(p).getByText(/Par défaut, elles se posent/).first(), 700);
      await at(LEN('RC')); } });
  await run('RD', { url: URL, prep: async p => { await ouvrirIng(p); await choisirPistache(p); await centrer(p, inserer(p)); },
    act: async (p, { at }) => { const L = D('RD', 'q07');
      await at(L + 0.6); await glideTo(p, inserer(p), 600); await inserer(p).click();
      await fen(p).waitFor({ state: 'detached', timeout: 30000 }).catch(() => {}); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(800);
      const nv = etapes(p).getByText(/^\d+\. Pâte de pistache$/).first(); await nv.waitFor({ timeout: 30000 }); await p.waitForTimeout(1500);
      await centrer(p, nv, 'start'); await p.evaluate(() => window.scrollBy(0, -140)); await glideTo(p, nv, 600);
      await at(L + 6.4); await centrer(p, lignePistache(p)); await glideTo(p, lignePistache(p).getByText('Pâte de pistache', { exact: true }), 600);
      await at(L + 10.5); const lt = p.locator('h2, h3', { hasText: 'Liste totale des ingrédients' }).first(); await centrer(p, lt, 'start'); await p.evaluate(() => window.scrollBy(0, -120)); await glide(p, 900, 500, 700);
      await at(L + 13.5); await glide(p, 900, 750, 900);
      await at(LEN('RD')); } });
  await run('RE', { url: URL, prep: async p => { await centrer(p, lignePistache(p)); },
    act: async (p, { at }) => { const L = D('RE', 'q08'); const a = lignePistache(p).locator(ANNULER);
      await at(L + 1.2); await glideTo(p, a, 700); await a.click();
      await at(L + 2.6); await confirmerAnnulation(p, true);
      await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(500); await centrer(p, lignePistache(p)).catch(() => {});
      await at(LEN('RE')); } });
  await run('RF', { url: URL, prep: async p => { await centrer(p, iconeEtape(p)); },
    act: async (p, { at }) => { const L = D('RF', 'q10');
      await at(L + 3.0); await glideTo(p, etapeTitre(p, 'Coques en meringue française').getByText('Coques en meringue française').first(), 600);
      await at(L + 4.8); await glideTo(p, iconeEtape(p), 500); await iconeEtape(p).click(); await fen(p).waitFor();
      await at(LEN('RF')); } });
  await run('RG', { url: URL, prep: async p => { await ouvrirEtape(p); await toutes(p); },
    act: async (p, { at }) => { const L = D('RG', 'q11');
      await at(L + 0.4); await glideTo(p, rechercheEtape(p), 500); await rechercheEtape(p).click(); await p.keyboard.press('Control+A'); await p.keyboard.type('meringue italienne', { delay: 60 });
      await resultatItalienne(p).waitFor({ timeout: 15000 });
      await at(L + 3.4); await glideTo(p, resultatItalienne(p), 500); await resultatItalienne(p).click(); await fen(p).getByText('Où insérer les étapes', { exact: false }).waitFor();
      await at(LEN('RG')); } });
  await run('RH', { url: URL, prep: async p => { await ouvrirEtape(p); await choisirItalienne(p); },
    act: async (p, { at }) => { const L = D('RH', 'q12'), M = D('RH', 'q13'); const q = qteEtape(p);
      await at(L + 1.0); await glideTo(p, q, 500); await q.click(); await p.keyboard.press('Control+A'); await p.keyboard.type('100', { delay: 180 });
      await at(L + 2.8); await glideTo(p, fen(p).getByText(/coefficient/i).first(), 500);
      for (const [t, dt] of [['Clarifier les blancs', 0.6], ['Tant pour tant', 2.4], ['Meringue italienne', 3.8], ['Macaronage et cuisson', 5.2]]) {
        await at(M + dt); const e = fen(p).getByText(new RegExp('^\\d\\. ' + t)).first(); await centrer(p, e).catch(() => {}); await glideTo(p, e, 500).catch(() => {});
        if (t === 'Clarifier les blancs') { await at(M + 1.4); await glideTo(p, fen(p).locator('select').nth(1), 500); } }
      await at(LEN('RH')); } });
  await run('RI', { url: URL, prep: async p => { await ouvrirEtape(p); await choisirItalienne(p); await qteEtape(p).fill('100'); await p.waitForTimeout(400); await centrer(p, inserer(p)); },
    act: async (p, { at }) => { const L = D('RI', 'q14');
      await at(L + 0.4); await glideTo(p, inserer(p), 600); await inserer(p).click();
      await fen(p).waitFor({ state: 'detached', timeout: 30000 }).catch(() => {}); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(600);
      const st = p.locator('h2, h3', { hasText: 'Étapes' }).first(); await centrer(p, st, 'start'); await p.evaluate(() => window.scrollBy(0, -100)); await glide(p, 700, 400, 600);
      await at(L + 2.6); const anc = etapeTitre(p, 'Coques en meringue française').getByText('Coques en meringue française').first(); await centrer(p, anc).catch(() => {}); await glideTo(p, anc, 600).catch(() => {});
      await at(LEN('RI')); } });
  await run('RJ', { url: URL, prep: async p => { const a = p.locator(ANNULER).first(); await centrer(p, a); },
    act: async (p, { at }) => { const L = D('RJ', 'q15'); const a = p.locator(ANNULER).first();
      await at(L + 0.5); await glideTo(p, a, 600); await a.click();
      await at(L + 1.8); await confirmerAnnulation(p, true);
      await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(400); await centrer(p, etapeTitre(p, 'Coques en meringue française'), 'start').catch(() => {});
      await at(LEN('RJ')); } });
  await run('RK', { url: URL, prep: async p => { await p.waitForTimeout(400); },
    act: async (p, { at }) => { await at(1.0); await glide(p, 900, 300, 1200); await at(LEN('RK')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
