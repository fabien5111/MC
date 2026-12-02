// Tournage de « Les fournées », partie 3 : ingrédients et gestes d'une étape (tarte au chocolat, fournée de fournee-id.txt).
// Usage : node chap.js reset | <plan> | all. « reset » remet l'étape de la ganache dans son état d'origine (hors caméra).
const { clip, glide, glideTo } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const { chromium } = require('playwright');
const fs = require('fs'); const PL = require('./plan.json');
const F = fs.readFileSync('fournee-id.txt', 'utf8').trim(); const URL = F + '?mode=preparer'; const ETAPE = '#etape-573';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const E = p => p.locator(ETAPE);
const ligne = (p, n) => E(p).getByText(n, { exact: true }).first().locator('xpath=ancestor::*[.//button][1]');
const centrer = async (p, loc, bloc = 'center') => { await loc.evaluate((e, b) => e.scrollIntoView({ block: b }), bloc); await p.waitForTimeout(500); };
const repos = async p => { await p.waitForTimeout(400); await p.waitForLoadState('networkidle').catch(() => {}); };
const coef = async (p, nom, v, at, t0) => { const l = ligne(p, nom); const crayon = l.locator('button[title^="Modifier la quantité"]');
  await glideTo(p, crayon, 500); await crayon.click(); await p.waitForTimeout(500);
  const champ = champCoef(p);
  await glideTo(p, champ, 400); await champ.click(); await p.keyboard.press('Control+A'); await p.keyboard.type(v, { delay: 180 }); };
