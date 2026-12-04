// Partie 4 « La taille, la difficulté et les ustensiles » — vue 1280×720 rendue en 1920×1080 (skill tuto-video, « Vue de tournage »).
const { clip, glide, glideTo, sleep, vue } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const IDS = JSON.parse(fs.readFileSync('ids.json', 'utf8')); const RELECTURE = 'https://dev.jepatisse.com/relecture/' + IDS.photos;
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const NAV = 110;
const haut = async (p, loc, marge = NAV) => { await loc.evaluate((e, m) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - m), marge); await p.waitForTimeout(500); };
const taille = p => p.getByText(/Taille \/ nombre de portions/i).first();
const radio = (p, re) => p.getByText(re).first();
(async () => {
  await run('P1', { url: RELECTURE, prep: async p => { await p.waitForTimeout(1000); await haut(p, taille(p)); },
    act: async (p, { at }) => { const t = s => D('P1', s);
      const r1 = radio(p, /Par nombre d.unités/), r2 = radio(p, /Par type de moule/), r3 = radio(p, /Description libre/);
      await at(t('s03') + 1.0); await glideTo(p, p.getByText('• 1 cercle de 22 cm').first(), 900);
      await at(t('s03') + 6.0); await glideTo(p, r1, 800); await at(t('s03') + 7.2); await glideTo(p, r2, 700); await at(t('s03') + 8.2); await glideTo(p, r3, 700);
      await at(t('s04') + 0.6); await glideTo(p, r1, 700); await at(t('s04') + 4.8); await r1.click(); await p.waitForTimeout(500);
      const nb = p.getByPlaceholder('ex : 6').locator('visible=true').first();
      await at(t('s04') + 7.2); await glideTo(p, nb, 700); await at(t('s04') + 8.6); await glideTo(p, p.locator('select').filter({ hasText: 'unité(s)' }).first(), 700);
      await at(t('s05') + 0.4); await glideTo(p, r2, 700); await at(t('s05') + 4.2); await r2.click(); await p.waitForTimeout(600);
      const sel = p.locator('select').filter({ hasText: 'Choisir le type de moule' }).first();
      const champ = nom => p.getByText(nom, { exact: true }).first().locator('xpath=following::input[1]');
      await at(t('s05') + 6.2); await glideTo(p, sel, 800); await at(t('s05') + 7.4); await sel.selectOption({ label: 'Cercle à tarte' }); await p.waitForTimeout(500);
      await at(t('s05') + 8.2); await glideTo(p, champ('Nombre'), 700);
      await at(t('s05') + 9.4); await glideTo(p, champ('Diamètre'), 700);
      await at(t('s05') + 10.6); await glideTo(p, champ('Hauteur'), 700);
      await at(t('s05') + 12.6); await champ('Nombre').fill('1');
      await at(t('s05') + 13.3); await champ('Diamètre').fill('22');
      await at(t('s05') + 14.0); await champ('Hauteur').fill('2');
      await at(t('s06') + 0.8); await glideTo(p, sel, 700);
      await at(t('s06') + 4.6); await glideTo(p, r3, 800);
      const comp = p.getByText(/Complément d.informations sur les quantités/).first();
      const ta = p.locator('textarea').filter({ hasText: '1 cercle de 22 cm' }).first();
      await at(t('s07') + 0.6); await glideTo(p, ta, 800);
      await at(t('s07') + 3.5); await glideTo(p, ta, 800, 250, 10);
      await at(t('s07') + 8.0); await glideTo(p, comp, 800, 100);
      await at(LEN('P1')); } });
  await run('P2', { url: RELECTURE, prep: async p => { await p.waitForTimeout(1000); await haut(p, p.getByText(/^Difficulté$/i).first(), 260); },
    act: async (p, { at }) => { const t = s => D('P2', s);
      const n = k => p.locator(`button[title="Niveau ${k}"], button[aria-label="Niveau ${k}"]`).first();
      for (let k = 1; k <= 5; k++) { await at(t('s09') + 1.2 + (k - 1) * 0.55); await glideTo(p, n(k), 450); }
      await at(t('s09') + 4.4); await glide(p, vue.cx, vue.cy + 120, 600);
      await at(t('s09') + 5.0); await glideTo(p, n(3), 600); await at(t('s09') + 5.8); await n(3).click(); await p.waitForTimeout(300); await haut(p, p.getByText(/^Difficulté$/i).first(), 260);
      await at(LEN('P2')); } });
  await run('P3', { url: RELECTURE, prep: async p => { await p.waitForTimeout(1000); await haut(p, p.getByRole('heading', { name: 'Ustensiles' }).first(), NAV + 10); },
    act: async (p, { at }) => { const t = s => D('P3', s);
      const nom = v => p.locator(`input[value="${v}"]`).first();
      const liste = [['Cercle à entremet', 3.0], ['Fouet', 4.3], ['Chinois', 5.1], ['Douille cannelée', 6.2], ['Chalumeau', 7.6]];
      await at(t('s11') + 1.0); await glideTo(p, p.getByRole('heading', { name: 'Ustensiles' }).first(), 700, 250);
      for (const [v, d] of liste) { await at(t('s11') + d); await glideTo(p, nom(v), 500, 200); }
      const corb = p.locator('button[title="Supprimer"], button[aria-label="Supprimer"]').first();
      await at(t('s11') + 9.3); await glideTo(p, corb, 700);
      await at(t('s11') + 10.6); await glideTo(p, nom('Fouet'), 700, 150);
      await at(t('s11') + 11.7); await glideTo(p, p.getByText(/Ajouter un ustensile/).first(), 700);
      const com = p.getByPlaceholder(/Commentaire \(optionnel/).first();
      await at(t('s12') + 0.9); await glideTo(p, com, 800);
      await at(t('s12') + 3.0); await com.click(); await com.fill(''); await p.keyboard.type('Ø 22 cm', { delay: 120 });
      await at(LEN('P3')); } });
  await run('P4', { url: RELECTURE, prep: async p => { await p.waitForTimeout(1000); },
    act: async (p, { at }) => { await at(0.8); await glide(p, vue.cx, vue.cy - 100, 900); await at(LEN('P4')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
