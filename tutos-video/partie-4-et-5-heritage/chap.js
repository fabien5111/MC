const { clip, glide, glideTo, sleep } = require('./rec');
const P = require('./plan'); const fs = require('fs');
const { dur, G, L, ch1, ch2a, ch3, ch4b, len } = P;
const ID = fs.readFileSync('copie-id.txt', 'utf8').trim();
const ED = `https://dev.jepatisse.com/creer?id=${ID}`;
const CHEV = p => p.locator('button[title="Replier / déplier l\'étape"]').first();
const JOUR = p => p.locator('label', { hasText: /À préparer le jour J/i }).locator('xpath=following::input[1]');
const BOX = p => p.locator('label', { hasText: /peut être préparée à l'avance/i }).locator('xpath=preceding::input[@type="checkbox"][1] | self::*//input[@type="checkbox"]').first();
const SELS = p => p.locator('select').filter({ hasText: /Pas d'ajustement pour cette/ });
const smooth = loc => loc.evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' }));
const save = async p => { await p.getByRole('button', { name: /Enregistrer en brouillon/ }).first().click().catch(() => {}); await p.waitForTimeout(4500); };
const which = process.argv[2] || 'all';
const run = async (name, o) => { if (which !== 'all' && which !== name) return; const r = await clip(name, o); console.log(name, 'prévu', len[name].toFixed(2), 'filmé', r.dur.toFixed(2)); };
(async () => {
  await run('C1', {
    url: ED,
    prep: async p => { await p.getByText('Tout replier').click(); await p.waitForTimeout(500); await p.locator('input[placeholder^="Titre de l\'étape"]').first().scrollIntoViewIfNeeded(); await p.mouse.wheel(0, 250); await p.waitForTimeout(600); },
    act: async (p, { at }) => {
      await at(L + 0.2); await glideTo(p, p.locator('input[placeholder^="Titre de l\'étape"]').first(), 600);
      await at(L + 1.0); const c = CHEV(p); await glideTo(p, c, 500); await p.mouse.down(); await p.mouse.up(); await sleep(500); await p.mouse.wheel(0, 430);
      await at(L + 2.8); await glideTo(p, JOUR(p), 800);
      await at(L + ch1[4] + 4.3); await JOUR(p).click(); await p.keyboard.type('1', { delay: 150 });
      await at(len.C1);
      return { after: save };
    },
  });
  await run('C2a', {
    url: ED,
    prep: async p => { await p.getByText('Tout replier').click(); await p.waitForTimeout(500); await CHEV(p).click(); await p.waitForTimeout(600); await JOUR(p).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(700); },
    act: async (p, { at }) => {
      await at(L + 0.6); await glideTo(p, BOX(p), 800);
      await at(L + ch2a[6] + dur(6) - 2.7); await p.mouse.down(); await p.mouse.up(); await BOX(p).check();
      await at(L + ch2a[7] + 2.0); const note = p.getByPlaceholder(/Précisions : conservation/); await glideTo(p, note, 600); await note.click(); await p.keyboard.type('3 jours au frais, filmée au contact', { delay: 40 });
      await at(L + ch2a[8] + 1.4); await glideTo(p, JOUR(p), 600);
      await at(L + ch2a[8] + 3.3); await glideTo(p, BOX(p), 600);
      await at(len.C2a);
      return { after: save };
    },
  });
  await run('C2b1', {
    url: 'https://dev.jepatisse.com/carnet?scope=mine&q=copie',
    prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { const card = p.locator(`a[href^="/recette/${ID}"]`).last(); await at(L + 0.3); await glideTo(p, card, 900, 0, -60); await at(len.C2b1); },
  });
  await run('C2b2', {
    url: `https://dev.jepatisse.com/recette/${ID}`,
    prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { await at(0.3); await p.getByText('3 jours au frais').first().evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' })); await at(len.C2b2); },
  });
  await run('C3', {
    url: ED,
    prep: async p => { await p.getByText('Tout déplier').click(); await p.waitForTimeout(1800); console.log('selects ajustement:', await SELS(p).count()); await SELS(p).nth(0).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(700); },
    act: async (p, { at }) => {
      const s = SELS(p);
      await at(L + 0.3); await glideTo(p, s.nth(0), 700);
      await at(L + 3.2); await smooth(s.nth(1)); await sleep(900); await glideTo(p, s.nth(1), 600);
      await at(L + ch3[12] + 0.2); await glideTo(p, s.nth(1), 400, 40, 0);
      await at(L + ch3[13] + 0.2); await smooth(s.nth(0)); await sleep(1000); await glideTo(p, s.nth(0), 700);
      await at(L + ch3[14] + 0.2); await smooth(s.nth(2)); await sleep(1000); await glideTo(p, s.nth(2), 700);
      await at(L + ch3[14] + 3.4); await s.nth(2).selectOption('aucun').catch(() => s.nth(2).selectOption({ index: 2 }));
      await at(len.C3);
    },
  });
  await run('C4a', {
    url: `https://dev.jepatisse.com/recette/${ID}`,
    prep: async p => { await p.getByRole('button', { name: /Lancer une fournée/ }).first().click(); await p.getByText('Ajuster par moule').waitFor(); await p.locator('label', { hasText: /diamètre/i }).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(800); },
    act: async (p, { at }) => {
      const dia = p.locator('label', { hasText: /diamètre/i }).locator('xpath=following::input[1]'), hau = p.locator('label', { hasText: /hauteur/i }).locator('xpath=following::input[1]');
      await at(L + 1.4); await glideTo(p, dia, 600); await dia.click(); await p.keyboard.type('28', { delay: 130 });
      await at(L + 3.0); await glideTo(p, hau, 450); await hau.click(); await p.keyboard.type('2', { delay: 130 });
      await at(L + 4.2); const go = p.getByRole('button', { name: /LANCER LA FOURNÉE/i }); await glideTo(p, go, 600); await go.click();
      await at(len.C4a);
    },
  });
  await run('C4b', {
    url: fs.readFileSync('fournee-url.txt', 'utf8').trim(),
    prep: async p => { await p.waitForTimeout(900); },
    act: async (p, { at }) => {
      await at(L + 0.4); await glide(p, 900, 330, 800);
      await at(L + 2.6); await p.evaluate(() => window.scrollBy({ top: 330, behavior: 'smooth' }));
      await at(L + ch4b[18] + 0.4); await p.evaluate(() => window.scrollBy({ top: 620, behavior: 'smooth' }));
      await at(L + ch4b[18] + 5.0); await p.evaluate(() => window.scrollBy({ top: 420, behavior: 'smooth' }));
      await at(len.C4b);
    },
  });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
