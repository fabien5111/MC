// Tournage de « Les fournées », partie 8 : photos et commentaires en mode Pâtisser (vue téléphone), fournée n° 232 (macarons), n° 234 pour PE.
// Usage : node chap.js <plan> | all. Lancer ./reset.sh avant chaque plan qui écrit (PC, PD, PF, PH).
const { clip, glide, glideTo } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const PL = require('./plan.json');
const URL = 'https://dev.jepatisse.com/fournee/232?mode=patisser', URL2 = 'https://dev.jepatisse.com/fournee/234?mode=patisser';
const DEMO = process.env.DEMO_PHOTO;
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, { mobile: true, ...o }); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const repos = async p => { await p.waitForTimeout(600); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(800); };
const vers = (p, loc, haut = 120) => loc.evaluate((e, h) => scrollTo(0, scrollY + e.getBoundingClientRect().top - h), haut).then(() => p.waitForTimeout(500));
const tuile = p => p.locator('[aria-label="Ajouter des photos"]').first();
const noter = (p, n) => p.getByRole('button', { name: 'Noter sur « ' + n + ' »' });
const fin = p => p.locator('h3', { hasText: /Fin d.étape/ }).first();
const commentaire = p => p.locator('textarea[placeholder^="Texture"]').first();
async function ajouterPhoto(p) { await vers(p, tuile(p), 300); await tuile(p).click(); await p.waitForTimeout(500);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('button', { name: /Choisir dans la galerie/ }).click()]);
  await fc.setFiles(DEMO); await p.waitForTimeout(5000); await repos(p); }
(async () => {
  await run('PA', { url: URL, prep: async p => { await vers(p, tuile(p), 300); },
    act: async (p, { at }) => { const L = D('PA', 'q03'); await at(L + 0.6); await glideTo(p, tuile(p), 700); await at(LEN('PA')); } });
  await run('PB', { url: URL, prep: async p => { await vers(p, tuile(p), 300); },
    act: async (p, { at }) => { const L = D('PB', 'q04');
      await at(L + 0.3); await glideTo(p, tuile(p), 500); await tuile(p).click(); await p.waitForTimeout(600);
      await at(L + 1.8); await glideTo(p, p.getByRole('button', { name: /Prendre une photo/ }).first(), 500);
      await at(L + 3.3); await glideTo(p, p.getByRole('button', { name: /Choisir dans la galerie/ }), 500);
      await at(L + 5.6); await glideTo(p, p.getByRole('button', { name: /Coller l.image copiée/ }), 600);
      await at(L + 7.2); await glideTo(p, p.getByRole('button', { name: /stockage en ligne/ }), 500);
      await at(LEN('PB')); } });
  await run('PC', { url: URL, prep: async p => { await ajouterPhoto(p); await vers(p, tuile(p), 330); },
    act: async (p, { at }) => { const L = D('PC', 'q05');
      await at(L + 0.6); await glideTo(p, p.locator('button[aria-label*="odifier"], button:has(span:text("edit"))').first(), 600);
      await at(L + 2.6); await glideTo(p, p.locator('button:has(span:text("delete"))').first(), 600);
      await at(LEN('PC')); } });
  await run('PD', { url: URL, prep: async p => { await ajouterPhoto(p); await vers(p, tuile(p), 400); },
    act: async (p, { at }) => { const L = D('PD', 'q06'); await at(L + 0.6); await glide(p, 100, 560, 600); await at(L + 2.4); await glide(p, 300, 700, 700); await at(LEN('PD')); } });
  await run('PE', { url: URL2, prep: async p => { await p.waitForTimeout(500); await vers(p, p.locator('h3', { hasText: 'Ingrédients' }).first(), 520); },
    act: async (p, { at }) => { const L = D('PE', 'q07'); await at(L + 0.6); await glide(p, 215, 300, 700); await at(L + 3.0); await glide(p, 215, 480, 800); await at(LEN('PE')); } });
  await run('PF', { url: URL, prep: async p => { await vers(p, p.locator('h3', { hasText: 'Ingrédients' }).first(), 130); },
    act: async (p, { at }) => { const A = D('PF', 'q09'), B = D('PF', 'q10'), C = D('PF', 'q11');
      const okBtn = () => p.getByRole('button', { name: 'OK', exact: true }).first();
      const g1 = p.getByRole('button', { name: 'Noter sur ce geste' }).first();
      await at(A + 0.4); await glideTo(p, noter(p, 'Sucre glace'), 500); await noter(p, 'Sucre glace').click(); await p.waitForTimeout(500);
      const note = p.getByPlaceholder(/Note \(ex/); await at(A + 1.3); await glideTo(p, note, 400); await note.pressSequentially('Trop sucré', { delay: 70 });
      await at(A + 2.8); await glideTo(p, okBtn(), 400); await okBtn().click(); await repos(p);
      await at(A + 4.2); await glideTo(p, g1, 500); await g1.click(); await p.waitForTimeout(500);
      const n2 = p.getByPlaceholder('Note sur ce geste'); await at(A + 5.1); await glideTo(p, n2, 400); await n2.pressSequentially('Tamiser 2 fois', { delay: 70 });
      await at(A + 6.6); await glideTo(p, okBtn(), 400); await okBtn().click(); await repos(p);
      await at(B + 0.4); await glide(p, 215, 330, 700); await at(B + 2.4); await glide(p, 215, 560, 700);
      await at(C + 0.3); await glideTo(p, noter(p, 'Sucre glace'), 400); await noter(p, 'Sucre glace').click(); await p.waitForTimeout(500);
      const q = p.locator('input[inputmode="decimal"], input[type="number"]').first(); await at(C + 1.2); await glideTo(p, q, 400); await q.fill('230');
      await at(C + 2.7); await glideTo(p, okBtn(), 400); await okBtn().click(); await repos(p);
      await at(LEN('PF')); } });
  await run('PH', { url: URL, prep: async p => { await vers(p, fin(p), 150); },
    act: async (p, { at }) => { const A = D('PH', 'q13'), B = D('PH', 'q14');
      const rm = p.getByRole('button', { name: 'Remplir maintenant' }); await at(A + 0.3); if (await rm.count()) { await glideTo(p, rm, 400); await rm.click(); await p.waitForTimeout(500); }
      await at(A + 1.2); await glideTo(p, commentaire(p), 500); await commentaire(p).click(); await commentaire(p).pressSequentially('Coques un peu craquelées : baisser le four.', { delay: 60 });
      await at(B + 0.3); const num = commentaire(p).locator('xpath=following::input[1]'); await glideTo(p, num, 500); await num.click(); await num.pressSequentially('15', { delay: 120 }); await num.blur(); await repos(p);
      await at(LEN('PH')); } });
  await run('PJ', { url: URL, prep: async p => { await vers(p, fin(p), 150); const rm = p.getByRole('button', { name: 'Remplir maintenant' }); if (await rm.count()) { await rm.click(); await p.waitForTimeout(500); } },
    act: async (p, { at }) => { const L = D('PJ', 'q15'); await at(L + 0.8); await glide(p, 215, 520, 800); await at(L + 3.4); await glide(p, 215, 400, 800); await at(LEN('PJ')); } });
  await run('PK', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { await at(1.0); await glide(p, 215, 300, 800); await at(LEN('PK')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n').slice(0, 7).join(' | ')); process.exit(1); });