const champCoef = p => E(p).locator('label').filter({ hasText: /^coefficient$/i }).first().locator('input');
const ok = p => E(p).getByRole('button', { name: 'OK', exact: true }).first();
const SOUS = 'Casser les chocolats en morceaux et les mettre dans un cul-de-poule';
async function reset() {
  const b = await chromium.launch(); const c = await b.newContext({ storageState: 'state.json', viewport: { width: 1920, height: 1080 } }); const p = await c.newPage();
  await p.goto(URL, { waitUntil: 'networkidle' });
  for (;;) { const r = E(p).locator('button[title="Rétablir l\'ingrédient"]').first(); if (!(await r.count())) break; await r.click(); await p.waitForTimeout(4000); }
  for (;;) { const r = E(p).locator('button[title="Retirer cette sous-étape ajoutée"]').first(); if (!(await r.count())) break; await r.click(); await p.waitForTimeout(4000); }
  for (;;) { const r = E(p).locator('button[title="Retirer cet ajout"]').first(); if (!(await r.count())) break; await r.click(); await p.waitForTimeout(4000); }
  const lait = await ligne(p, 'Chocolat au lait').innerText(); if (!/30 g/.test(lait.split('\n').slice(0, 3).join(' '))) { await ligne(p, 'Chocolat au lait').locator('button[title^="Modifier la quantité"]').click(); await p.waitForTimeout(400); await champCoef(p).fill('1'); await ok(p).click(); await p.waitForTimeout(5000); }
  console.log('lait :', (await ligne(p, 'Chocolat au lait').innerText()).replace(/\s+/g, ' ').slice(0, 60));
  const tot = E(p).getByText('Afficher le total des ingrédients').first().locator('xpath=preceding::input[@type="checkbox"][1]'); if (await tot.isChecked().catch(() => false)) await tot.click();
  console.log('reset fait :', (await E(p).innerText()).includes('Chocolat 66') ? 'reste 66 %' : 'ok'); await b.close();
}
(async () => {
  if (which === 'reset') return reset();
  const pret = async p => { await centrer(p, E(p).getByText("Ingrédients de l'étape").first(), 'start'); await p.evaluate(() => window.scrollBy(0, -160)); await p.waitForTimeout(400); };
  await run('IA', { url: URL, prep: pret,
    act: async (p, { at }) => { const L = D('IA', 'q03');
      for (const [t, dt] of [[/^coef\.$/i, 1.6], [/^quantité ajustée$/i, 2.8], [/^quantité d.origine$/i, 4.4]]) { await at(L + dt); await glideTo(p, E(p).getByText(t).first(), 500); }
      await at(LEN('IA')); } });
  await run('IB', { url: URL, prep: pret,
    act: async (p, { at }) => { const L = D('IB', 'q04'), M = D('IB', 'q05');
      await at(L + 2.6); await coef(p, 'Chocolat au lait', '1.5');
      await at(M - 0.3); await glideTo(p, ok(p), 400); await ok(p).click(); await repos(p);
      await at(M + 1.0); await glideTo(p, ligne(p, 'Chocolat au lait').getByText('45 g').first(), 600).catch(() => {});
      await at(LEN('IB')); } });
  await run('IC', { url: URL, prep: pret,
    act: async (p, { at }) => { const L = D('IC', 'q06');
      await at(L + 0.6); await coef(p, 'Chocolat au lait', '1');
      await at(L + 3.4); await glideTo(p, ok(p), 400); await ok(p).click(); await repos(p);
      await glideTo(p, ligne(p, 'Chocolat au lait').getByText('30 g').first(), 500).catch(() => {});
      await at(LEN('IC')); } });
  await run('ID', { url: URL, prep: pret,
    act: async (p, { at }) => { const L = D('ID', 'q08'); const s = ligne(p, 'Chocolat noir').locator('button[title^="Supprimer"]');
      await at(L + 3.2); await glideTo(p, s, 600); await s.click(); await repos(p);
      await at(L + 6.0); await glideTo(p, E(p).getByText('Chocolat noir', { exact: true }).first(), 500);
      await at(LEN('ID')); } });
  await run('IE', { url: URL, prep: pret,
    act: async (p, { at }) => { const L = D('IE', 'q09'); const add = E(p).getByRole('button', { name: /Ajouter un ingrédient/ });
      await at(L + 0.5); await glideTo(p, add, 600); await add.click(); await p.waitForTimeout(400);
      const nom = E(p).getByPlaceholder('Ingrédient', { exact: true }).last(); await at(L + 1.8); await glideTo(p, nom, 400); await nom.click(); await p.keyboard.type('Chocolat 66 %', { delay: 60 });
      const q = E(p).getByPlaceholder('Qté', { exact: true }).last(); await at(L + 3.4); await glideTo(p, q, 300); await q.click(); await p.keyboard.type('170', { delay: 120 });
      const u = q.locator('xpath=following::select[1]'); await glideTo(p, u, 300); await u.selectOption({ label: 'g' });
      const a = E(p).getByRole('button', { name: 'Ajouter', exact: true }); await at(L + 5.2); await glideTo(p, a, 400); await a.click(); await repos(p);
      await glideTo(p, E(p).getByText('Chocolat 66 %', { exact: true }).first(), 500).catch(() => {});
      await at(LEN('IE')); } });
  await run('IF', { url: URL, prep: pret,
    act: async (p, { at }) => { const L = D('IF', 'q10'); const r = ligne(p, 'Chocolat noir').locator('button[title="Rétablir l\'ingrédient"]');
      await at(L + 1.4); await glideTo(p, r, 600); await r.click(); await repos(p);
      const d = E(p).locator('button[title="Retirer cet ajout"]').first();
      await at(L + 3.4); await glideTo(p, d, 600); await d.click();
      await repos(p); await at(LEN('IF')); } });
  await run('IG', { url: URL, prep: async p => { await centrer(p, E(p).getByText('Afficher le total des ingrédients').first()); },
    act: async (p, { at }) => { const L = D('IG', 'q11'); const c = E(p).getByText('Afficher le total des ingrédients').first();
      await at(L + 0.6); await glideTo(p, c, 600); await c.click(); await p.waitForTimeout(500);
      await at(L + 2.4); await glideTo(p, E(p).getByText(/Total de l.étape/).first(), 600).catch(() => {});
      await at(LEN('IG')); return { after: async p => { await c.click(); await p.waitForTimeout(300); } }; } });
  const sousPret = async p => { await centrer(p, E(p).getByRole('button', { name: /Ajouter une sous-étape/ })); };
  await run('IH', { url: URL, prep: sousPret,
    act: async (p, { at }) => { const L = D('IH', 'q13'); const a = E(p).getByRole('button', { name: /Ajouter une sous-étape/ });
      await at(L + 0.8); await glideTo(p, a, 600); await a.click(); await p.waitForTimeout(400);
      const t = E(p).getByPlaceholder("Ce que j'ajoute à cette étape"); await at(L + 2.0); await glideTo(p, t, 300); await t.click(); await p.keyboard.type(SOUS, { delay: 28 });
      const b = E(p).getByRole('button', { name: 'Ajouter', exact: true }); await glideTo(p, b, 300); await b.click(); await repos(p);
      await at(LEN('IH')); } });
  await run('II', { url: URL, prep: async p => { await centrer(p, E(p).getByText(SOUS).first()); },
    act: async (p, { at }) => { const L = D('II', 'q14');
      const poignees = E(p).locator('[draggable="true"][title*="sous-étape"]'); const n = await poignees.count();
      const src = E(p).getByText(SOUS).first().locator('xpath=ancestor::*[.//span[@draggable="true"]][1]').locator('span[draggable="true"]').first(); const dst = poignees.first();
      const A = await src.boundingBox(), B = await dst.boundingBox();
      await at(L + 0.6); await glide(p, A.x + A.width / 2, A.y + A.height / 2, 600); await p.mouse.down(); await glide(p, B.x + B.width / 2, B.y + 2, 1300); await p.mouse.up(); await repos(p);
      console.log('poignées', n); await at(LEN('II')); } });
  await run('IJ', { url: URL, prep: async p => { await centrer(p, E(p).getByText(SOUS).first()); },
    act: async (p, { at }) => { const L = D('IJ', 'q15'); const r = E(p).getByText(SOUS).first().locator('xpath=ancestor::*[.//button][1]').locator('button[title="Retirer cette sous-étape ajoutée"]');
      await at(L + 0.3); await glideTo(p, r, 500); await r.click(); await p.waitForTimeout(300);
      await repos(p); await at(LEN('IJ')); } });
  await run('IK', { url: URL, prep: async p => { await centrer(p, E(p), 'start'); await p.evaluate(() => window.scrollBy(0, -120)); },
    act: async (p, { at }) => { await at(1.0); await glide(p, 900, 420, 1200); await at(LEN('IK')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
