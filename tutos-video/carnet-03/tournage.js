// Tournage — Mon carnet de recettes, partie 3 : Favoris et listes de recettes.
// Usage : node tournage.js [p1 p2 p3 p4 nettoyer]  (sans argument : p1 à p4, puis nettoyage).
// ÉCRITURES sur le compte de démo (toutes défaites) : p1 ajoute puis retire un favori ; p2 crée la liste « Goûters d'automne »
// et y range la recette ; p3 la consulte ; « nettoyer » supprime la liste (la recette reste dans le carnet).
const { chromium } = require('playwright');
const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const plan = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';
const RECETTE = BASE + '/recette/b05103db-3b31-4b0a-9b0a-a0dd0b9418b4';   // « Caramel coulant fleur de sel » (Fabien)
const LISTE = "Goûters d'automne";

// Les infobulles natives ne sont pas enregistrées : on pose une bulle au même texte, à l'endroit où le navigateur l'afficherait.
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
const carteAccueil = p => p.locator('article.group').filter({ hasText: 'Caramel coulant fleur de sel' }).first();
const pastilleListes = p => p.locator('main button[aria-haspopup="menu"]').filter({ hasText: /Mes listes/ }).first();
const menu = p => p.locator('[role=menu]:visible').first();

async function chargerAccueil(p) {
  for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, 800); await sleep(300); }
  await sleep(1200); const k = carteAccueil(p); await k.scrollIntoViewIfNeeded(); await sleep(300);
  const b = await k.boundingBox(); await p.evaluate(dy => scrollBy(0, dy), b.y - 120); await sleep(800);
}

const PLANS = {
  // Phrases 3 et 4 : clic sur le cœur (carte), puis second clic.
  p1: () => clip('p1', {
    url: BASE + '/', prep: chargerAccueil,
    act: async (p, { at }) => {
      const k = carteAccueil(p), d = plan.p1.decalages, coeur = k.locator('button[title="Ajouter aux favoris"]').first();
      await at(d.s03 + 1.0); await glideTo(p, coeur); await at(d.s03 + 2.8); await coeur.click();
      await k.locator('button[title="Retirer des favoris"]').first().waitFor();
      await at(d.s03 + 4.6); await glideTo(p, k.locator('h3'), 700);
      const retirer = k.locator('button[title="Retirer des favoris"]').first();
      await at(d.s04 + 0.4); await glideTo(p, retirer); await at(d.s04 + 1.0); await retirer.click();
      await k.locator('button[title="Ajouter aux favoris"]').first().waitFor();
      await at(d.s04 + 2.6); await glideTo(p, k.locator('h3'), 700);
      await at(plan.p1.longueur); await sleep(1500);
    },
  }),
  // Phrases 6 et 7 : fiche, bouton « Listes », fenêtre, création de la liste.
  p2: () => clip('p2', {
    url: RECETTE, prep: async () => sleep(1500),
    act: async (p, { at }) => {
      const d = plan.p2.decalages, listes = p.locator('main [title="Ajouter à une liste"]').first();
      const coeur = p.locator('main button[title*="favoris"]').first();
      await at(d.s06 + 0.8); await glideTo(p, coeur); await at(d.s06 + 2.0); await glideTo(p, listes);
      await at(d.s06 + 3.0); await listes.click();
      const fen = p.locator('[role=dialog][aria-label="Ajouter à une liste"]'); await fen.waitFor(); await sleep(800);
      await at(d.s06 + 4.8); await glideTo(p, fen.getByText('Favoris', { exact: true }).first(), 700);
      await at(d.s06 + 6.0); await glideTo(p, fen.getByText('CAP', { exact: true }).first(), 600);
      const champ = fen.getByPlaceholder(/Noël/);
      await at(d.s07 + 0.4); await glideTo(p, champ); await champ.click();
      await at(d.s07 + 1.2); await champ.pressSequentially(LISTE, { delay: 70 });
      const creer = fen.getByRole('button', { name: 'Créer', exact: true });
      await at(d.s07 + 3.4); await glideTo(p, creer, 600); await at(d.s07 + 4.0); await creer.click();
      await fen.getByText(LISTE).first().waitFor();
      await at(plan.p2.longueur);
      return { after: async pg => { await fen.getByRole('button', { name: 'Fermer' }).click(); await sleep(4000); } };
    },
  }),
  // Phrases 9 à 11 : « Mes listes », la liste, puis nouvelle liste / renommer / supprimer (sans cliquer).
  p3: () => clip('p3', {
    url: BASE + '/carnet', prep: async () => sleep(1800),
    act: async (p, { at }) => {
      const d = plan.p3.decalages;
      await at(d.s09 + 0.5); await glideTo(p, pastilleListes(p)); await at(d.s09 + 1.4); await pastilleListes(p).click();
      const item = menu(p).getByRole('menuitem', { name: new RegExp(LISTE) }); await item.waitFor();
      await at(d.s09 + 2.6); await glideTo(p, item); await at(d.s09 + 3.5); await item.click();
      await p.waitForURL(/scope=listes/); await sleep(800);
      await at(d.s10 + 0.2); await glideTo(p, pastilleListes(p)); await pastilleListes(p).click();
      const nouvelle = menu(p).getByRole('menuitem', { name: /Nouvelle liste/ }); await nouvelle.waitFor();
      const crayon = menu(p).locator(`button[aria-label="Renommer la liste ${LISTE}"]`), corbeille = menu(p).locator(`button[aria-label="Supprimer la liste ${LISTE}"]`);
      await at(d.s10 + 1.2); await glideTo(p, nouvelle, 700);
      await at(d.s10 + 3.0); await glideTo(p, crayon, 700); await at(d.s10 + 3.6); await bulle(p, crayon);
      await at(d.s10 + 5.2); await sansBulle(p); await glideTo(p, corbeille, 500); await at(d.s10 + 5.7); await bulle(p, corbeille);
      await at(d.s11 - 0.2); await sansBulle(p); await p.keyboard.press('Escape'); await glide(p, 640, 330, 600);
      await at(plan.p3.longueur);
    },
  }),
  // Phrase 12 : conclusion, plan fixe sur la liste.
  p4: () => clip('p4', {
    url: BASE + '/carnet', prep: async p => { await sleep(1500); await p.mouse.move(1240, 700); },
    act: async (p, { at }) => { await at(plan.p4.longueur); },
  }),
};

// Supprime la liste de démonstration (la recette reste dans le carnet et sur son auteur).
async function nettoyer() {
  const b = await chromium.launch({ args: ['--lang=fr-FR'] });
  const c = await b.newContext({ storageState: process.env.TUTO_STATE || 'state.json', viewport: { width: 1280, height: 720 }, locale: 'fr-FR' });
  const p = await c.newPage();
  for (let i = 0; i < 3; i++) {
    await p.goto(BASE + '/carnet', { waitUntil: 'networkidle' }); await sleep(1200);
    await pastilleListes(p).click(); await sleep(500);
    const del = p.locator(`[role=menu] button[aria-label="Supprimer la liste ${LISTE}"]`);
    if (!await del.count()) { console.log('plus de liste', LISTE); break; }
    await del.first().click(); await p.getByRole('alertdialog').getByRole('button', { name: 'Confirmer' }).click(); await sleep(3500);
    console.log('liste supprimée');
  }
  await b.close();
}

(async () => {
  const args = process.argv.slice(2);
  if (args[0] === 'nettoyer') return nettoyer();
  for (const n of args.length ? args : Object.keys(PLANS)) await PLANS[n]();
  if (!args.length) await nettoyer();
})();
