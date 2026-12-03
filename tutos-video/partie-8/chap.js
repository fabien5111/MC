const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const ID = fs.readFileSync('copie-id.txt', 'utf8').trim(); const ED = `https://dev.jepatisse.com/creer?id=${ID}`;
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const centre = (loc) => loc.evaluate(e => e.scrollIntoView({ block: 'center' }));
const bt = (p, nom) => p.getByRole('button', { name: nom, exact: true }).first();
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const PROP = p => p.getByText(/Proposition de l.IA/i).first();
(async () => {
  await run('P1', { url: ED, prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { const L = D('P1', 'q03');
      await at(L + 0.3); await glide(p, 1200, 400, 600);
      await p.evaluate(() => window.scrollTo({ top: 1500, behavior: 'smooth' }));
      await at(L + 2.2); await p.evaluate(() => window.scrollTo({ top: 3000, behavior: 'smooth' }));
      await at(LEN('P1')); } });
  await run('P2', { url: ED,
    prep: async p => { const b = p.getByText('Description rapide').first().locator('xpath=following::button[contains(.,"Proposer avec")][1]'); await centre(b); await p.waitForTimeout(700); },
    act: async (p, { at }) => { const t = s => D('P2', s);
      const b = p.getByText('Description rapide').first().locator('xpath=following::button[contains(.,"Proposer avec")][1]');
      await at(t('q04') + 1.2); await glideTo(p, b, 800);
      await at(t('q05') + 0.4); await b.click();
      await PROP(p).waitFor({ timeout: 40000 }); console.log('proposition à', Date.now() % 100000);
      await PROP(p).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'smooth' })); await p.waitForTimeout(900);
      const ta = PROP(p).locator('xpath=following::textarea[1]'); await glideTo(p, ta, 700);
      for (const [k, n, d] of [['Ajouter', 0.5, 0], ['Remplacer', 2.1, 0], ['Annuler', 3.7, 0]]) { await at(t('q06') + n); const x = p.getByRole('button', { name: k, exact: true }); if (await x.count()) await glideTo(p, x.first(), 700); else console.log('bouton absent', k); }
      await at(LEN('P2')); } });
  await run('P3', { url: ED,
    prep: async p => { const b = p.getByText('Conseils de dégustation et de conservation').first().locator('xpath=following::button[contains(.,"Proposer avec")][1]'); await centre(b); await p.waitForTimeout(700); },
    act: async (p, { at }) => { const L = D('P3', 'q07');
      const b = p.getByText('Conseils de dégustation et de conservation').first().locator('xpath=following::button[contains(.,"Proposer avec")][1]');
      await at(L + 0.3); await glideTo(p, b, 800); await at(L + 1.4); await b.click();
      const t0 = Date.now(); await PROP(p).waitFor({ timeout: 90000 }); console.log('P3 proposition après', (Date.now() - t0) / 1000, 's'); await p.waitForTimeout(600);
      await PROP(p).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'smooth' })); await p.waitForTimeout(900);
      const ta = PROP(p).locator('xpath=following::textarea[1]'); const bb = await ta.boundingBox(); await glide(p, bb.x + 500, bb.y + 60, 800);
      await at(LEN('P3') - 1.5); await glide(p, bb.x + 700, bb.y + 62, 900);
      await at(LEN('P3')); } });
  await run('P4', { url: ED, prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at, t: tps }) => { const t = s => D('P4', s);
      const r = p.getByRole('button', { name: /Compléter avec/ }).first();
      await at(t('q09') + 2.0); await glideTo(p, r, 900); await at(t('q09') + 4.2); await r.click(); await p.waitForTimeout(900);
      await at(t('q10') + 0.1); await glideTo(p, p.getByText(/Coût :/).first(), 700);
      const l = p.getByRole('button', { name: /Lancer · / }); await at(t('q10') + 1.0); await glideTo(p, l, 700); await at(t('q10') + 2.2); await l.click(); const ta = tps();
      await p.getByText(/Proposition générée par IA/).first().waitFor({ timeout: 60000 }); const tb = tps(); console.log('résultats prêts après', (tb - ta).toFixed(1), 's');
      const coupe = Math.max(0, (tb - 0.2) - (ta + 0.8)); fs.writeFileSync('P4.cut.json', JSON.stringify({ A: ta + 0.8, B: tb - 0.2 }));
      await p.waitForTimeout(500);
      const cbs = p.locator('input[type="checkbox"]:visible'); const n = await cbs.count(); const reste = LEN('P4') + coupe - tps() - 1.8; const per = Math.max(0.3, reste / Math.max(1, n));
      for (let i = 0; i < n; i++) { const dep = tps(); await glideTo(p, cbs.nth(i), 500); await p.waitForTimeout(Math.max(0, per * 1000 - (tps() - dep) * 1000)); }
      await glideTo(p, p.getByRole('button', { name: /Ajouter la sélection/ }), 700);
      await at(LEN('P4') + coupe); } });
  await run('P5', { url: 'https://dev.jepatisse.com/reglages', prep: async p => { await p.waitForTimeout(1200); const c = p.getByText('Crédits IA (crédits / mois)').first(); if (!(await c.isVisible())) { await p.getByText(/Mon forfait/).first().click(); await p.waitForTimeout(700); } await centre(p.getByText('Crédits IA (crédits / mois)').first()); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('P5', 'q13');
      await at(L + 1.0); await glideTo(p, p.getByText('Crédits IA (crédits / mois)').first(), 900);
      await at(L + 3.6); const h = p.getByText(/Historique des crédits IA/).first(); await centre(h); await glideTo(p, h, 700); await h.click(); await p.waitForTimeout(700);
      await p.evaluate(() => { const e = [...document.querySelectorAll('*')].find(x => x.children.length === 0 && /Période en cours/.test(x.textContent)); const ul = e.parentElement.parentElement.querySelector('ul'); let n = 0; [...ul.children].forEach(li => { if (/rendus|échec/.test(li.textContent) || n >= 5) li.style.display = 'none'; else n++; }); });
      await p.evaluate(() => { const e = [...document.querySelectorAll('*')].find(x => x.children.length === 0 && /Période en cours/.test(x.textContent)); e && e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }); await p.waitForTimeout(900);
      await at(L + 5.6); const tot = p.getByText(/crédits IA utilisés/).first(); await glideTo(p, tot, 800);
      await at(L + 6.8); const l1 = p.getByText(/Rédaction d.un texte par IA/).first(); await glideTo(p, l1, 800);
      await at(LEN('P5')); } });
  await run('P6', { url: ED, prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { await at(1.0); await glide(p, 900, 500, 900); await at(LEN('P6')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
