// Partie 2 « Importer depuis des photos » — vue 1280×720 rendue en 1920×1080 (skill tuto-video, « Vue de tournage »).
// Coûte des crédits IA : P3 (8 crédits) et P4 (import préparé hors caméra, 8 crédits).
const { clip, glide, glideTo, sleep, vue } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const path = require('path'); const PL = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';
const IDS = JSON.parse(fs.readFileSync('ids.json', 'utf8'));
const PHOTOS = ['../import-commun/photos/cahier-page-1.jpg', '../import-commun/photos/cahier-page-2.jpg'].map(f => path.resolve(f));
const MONTRE = 'file://' + path.resolve('../import-commun/sources/montre-vue.html');
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const NAV = 110;
const haut = async (p, loc, marge = NAV) => { await loc.evaluate((e, m) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - m), marge); await p.waitForTimeout(500); };
const ongletPhoto = async p => { await p.getByRole('button', { name: 'Photo', exact: true }).first().click(); await p.waitForTimeout(500); };
const deposer = async p => { await p.locator('input[type=file][multiple]').first().setInputFiles(PHOTOS); await p.waitForTimeout(1800); };
const importer = async p => { await ongletPhoto(p); await deposer(p); await p.getByRole('button', { name: /Importer · / }).first().click();
  await p.getByText('Relire et créer la recette').waitFor({ timeout: 240000 }); await p.waitForTimeout(800); };
(async () => {
  await run('P1', { url: MONTRE, prep: async p => { await p.waitForTimeout(600); },
    act: async (p, { at }) => { const t = s => D('P1', s); const im = p.locator('img');
      await at(t('s03') + 0.6); await glideTo(p, im.nth(0), 900, -40, -165);
      await at(t('s03') + 3.2); await glideTo(p, im.nth(0), 900, 80, 100);
      await at(t('s03') + 5.6); await glideTo(p, im.nth(0), 800, -55, 220);
      await at(t('s04') + 0.8); await glideTo(p, im.nth(1), 900, -65, -185);
      await at(t('s04') + 4.5); await glideTo(p, im.nth(1), 900, 90, 175);
      await at(LEN('P1')); } });
  await run('P2', { url: BASE + '/importer', prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { const t = s => D('P2', s);
      const tab = p.getByRole('button', { name: 'Photo', exact: true }).first();
      await at(t('s06') + 0.3); await glideTo(p, tab, 700); await at(t('s06') + 1.0); await tab.click(); await p.waitForTimeout(400);
      const zone = p.getByText(/Déposez vos photos/).first(); await glideTo(p, zone, 800);
      await at(t('s06') + 3.6); await deposer(p);
      await haut(p, p.getByText(/cahier-page-1/).first(), 320);
      await at(t('s06') + 5.2); await glide(p, vue.cx, vue.cy, 700);
      const co = p.getByRole('button', { name: /Coller/ }).first(), dep = p.getByRole('button', { name: /Depuis/ }).first();
      await at(t('s07') + 0.7); await glideTo(p, co, 800);
      await at(t('s07') + 3.9); await glideTo(p, dep, 800); await at(t('s07') + 5.4); await dep.click(); await p.waitForTimeout(1500);
      await at(t('s07') + 8.0); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      await at(t('s08') + 0.4); await glideTo(p, p.getByText(/cahier-page-1/).first(), 800, -150);
      const bas = p.locator('button[title="Descendre"]').first();
      await at(t('s08') + 3.0); await glideTo(p, bas, 700); await at(t('s08') + 3.7); await bas.click(); await p.waitForTimeout(400);
      await at(t('s08') + 5.0); await glideTo(p, bas, 500); await bas.click(); await p.waitForTimeout(400);
      await at(t('s08') + 6.2); await glideTo(p, p.locator('button[title="Retirer cette photo"]').first(), 700);
      await at(LEN('P2')); } });
  await run('P3', { url: BASE + '/importer', prep: async p => { await ongletPhoto(p); await deposer(p); await haut(p, p.getByText(/cahier-page-1/).first(), 230); await p.waitForTimeout(400); },
    act: async (p, { at, t: tps }) => { const t = s => D('P3', s);
      const bi = p.getByRole('button', { name: /Importer · / }).first();
      await at(t('s10') + 0.8); await glideTo(p, bi, 900);
      await at(t('s10') + 5.4); await glideTo(p, p.getByText(/il vous en reste/).first(), 800);
      await at(t('s11') + 0.2); await glideTo(p, bi, 600); await at(t('s11') + 0.7); await bi.click(); const ta = tps();
      await p.getByText('Relire et créer la recette').waitFor({ timeout: 240000 }); const tb = tps(); console.log('lecture IA', (tb - ta).toFixed(1), 's');
      fs.writeFileSync('P3.cut.json', JSON.stringify({ A: ta + 0.8, B: tb - 0.2 })); const coupe = Math.max(0, (tb - 0.2) - (ta + 0.8));
      await p.waitForTimeout(600); await haut(p, p.getByText(/Recette importée en/).first(), NAV + 20); await glide(p, vue.cx, vue.cy + 100, 700);
      await at(LEN('P3') + coupe); } });
  await run('P4', { url: BASE + '/importer', prep: async p => { await importer(p); await haut(p, p.getByText(/Recette importée en/).first(), NAV + 20); await p.waitForTimeout(400); },
    act: async (p, { at }) => { const t = s => D('P4', s);
      const alerte = p.getByText(/Recette lue depuis 2 photos/).first();
      await at(t('s13') + 1.0); await glideTo(p, alerte, 900, -250);
      await at(t('s13') + 5.0); await glideTo(p, alerte, 900, 250);
      await at(t('s14') + 0.8); await glideTo(p, p.getByText(/À vérifier à la relecture/i).first(), 900, 120, 55);
      const l = p.getByText('Relire et créer la recette').first();
      await at(t('s14') + 3.4); await glideTo(p, l, 800); await at(t('s14') + 5.0); await l.click(); await p.waitForURL(/relecture/); await p.waitForLoadState('networkidle');
      await at(LEN('P4')); } });
  await run('P5', { url: BASE + '/relecture/' + IDS.photos, prep: async p => { await p.waitForTimeout(1500); },
    act: async (p, { at }) => { await at(0.8); await glide(p, vue.cx + 100, vue.cy - 130, 900); await at(3.2); await glide(p, vue.cx, vue.cy + 60, 900); await at(LEN('P5')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
