const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const ID = fs.readFileSync('copie-id.txt', 'utf8').trim(); const ED = `https://dev.jepatisse.com/creer?id=${ID}`; const FICHE = `https://dev.jepatisse.com/recette/${ID}`;
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const taille = p => p.getByText('Taille / Nombre de portions').first();
const versTaille = async p => { await taille(p).evaluate(e => e.scrollIntoView({ block: 'start' })); await p.evaluate(() => window.scrollBy(0, -120)); await p.waitForTimeout(600); };
const radio = (p, t) => p.getByText(t, { exact: true });
const champ = async (p, loc, txt, d = 40) => { await glideTo(p, loc, 500); await loc.click(); await p.keyboard.press('Control+A'); await p.keyboard.type(txt, { delay: d }); };
(async () => {
  await run('CA', { url: ED, prep: versTaille,
    act: async (p, { at }) => { const L = D('CA', 'q03');
      await at(L + 1.0); await glideTo(p, radio(p, "Par nombre d'unités / poids"), 700);
      await at(L + 2.8); await glideTo(p, radio(p, 'Par type de moule / cercle'), 700);
      await at(L + 4.6); await glideTo(p, radio(p, 'Description libre'), 700);
      await at(LEN('CA')); } });
  await run('CB', { url: ED, prep: versTaille,
    act: async (p, { at }) => { const L = D('CB', 'q04'); const r = radio(p, "Par nombre d'unités / poids");
      await at(L + 0.6); await glideTo(p, r, 600); await r.click(); await p.waitForTimeout(400);
      const n = p.locator('input[type=number][placeholder="ex : 6"]'); await at(L + 2.0); await champ(p, n, '6', 150);
      const sel = p.locator('select').filter({ has: p.locator('option', { hasText: 'Pers.' }) }).first(); await at(L + 3.6); await glideTo(p, sel, 600);
      for (const [v, t] of [['pers', 4.4], ['kg', 5.2], ['g', 6.0], ['l', 6.8]]) { await at(L + t); await sel.selectOption(v); }
      await at(LEN('CB')); } });
  await run('CC', { url: ED, prep: versTaille,
    act: async (p, { at }) => { const L = D('CC', 'q05'); const r = radio(p, 'Par type de moule / cercle');
      await at(L + 0.4); await glideTo(p, r, 600); await r.click(); await p.waitForTimeout(400);
      const sel = p.locator('select').first(); await at(L + 2.4); await glideTo(p, sel, 600); await sel.selectOption({ label: 'Cercle à entremets' }); await p.waitForTimeout(500); await sel.selectOption({ label: 'Cercle à tarte' });
      const nums = p.locator('input[type=number]'); const nb = nums.nth(0), di = nums.nth(1), ha = nums.nth(2);
      await at(L + 5.2); await champ(p, nb, '1', 120); await at(L + 7.2); await champ(p, di, '20', 140); await at(L + 9.2); await champ(p, ha, '2', 140);
      await at(LEN('CC')); } });
  await run('CD', { url: ED, prep: versTaille,
    act: async (p, { at }) => { const L = D('CD', 'q06'); const r = radio(p, 'Description libre');
      await at(L + 0.4); await glideTo(p, r, 600); await r.click(); await p.waitForTimeout(500);
      const t = p.getByPlaceholder(/ex : 20cm/); await at(L + 3.6); await champ(p, t, '1 plaque de 40 × 30 cm', 55);
      await at(LEN('CD')); } });
  await run('CE', { url: ED, prep: versTaille,
    act: async (p, { at }) => { const L = D('CE', 'q07'); const ta = p.getByPlaceholder(/Précisions utiles à un ajustement/);
      await at(L + 0.6); await glideTo(p, ta, 700); await ta.click(); await p.waitForTimeout(300);
      await at(L + 3.2); await p.keyboard.type('Pour 10 personnes', { delay: 45 });
      await at(L + 5.6); await p.keyboard.press('Enter'); await p.keyboard.type('Permet de garnir 30 macarons avec cette quantité de ganache', { delay: 30 });
      await at(LEN('CE')); } });
  await run('CF', { url: FICHE, prep: async p => { await p.waitForTimeout(600); },
    act: async (p, { at }) => { const L = D('CF', 'q08'), M = D('CF', 'q09');
      const b = p.getByRole('button', { name: /Lancer une fournée/ }).first(); await at(L + 0.4); await glideTo(p, b, 700); await b.click(); await p.waitForTimeout(900);
      const lab = t => p.locator(`label:has-text("${t}")`).locator('xpath=following::input[1]');
      await at(L + 1.4); const moule = p.locator('select').nth(1); await glideTo(p, moule, 600); await moule.selectOption({ label: 'Cercle à tarte' }); await p.waitForTimeout(500);
      await at(L + 2.8); await champ(p, lab('Nombre'), '6', 150); await at(L + 4.0); await champ(p, lab('Diamètre'), '8', 150); await at(L + 5.0); await champ(p, lab('Hauteur'), '2', 150);
      const calc = p.getByText(/^Calcul/).first(); await at(L + 6.2); await glideTo(p, calc, 700); await calc.click(); await p.waitForTimeout(500);
      await at(M + 0.3); const type = p.locator('select').first(); await glideTo(p, type, 600); await type.selectOption({ label: 'Coefficient saisi' }); await p.waitForTimeout(500);
      await at(M + 2.0); await champ(p, p.getByPlaceholder('ex : 1,5'), '1,5', 140); await p.waitForTimeout(500);
      const calc2 = p.getByText(/^Calcul/).first(); await at(M + 3.4); await glideTo(p, calc2, 600); if (await p.getByText(/Moule :|multipli/i).count() === 0) await calc2.click().catch(() => {});
      await at(LEN('CF')); } });
  await run('CG', { url: ED, prep: async p => { await p.getByText('Ustensiles nécessaires').first().evaluate(e => e.scrollIntoView({ block: 'start' })); await p.evaluate(() => window.scrollBy(0, -120)); await p.waitForTimeout(600); },
    act: async (p, { at }) => { const L = D('CG', 'q11');
      await at(L + 0.8); await glideTo(p, p.getByPlaceholder("Nom de l'ustensile").first(), 700); await at(L + 3.2); await glideTo(p, p.getByPlaceholder('Commentaire (optionnel)').first(), 700);
      await at(LEN('CG')); } });
  await run('CH', { url: ED, prep: async p => { p.on('dialog', d => d.accept()); await p.getByText('Ustensiles nécessaires').first().evaluate(e => e.scrollIntoView({ block: 'start' })); await p.evaluate(() => window.scrollBy(0, -120)); await p.waitForTimeout(600); },
    act: async (p, { at }) => { const L = D('CH', 'q12');
      const nom = i => p.getByPlaceholder("Nom de l'ustensile").nth(i), com = i => p.getByPlaceholder('Commentaire (optionnel)').nth(i);
      await at(L + 1.4); await champ(p, nom(0), 'Cercle de 6 cm de hauteur', 38);
      await at(L + 4.6); await champ(p, com(0), "Taille finale de l'entremet", 38);
      await at(L + 6.4); await p.getByText('Ajouter un ustensile').first().click(); await p.waitForTimeout(400);
      await at(L + 7.6); await champ(p, nom(1), 'Cercle de 4,5 cm de hauteur', 38);
      await at(L + 10.4); await champ(p, com(1), 'Diamètre 2 cm plus petit, pour la cuisson du biscuit', 28);
      await at(L + 14.2); await p.goto(FICHE, { waitUntil: 'domcontentloaded' }); await p.getByRole('button', { name: /Lancer une fournée/ }).first().waitFor({ timeout: 15000 });
      const b = p.getByRole('button', { name: /Lancer une fournée/ }).first(); await at(L + 15.6); await glideTo(p, b, 500); await b.click(); await p.waitForTimeout(700);
      const lab = t => p.locator(`label:has-text("${t}")`).locator('xpath=following::input[1]');
      await at(L + 16.3); const moule = p.locator('select').nth(1); await glideTo(p, moule, 500); await moule.selectOption({ label: 'Cercle à tarte' }); await p.waitForTimeout(400);
      await at(L + 17.6); await champ(p, lab('Diamètre'), '24', 140); await champ(p, lab('Hauteur'), '2', 140); await p.waitForTimeout(400);
      const calc = p.getByText(/^Calcul/).first(); await at(L + 20.6); await glideTo(p, calc, 600); await calc.click().catch(() => {});
      await at(LEN('CH')); } });
  await run('CI', { url: ED, prep: async p => { const e = p.getByText(/Les ustensiles ajoutés ici/).first(); await e.evaluate(x => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(600); },
    act: async (p, { at }) => { const L = D('CI', 'q13'); const e = p.getByText(/Les ustensiles ajoutés ici/).first();
      await at(L + 0.4); await glideTo(p, e, 700);
      const add = p.getByText('Ajouter un ustensile').nth(1); await at(L + 1.6); await glideTo(p, add, 600); await add.click(); await p.waitForTimeout(400);
      await at(L + 2.8); await champ(p, p.getByPlaceholder("Nom de l'ustensile").nth(1), "Rouleau à pâtisserie", 45);
      await at(LEN('CI')); } });
  await run('CJ', { url: ED, prep: async p => { p.on('dialog', d => d.accept());
      const add = p.getByText('Ajouter un ustensile').nth(1); await add.evaluate(e => e.scrollIntoView({ block: 'center' })); await add.click(); await p.waitForTimeout(400);
      await p.getByPlaceholder("Nom de l'ustensile").nth(1).fill('Rouleau à pâtisserie'); await p.waitForTimeout(400);
      await p.locator('a, button', { hasText: 'Enregistrer en brouillon' }).filter({ visible: true }).first().click(); await p.waitForTimeout(15000);
      await p.goto(ED, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
      await p.getByText('Ustensiles nécessaires').first().evaluate(e => e.scrollIntoView({ block: 'start' })); await p.evaluate(() => window.scrollBy(0, -120)); await p.waitForTimeout(700); },
    act: async (p, { at }) => { const L = D('CJ', 'q14'); const r = p.locator('input').filter({ hasText: '' }).evaluateAll(es => es.filter(e => e.value === 'Rouleau à pâtisserie').length);
      console.log('Rouleau présent en liste:', await r);
      await at(L + 0.6); await glideTo(p, p.getByPlaceholder("Nom de l'ustensile").first(), 900); await at(L + 3.0); await glide(p, 900, 700, 1000);
      await at(LEN('CJ')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
