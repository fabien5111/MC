const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const ID = fs.readFileSync('copie-id.txt', 'utf8').trim(); const NEW = 'https://dev.jepatisse.com/creer'; const FICHE = `https://dev.jepatisse.com/recette/${ID}`;
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const titre = p => p.getByPlaceholder(/Titre de l.étape/);
const ing = (p, i) => p.getByPlaceholder('Ingrédient', { exact: true }).nth(i);
const qte = (p, i) => p.getByPlaceholder('Qté', { exact: true }).nth(i);
const unit = (p, i) => qte(p, i).locator('xpath=following::select[1]');
const com = (p, i) => qte(p, i).locator('xpath=following::*[self::input or self::textarea][contains(@placeholder,"Commentaire")][1]');
const centre = loc => loc.evaluate(e => e.scrollIntoView({ block: 'center' }));
const champ = async (p, loc, txt, d = 40) => { await glideTo(p, loc, 500); await loc.click(); await p.keyboard.press('Control+A'); await p.keyboard.type(txt, { delay: d }); };
const NOM = 'Crème liquide 30%';
const remplirTitre = async p => { await titre(p).click(); await p.keyboard.type('Réalisation de la ganache'); };
const photos = ['photo1.jpg', 'photo2.jpg', 'photo3.jpg'];
const slot = (p, i) => p.locator('input[type=file]').nth(i + 1); // 0 = photo principale
(async () => {
  await run('CA', { url: NEW, prep: async p => { await titre(p).evaluate(e => e.scrollIntoView({ block: 'start' })); await p.evaluate(() => window.scrollBy(0, -140)); await p.waitForTimeout(600); },
    act: async (p, { at }) => { const L = D('CA', 'q03'); await at(L + 0.2); await champ(p, titre(p), 'Réalisation de la ganache', 75); await at(LEN('CA')); } });
  await run('CB', { url: NEW, prep: async p => { await remplirTitre(p); await centre(ing(p, 0)); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CB', 'q04'), M = D('CB', 'q05');
      await at(L + 0.8); await glideTo(p, ing(p, 0), 600); await ing(p, 0).click(); await p.keyboard.type('crè', { delay: 220 });
      await at(L + 3.8); await p.keyboard.press('Control+A'); await p.keyboard.type(NOM, { delay: 60 }); await p.keyboard.press('Tab'); await p.waitForTimeout(600);
      await at(M + 0.8); await glideTo(p, p.locator('span').filter({ hasText: /^Laitclose$/ }).filter({ visible: true }).first(), 700);
      await at(LEN('CB')); } });
  await run('CC', { url: NEW, prep: async p => { await remplirTitre(p); await ing(p, 0).click(); await p.keyboard.type(NOM); await p.keyboard.press('Tab'); await centre(ing(p, 0)); await p.waitForTimeout(600); },
    act: async (p, { at }) => { const L = D('CC', 'q06'), M = D('CC', 'q07');
      await at(L + 0.4); await champ(p, qte(p, 0), '150', 120); await at(L + 1.3); await glideTo(p, unit(p, 0), 400); await unit(p, 0).selectOption({ label: 'g' });
      await at(L + 2.0); await champ(p, com(p, 0), 'à chauffer', 45);
      await at(L + 3.4); const add = p.getByText('Ajouter un ingrédient').first(); await glideTo(p, add, 500); await add.click(); await p.waitForTimeout(400);
      await at(L + 4.4); await champ(p, ing(p, 1), NOM, 30); await p.keyboard.press('Tab'); await at(L + 5.6); await champ(p, qte(p, 1), '150', 100); await glideTo(p, unit(p, 1), 300); await unit(p, 1).selectOption({ label: 'g' });
      await at(L + 6.6); await champ(p, com(p, 1), 'froide', 45);
      await at(M + 0.2); const rec = p.locator('a, button', { hasText: 'Récap Ingrédients' }).filter({ visible: true }).first(); await glideTo(p, rec, 500); await rec.click();
      await at(M + 3.0); await glide(p, 900, 600, 900); await at(LEN('CC')); } });
  await run('CD', { url: NEW, prep: async p => { await remplirTitre(p); const d = p.getByPlaceholder(/Décrivez les gestes/); await centre(d); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CD', 'q09'), M = D('CD', 'q10'); const d = p.getByPlaceholder(/Décrivez les gestes/);
      await at(L + 0.1); await glideTo(p, d, 400); await d.click(); await p.keyboard.type("Chauffer la crème.\nVerser sur le chocolat.\nMélanger du centre vers l'extérieur.\nLaisser cristalliser au frais.", { delay: 14 });
      const ec = p.getByText('Éclater en sous-étapes').first(); await at(M + 0.8); await glideTo(p, ec, 600); await ec.click(); await p.waitForTimeout(700);
      const poignees = p.locator('[draggable="true"]'); console.log('poignées', await poignees.count());
      await at(M + 2.4); const a = poignees.nth(1), b2 = poignees.nth(3);
      const A = await a.boundingBox(), B = await b2.boundingBox(); await glide(p, A.x + A.width / 2, A.y + A.height / 2, 500); await p.mouse.down(); await glide(p, B.x + B.width / 2, B.y + B.height / 2 + 10, 900); await p.mouse.up();
      await at(LEN('CD')); } });
  await run('CE', { url: FICHE, prep: async p => {
      await p.getByRole('button', { name: /Lancer une fournée/ }).first().click(); await p.waitForTimeout(900);
      await p.getByRole('button', { name: /LANCER ET PÂTISSER/i }).click(); await p.waitForURL(/\/fournee\//, { timeout: 40000 }); await p.waitForTimeout(3000); fs.writeFileSync('fournee-new.txt', p.url());
      await p.getByText(/Incorporer la farine/).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(600); },
    act: async (p, { at }) => { const L = D('CE', 'q11');
      const cb = t => p.getByText(t).first().locator('xpath=preceding::input[@type="checkbox"][1]');
      for (const [t, dt] of [['Crémer le beurre', 1.0], ['Incorporer la farine', 2.2], ['Filmer et réserver', 3.4]]) { await at(L + dt); const c = cb(t); await glideTo(p, c, 500).catch(() => {}); await c.click({ force: true }).catch(() => {}); await p.waitForTimeout(300); }
      await at(LEN('CE')); } });
  await run('CF', { url: NEW, prep: async p => { await remplirTitre(p); const e = p.getByText('Temps de prép', { exact: false }).first(); await e.evaluate(x => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CF', 'q13');
      const inp = t => p.getByText(t, { exact: false }).first().locator('xpath=following::input[1]');
      await at(L + 0.6); await champ(p, inp('Temps de prép'), '20', 120);
      await at(L + 2.0); await champ(p, inp('Temps de cuisson'), '10', 120);
      const att = inp("Temps d'attente"); const sel = att.locator('xpath=following::select[1]');
      await at(L + 3.4); await glideTo(p, sel, 500); await sel.selectOption('h'); await p.waitForTimeout(300); await champ(p, att, '2', 140);
      const nuit = p.getByText('Une nuit (12 h)').first(); await at(L + 6.2); await glideTo(p, nuit, 600); await nuit.click();
      await at(LEN('CF')); } });
  await run('CG', { url: NEW, prep: async p => { await remplirTitre(p); const e = p.getByText(/Les ustensiles ajoutés ici/).first(); await e.evaluate(x => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CG', 'q14');
      const add = p.getByText('Ajouter un ustensile').nth(1); await at(L + 0.8); await glideTo(p, add, 600); await add.click(); await p.waitForTimeout(400);
      await at(L + 2.0); await champ(p, p.getByPlaceholder("Nom de l'ustensile").nth(1), 'Cul de poule', 60);
      await at(LEN('CG')); } });
  await run('CH', { url: NEW, prep: async p => { await remplirTitre(p); await slot(p, 0).evaluate(e => e.closest('div').scrollIntoView({ block: 'center' })); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CH', 'q16');
      const coller = p.locator('button', { hasText: 'content_paste' }).nth(1), nuage = p.locator('button', { hasText: 'cloud_download' }).nth(1);
      await at(L + 0.4); await glideTo(p, coller, 600);
      await at(L + 1.8); await slot(p, 0).setInputFiles(photos[0]); await p.waitForTimeout(1500); console.log('modale:', await p.getByRole('button', { name: 'Valider', exact: true }).count());
      if (await p.getByRole('button', { name: 'Valider', exact: true }).count()) { const v = p.getByRole('button', { name: 'Valider', exact: true }); await at(L + 3.0); await glideTo(p, v, 500); await v.click(); await p.waitForTimeout(500); const non = p.getByRole('button', { name: 'Non', exact: true }); await non.waitFor({ timeout: 5000 }); await glideTo(p, non, 400); await non.click(); await p.waitForTimeout(400); }
      await at(L + 4.6); await glideTo(p, p.locator('button', { hasText: 'cloud_download' }).nth(1), 600); await p.locator('button', { hasText: 'cloud_download' }).nth(1).click(); await p.waitForTimeout(800);
      await at(LEN('CH')); } });
  await run('CI', { url: NEW, prep: async p => { await remplirTitre(p);
      for (let i = 0; i < 3; i++) { await slot(p, i).setInputFiles(photos[i]); const v = p.getByRole('button', { name: 'Valider', exact: true }); if (await v.waitFor({ timeout: 4000 }).then(() => true).catch(() => false)) { await v.click(); await p.getByRole('button', { name: 'Non', exact: true }).click({ timeout: 5000 }).catch(() => {}); } await p.waitForTimeout(700); }
      await slot(p, 0).evaluate(e => e.closest('div').scrollIntoView({ block: 'center' })); await p.waitForTimeout(700); },
    act: async (p, { at }) => { const L = D('CI', 'q17');
      const img = i => p.locator('img[src^="data:"], img[src*="jp-photos"]').nth(i);
      console.log('imgs', await p.locator('img[src^="data:"], img[src*="blob:"]').count());
      await at(L + 1.0); const a = img(0), b2 = img(1); const A = await a.boundingBox(), B = await b2.boundingBox();
      await glide(p, A.x + A.width / 2, A.y + A.height / 2, 400); await p.mouse.down(); await glide(p, B.x + B.width / 2, B.y + B.height / 2, 800); await p.mouse.up();
      await at(LEN('CI')); } });
  await run('CJ', { url: NEW, prep: async p => { await remplirTitre(p); const e = p.getByText(/Lien vidéo/i).first(); await e.evaluate(x => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CJ', 'q18');
      await at(L + 0.8); await glideTo(p, p.getByText(/Lien vidéo/i).first().locator('xpath=following::input[1]'), 700);
      await at(L + 3.0); await glideTo(p, p.getByPlaceholder(/Une astuce particulière/), 800);
      await at(LEN('CJ')); } });
  await run('CK', { url: NEW, prep: async p => { await remplirTitre(p); await titre(p).evaluate(e => e.scrollIntoView({ block: 'start' })); await p.evaluate(() => window.scrollBy(0, -140)); await p.waitForTimeout(500); },
    act: async (p, { at }) => { await at(1.0); await glide(p, 900, 500, 1200); await at(LEN('CK')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
