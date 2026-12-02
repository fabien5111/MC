// Tournage de « Les fournées », partie 10 : après la fournée (bureau 1920 × 1080), fournée n° 232 terminée et validée.
// Usage : node chap.js <plan> | all. SJ crée une vraie fournée (« Refaire ») : la supprimer ensuite (cleanup.sh).
const { clip, glide, glideTo } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const PL = require('./plan.json');
const CUISINE = 'https://dev.jepatisse.com/en-cuisine', RECETTE = 'https://dev.jepatisse.com/recette/414cf736-e6e6-4150-86fd-e47161b1324d', EDIT = 'https://dev.jepatisse.com/creer?id=414cf736-e6e6-4150-86fd-e47161b1324d';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const repos = async p => { await p.waitForTimeout(600); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(800); };
const vers = (p, loc, haut = 200) => loc.evaluate((e, h) => scrollTo(0, scrollY + e.getBoundingClientRect().top - h), haut).then(() => p.waitForTimeout(500));
const resume = (p, t) => p.locator('summary', { hasText: t }).first();
const ouvre = async (p, s) => { if (!(await s.evaluate(e => e.parentElement.open))) { await s.click(); await p.waitForTimeout(700); } };
const archives = async p => { const s = resume(p, 'Fournées terminées'); await vers(p, s, 250); await s.click(); await p.waitForTimeout(600); };
const carte = p => p.locator('a', { hasText: 'Macarons à la pistache' }).filter({ visible: true }).last();
(async () => {
  await run('SA', { url: CUISINE, prep: async p => { await p.waitForTimeout(800); await vers(p, resume(p, 'Fournées terminées'), 250); },
    act: async (p, { at }) => { const L = D('SA', 'q03'); const s = resume(p, 'Fournées terminées');
      await at(L + 0.8); await glideTo(p, s, 600); await ouvre(p, s);
      await at(L + 3.4); await glideTo(p, carte(p), 700);
      await at(L + 5.6); await carte(p).click(); await repos(p);
      await at(LEN('SA')); } });
  await run('SB', { url: CUISINE, prep: async p => { await archives(p); },
    act: async (p, { at }) => { const L = D('SB', 'q04'); await at(L + 0.6); await glideTo(p, p.getByText(/Fournée validée/).filter({ visible: true }).first(), 700); await at(LEN('SB')); } });
  await run('SC', { url: CUISINE, prep: async p => { await vers(p, resume(p, 'Mes réalisations'), 250); },
    act: async (p, { at }) => { const L = D('SC', 'q05'); const s = resume(p, 'Mes réalisations');
      await at(L + 0.6); await glideTo(p, s, 500); await ouvre(p, s);
      const img = p.locator('details[open] img').first(); await at(L + 2.6); await glideTo(p, img, 600);
      await at(L + 4.2); await img.click(); await p.waitForTimeout(1200);
      await at(L + 6.5); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
      await at(LEN('SC')); } });
  await run('SD', { url: RECETTE, prep: async p => { await p.waitForTimeout(800); await vers(p, resume(p, 'Retours de mes fournées'), 250); },
    act: async (p, { at }) => { const L = D('SD', 'q07'); const s = resume(p, 'Retours de mes fournées');
      await at(L + 0.8); await glideTo(p, s, 600); await ouvre(p, s);
      await at(L + 3.4); await glide(p, 960, 560, 800); await at(L + 5.8); await glide(p, 760, 640, 800);
      await at(LEN('SD')); } });
  await run('SE', { url: RECETTE, prep: async p => { await p.waitForTimeout(800); await vers(p, p.getByText('Retours de mes fournées :').first(), 320); },
    act: async (p, { at }) => { const L = D('SE', 'q08'); const r = p.getByText('Retours de mes fournées :').first();
      await at(L + 0.8); await glideTo(p, r, 700); await at(L + 3.4); await glide(p, 800, 560, 800); await at(LEN('SE')); } });
  await run('SF', { url: RECETTE, prep: async p => { await p.waitForTimeout(800); await ouvre(p, resume(p, 'Retours de mes fournées')); await vers(p, resume(p, 'Retours de mes fournées'), 250); },
    act: async (p, { at }) => { const L = D('SF', 'q09'); const lien = p.getByText(/Modifier cette étape/).first();
      await at(L + 1.0); await glide(p, 960, 480, 700); await at(L + 3.8); await glideTo(p, lien, 700); await at(LEN('SF')); } });
  await run('SG', { url: RECETTE, prep: async p => { await p.waitForTimeout(800); await vers(p, resume(p, 'Mes fournées terminées'), 250); },
    act: async (p, { at }) => { const L = D('SG', 'q10'); const a = resume(p, 'Mes fournées terminées'), b = resume(p, 'Mes réalisations de cette recette');
      await at(L + 0.6); await glideTo(p, a, 500); await ouvre(p, a);
      await at(L + 3.6); await glideTo(p, b, 500); await ouvre(p, b);
      await at(LEN('SG')); } });
  const refaire = async p => { const s = resume(p, 'Mes fournées terminées'); await vers(p, s, 250); await ouvre(p, s); await p.getByRole('button', { name: /Refaire/ }).first().click(); await p.getByText('Refaire la fournée').first().waitFor({ timeout: 15000 }); await p.waitForTimeout(600); };
  await run('SH', { url: RECETTE, prep: async p => { await p.waitForTimeout(800); const s = resume(p, 'Mes fournées terminées'); await vers(p, s, 250); await ouvre(p, s); },
    act: async (p, { at }) => { const L = D('SH', 'q12'); const b = p.getByRole('button', { name: /Refaire/ }).first();
      await at(L + 0.8); await glideTo(p, b, 700); await at(L + 2.0); await b.click(); await p.getByText('Refaire la fournée').first().waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
      await at(L + 3.8); await glide(p, 960, 520, 700); await at(LEN('SH')); } });
  await run('SI', { url: RECETTE, prep: async p => { await p.waitForTimeout(800); await refaire(p); },
    act: async (p, { at }) => { const L = D('SI', 'q13'); await at(L + 0.8); await glide(p, 960, 330, 700); await at(L + 3.2); await glide(p, 960, 650, 800); await at(L + 5.6); await glide(p, 960, 470, 800); await at(LEN('SI')); } });
  await run('SJ', { url: RECETTE, prep: async p => { await p.waitForTimeout(800); await refaire(p); await p.getByRole('button', { name: 'Refaire la fournée' }).click(); await p.waitForURL(/\/fournee\//, { timeout: 60000 }); await repos(p); await p.waitForTimeout(1500); console.log('nouvelle fournée', p.url()); },
    act: async (p, { at }) => { const L = D('SJ', 'q14'); await at(L + 1.0); await glide(p, 700, 420, 800); await at(L + 3.4); await glide(p, 760, 650, 900); await at(LEN('SJ')); } });
  const nuageLibre = p => p.locator('button[aria-label="Depuis un stockage en ligne"]').last();
  const versGrille = async p => { await p.waitForTimeout(2500); const n = nuageLibre(p); await n.evaluate(e => scrollTo(0, scrollY + e.getBoundingClientRect().top - 420)); await p.waitForTimeout(600); };
  const mesFournees = async p => { await nuageLibre(p).click(); await p.waitForTimeout(600); await p.getByText('Mes fournées', { exact: true }).last().click(); await p.getByText('Photos prises sur').waitFor({ timeout: 20000 }); await p.waitForTimeout(500); };
  await run('SK', { url: EDIT, prep: versGrille,
    act: async (p, { at }) => { const L = D('SK', 'q16'); const n = nuageLibre(p);
      await at(L + 1.4); await glide(p, 980, 360, 700); await at(L + 3.4); await glideTo(p, n, 700); await at(L + 5.2); await n.click(); await p.waitForTimeout(800); await at(LEN('SK')); } });
  await run('SL', { url: EDIT, prep: async p => { await versGrille(p); await mesFournees(p); },
    act: async (p, { at }) => { const L = D('SL', 'q17'); await at(L + 0.8); await glide(p, 960, 415, 600); await at(L + 3.0); await glide(p, 680, 560, 800); await at(L + 5.2); await glide(p, 690, 664, 600); await at(LEN('SL')); } });
  await run('SM', { url: EDIT, prep: async p => { await versGrille(p); await mesFournees(p); },
    act: async (p, { at }) => { const L = D('SM', 'q18'); const c = p.getByText('Afficher aussi les photos des autres étapes');
      await at(L + 0.5); await glideTo(p, c, 600); await c.click(); await p.waitForTimeout(800);
      await at(L + 3.0); await c.click(); await p.waitForTimeout(500); await at(LEN('SM')); } });
  await run('SN', { url: EDIT, prep: async p => { await versGrille(p); await mesFournees(p); },
    act: async (p, { at }) => { const L = D('SN', 'q19'); const img = p.locator('img[src*="realisations"]').first(); const ajouter = p.locator('button', { hasText: /^Ajouter/ }).last();
      await at(L + 0.8); await glideTo(p, img, 600); await img.click(); await p.waitForTimeout(500);
      await at(L + 2.8); await glideTo(p, ajouter, 600); await ajouter.click(); await p.waitForTimeout(1500);
      await at(L + 5.0); await glideTo(p, p.locator('button[aria-label*="nregistrer"], button:has-text("Enregistrer")').first(), 700); await at(LEN('SN')); } });
  await run('SO', { url: CUISINE, prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { await at(1.0); await glide(p, 960, 300, 800); await at(LEN('SO')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n').slice(0, 7).join(' | ')); process.exit(1); });
