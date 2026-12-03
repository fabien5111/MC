const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const ID = fs.readFileSync('copie-id.txt', 'utf8').trim(); const ED = `https://dev.jepatisse.com/creer?id=${ID}`;
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const CHEV = p => p.locator('button[title="Replier / déplier l\'étape"]');
const replier = async p => { await p.getByText('Tout replier').click(); await p.waitForTimeout(500); };
const centre = (loc) => loc.evaluate(e => e.scrollIntoView({ block: 'center' }));
const clic = async (p, loc, ms = 700) => { await glideTo(p, loc, ms); await p.mouse.down(); await p.mouse.up(); await loc.click({ trial: false }).catch(() => {}); };
const bt = (p, nom) => p.getByRole('button', { name: nom, exact: true }).first();
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
(async () => {
  await run('CA', { url: ED,
    prep: async p => { await replier(p); await CHEV(p).nth(0).click(); await p.waitForTimeout(800); await centre(p.locator('button', { hasText: 'Ajuster les quantités' }).first()); await p.waitForTimeout(500); },
    act: async (p, { at }) => {
      const t = s => D('CA', s); const btn = p.locator('button', { hasText: 'Ajuster les quantités' }).first();
      const entete = () => p.getByText('Ajuster les quantités de cette étape').first();
      await at(t('q03') + 0.8); await glideTo(p, btn, 800);
      await at(t('q03') + 3.2); await btn.click(); await p.waitForTimeout(700);
      await entete().evaluate(e => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 160, behavior: 'smooth' }));
      await at(t('q04') + 1.2); await glideTo(p, bt(p, 'Quantité obtenue'), 700);
      await at(t('q04') + 2.8); await clic(p, bt(p, 'En trop'), 600);
      await at(t('q04') + 4.4); const champ = entete().locator('xpath=following::input[1]'); await glideTo(p, champ, 600); await champ.click(); await p.keyboard.type('2', { delay: 150 });
      await at(t('q05') + 0.4); await clic(p, bt(p, 'Poids visé'), 700);
      await at(t('q05') + 3.4); await clic(p, bt(p, 'Coefficient'), 700);
      await at(t('q05') + 5.0); const c2 = entete().locator('xpath=following::input[1]'); await glideTo(p, c2, 600); await c2.click(); await p.keyboard.type('0.9', { delay: 150 });
      await at(t('q06') + 0.4); await glideTo(p, bt(p, 'Cette étape'), 700);
      await at(t('q06') + 2.0); await clic(p, bt(p, 'Toute la recette'), 700);
      await at(t('q06') + 3.8); await glideTo(p, p.getByText(/^Aperçu$/i).first(), 700);
      await at(t('q07') + 0.4); await glideTo(p, bt(p, 'Appliquer'), 700);
      await at(t('q07') + 1.8); await bt(p, 'Appliquer').click(); await p.waitForTimeout(700);
      const ing = p.locator('input[placeholder="Ingrédient"]:visible').first(); await ing.evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      await at(t('q07') + 3.0); await glideTo(p, ing.locator('xpath=following::input[1]'), 700);
      await at(LEN('CA'));
    } });
  await run('CB1', { url: `https://dev.jepatisse.com/recette/${ID}`,
    prep: async p => {
      await p.getByRole('button', { name: /Lancer une fournée/ }).first().click(); await p.locator('label', { hasText: /diamètre/i }).first().waitFor();
      await p.getByRole('button', { name: /LANCER ET PÂTISSER/i }).click(); await p.waitForURL(/\/fournee\//, { timeout: 40000 }); await p.waitForTimeout(2500);
      fs.writeFileSync('fournee-new.txt', p.url()); console.log('nouvelle fournée:', p.url());
      await p.getByRole('button', { name: /2\s*Lemon curd/ }).first().click(); await p.waitForTimeout(1200);
      await centre(p.getByText('Remplir maintenant')); await p.waitForTimeout(500);
    },
    act: async (p, { at }) => {
      const L = D('CB1', 'q09'); const rem = p.getByText('Remplir maintenant');
      await at(L + 1.0); await glideTo(p, rem, 700);
      await at(L + 1.9); await rem.click(); await p.waitForTimeout(500);
      await at(L + 2.7); const ta = p.getByPlaceholder(/Texture, cuisson/); await glideTo(p, ta, 600); await ta.click(); await p.keyboard.type('Crème trop abondante.', { delay: 40 });
      await at(L + 4.7); const q = p.locator('input[aria-label="Écart en grammes"]:visible').first(); await glideTo(p, q, 600); await q.click(); await p.keyboard.type('60', { delay: 130 }); await p.keyboard.press('Tab');
      await at(L + 6.6); const ligne = p.getByText(/Ajouter le jus et les zestes/).nth(1); await ligne.evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      await at(L + 7.6); const ic = ligne.locator('xpath=following::button[contains(.,"edit_note")][1]'); await glideTo(p, ic, 700);
      await at(L + 8.4); await ic.click(); await p.waitForTimeout(500);
      await at(L + 9.0); const n = p.getByPlaceholder('Note sur ce geste'); await n.click(); await p.keyboard.type('Cuire 2 minutes de moins', { delay: 40 });
      await at(L + 10.3); await bt(p, 'OK').click();
      await at(LEN('CB1'));
    } });
  await run('CB2', { url: fs.existsSync('fournee-new.txt') ? fs.readFileSync('fournee-new.txt', 'utf8').trim() : 'https://dev.jepatisse.com',
    prep: async p => { await p.waitForTimeout(1500); },
    act: async (p, { at }) => {
      const L = D('CB2', 'q10');
      await at(L + 0.6); await p.getByRole('button', { name: /Marquer comme terminé/ }).first().click(); await p.waitForTimeout(1200);
      await at(L + 3.0); const pin = p.getByText('Ce que vous avez noté').first().locator('xpath=following::button[1]'); await glideTo(p, pin, 800);
      await at(L + 5.0); const gen = p.getByPlaceholder(/cuire 3 min de moins/); await glideTo(p, gen, 700); await gen.click(); await p.keyboard.type('Un peu moins de crème.', { delay: 40 });
      await at(LEN('CB2'));
    } });
  await run('CC1', { url: ED,
    prep: async p => { await replier(p); await CHEV(p).nth(1).click(); await p.waitForTimeout(900); await centre(p.getByText(/Retours de mes fournées/).first()); await p.waitForTimeout(600); },
    act: async (p, { at }) => {
      const t = s => D('CC1', s); const ret = p.getByText(/Retours de mes fournées/).first();
      await at(t('q11') + 0.6); await glideTo(p, ret, 800, 200, 0);
      await at(t('q11') + 3.4); const b = await ret.boundingBox(); await glide(p, Math.min(b.x + b.width + 200, 1500), b.y + 12, 900);
      await at(t('q12') + 0.5); const aj = p.locator('button', { hasText: 'Ajuster les ingrédients de cette étape' }).first(); await glideTo(p, aj, 800);
      await at(t('q12') + 3.2); await aj.click(); await p.waitForTimeout(900);
      const conf = p.getByRole('button', { name: 'Confirmer' }); if (await conf.count()) { await at(t('q12') + 5.0); await glideTo(p, conf.first(), 600); await conf.first().click(); await p.waitForTimeout(900); }
      await at(t('q12') + 6.6); const ing = p.locator('input[placeholder="Ingrédient"]:visible').first(); await ing.evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' })); await at(t('q12') + 7.8); await glideTo(p, ing.locator('xpath=following::input[1]'), 800);
      await at(LEN('CC1'));
    } });
  await run('CC2', { url: ED,
    prep: async p => { await replier(p); await CHEV(p).nth(1).click(); await p.waitForTimeout(900);
      await p.evaluate(() => { const e = [...document.querySelectorAll('*')].filter(x => x.children.length === 0 && /Cuire 2 minutes de moins/.test(x.textContent) && x.offsetParent).pop(); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 380); }); await p.waitForTimeout(700); },
    act: async (p, { at }) => {
      const t = s => D('CC2', s);
      const retour = () => p.getByText(/Cuire 2 minutes de moins/).last();
      const pin = () => p.getByText('Retours de mes fournées', { exact: false }).last().locator('xpath=preceding::button[1]');
      const idx = await p.locator('textarea').evaluateAll(es => es.findIndex(e => /Ajouter le jus et les zestes/.test(e.value))); const zone = p.locator('textarea').nth(idx);
      await at(t('q13') + 0.6); await glideTo(p, retour(), 800);
      await at(t('q13') + 3.0); await glideTo(p, zone, 700);
      await at(t('q13') + 3.9); await zone.click(); await p.keyboard.press('Control+A'); await p.keyboard.type("Ajouter le jus et les zestes, cuire 3 minutes jusqu'à épaississement.", { delay: 32 });
      await at(t('q14') + 0.4); await glideTo(p, pin(), 800);
      await at(t('q14') + 1.5); await pin().click(); await p.waitForTimeout(700);
      await at(t('q14') + 3.0); const ok = p.getByRole('button', { name: /Ne plus l.afficher/ }); await glideTo(p, ok, 600); await ok.click(); await p.waitForTimeout(700);
      await at(LEN('CC2'));
    } });
  await run('CEnd', { url: `https://dev.jepatisse.com/recette/${ID}`, prep: async p => { await p.waitForTimeout(700); },
    act: async (p, { at }) => { const L = D('CEnd', 'q15'); await at(L + 1.0); await glide(p, 800, 240, 900); await at(LEN('CEnd')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
