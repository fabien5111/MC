// Tournage — Mon carnet de recettes, partie 2 : S'y retrouver dans son carnet.
// Usage : node tournage.js [p1 p2 …]  (sans argument : tous les plans). Lecture seule : aucun plan n'écrit en base.
const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const plan = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';
const pastille = (p, t) => p.locator('main').getByRole('link', { name: new RegExp('^' + t) })
  .or(p.locator('main').getByRole('button', { name: new RegExp('^' + t) })).first();

const PLANS = {
  // Phrases 3 à 6 : les rubriques, survolées une à une.
  p1: () => clip('p1', {
    url: BASE + '/carnet', prep: async () => sleep(1500),
    act: async (p, { at }) => {
      const d = plan.p1.decalages;
      await at(d.s03 + 0.6); await glideTo(p, pastille(p, 'Tout'));
      await at(d.s03 + 3.6); await glideTo(p, pastille(p, 'Tout'), 400, 22, 0);
      await at(d.s04 + 0.3); await glideTo(p, pastille(p, 'Mes recettes'));
      await at(d.s04 + 2.9); await glideTo(p, pastille(p, 'Favoris'));
      await at(d.s05 + 0.3); await glideTo(p, pastille(p, 'Mes abonnements'));
      await at(d.s05 + 3.2); await glideTo(p, pastille(p, 'Partagées avec moi'));
      await at(d.s06 + 0.3); await glideTo(p, pastille(p, 'Projets'));
      await at(d.s06 + 3.3); await glideTo(p, pastille(p, 'Carnet CAP'));
      await at(d.s06 + 4.8); await glideTo(p, pastille(p, 'Mes listes'));
      await at(plan.p1.longueur);
    },
  }),
  // Phrases 8 et 9 : clic sur « Brouillons », recherche « tarte », tri alphabétique.
  p2: () => clip('p2', {
    url: BASE + '/carnet', prep: async () => sleep(1500),
    act: async (p, { at }) => {
      const d = plan.p2.decalages;
      await at(d.s08 + 0.5); await glideTo(p, pastille(p, 'Tous'));
      await at(d.s08 + 3.6); await glideTo(p, pastille(p, 'Brouillons')); await at(d.s08 + 4.3); await pastille(p, 'Brouillons').click();
      const champ = p.locator('main input[placeholder^="Chercher dans mon carnet"]:visible').first();
      await at(d.s09 + 0.3); await glideTo(p, champ); await champ.click();
      await at(d.s09 + 1.6); await champ.pressSequentially('tarte', { delay: 180 });
      // Les titres des cartes filtrées doivent être visibles : on descend d'un cran (barre de recherche et tri restent à l'écran).
      await at(d.s09 + 3.3);
      await p.evaluate(() => scrollBy({ top: 170, behavior: 'smooth' })); await sleep(900);
      const titre = p.locator('div.group.relative.border h3').first();
      await at(d.s09 + 4.2); await glideTo(p, titre, 800);
      const tri = p.locator('main select:visible').first();
      await at(d.s09 + 5.6); await glideTo(p, tri); await at(d.s09 + 6.5); await tri.selectOption('alpha');
      await at(plan.p2.longueur);
    },
  }),
  // Phrase 11 : le bandeau, clic, liste « Mes imports ».
  p3: () => clip('p3', {
    url: BASE + '/carnet', prep: async () => sleep(1500),
    act: async (p, { at }) => {
      const d = plan.p3.decalages, bandeau = p.locator('a').filter({ hasText: 'imports en attente' }).first();
      await at(d.s11 + 0.5); await glideTo(p, bandeau, 900, -200, 0);
      await at(d.s11 + 4.2); await glideTo(p, bandeau, 600, 380, 0); await at(d.s11 + 4.8); await bandeau.click();
      await p.waitForURL(/importer/); await p.getByRole('heading', { name: 'Mes imports' }).waitFor();
      await at(d.s11 + 7.6);
      await p.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(x => x.textContent.trim() === 'Mes imports'); scrollTo({ top: h.getBoundingClientRect().top + scrollY - 100, behavior: 'smooth' }); });
      await at(plan.p3.longueur);
    },
  }),
  // Phrases 13 et 14 (téléphone) : languette, panneau, « Mes recettes » + « Brouillons », « Afficher les résultats ».
  p4: () => clip('p4', {
    mobile: true, url: BASE + '/carnet', prep: async () => sleep(1500),
    act: async (p, { at }) => {
      const d = plan.p4.decalages, tab = p.locator('.recipe-toc-tab').first();
      await at(d.s13 + 1.5); await glideTo(p, tab); await at(d.s13 + 2.8); await tab.click();
      const panneau = p.getByRole('dialog').filter({ hasText: 'Filtrer mon carnet' });
      const bouton = t => panneau.getByRole('button', { name: new RegExp('^' + t) }).first();
      await at(d.s14 + 0.4); await glideTo(p, bouton('Mes recettes')); await bouton('Mes recettes').click();
      await at(d.s14 + 2.0); await glideTo(p, bouton('Brouillons')); await bouton('Brouillons').click();
      await at(d.s14 + 4.0); await glideTo(p, bouton('Afficher les résultats')); await at(d.s14 + 4.6); await bouton('Afficher les résultats').click();
      await at(plan.p4.longueur);
    },
  }),
  // Phrase 15 : conclusion, plan fixe sur le carnet.
  p5: () => clip('p5', {
    url: BASE + '/carnet', prep: async p => { await sleep(1500); await p.mouse.move(1240, 700); },
    act: async (p, { at }) => { await at(plan.p5.longueur); },
  }),
};

(async () => {
  const noms = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PLANS);
  for (const n of noms) await PLANS[n]();
})();
