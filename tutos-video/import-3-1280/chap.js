// Partie 3 « Relire l'essentiel » — tournage en vue 1280×720 rendue en 1920×1080 (voir la skill tuto-video, « Vue de tournage »).
// Les pixels sont en pixels CSS de la fenêtre (vue.w × vue.h). SANS_IA=1 : n'appuie pas sur « Proposer avec l'IA » (1 crédit).
const { clip, glide, glideTo, sleep, vue } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';
const IDS = JSON.parse(fs.readFileSync('ids.json', 'utf8'));
const R_PHOTOS = BASE + '/relecture/' + IDS.photos, R_PDF = BASE + '/relecture/' + IDS.pdf;
const SANS_IA = !!process.env.SANS_IA;
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const NAV = 110;   // marge sous l'en-tête du site (80 px) quand on cale un élément en haut de la fenêtre
const haut = async (p, loc, marge = NAV) => { await loc.evaluate((e, m) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - m), marge); await p.waitForTimeout(500); };
const doux = async (p, loc, marge = NAV) => { await loc.evaluate((e, m) => window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - m, behavior: 'smooth' }), marge); await p.waitForTimeout(1000); };
const centre = async (p, loc) => { await loc.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'smooth' })); await p.waitForTimeout(900); };
const vers = async (p, loc, ms = 800, dx = 0, dy = 0) => { await centre(p, loc); await glideTo(p, loc, ms, dx, dy); };
const titre = p => p.locator('input[value="Tarte au citron meringuée"]').first();
const source = p => p.locator('input[value="d\'après mamie Jeanne"]').first();
const desc = p => p.locator('textarea').filter({ hasText: /composée d.une pâte sucrée/ }).first();
const PROP = p => p.getByText(/Proposition de l.IA/i).first();
(async () => {
  await run('P1', { url: R_PHOTOS, prep: async p => { await p.waitForTimeout(1000); },
    act: async (p, { at }) => { const t = s => D('P1', s);
      const pv = p.getByText(/Points à vérifier/i).first(), lue = p.getByText(/Recette lue depuis 2 photos/).first();
      await at(t('s03') + 0.8); await glideTo(p, pv, 900, 60);
      await at(t('s03') + 3.2); await glideTo(p, lue, 900, -250);
      await at(t('s03') + 5.6); await glideTo(p, lue, 900, 250);
      const imp = p.getByText(/Contenu importé/i).first();
      await at(t('s04') + 0.2); await centre(p, imp);
      await at(t('s04') + 2.0); await glideTo(p, p.getByText('• 75 g Beurre').first(), 800);
      await at(t('s04') + 3.6); await glideTo(p, p.locator('input[value="Beurre"]').first(), 800, -40);
      const sv = p.getByRole('button', { name: 'Enregistrer les corrections' }).first();
      await at(t('s05') + 2.2); await glideTo(p, sv, 900);
      await at(LEN('P1')); } });
  await run('P2', { url: R_PHOTOS, prep: async p => { await p.waitForTimeout(1000); },
    act: async (p, { at }) => { const t = s => D('P2', s);
      await at(t('s07') + 0.6); await glideTo(p, titre(p), 900, 200);
      await at(t('s07') + 4.4); await vers(p, source(p), 900, 200);
      await at(t('s07') + 8.0); await vers(p, p.getByPlaceholder('https://…', { exact: true }).first(), 900);
      await at(t('s07') + 10.2); await glideTo(p, p.getByPlaceholder(/optionnel/).first(), 900);
      const tag = p.getByRole('button', { name: /Ajouter un tag/ }).first();
      await at(t('s08') + 0.2); await centre(p, tag); await glideTo(p, tag, 800);
      await at(t('s08') + 2.0); await tag.click(); await p.waitForTimeout(900);
      await at(t('s08') + 4.4); await tag.click(); await p.waitForTimeout(400);
      await at(LEN('P2')); } });
  await run('P3', { url: R_PHOTOS, prep: async p => { await p.waitForTimeout(1000); await centre(p, desc(p)); },
    act: async (p, { at, t: tps }) => { const t = s => D('P3', s);
      const d = desc(p);
      await at(t('s10') + 0.8); await glideTo(p, d, 800, -350);
      await at(t('s10') + 3.0); await glideTo(p, d, 900, 350, -8);
      const bt = p.getByRole('button', { name: /Proposer avec l.IA/ }).first();
      await at(t('s11') + 1.2); await glideTo(p, bt, 900);
      if (SANS_IA) { await at(LEN('P3')); return; }
      await at(t('s11') + 4.0); await bt.click(); const ta = tps();
      await PROP(p).waitFor({ timeout: 90000 }); const tb = tps(); console.log('IA', (tb - ta).toFixed(1), 's');
      fs.writeFileSync('P3.cut.json', JSON.stringify({ A: ta + 0.8, B: tb - 0.2 })); const coupe = Math.max(0, (tb - 0.2) - (ta + 0.8));
      await p.waitForTimeout(500); await PROP(p).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'smooth' })); await p.waitForTimeout(900);
      const ajouter = p.getByRole('button', { name: 'Ajouter', exact: true }).first(), remplacer = p.getByRole('button', { name: 'Remplacer', exact: true }).first(), annuler = p.getByRole('button', { name: 'Annuler', exact: true }).first();
      await at(t('s11') + 7.0 + coupe); await glideTo(p, ajouter, 700);
      await at(t('s11') + 8.1 + coupe); await glideTo(p, remplacer, 700);
      await at(t('s11') + 9.2 + coupe); await glideTo(p, annuler, 700);
      await at(LEN('P3') + coupe - 1.0); await annuler.click();
      await at(LEN('P3') + coupe); } });
  await run('P4', { url: R_PHOTOS, prep: async p => { await p.waitForTimeout(1000); await centre(p, p.getByText(/Photo principale de la recette/).first()); },
    act: async (p, { at }) => { const t = s => D('P4', s);
      const slot = p.getByText(/Photo principale de la recette/).first();
      await at(t('s13') + 0.8); await glideTo(p, slot, 900);
      await at(t('s13') + 2.2); await glideTo(p, slot, 700, 250, 60);
      await at(t('s13') + 4.6); await glideTo(p, p.locator('button[title^="Coller l\'image"]').first(), 900);
      const cloud = p.locator('button[title^="Depuis un stockage"]').first();
      await at(t('s13') + 7.0); await glideTo(p, cloud, 800); await at(t('s13') + 8.4); await cloud.click(); await p.waitForTimeout(1200);
      await at(LEN('P4') - 0.6); await p.keyboard.press('Escape');
      await at(LEN('P4')); } });
  await run('P5', { url: R_PDF, prep: async p => { await p.waitForTimeout(1000); await haut(p, p.getByText('Photos extraites du PDF').first(), NAV); await p.waitForTimeout(400); },
    act: async (p, { at }) => { const t = s => D('P5', s);
      const vign = p.getByText('p. 3').first().locator('xpath=ancestor::*[.//img][1]');
      const img = vign.locator('img').first();
      const cible = p.getByText(/Visuel 1 —/).first().locator('xpath=ancestor::*[contains(@class,"border") or @tabindex][1]');
      await at(t('s14') + 0.6); await glideTo(p, p.getByText('Photos extraites du PDF').first(), 800, 120);
      await at(t('s14') + 2.6); await glideTo(p, vign, 800);
      // Un vrai glisser-déposer (souris) fait défiler la page : on le joue avec des évènements HTML5 explicites (même DataTransfer),
      // le curseur filmé suit le geste : prise de la vignette, trajet vers l'emplacement de la 1re étape, dépôt.
      await at(t('s14') + 5.0);
      const dt = await p.evaluateHandle(() => new DataTransfer());
      await img.dispatchEvent('dragstart', { dataTransfer: dt });
      await cible.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await glide(p, vue.cx, vue.cy, 1000);
      await at(t('s14') + 6.8);
      await cible.dispatchEvent('dragenter', { dataTransfer: dt }); await cible.dispatchEvent('dragover', { dataTransfer: dt }); await cible.dispatchEvent('drop', { dataTransfer: dt });
      await img.dispatchEvent('dragend', { dataTransfer: dt }, { timeout: 800 }).catch(() => {});   // l'élément a quitté la page au dépôt : ne pas attendre 30 s
      await p.waitForTimeout(900);
      const ok = p.getByRole('button', { name: 'Valider', exact: true }).first(); await ok.waitFor({ timeout: 5000 });
      await at(t('s14') + 7.6); await glideTo(p, ok, 700); await at(t('s14') + 8.4); await ok.click(); await p.waitForTimeout(500);
      const non = p.locator('.fixed').filter({ hasText: /retravaillée avec l.IA/ }).getByRole('button', { name: /^Non$/ }).first(); await non.waitFor({ timeout: 5000 }); await glideTo(p, non, 500); await at(t('s14') + 9.3); await non.click(); await p.waitForTimeout(500); await glide(p, vue.cx + 200, vue.cy + 100, 500);
      await at(LEN('P5')); } });
  await run('P6', { url: R_PHOTOS, prep: async p => { await p.waitForTimeout(1000); },
    act: async (p, { at }) => { await at(0.8); await glide(p, vue.cx, vue.cy - 100, 900); await at(LEN('P6')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
