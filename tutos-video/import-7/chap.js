const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';
const URL = BASE + '/relecture/238';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const haut = async (p, loc, marge = 140) => { await loc.evaluate(e => e.scrollIntoView({ block: 'start' })); await p.evaluate(m => window.scrollBy(0, -m), marge); await p.waitForTimeout(500); };
const doux = async (p, loc, marge = 140) => { await loc.evaluate((e, m) => window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - m, behavior: 'smooth' }), marge); await p.waitForTimeout(1100); };
const H = (p, re) => p.getByRole('heading', { name: re }).first();
const creerId = () => (fs.existsSync('cree.txt') ? fs.readFileSync('cree.txt', 'utf8').trim() : '0');
(async () => {
  await run('P1', { url: URL, prep: async p => { await p.waitForTimeout(1000); await haut(p, H(p, /Récapitulatif des ingrédients/), 120); },
    act: async (p, { at }) => { const t = s => D('P1', s);
      const sec = H(p, /Récapitulatif des ingrédients/).locator('xpath=ancestor::*[.//a or .//text()[contains(.,"Beurre")]][1]');
      await at(t('s03') + 0.8); await glideTo(p, H(p, /Récapitulatif des ingrédients/), 800, 150);
      await at(t('s03') + 3.4); await glideTo(p, p.getByText('165 g', { exact: true }).first(), 800);
      await at(t('s03') + 5.7); await glideTo(p, p.getByText('90 g', { exact: true }).first(), 700);
      await at(t('s03') + 7.4); await glideTo(p, p.getByText('75 g', { exact: true }).first(), 700);
      await at(t('s04') + 0.6); await glideTo(p, p.getByText('Blancs d\'œufs').first(), 800);
      await at(t('s04') + 2.4); await glideTo(p, p.getByText(/^Œuf$/).first(), 800).catch(() => {});
      const lien = p.getByText('Lemon curd', { exact: true }).last();
      await at(t('s04') + 4.4); await glideTo(p, lien, 800);
      await at(LEN('P1')); } });
  await run('P2', { url: URL, prep: async p => { await p.waitForTimeout(1000); await haut(p, H(p, /Conseils de dégustation et de conservation/), 130); },
    act: async (p, { at }) => { const t = s => D('P2', s);
      const ta = p.locator('textarea').filter({ hasText: /À servir bien frais/ }).first();
      await at(t('s06') + 0.8); await glideTo(p, ta, 800, -200);
      await at(t('s06') + 4.2); await glideTo(p, ta, 900, 250, -8);
      await at(t('s06') + 7.4); await glideTo(p, p.getByRole('button', { name: /Proposer avec l.IA · 2 crédits/ }).last(), 800);
      const ind = H(p, /Indications globales/);
      await p.addStyleTag({ content: '#__cur{background:rgba(255,255,255,.55)!important;border-color:#fff!important}' });
      await at(t('s07') + 0.1); await doux(p, ind, 160);
      const tuile = re => p.getByText(re).last();
      await at(t('s07') + 2.2); await glideTo(p, tuile(/^Réalisation$/i), 600, 30, 30);
      await at(t('s07') + 3.0); await glideTo(p, tuile(/^Attente$/i), 500, 30, 30);
      await at(t('s07') + 3.8); await glideTo(p, tuile(/^Cuisson$/i), 500, 30, 30);
      await at(t('s07') + 4.6); await glideTo(p, tuile(/^Temps total$/i), 500, 30, 30);
      await at(t('s07') + 5.6); await glideTo(p, tuile(/^Rendement$/i), 500, 30, 30);
      await at(t('s07') + 6.5); await glideTo(p, tuile(/^Nombre d.étapes$/i), 500, 30, 30);
      await at(LEN('P2')); } });
  await run('P3', { url: URL, prep: async p => { await p.waitForTimeout(1000); await haut(p, H(p, /Indications globales/), 160); },
    act: async (p, { at }) => { const t = s => D('P3', s);
      const b = nom => p.getByRole('button', { name: nom }).first();
      await at(t('s09') + 0.8); await glide(p, 400, 500, 800);
      await at(t('s09') + 5.2); await glideTo(p, b(/Créer la recette dans mon carnet/), 700);
      await at(t('s09') + 7.2); await glideTo(p, b(/Enregistrer les corrections/), 600);
      await at(t('s09') + 9.0); await glideTo(p, b(/^Quitter$/), 600);
      await at(t('s09') + 10.6); await glideTo(p, b(/Abandonner l.import/), 600);
      await at(LEN('P3')); } });
  await run('P4', { url: BASE + '/relecture/239', prep: async p => { await p.waitForTimeout(1000);
      const bouton = await p.getByRole('button', { name: /Créer la recette dans mon carnet|Voir la recette créée/ }).first().getAttribute('aria-label');
      if (!/Créer la recette/.test(bouton)) throw new Error('Import 239 déjà converti en recette : ne pas filmer P4');
      const unite = nom => p.locator(`input[value="${nom}"]`).first().locator('xpath=following::input[1]').locator('xpath=following::select[1]');
      for (const nom of ['Œufs', "Blancs d'œufs"]) { const s = unite(nom); if ((await s.inputValue()) === '') await s.selectOption({ label: 'unité(s)' }); }
      await haut(p, H(p, /Indications globales/), 160); },
    act: async (p, { at }) => { const t = s => D('P4', s);
      const rail = nom => p.getByRole('button', { name: nom }).first();
      await at(t('s10') + 0.3); await glideTo(p, rail(/Créer la recette dans mon carnet/), 800);
      await at(t('s10') + 1.9); await rail(/Créer la recette dans mon carnet/).click(); await p.waitForTimeout(700);
      await at(t('s11') + 0.4); await glide(p, 960, 500, 600);
      await at(t('s11') + 2.4); const ok = p.getByRole('button', { name: /^OK$/ }).first(); await glideTo(p, ok, 500); await ok.click(); await p.waitForTimeout(900);
      const cit = p.locator('input[value="Citrons jaunes"]').first(); const sel = cit.locator('xpath=following::input[1]').locator('xpath=following::select[1]');
      await at(t('s11') + 4.2); await glideTo(p, sel, 800);
      await at(t('s11') + 5.8); await sel.selectOption({ label: 'unité(s)' }); await p.waitForTimeout(300);
      await at(t('s11') + 6.6); await glideTo(p, rail(/Créer la recette dans mon carnet/), 700);
      await at(t('s12') - 0.5); await rail(/Créer la recette dans mon carnet/).click(); await p.waitForTimeout(600);
      await at(t('s12') + 0.5); await glide(p, 960, 500, 600);
      await at(t('s12') + 2.2); await glideTo(p, p.getByRole('button', { name: /^Confirmer$/ }).first(), 600);
      // pas de clic sur « Confirmer » : la création a été filmée séparément (recette cree.txt)
      await at(LEN('P4')); } });
  await run('P5', { url: BASE + '/creer?id=' + creerId(), prep: async p => { await p.waitForTimeout(1500); },
    act: async (p, { at }) => { await at(0.8); await glideTo(p, p.locator('input[value="Tarte au citron meringuée"]').first(), 800, 150);
      await at(3.4); await glide(p, 980, 700, 900); await at(LEN('P5')); } });
  await run('P6', { url: BASE + '/importer', prep: async p => { await p.waitForTimeout(1000);
      await p.evaluate(() => { document.querySelectorAll('*').forEach(e => { if (e.children.length === 0 && /^Tarte au citron meringuée$/.test(e.textContent.trim())) { let r = e; while (r.parentElement && !r.querySelector('a[href^="/relecture/"], a[href^="/recette/"]')) r = r.parentElement; if (!/Vérifiée/.test(r.innerText)) r.style.display = 'none'; } }); });
      await haut(p, p.getByText('Mes imports').first(), 120); },
    act: async (p, { at }) => { const t = s => D('P6', s);
      const lien = p.locator(`a[href="/recette/${creerId()}"], a[href*="${creerId()}"]`).first();
      const ligne = lien.locator('xpath=ancestor::*[.//text()[contains(.,"Vérifiée")]][1]');
      await at(t('s14') + 0.8); await glideTo(p, p.getByText('Mes imports').first(), 800, 120);
      await at(t('s14') + 2.6); await glideTo(p, ligne.getByText('Vérifiée').first(), 800);
      await at(t('s14') + 4.6); await glideTo(p, lien, 800);
      await at(LEN('P6')); } });
  await run('P7', { url: BASE + '/carnet', prep: async p => { await p.waitForTimeout(1200); },
    act: async (p, { at }) => { const id = creerId();
      await at(0.8); const carte = p.locator(`a[href*="${id}"]`).first(); await carte.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'smooth' })); await p.waitForTimeout(1000);
      await at(2.4); await glideTo(p, carte, 900); await at(LEN('P7')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
