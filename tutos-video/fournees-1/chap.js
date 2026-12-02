// Tournage de « Les fournées », partie 1 : lancer une fournée (macarons de Julie).
// Usage : node chap.js [LA|LB|…|all]   — LF CRÉE une fournée (adresse écrite dans fournee-id.txt), à supprimer en fin de série.
const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const FICHE = 'https://dev.jepatisse.com/recette/414cf736-e6e6-4150-86fd-e47161b1324d';
const DATE = '2026-12-05';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const ouvrir = async p => { await p.getByRole('button', { name: 'Lancer une fournée', exact: true }).first().click(); await p.waitForTimeout(1000); };
const typeSel = p => p.locator('select').filter({ has: p.locator('option', { hasText: 'Quantité à produire' }) });
const date = p => p.locator('input[type=date]');
const lab = (p, re) => p.locator('label').filter({ hasText: re }).filter({ visible: true }).first();
const qte = p => lab(p, /^quantité à produire$/i).locator('xpath=following::input[1]');
const calcul = p => p.getByText(/^Calcul/).first();
const centrer = async (p, loc) => { await loc.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500); };
const champ = async (p, loc, txt, d = 90) => { await glideTo(p, loc, 500); await loc.click(); await p.keyboard.press('Control+A'); await p.keyboard.type(txt, { delay: d }); };
const panneauRegle = async p => { await ouvrir(p); await date(p).fill(DATE); await qte(p).fill('50'); await p.waitForTimeout(600); };
(async () => {
  await run('LA', { url: FICHE, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('LA', 'q03');
      await at(L + 1.0); await glideTo(p, p.getByRole('button', { name: 'Lancer une fournée', exact: true }).first(), 700); // rail
      await at(L + 3.4); const icone = p.locator('button[title="Lancer une fournée"]').first(); await glideTo(p, icone, 800);
      await at(L + 4.8); await icone.click(); await p.waitForTimeout(800); await glideTo(p, p.getByText('TYPE D\'AJUSTEMENT').first(), 700);
      await at(LEN('LA')); } });
  await run('LB', { url: FICHE, prep: async p => { await ouvrir(p); await centrer(p, date(p)); },
    act: async (p, { at }) => { const L = D('LB', 'q04'), M = D('LB', 'q05');
      await at(L + 0.6); await glideTo(p, date(p), 700); await date(p).click(); await date(p).fill(DATE);
      await at(L + 3.5); await glide(p, 760, 640, 600);
      const orig = p.getByText("Recette d'origine", { exact: true }).filter({ visible: true }).first(); await at(M + 0.3); await glideTo(p, orig, 600); await orig.click(); await p.waitForTimeout(700);
      await at(M + 2.2); await glideTo(p, p.getByText(/64 coques/).filter({ visible: true }).first(), 700);
      await at(LEN('LB')); } });
  await run('LC', { url: FICHE, prep: async p => { await ouvrir(p); await date(p).fill(DATE); await centrer(p, typeSel(p)); },
    act: async (p, { at }) => { const L = D('LC', 'q07'), M = D('LC', 'q08');
      await at(L + 0.5); await glideTo(p, typeSel(p), 700);
      await at(L + 3.0); await glideTo(p, qte(p), 600);
      await at(M + 2.2); await champ(p, qte(p), '50', 250);
      await at(M + 4.0); await glideTo(p, calcul(p), 700);
      await at(LEN('LC')); } });
  await run('LD', { url: FICHE, prep: async p => { await panneauRegle(p); await centrer(p, typeSel(p)); },
    act: async (p, { at }) => { const L = D('LD', 'q09'), M = D('LD', 'q10'), N = D('LD', 'q11');
      await at(L + 0.4); await glideTo(p, typeSel(p), 500); await typeSel(p).selectOption({ index: 1 }); await p.waitForTimeout(500);
      const ingSel = lab(p, /^ingrédient$/i).locator('xpath=following::select[1]');
      await at(L + 2.2); await glideTo(p, ingSel, 600); await ingSel.selectOption({ label: "Blancs d'œufs" });
      await at(L + 3.6); const dispo = lab(p, /quantité disponible/i).locator('xpath=following::input[1]'); await champ(p, dispo, '130', 200);
      await at(M + 0.3); await glideTo(p, typeSel(p), 500); await typeSel(p).selectOption({ index: 2 }); await p.waitForTimeout(500);
      await at(M + 1.5); await glideTo(p, lab(p, /^coefficient$/i).locator('xpath=following::input[1]'), 600);
      await at(N + 0.3); await glideTo(p, typeSel(p), 500); await typeSel(p).selectOption({ index: 3 }); await p.waitForTimeout(500);
      await at(N + 1.8); await glideTo(p, p.locator('textarea').first(), 600);
      await at(N + 4.8); await glideTo(p, typeSel(p), 600);
      await at(LEN('LD')); } });
  await run('LE', { url: FICHE, prep: async p => { await panneauRegle(p); await centrer(p, p.getByText('+ Ajouter un commentaire').first()); },
    act: async (p, { at }) => { const L = D('LE', 'q12');
      const aj = p.getByText('+ Ajouter un commentaire').first(); await at(L + 0.6); await glideTo(p, aj, 600); await aj.click(); await p.waitForTimeout(500);
      const ta = p.locator('textarea:visible').last(); await at(L + 2.6); await glideTo(p, ta, 400); await ta.click(); await p.keyboard.type('Goûter du dimanche', { delay: 70 });
      await at(LEN('LE')); } });
  const FOURNEE = () => fs.readFileSync('fournee-id.txt', 'utf8').trim();
  // LF ne recrée pas de fournée : la création réelle (fournée n° 231, adresse dans fournee-id.txt) prenait plus de 8 s sous le voile.
  // Le clic est mimé (animation du curseur), puis la fournée existante s'ouvre.
  if (which === 'all' || which === 'LF') await run('LF', { url: FICHE, prep: async p => { await panneauRegle(p);
      await p.getByText('+ Ajouter un commentaire').first().click(); await p.waitForTimeout(400); await p.locator('textarea:visible').last().fill('Goûter du dimanche');
      await centrer(p, p.getByRole('button', { name: /Lancer et préparer/i })); },
    act: async (p, { at }) => { const L = D('LF', 'q14'); const b = p.getByRole('button', { name: /Lancer et préparer/i });
      await at(L + 0.5); await glideTo(p, b, 700);
      await p.evaluate(() => { const c = document.getElementById('__cur'); c.style.transform = 'scale(.7)'; setTimeout(() => c.style.transform = 'scale(1)', 180); }); await p.waitForTimeout(250);
      await p.goto(FOURNEE() + '?mode=preparer', { waitUntil: 'networkidle' });
      const pl = p.locator('h2, h3', { hasText: 'Planning de préparation' }).first(); await centrer(p, pl).catch(() => {});
      await at(L + 3.6); await glideTo(p, pl, 700).catch(() => {});
      await at(L + 5.4); await glideTo(p, p.locator('h2, h3', { hasText: 'Liste totale des ingrédients' }).first(), 700).catch(() => {});
      await at(LEN('LF')); } });
  await run('LG', { url: FICHE, prep: async p => { await panneauRegle(p); await centrer(p, p.getByRole('button', { name: /Lancer et pâtisser/i })); },
    act: async (p, { at }) => { const L = D('LG', 'q15');
      await at(L + 0.6); await glideTo(p, p.getByRole('button', { name: /Lancer et pâtisser/i }), 700);
      await at(L + 3.4); await p.goto(FOURNEE() + '?mode=patisser', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
      const pat = p.getByText('Pâtisser', { exact: true }).filter({ visible: true }).first();
      const pre = p.getByRole('button', { name: 'Préparer', exact: true }).or(p.getByRole('link', { name: 'Préparer', exact: true })).first();
      await at(L + 4.6); { const b = await pre.boundingBox(); await glide(p, b.x + b.width + 48, b.y + b.height / 2, 600); } // onglet « Pâtisser », juste à droite
      await at(L + 6.2); await glideTo(p, pre, 600);
      await at(LEN('LG')); } });
  if (which === 'all' || which === 'LH') await run('LH', { url: FOURNEE() + '?mode=preparer', prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('LH', 'q16');
      await at(L + 1.2); await glideTo(p, p.getByText(/^Fournée du/).first(), 800);
      await at(L + 4.0); await glideTo(p, p.getByText("Voir la recette d'origine").first(), 800);
      await at(LEN('LH')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
