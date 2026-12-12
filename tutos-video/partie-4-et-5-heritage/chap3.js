const { clip, glide, glideTo, sleep } = require('./rec');
const P = require('./plan2'); const fs = require('fs');
const { dur, G, L, c1, c2a, c3, c4b, len } = P;
const ID = fs.readFileSync('copie-id.txt', 'utf8').trim();
const ED = `https://dev.jepatisse.com/creer?id=${ID}`;
const CHEV = p => p.locator('button[title="Replier / déplier l\'étape"]').first();
const JOUR = p => p.locator('label', { hasText: /À préparer le jour J/i }).locator('xpath=following::input[1]');
const BOX = p => p.locator('label', { hasText: /peut être préparée à l'avance/i }).locator('xpath=preceding::input[@type="checkbox"][1] | self::*//input[@type="checkbox"]').first();
const NOTE = p => p.getByPlaceholder(/Précisions : conservation/);
const SELS = p => p.locator('select').filter({ hasText: /Pas d'ajustement pour cette/ });
const smooth = loc => loc.evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' }));
const save = async p => { await p.getByRole('button', { name: /Enregistrer en brouillon/ }).first().click().catch(() => {}); await p.waitForTimeout(12000); };
const box = (p, fn, arg) => p.evaluate(fn, arg); // bounding box utilitaire
const glidePt = async (p, pt, ms = 700) => glide(p, pt.x, pt.y, ms);
const which = process.argv[2] || 'all';
const run = async (name, o) => { if (which !== 'all' && which !== name) return; const r = await clip(name, o); console.log(name, 'prévu', len[name].toFixed(2), 'filmé', r.dur.toFixed(2)); };
(async () => {
  await run('C1', { url: ED,
    prep: async p => { await p.getByText('Tout replier').click(); await p.waitForTimeout(500); await p.locator('input[placeholder^="Titre de l\'étape"]').first().scrollIntoViewIfNeeded(); await p.mouse.wheel(0, 250); await p.waitForTimeout(600); },
    act: async (p, { at }) => {
      await at(L + 0.2); await glideTo(p, p.locator('input[placeholder^="Titre de l\'étape"]').first(), 600);
      await at(L + 1.0); await glideTo(p, CHEV(p), 500); await p.mouse.down(); await p.mouse.up(); await sleep(500); await p.mouse.wheel(0, 430);
      await at(L + 2.8); await glideTo(p, JOUR(p), 800);
      await at(L + c1.s04 + 4.3); await JOUR(p).click(); await p.keyboard.type('1', { delay: 150 });
      await at(len.C1); return { after: save };
    } });
  await run('C2a', { url: ED,
    prep: async p => { await p.getByText('Tout replier').click(); await p.waitForTimeout(500); await CHEV(p).click(); await p.waitForTimeout(600); await JOUR(p).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(700); },
    act: async (p, { at }) => {
      await at(L + 0.6); await glideTo(p, BOX(p), 800);
      await at(L + dur('s06') - 2.7); await p.mouse.down(); await p.mouse.up(); await BOX(p).check();
      await at(L + c2a.s07 + 2.0); const n = NOTE(p); await glideTo(p, n, 600); await n.click(); await p.keyboard.type('3 jours au frais, filmée au contact', { delay: 40 });
      await at(len.C2a); return { after: save };
    } });
  await run('C2d', { url: ED,
    prep: async p => { await p.getByText('Tout replier').click(); await p.waitForTimeout(500); await CHEV(p).click(); await p.waitForTimeout(600); await JOUR(p).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(700); },
    act: async (p, { at }) => {
      await at(L + 1.8); await glideTo(p, JOUR(p), 800);
      await at(L + 6.0); await glideTo(p, BOX(p), 800);
      await at(L + 10.5); await glideTo(p, NOTE(p), 800);
      await at(L + 14.0); await glideTo(p, BOX(p), 700);
      await at(len.C2d);
    } });
  await run('C2b1', { url: 'https://dev.jepatisse.com/carnet?scope=mine&q=copie',
    prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => {
      const pic = await p.evaluate(id => { const a = document.querySelector(`a[href^="/recette/${id}"]`); let n = a; for (let i = 0; i < 8 && n; i++) { n = n.parentElement; const ic = n && [...n.querySelectorAll('.material-symbols-outlined')].find(e => (e.textContent || '').trim() === 'event_upcoming'); if (ic) { const r = ic.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; } } return null; }, ID);
      const card = p.locator(`a[href^="/recette/${ID}"]`).last();
      await at(L + 0.3); await glideTo(p, card, 800, 0, -60);
      await at(L + 1.8); if (pic) await glidePt(p, pic, 800);
      await at(len.C2b1);
    } });
  await run('C2b2', { url: `https://dev.jepatisse.com/recette/${ID}`,
    prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => {
      await at(0.3); await p.getByText('3 jours au frais').first().evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      await at(1.6); const r = await p.getByText('3 jours au frais').first().boundingBox(); if (r) await glide(p, r.x + 40, r.y + r.height / 2, 800);
      await at(len.C2b2);
    } });
  await run('C2c', { url: `https://dev.jepatisse.com/recette/${ID}`,
    prep: async p => { await p.waitForTimeout(600); },
    act: async (p, { at }) => {
      await at(L + 0.3); await p.evaluate(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => /Planning de préparation/i.test(e.textContent)); window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - 150, behavior: 'smooth' }); });
      await at(L + 1.8);
      const pt = await p.evaluate(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => /Planning de préparation/i.test(e.textContent)); const ic = [...h.parentElement.querySelectorAll('.material-symbols-outlined')].find(e => (e.textContent || '').trim() === 'event_upcoming'); const r = ic.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      await glidePt(p, pt, 900);
      await at(L + 4.2); await glidePt(p, { x: pt.x + 330, y: pt.y + 40 }, 900);
      await at(L + 6.4); await glidePt(p, pt, 800);
      await at(len.C2c);
    } });
  await run('C3', { url: ED,
    prep: async p => { await p.getByText('Tout déplier').click(); await p.waitForTimeout(1800); console.log('selects ajustement:', await SELS(p).count()); await SELS(p).nth(0).evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(700); },
    act: async (p, { at }) => {
      const s = SELS(p);
      await at(L + 0.3); await glideTo(p, s.nth(0), 700);
      await at(L + 3.4); await smooth(s.nth(1)); await sleep(900); await glideTo(p, s.nth(1), 600);
      await at(L + c3.s12 + 0.3); await glideTo(p, s.nth(1), 400, 40, 0);
      await at(L + c3.s13 + 0.2); await smooth(s.nth(0)); await sleep(1000); await glideTo(p, s.nth(0), 700);
      await at(L + c3.s14 + 0.2); await smooth(s.nth(3)); await sleep(1000); await glideTo(p, s.nth(3), 700);
      await at(len.C3);
    } });
  await run('C4a', { url: `https://dev.jepatisse.com/recette/${ID}`,
    prep: async p => { await p.getByRole('button', { name: /Lancer une fournée/ }).first().click(); await p.locator('label', { hasText: /diamètre/i }).first().waitFor(); await p.locator('label', { hasText: /diamètre/i }).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(800); },
    act: async (p, { at }) => {
      const dia = p.locator('label', { hasText: /diamètre/i }).locator('xpath=following::input[1]'), hau = p.locator('label', { hasText: /hauteur/i }).locator('xpath=following::input[1]');
      await at(L + 0.8); await glideTo(p, dia, 600); await dia.click(); await p.keyboard.type('28', { delay: 130 });
      await at(L + 2.6); await glideTo(p, hau, 450); await hau.click(); await p.keyboard.type('2', { delay: 130 });
      await at(L + 6.0); const calc = p.getByText(/^Calcul/).first(); await glideTo(p, calc, 600); await calc.click();
      await at(L + 8.0); const det = p.getByText(/Pâtes et glaçages suivent/).first(); await glideTo(p, det, 700, -120, 0);
      await at(L + 11.0); await glideTo(p, det, 700, 160, 0);
      await at(len.C4a);
      return { after: async pg => { await pg.getByRole('button', { name: /LANCER ET PRÉPARER/i }).click(); await pg.waitForURL(/\/fournee\//, { timeout: 40000 }); await pg.waitForTimeout(2500); fs.writeFileSync('fournee-url.txt', pg.url()); console.log('fournée:', pg.url()); } };
    } });
  await run('C4b', { url: fs.existsSync('fournee-url.txt') ? fs.readFileSync('fournee-url.txt', 'utf8').trim() : 'https://dev.jepatisse.com',
    prep: async p => { await p.waitForTimeout(1000); },
    act: async (p, { at }) => {
      const ys = await p.evaluate(() => [...new Set([...document.querySelectorAll('*')].filter(e => e.children.length === 0 && /^COEF\.?$/i.test(e.textContent.trim())).map(e => Math.round(e.getBoundingClientRect().y + scrollY)).filter(y => y > 0))].sort((a, b) => a - b));
      console.log('tables Coef aux y:', JSON.stringify(ys));
      const go = y => p.evaluate(v => window.scrollTo({ top: v, behavior: 'smooth' }), y - 330);
      await at(L + 0.6); if (ys[0]) await go(ys[0]);
      await at(L + 2.4); await glide(p, 1100, 560, 900);
      await at(L + 5.0); if (ys[1]) await go(ys[1]);
      await at(L + 6.6); await glide(p, 1100, 580, 900);
      await at(L + 9.3); if (ys[3]) await go(ys[3]);
      await at(L + 10.8); await glide(p, 1100, 560, 900);
      await at(L + c4b.n05); await p.evaluate(() => window.scrollTo({ top: 380, behavior: 'smooth' }));
      await at(len.C4b);
    } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
