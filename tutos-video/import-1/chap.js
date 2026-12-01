const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';
const TEXTE = fs.readFileSync('../import-commun/sources/tarte-texte.txt', 'utf8');
const PDF = require('path').resolve('../import-commun/sources/tarte-citron-meringuee.pdf');
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const importer = async p => { await p.locator('textarea').first().fill(TEXTE); await p.getByRole('button', { name: /Importer · / }).first().click();
  await p.getByText('Relire et créer la recette').waitFor({ timeout: 120000 }); await p.waitForTimeout(800); };
(async () => {
  await run('P1', { url: BASE + '/carnet', prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { const t = s => D('P1', s);
      const cr = p.getByRole('button', { name: /Créer/ }).first();
      await at(t('s03') + 0.6); await glideTo(p, cr, 800); await at(t('s03') + 1.8); await cr.click(); await p.waitForTimeout(500);
      const lien = p.getByRole('menuitem', { name: /Importer une recette/ }).first(); await glideTo(p, lien, 700);
      await at(t('s03') + 3.6); await lien.click(); await p.waitForURL(/\/importer/); await p.waitForLoadState('networkidle');
      await at(t('s04') + 0.8); for (const [n, d] of [['Texte collé', 1.0], ['PDF', 2.6], ['Photo', 4.2]]) { await at(t('s04') + d); await glideTo(p, p.getByRole('button', { name: n, exact: true }).first(), 600); }
      await at(LEN('P1')); } });
  await run('P2', { url: BASE + '/importer', prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at, t: tps }) => { const t = s => D('P2', s);
      const ta = p.locator('textarea').first();
      await at(t('s06') + 1.0); await glideTo(p, ta, 800); await at(t('s06') + 3.0); await ta.click();
      await at(t('s06') + 4.6); await ta.fill(TEXTE); await ta.evaluate(e => { e.scrollTop = 0; });
      await at(t('s07') + 0.2); const b = await ta.boundingBox(); await glide(p, b.x + 120, b.y + 40, 500);
      await at(t('s07') + 1.0); await glide(p, b.x + 160, b.y + 150, 900); await ta.evaluate(e => e.scrollTo({ top: 220, behavior: 'smooth' }));
      await at(t('s07') + 2.6); await glide(p, b.x + 140, b.y + 250, 900);
      const bi = p.getByRole('button', { name: /Importer · / }).first();
      await at(t('s08') + 0.4); await glideTo(p, bi, 800);
      await at(t('s08') + 5.2); await glideTo(p, p.getByText(/il vous en reste/).first(), 800);
      const dep = p.getByRole('button', { name: /Depuis/ }).first();
      await at(t('s09') + 0.5); await glideTo(p, dep, 800); await at(t('s09') + 2.0); await dep.click(); await p.waitForTimeout(1500);
      await at(t('s09') + 4.6); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      await at(t('s10') + 0.1); await glideTo(p, bi, 600); await at(t('s10') + 0.5); await bi.click(); const ta0 = tps();
      await p.getByText('Relire et créer la recette').waitFor({ timeout: 120000 }); const tb = tps(); console.log('lecture IA', (tb - ta0).toFixed(1), 's');
      fs.writeFileSync('P2.cut.json', JSON.stringify({ A: ta0 + 0.8, B: tb - 0.2 })); const coupe = Math.max(0, (tb - 0.2) - (ta0 + 0.8));
      await p.waitForTimeout(600); await glide(p, 960, 900, 700);
      await at(LEN('P2') + coupe); } });
  await run('P3', { url: BASE + '/importer', prep: async p => { await p.waitForTimeout(800); },
    act: async (p, { at }) => { const t = s => D('P3', s);
      await at(t('s12') + 0.3); await glideTo(p, p.getByRole('button', { name: 'PDF', exact: true }).first(), 700); await at(t('s12') + 1.2); await p.getByRole('button', { name: 'PDF', exact: true }).first().click(); await p.waitForTimeout(500);
      const zone = p.getByText(/Déposez un PDF/).first(); await at(t('s12') + 2.4); await glideTo(p, zone, 800);
      await at(t('s13') + 0.6); await glideTo(p, p.getByText(/lue dans votre navigateur/).first(), 900);
      await at(t('s13') + 4.5); await glideTo(p, p.getByText(/Les photos qu.il contient|photos qu.il contient|40 pages/).first(), 900).catch(() => {});
      await at(t('s14') + 0.3); await p.locator('input[type=file]').first().setInputFiles(PDF); await p.waitForTimeout(500);
      await at(t('s14') + 1.5); await glide(p, 880, 412, 800);
      await at(LEN('P3')); } });
  await run('P4', { url: BASE + '/importer', prep: async p => { await importer(p); await p.evaluate(() => window.scrollTo(0, 250)); await p.waitForTimeout(600); },
    act: async (p, { at }) => { const t = s => D('P4', s);
      await at(t('s16') + 0.6); await glideTo(p, p.getByText('Tarte au citron meringuée').first(), 800);
      await at(t('s16') + 2.2); await glideTo(p, p.getByText(/3 étapes/).first(), 800);
      await at(t('s16') + 4.0); await glideTo(p, p.getByText(/À vérifier à la relecture/i).first(), 800);
      const l = p.getByText('Relire et créer la recette').first();
      await at(t('s17') + 0.3); await glideTo(p, l, 800); await at(t('s17') + 2.2); await l.click(); await p.waitForURL(/relecture/); await p.waitForLoadState('networkidle');
      await at(LEN('P4')); } });
  await run('P5', { url: BASE + '/importer', prep: async p => { await p.waitForTimeout(800);
      await p.evaluate(() => { const rows = [...document.querySelectorAll('a[href^="/relecture/"]')].map(a => a.closest('li,div')).filter(Boolean); const vus = new Set(); document.querySelectorAll('*').forEach(e => { if (e.children.length === 0 && /^Tarte au citron meringuée$/.test(e.textContent.trim())) { let r = e; while (r.parentElement && !r.querySelector('a[href^="/relecture/"]')) r = r.parentElement; if (vus.size) r.style.display = 'none'; vus.add(r); } }); });
      await p.getByText('Mes imports').first().evaluate(e => { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -300); }); await p.waitForTimeout(600); },
    act: async (p, { at }) => { const t = s => D('P5', s);
      await at(t('s18') + 0.6); await glideTo(p, p.getByText('Mes imports').first(), 800);
      await at(t('s18') + 2.6); await glideTo(p, p.getByText(/conservés 30 jours/).first(), 900);
      await at(t('s18') + 5.0); await glideTo(p, p.getByText(/reste dans votre carnet/).first(), 900, 100);
      await at(t('s19') + 0.5); await glideTo(p, p.getByText('Tarte au citron meringuée').first(), 900);
      await at(LEN('P5')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
