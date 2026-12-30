const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const NEW = 'https://dev.jepatisse.com/creer'; const PHOTO = 'photo.jpg';
const centre = (loc) => loc.evaluate(e => e.scrollIntoView({ block: 'center' }));
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const slotTxt = p => p.getByText(/Photo principale de la recette/).first();
const nuage = p => p.locator('button', { hasText: 'cloud_download' }).first();
const coller = p => p.locator('button', { hasText: 'content_paste' }).first();
const deposer = async p => { await p.locator('input[type=file]').first().setInputFiles(PHOTO); await p.getByRole('button', { name: 'Valider', exact: true }).waitFor({ timeout: 15000 }); };
(async () => {
  await run('CA', { url: 'https://dev.jepatisse.com/carnet', prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { const L = D('CA', 'q03'); const b = p.getByRole('button', { name: /Créer/ }).first();
      await at(L + 1.0); await glideTo(p, b, 800); await at(L + 2.2); await b.click(); await p.waitForTimeout(500);
      await at(L + 3.4); await glideTo(p, p.getByText('Créer une recette').first(), 700);
      await at(L + 6.0); await glideTo(p, p.getByText('Importer une recette').first(), 700);
      await at(L + 8.2); await glideTo(p, p.getByText('Créer un projet').first(), 700);
      await at(L + 11.2); const c = p.getByText('Créer une recette').first(); await glideTo(p, c, 700); await at(L + 12.4); await c.click();
      await at(LEN('CA')); } });
  await run('CB', { url: NEW, prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { const L = D('CB', 'q04');
      const it = n => p.locator('a, button', { hasText: n }).filter({ visible: true }).first();
      await at(L + 1.2); await glideTo(p, it('Taille / Portions'), 800); await at(L + 2.4); await it('Taille / Portions').click(); await p.waitForTimeout(600);
      await at(L + 4.0); await glideTo(p, it('Étapes'), 800); await at(L + 5.0); await it('Étapes').click(); await p.waitForTimeout(600);
      await at(LEN('CB')); } });
  await run('CC', { url: NEW, prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { const t = s => D('CC', s);
      const ti = p.getByPlaceholder('Le Saint-Honoré Traditionnel'); await at(t('q06') + 0.0); await glideTo(p, ti, 500); await ti.click(); await p.keyboard.type('Le Saint-Honoré Traditionnel', { delay: 35 });
      const pub = p.getByRole('button', { name: 'Publique', exact: true }); const pri = p.getByRole('button', { name: 'Privée', exact: true });
      await at(t('q07') + 0.4); await glideTo(p, pub, 700); await at(t('q07') + 1.6); await pub.click();
      await at(t('q07') + 4.6); await glideTo(p, pri, 700); await at(t('q07') + 5.6); await pri.click();
      await at(t('q08') + 0.2); await glideTo(p, pub, 600); await at(t('q08') + 1.0); await pub.click();
      await at(LEN('CC')); } });
  await run('CD', { url: NEW, prep: async p => { await centre(p.getByText('Catégories et tags').first()); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CD', 'q10'); const add = p.getByRole('button', { name: /Ajouter un tag/ });
      await at(L + 0.8); await glideTo(p, add, 700); await at(L + 1.8); await add.click(); await p.waitForTimeout(500);
      await at(L + 3.4); await p.keyboard.type('tarte', { delay: 140 }); await p.waitForTimeout(600);
      const opt = p.locator('label', { hasText: 'Tartes' }).first();
      await at(L + 6.0); await glideTo(p, opt, 700); await at(L + 7.0); await opt.click();
      await at(LEN('CD')); } });
  await run('CE', { url: NEW, prep: async p => { await centre(p.getByPlaceholder(/Décrivez votre recette/)); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CE', 'q12'); const d = p.getByPlaceholder(/Décrivez votre recette/);
      await at(L + 0.6); await glideTo(p, d, 700); await d.click(); await p.keyboard.type('Une tarte croustillante et gourmande, parfaite pour terminer un repas.', { delay: 32 });
      await at(L + 5.2); await glideTo(p, p.getByPlaceholder(/Cyril Lignac/), 700); await at(L + 6.6); await glideTo(p, p.getByPlaceholder(/^https/).first(), 700);
      await at(LEN('CE')); } });
  await run('CF1', { url: NEW, prep: async p => { await centre(slotTxt(p)); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CF1', 'q14'); const n = nuage(p);
      await at(L + 1.0); await glideTo(p, n, 800); await at(L + 2.4); await n.click(); await p.waitForTimeout(900);
      await at(LEN('CF1')); } });
  await run('CF2', { url: NEW, prep: async p => { await centre(slotTxt(p)); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CF2', 'q15');
      await at(L + 0.6); await glideTo(p, coller(p), 700);
      await at(L + 2.0); await deposer(p);
      await at(L + 3.8); const v = p.getByRole('button', { name: 'Valider', exact: true }); await glideTo(p, v, 600); await v.click(); await p.waitForTimeout(600);
      const non = p.getByRole('button', { name: 'Non', exact: true }); await non.waitFor({ timeout: 8000 }); await at(L + 5.0); await glideTo(p, non, 500); await non.click();
      await at(LEN('CF2')); } });
  await run('CF3', { url: NEW, prep: async p => { await centre(slotTxt(p)); await p.waitForTimeout(400); await deposer(p); await p.getByRole('button', { name: 'Valider', exact: true }).click(); await p.getByRole('button', { name: 'Non', exact: true }).click(); await p.waitForTimeout(1500); await p.evaluate(() => window.scrollBy(0, 0)); },
    act: async (p, { at }) => { const L = D('CF3', 'q16');
      const pen = p.locator('button', { hasText: /^edit$/ }).filter({ visible: true }).first();
      await at(L + 0.1); await glideTo(p, pen, 500); await at(L + 0.7); await pen.click(); await p.waitForTimeout(500);
      const zi = p.locator('button', { hasText: 'zoom_in' }), rr = p.locator('button', { hasText: 'rotate_right' }), rl = p.locator('button', { hasText: 'rotate_left' });
      await at(L + 1.4); await glideTo(p, zi, 350); await zi.click();
      await at(L + 2.2); await glideTo(p, rr, 300); await rr.click(); await at(L + 2.9); await glideTo(p, rl, 250); await rl.click();
      const v = p.getByRole('button', { name: 'Valider', exact: true }); await at(L + 3.5); await glideTo(p, v, 350); await v.click();
      const non = p.getByRole('button', { name: 'Non', exact: true }); await non.waitFor({ timeout: 8000 }); await at(L + 6.0); await glideTo(p, non, 500); await at(L + 7.0); await non.click(); await p.waitForTimeout(600);
      await at(LEN('CF3')); } });
  await run('CG', { url: NEW, prep: async p => { const ti = p.getByPlaceholder('Le Saint-Honoré Traditionnel'); await ti.click(); await p.keyboard.type('Le Saint-Honoré Traditionnel'); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('CG', 'q18');
      const sv = p.locator('a, button', { hasText: 'Enregistrer en brouillon' }).filter({ visible: true }).first(); const qu = p.locator('a, button', { hasText: 'Quitter' }).filter({ visible: true }).first();
      await at(L + 1.0); await glideTo(p, sv, 800); await at(L + 2.2); await sv.click(); await p.waitForTimeout(4000);
      await at(L + 5.0); await glideTo(p, qu, 700); await at(L + 6.4); await qu.click(); await p.waitForTimeout(800);
      await at(LEN('CG')); } });
  await run('CH', { url: 'https://dev.jepatisse.com/carnet', prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { const L = D('CH', 'q19'); await at(L + 1.0); await glide(p, 600, 600, 900); await at(LEN('CH')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
