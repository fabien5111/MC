// Tournage — Mon carnet de recettes, partie 1 : Lire une carte recette.
// Usage : node tournage.js [p1 p2 …]  (sans argument : tous les plans). Lecture seule : aucun plan n'écrit en base.
const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const plan = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';

// Les infobulles natives (attribut title) ne sont pas dessinées par l'enregistreur : on pose, au survol,
// une bulle au même texte (relu sur l'élément), à l'emplacement où le navigateur l'afficherait.
async function bulle(p, loc) {
  const b = await loc.boundingBox(); const txt = await loc.evaluate(e => e.getAttribute('title') || e.getAttribute('aria-label') || '');
  await p.evaluate(({ x, y, txt }) => {
    document.getElementById('__bulle')?.remove();
    const d = document.createElement('div'); d.id = '__bulle'; d.textContent = txt;
    d.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:2147483646;background:#fff;color:#222;border:1px solid #9a9a9a;` +
      'box-shadow:0 2px 6px rgba(0,0,0,.25);font:13px system-ui,sans-serif;padding:3px 7px;white-space:nowrap;border-radius:2px';
    document.documentElement.appendChild(d);
    const r = d.getBoundingClientRect(); if (r.right > innerWidth - 8) d.style.left = (innerWidth - 8 - r.width) + 'px';
  }, { x: b.x + b.width / 2 - 10, y: b.y + b.height + 14, txt });
}
const sansBulle = p => p.evaluate(() => document.getElementById('__bulle')?.remove());

// Fait défiler pour que l'élément ait son haut à `haut` px du haut de la fenêtre.
async function caler(p, loc, haut) {
  await loc.scrollIntoViewIfNeeded(); await sleep(300);
  const b = await loc.boundingBox(); await p.evaluate(dy => scrollBy(0, dy), b.y - haut); await sleep(800);
}

const carteAccueil = p => p.locator('article.group').filter({ hasText: 'Caramel coulant fleur de sel' }).first();
const carteCarnet = (p, titre) => p.locator('div.group.relative.border').filter({ has: p.locator('h3', { hasText: titre }) }).first();
async function chargerAccueil(p) {
  for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, 800); await sleep(300); }
  await sleep(1200); await caler(p, carteAccueil(p), 120);
}

const PLANS = {
  // Phrases 3 à 7 : difficulté, temps, « à l'avance », titre / description / allergènes, pied (auteur, note).
  p1: () => clip('p1', {
    url: BASE + '/', prep: chargerAccueil,
    act: async (p, { at }) => {
      const k = carteAccueil(p), d = plan.p1.decalages;
      await at(d.s03 + 0.5); await glideTo(p, k.locator('span.shrink-0').filter({ has: p.locator('svg') }).first());
      await at(d.s03 + 3.0); await glideTo(p, k.getByText('Avancé', { exact: true }));
      const temps = k.locator('[title^="Préparation"]');
      await at(d.s04 + 0.4); await glideTo(p, temps); await at(d.s04 + 1.3); await bulle(p, temps);
      const avance = k.locator('[title^="Certaines étapes"]');
      await at(d.s05 + 0.2); await sansBulle(p); await glideTo(p, avance); await at(d.s05 + 0.9); await bulle(p, avance);
      await at(d.s06 + 0.2); await sansBulle(p); await glideTo(p, k.locator('h3'));
      await at(d.s06 + 1.4); await glideTo(p, k.locator('p').first(), 900);
      const allergene = k.locator('button[data-nav-spinner-ignore]').first();
      await at(d.s06 + 3.0); await glideTo(p, allergene); await at(d.s06 + 3.5); await allergene.click();
      await at(d.s07 - 0.3); await p.keyboard.press('Escape');
      await at(d.s07 + 0.4); await glideTo(p, k.getByRole('link', { name: /Fabien/ }));
      await at(d.s07 + 4.3); await glideTo(p, k.locator('div.mt-auto > :last-child'));
      await at(plan.p1.longueur);
    },
  }),
  // Phrase 9 : « Lancer une fournée » puis le cœur.
  p2: () => clip('p2', {
    url: BASE + '/', prep: chargerAccueil,
    act: async (p, { at }) => {
      const k = carteAccueil(p), d = plan.p2.decalages;
      const fournee = k.locator('a[title="Lancer une fournée"]'), coeur = k.locator('button[title*="favoris"]').first();
      await at(d.s09 + 0.2); await glideTo(p, fournee); await at(d.s09 + 0.8); await bulle(p, fournee);
      await at(d.s09 + 2.2); await sansBulle(p); await glideTo(p, coeur, 500); await at(d.s09 + 2.8); await bulle(p, coeur);
      await at(plan.p2.longueur); await sansBulle(p);
    },
  }),
  // Phrases 11 et 12 : ma carte (statut, visibilité, Modifier, Supprimer).
  p3: () => clip('p3', {
    url: BASE + '/carnet', prep: async p => { await sleep(1500); await caler(p, carteCarnet(p, 'Macarons à la pistache'), 110); },
    act: async (p, { at }) => {
      const k = carteCarnet(p, 'Macarons à la pistache'), d = plan.p3.decalages;
      await at(d.s11 + 1.2); await glideTo(p, k.getByText('Publiée', { exact: true }));
      await at(d.s11 + 5.8); await glideTo(p, k.getByText('Privée', { exact: true }));
      const modifier = k.locator('a[title="Modifier"]'), suppr = k.locator('button[title="Supprimer"]');
      await at(d.s12 + 1.0); await glideTo(p, modifier); await at(d.s12 + 1.5); await bulle(p, modifier);
      await at(d.s12 + 2.6); await sansBulle(p); await glideTo(p, suppr, 500); await at(d.s12 + 3.1); await bulle(p, suppr);
      await at(plan.p3.longueur); await sansBulle(p);
    },
  }),
  // Phrase 13 : cadre bordeaux, « Retirer ce partage », « Ne plus suivre Ann ».
  p4: () => clip('p4', {
    url: BASE + '/carnet?q=caramel&tri=alpha', prep: async p => { await sleep(1500); await caler(p, carteCarnet(p, 'Caramel beurre salé à tartiner'), 110); },
    act: async (p, { at }) => {
      const ann = carteCarnet(p, 'Caramel beurre salé à tartiner'), partage = carteCarnet(p, 'Caramel coulant beurre salé'), d = plan.p4.decalages;
      const b = await ann.boundingBox();
      await at(d.s13 + 0.6); await glide(p, b.x + 2, b.y + 200); await glide(p, b.x + 2, b.y + 420, 900);
      const retirer = partage.locator('button[title="Retirer ce partage"]'), suivre = ann.locator('button[title^="Ne plus suivre"]');
      await at(d.s13 + 3.0); await glideTo(p, retirer); await at(d.s13 + 3.5); await bulle(p, retirer);
      await at(d.s13 + 5.5); await sansBulle(p); await glideTo(p, suivre); await at(d.s13 + 6.0); await bulle(p, suivre);
      await at(plan.p4.longueur); await sansBulle(p);
    },
  }),
  // Phrase 14 : conclusion, plan fixe sur le carnet.
  p5: () => clip('p5', {
    url: BASE + '/carnet', prep: async p => { await sleep(1500); await p.evaluate(() => scrollBy(0, 370)); await sleep(800); await p.mouse.move(1240, 700); },
    act: async (p, { at }) => { await at(plan.p5.longueur); },
  }),
};

(async () => {
  const noms = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PLANS);
  for (const n of noms) await PLANS[n]();
})();
