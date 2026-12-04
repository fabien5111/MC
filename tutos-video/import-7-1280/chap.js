// Partie 7 « Vérifier et créer la recette » — vue 1280×720 rendue en 1920×1080 (skill tuto-video, « Vue de tournage »).
// ATTENTION : P4 CRÉE UNE VRAIE RECETTE (import 261) sur le compte de Julie. À ne lancer qu'une fois : cree.txt garde son identifiant.
const { clip, glide, glideTo, sleep, vue } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';
const IDS = JSON.parse(fs.readFileSync('ids.json', 'utf8'));
const R_VERIF = BASE + '/relecture/' + IDS.photos;      // import 255 : plans de vérification, jamais converti
const R_CREE = BASE + '/relecture/261';                  // import 261 : une seule alerte d'unité (citrons jaunes), converti en P4
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const NAV = 110;
const haut = async (p, loc, marge = NAV) => { await loc.evaluate((e, m) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - m), marge); await p.waitForTimeout(500); };
const doux = async (p, loc, marge = NAV) => { await loc.evaluate((e, m) => window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - m, behavior: 'smooth' }), marge); await p.waitForTimeout(1100); };
const H = (p, re) => p.getByRole('heading', { name: re }).first();
const creeId = () => (fs.existsSync('cree.txt') ? fs.readFileSync('cree.txt', 'utf8').trim() : '0');
(async () => {
  await run('P1', { url: R_VERIF, prep: async p => { await p.waitForTimeout(1000); await haut(p, H(p, /Récapitulatif des ingrédients/), NAV + 10); },
    act: async (p, { at }) => { const t = s => D('P1', s);
      await at(t('s03') + 0.8); await glideTo(p, H(p, /Récapitulatif des ingrédients/), 800, 250);
      await at(t('s03') + 3.4); await glideTo(p, p.getByText('165 g', { exact: true }).first(), 800);
      await at(t('s03') + 5.7); await glideTo(p, p.getByText('90 g', { exact: true }).first(), 700);
      await at(t('s03') + 7.4); await glideTo(p, p.getByText('75 g', { exact: true }).first(), 700);
      await at(t('s04') + 0.6); await glideTo(p, p.getByText("Blancs d'œufs").first(), 800);
      await at(t('s04') + 4.4); await glideTo(p, p.getByText('Lemon curd', { exact: true }).last(), 800);
      await at(LEN('P1')); } });
  await run('P2', { url: R_VERIF, prep: async p => { await p.waitForTimeout(1000); await haut(p, H(p, /Conseils de dégustation et de conservation/), NAV + 10); },
    act: async (p, { at }) => { const t = s => D('P2', s);
      const ta = p.locator('textarea').filter({ hasText: /frais/ }).first();
      await at(t('s06') + 0.8); await glideTo(p, ta, 800, -300).catch(() => glide(p, vue.cx, vue.cy, 800));
      await at(t('s06') + 4.2); await glideTo(p, ta, 900, 300, -8).catch(() => {});
      await at(t('s06') + 7.4); await glideTo(p, p.getByRole('button', { name: /Proposer avec l.IA · 2 crédits/ }).last(), 800);
      await at(t('s07') + 0.1); await doux(p, H(p, /Indications globales/), NAV + 20);
      await p.addStyleTag({ content: '#__cur{background:rgba(255,255,255,.55)!important;border-color:#fff!important}' });
      const tuile = re => p.getByText(re).last();
      for (const [re, d] of [[/^Réalisation$/i, 2.2], [/^Attente$/i, 3.0], [/^Cuisson$/i, 3.8], [/^Temps total$/i, 4.6], [/^Rendement$/i, 5.6], [/^Nombre d.étapes$/i, 6.5]]) { await at(t('s07') + d); await glideTo(p, tuile(re), 500, 30, 30).catch(() => {}); }
      await at(LEN('P2')); } });
  await run('P3', { url: R_VERIF, prep: async p => { await p.waitForTimeout(1000); await haut(p, H(p, /Indications globales/), NAV + 20); },
    act: async (p, { at }) => { const t = s => D('P3', s);
      const b = nom => p.getByRole('button', { name: nom }).first();
      await at(t('s09') + 0.8); await glide(p, vue.cx - 250, vue.cy, 800);
      await at(t('s09') + 5.2); await glideTo(p, b(/Créer la recette dans mon carnet/), 700);
      await at(t('s09') + 7.2); await glideTo(p, b(/Enregistrer les corrections/), 600);
      await at(t('s09') + 9.0); await glideTo(p, b(/^Quitter$/), 600);
      await at(t('s09') + 10.6); await glideTo(p, b(/Abandonner l.import/), 600);
      await at(LEN('P3')); } });
  // ── CRÉATION RÉELLE ──
  await run('P4', { url: R_CREE, prep: async p => { if (fs.existsSync('cree.txt')) throw new Error('Recette déjà créée (cree.txt) : ne pas relancer P4');
      await p.waitForTimeout(1000);
      const unite = nom => p.locator(`input[value="${nom}"]`).first().locator('xpath=following::input[1]').locator('xpath=following::select[1]');
      for (const nom of ['Œufs', "Blancs d'œufs"]) { const s = unite(nom); if (await s.count() && (await s.inputValue()) === '') await s.selectOption({ label: 'unité(s)' }); }
      await haut(p, H(p, /Indications globales/), NAV + 20); },
    act: async (p, { at, t: tps }) => { const t = s => D('P4', s);
      const rail = nom => p.getByRole('button', { name: nom }).first();
      await at(t('s10') + 0.3); await glideTo(p, rail(/Créer la recette dans mon carnet/), 800);
      await at(t('s10') + 1.9); await rail(/Créer la recette dans mon carnet/).click(); await p.waitForTimeout(700);
      await at(t('s11') + 0.4); await glide(p, vue.cx, vue.cy - 60, 600);
      await at(t('s11') + 2.4); const ok = p.getByRole('button', { name: /^OK$/ }).first(); await glideTo(p, ok, 500); await ok.click(); await p.waitForTimeout(900);
      const cit = p.locator('input[value="Citrons jaunes"]').first(); const sel = cit.locator('xpath=following::input[1]').locator('xpath=following::select[1]');
      await at(t('s11') + 4.2); await glideTo(p, sel, 800);
      await at(t('s11') + 5.8); await sel.selectOption({ label: 'unité(s)' }); await p.waitForTimeout(300);
      await at(t('s11') + 6.6); await glideTo(p, rail(/Créer la recette dans mon carnet/), 700);
      await at(t('s12') - 0.5); await rail(/Créer la recette dans mon carnet/).click(); await p.waitForTimeout(600);
      await at(t('s12') + 0.5); await glide(p, vue.cx, vue.cy - 60, 600);
      const conf = p.getByRole('button', { name: /^Confirmer$/ }).first();
      await at(t('s12') + 2.2); await glideTo(p, conf, 600);
      await at(t('s12') + 3.2); await conf.click(); const ta = tps();
      await p.waitForURL(/\/creer\?id=/, { timeout: 90000 }); const tb = tps();
      fs.writeFileSync('cree.txt', new globalThis.URL(p.url()).searchParams.get('id'));   // écrit AVANT tout autre geste : la recette existe maintenant
      console.log('recette créée', creeId(), '| attente', (tb - ta).toFixed(1), 's');
      fs.writeFileSync('P4.cut.json', JSON.stringify({ A: ta + 0.8, B: tb - 0.2 })); const coupe = Math.max(0, (tb - 0.2) - (ta + 0.8));
      await p.waitForLoadState('networkidle').catch(() => {});
      await at(LEN('P4') + coupe); } });
  await run('P5', { url: BASE + '/creer?id=' + creeId(), prep: async p => { await p.waitForTimeout(1500); },
    act: async (p, { at }) => { await at(0.8); await glideTo(p, p.locator('input[value="Tarte au citron meringuée"]').first(), 800, 200);
      await at(3.4); await glide(p, vue.cx, vue.cy + 100, 900); await at(LEN('P5')); } });
  await run('P6', { url: BASE + '/importer', prep: async p => { await p.waitForTimeout(1000);
      await p.evaluate(() => { document.querySelectorAll('*').forEach(e => { if (e.children.length === 0 && /^Tarte au citron meringuée$/.test(e.textContent.trim())) { let r = e; while (r.parentElement && !r.querySelector('a[href^="/relecture/"], a[href^="/recette/"]')) r = r.parentElement; if (!/Vérifiée/.test(r.innerText)) r.style.display = 'none'; } }); });
      await haut(p, p.getByText('Mes imports').first(), NAV + 20); },
    act: async (p, { at }) => { const t = s => D('P6', s);
      const lien = p.locator(`a[href*="${creeId()}"]`).first(); const ligne = lien.locator('xpath=ancestor::*[.//text()[contains(.,"Vérifiée")]][1]');
      await at(t('s14') + 0.8); await glideTo(p, p.getByText('Mes imports').first(), 800, 120);
      await at(t('s14') + 2.6); await glideTo(p, ligne.getByText('Vérifiée').first(), 800);
      await at(t('s14') + 4.6); await glideTo(p, lien, 800);
      await at(LEN('P6')); } });
  await run('P7', { url: BASE + '/carnet', prep: async p => { await p.waitForTimeout(1200); },
    act: async (p, { at }) => { const id = creeId();
      await at(0.8); const carte = p.locator(`a[href*="${id}"]`).first(); await carte.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'smooth' })); await p.waitForTimeout(1000);
      await at(2.4); await glideTo(p, carte, 900); await at(LEN('P7')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
