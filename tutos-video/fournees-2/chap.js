// Tournage de « Les fournées », partie 2 : mode Préparer, notes et ajustement (fournée de fournee-id.txt).
// Usage : node chap.js [PA|PB|…|all]. PB et PC écrivent des notes ; PE et PF modifient l'ajustement (PF le rétablit à 50).
const { clip, glide, glideTo } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const F = fs.readFileSync('fournee-id.txt', 'utf8').trim(); const URL = F + '?mode=preparer';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const centrer = async (p, loc, bloc = 'center') => { await loc.evaluate((e, b) => e.scrollIntoView({ block: b }), bloc); await p.waitForTimeout(500); };
const lab = (p, re) => p.locator('label').filter({ hasText: re }).filter({ visible: true }).first();
const typeSel = p => p.locator('select').filter({ has: p.locator('option', { hasText: 'Quantité à produire' }) }).first();
const enregistrerAjust = p => p.getByRole('button', { name: /Enregistrer les modifications/i });
const valider = async p => { const ok = p.getByRole('button', { name: 'Confirmer', exact: true }).filter({ visible: true }).first(); if (await ok.waitFor({ timeout: 3000 }).then(() => true).catch(() => false)) { await glideTo(p, ok, 400); await p.waitForTimeout(600); await ok.click(); } };
const ecrire = async (p, txt) => { const ta = p.locator('textarea:visible').last(); await glideTo(p, ta, 400); await ta.click(); await p.keyboard.type(txt, { delay: 55 }); };
(async () => {
  await run('PA', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PA', 'q03'), M = D('PA', 'q04'), N = D('PA', 'q05');
      const pre = p.getByText('Préparer', { exact: true }).filter({ visible: true }).first();
      await at(L + 0.6); await glideTo(p, pre, 700);
      await at(L + 4.0); { const b = await pre.boundingBox(); await glide(p, b.x + b.width + 48, b.y + b.height / 2, 600); }
      await at(M + 0.2); await glide(p, 30, 300, 700); // survol du rail : il s'ouvre
      for (const [t, dt] of [['Planning de préparation', 1.2], ['Liste totale des ingrédients', 2.4], ['Liste de courses', 3.4], ['Étapes', 4.4]]) {
        await at(M + dt); await glideTo(p, p.getByRole('button', { name: t, exact: true }).or(p.getByRole('link', { name: t, exact: true })).filter({ visible: true }).first(), 400).catch(() => {}); }
      await at(N + 0.3); await glideTo(p, p.getByText(/^Sur cette fiche/).first(), 800, -200);
      await at(N + 2.0); await glideTo(p, p.getByText('en vert', { exact: true }).first(), 500);
      await at(N + 3.4); await glideTo(p, p.getByText('barré en rouge', { exact: true }).first(), 500);
      await at(N + 5.0); await glideTo(p, p.getByText('barré en gris', { exact: true }).first(), 500);
      await at(LEN('PA')); } });
  await run('PB', { url: URL, prep: async p => { await centrer(p, p.locator('button[title="Ajouter une note"]').first()); },
    act: async (p, { at }) => { const L = D('PB', 'q07'); const b = p.locator('button[title="Ajouter une note"]').first();
      await at(L + 0.6); await glideTo(p, b, 600); await b.click(); await p.waitForTimeout(400);
      await at(L + 2.2); await ecrire(p, "Pour l'anniversaire de Chloé");
      await at(L + 4.3); const e = p.getByRole('button', { name: 'Enregistrer', exact: true }).filter({ visible: true }).first(); await glideTo(p, e, 500); await e.click();
      await at(LEN('PB')); } });
  await run('PC', { url: URL, prep: async p => { await centrer(p, p.locator('button[title="Ajouter une note à cette étape"]').first()); },
    act: async (p, { at }) => { const L = D('PC', 'q08'); const b = p.locator('button[title="Ajouter une note à cette étape"]').first();
      await at(L + 0.6); await glideTo(p, b, 600); await b.click(); await p.waitForTimeout(400);
      await at(L + 1.8); await ecrire(p, 'Sortir les blancs 2 h avant');
      await at(L + 5.0); const e = p.getByRole('button', { name: 'Enregistrer', exact: true }).filter({ visible: true }).first(); await glideTo(p, e, 500); await e.click();
      await at(LEN('PC')); } });
  await run('PD', { url: URL, prep: async p => { await centrer(p, p.getByText('141 g', { exact: true }).filter({ visible: true }).last()); },
    act: async (p, { at }) => { const L = D('PD', 'q10'), M = D('PD', 'q11');
      await at(L + 3.5); await glideTo(p, p.getByText('141 g', { exact: true }).filter({ visible: true }).last(), 700);
      await at(M - 0.4); await centrer(p, p.getByText("Modifier l'ajustement").first());
      await at(M + 0.4); await glideTo(p, p.getByText(/Coefficient appliqué/).first(), 600);
      const m = p.getByText("Modifier l'ajustement").first(); await at(M + 1.8); await glideTo(p, m, 600); await m.click(); await p.waitForTimeout(800);
      await at(LEN('PD')); } });
  const attendre = re => async p => { await p.getByText(re).first().waitFor({ timeout: 40000 }).catch(() => console.log('non vu', re)); await p.waitForTimeout(1500); };
  // PE : réglage + confirmation ; le recalcul (6 à 9 s sous le voile) se fait après la prise (after), le résultat est filmé par PE2.
  await run('PE', { url: URL, prep: async p => { await p.getByText("Modifier l'ajustement").first().click(); await p.waitForTimeout(1200); await centrer(p, typeSel(p)); },
    act: async (p, { at }) => { const L = D('PE', 'q12');
      await at(L + 0.2); await glideTo(p, typeSel(p), 500); await typeSel(p).selectOption({ index: 1 }); await p.waitForTimeout(300);
      const ing = lab(p, /^ingrédient$/i).locator('xpath=following::select[1]'); await at(L + 1.3); await glideTo(p, ing, 450); await ing.selectOption({ label: "Blancs d'œufs" });
      const dispo = lab(p, /quantité disponible/i).locator('xpath=following::input[1]'); await at(L + 2.4); await glideTo(p, dispo, 350); await dispo.click(); await p.keyboard.press('Control+A'); await p.keyboard.type('130', { delay: 140 });
      await at(L + 3.8); const e = enregistrerAjust(p); await glideTo(p, e, 400); await e.click(); await p.waitForTimeout(300);
      const ok = p.getByRole('button', { name: 'Confirmer', exact: true }).filter({ visible: true }).first(); await ok.waitFor({ timeout: 5000 }); await glideTo(p, ok, 400);
      await at(LEN('PE') - 0.3); await ok.click(); await at(LEN('PE'));
      return { after: attendre(/Coefficient appliqué : ×1,44/) }; } });
  await run('PE2', { url: URL, prep: async p => { await centrer(p, p.getByText(/Coefficient appliqué/).first()); },
    act: async (p, { at }) => { const L = D('PE2', 'q13');
      await at(L + 0.2); await glideTo(p, p.getByText(/Coefficient appliqué/).first(), 600);
      await at(L + 1.6); await centrer(p, p.getByText('130 g', { exact: true }).filter({ visible: true }).last()); await glideTo(p, p.getByText('130 g', { exact: true }).filter({ visible: true }).last(), 500);
      await at(LEN('PE2')); } });
  await run('PF', { url: URL, prep: async p => { await p.getByText("Modifier l'ajustement").first().click(); await p.waitForTimeout(1200); await centrer(p, typeSel(p)); },
    act: async (p, { at }) => { const L = D('PF', 'q14');
      await at(L + 0.2); await glideTo(p, typeSel(p), 500); await typeSel(p).selectOption({ index: 0 }); await p.waitForTimeout(300);
      const q = lab(p, /^quantité à produire$/i).locator('xpath=following::input[1]'); await at(L + 1.4); await glideTo(p, q, 400); await q.click(); await p.keyboard.press('Control+A'); await p.keyboard.type('50', { delay: 160 });
      await at(L + 3.0); const e = enregistrerAjust(p); await glideTo(p, e, 400); await e.click(); await p.waitForTimeout(300);
      const ok = p.getByRole('button', { name: 'Confirmer', exact: true }).filter({ visible: true }).first(); await ok.waitFor({ timeout: 5000 }); await glideTo(p, ok, 400);
      await at(LEN('PF') - 0.3); await ok.click(); await at(LEN('PF'));
      return { after: attendre(/Coefficient appliqué : ×1,56/) }; } });
  await run('PF2', { url: URL, prep: async p => { await centrer(p, p.getByText(/Coefficient appliqué/).first()); },
    act: async (p, { at }) => { await at(0.3); await glideTo(p, p.getByText(/Coefficient appliqué/).first(), 600); await at(LEN('PF2')); } });
  await run('PG', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { await at(1.0); await glideTo(p, p.getByText("Pour l'anniversaire de Chloé").first(), 900).catch(() => {}); await at(LEN('PG')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
