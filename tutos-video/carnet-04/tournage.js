// Tournage — Mon carnet de recettes, partie 4 : Partager son carnet ou une recette.
// Usage : node tournage.js [p1 p2 p3 p4 p5]  (sans argument : tous les plans). AUCUNE écriture : aucun partage n'est validé ni retiré
// (la recherche d'un membre est tapée sans cliquer sur un résultat ; les liens barrés et « Copier » sont seulement survolés).
const { chromium } = require('playwright');
const fs = require('fs');
const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const plan = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';

// Les infobulles natives ne sont pas enregistrées : bulle au même texte, à l'endroit où le navigateur l'afficherait.
async function bulle(p, loc, secours = '') {
  const b = await loc.boundingBox();
  const txt = (await loc.evaluate(e => e.getAttribute('title') || e.getAttribute('aria-label') || '')) || secours;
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

// Adresse de la fiche « Macarons à la pistache » (recette privée de Julie), lue une fois dans le carnet.
async function adresseMacarons() {
  if (fs.existsSync('recette.txt')) return fs.readFileSync('recette.txt', 'utf8').trim();
  const b = await chromium.launch(); const c = await b.newContext({ storageState: 'state.json', viewport: { width: 1280, height: 720 } });
  const p = await c.newPage(); await p.goto(BASE + '/carnet', { waitUntil: 'networkidle' });
  const h = await p.locator('div.group.relative.border').filter({ hasText: 'Macarons à la pistache' }).locator('a[href^="/recette/"]').first().getAttribute('href');
  await b.close(); fs.writeFileSync('recette.txt', h); return h;
}
const dialogue = (p, nom) => p.locator(`[role=dialog][aria-label="${nom}"]`);
const boutonCarnet = p => p.getByRole('button', { name: /Partager mon carnet/ }).first();

const PLANS = {
  // Phrases 3 et 4 : fiche d'une recette privée, « Partager », « Copier le lien », recherche d'un membre.
  p1: async () => { const url = BASE + (await adresseMacarons()).split('?')[0]; return clip('p1', {
    url, prep: async () => sleep(1500),
    act: async (p, { at }) => {
      const d = plan.p1.decalages, bouton = p.locator('main button[title="Partager"]').first();
      await at(d.s03 + 0.6); await glideTo(p, bouton); await at(d.s03 + 1.6); await bouton.click();
      const fen = dialogue(p, 'Partager cette recette'); await fen.waitFor(); await sleep(700);
      await at(d.s03 + 3.6); await glideTo(p, fen.getByRole('button', { name: /Copier le lien/ }));
      const champ = fen.getByPlaceholder(/Nom ou identifiant/);
      await at(d.s04 + 0.6); await glideTo(p, champ); await champ.click();
      await at(d.s04 + 1.6); await champ.pressSequentially('Ann', { delay: 150 });
      await at(d.s04 + 5.2); await glide(p, 640, 520, 700);
      await at(plan.p1.longueur);
    },
  }); },
  // Phrases 6 et 7 : « Partager mon carnet », brouillons, recherche d'un membre, « Déjà partagé avec ».
  p2: () => clip('p2', {
    url: BASE + '/carnet', prep: async () => sleep(1800),
    act: async (p, { at }) => {
      const d = plan.p2.decalages;
      await at(d.s06 + 0.6); await glideTo(p, boutonCarnet(p)); await at(d.s06 + 1.4); await boutonCarnet(p).click();
      const fen = dialogue(p, 'Partager mon carnet'); await fen.waitFor(); await sleep(700);
      await at(d.s06 + 3.2); await glideTo(p, fen.getByText('Inclure mes brouillons'));
      const champ = fen.getByPlaceholder(/Nom ou identifiant/);
      await at(d.s06 + 5.0); await glideTo(p, champ); await champ.click();
      await at(d.s06 + 5.6); await champ.pressSequentially('Ann', { delay: 120 });
      await at(d.s07 + 0.0); await champ.fill('');
      const ligne = fen.getByText('Perceval', { exact: true }), lien = fen.locator('button[title="Retirer ce partage"], button[aria-label*="Retirer"]').first();
      await at(d.s07 + 0.6); await glideTo(p, ligne);
      await at(d.s07 + 2.2); await glideTo(p, lien); await at(d.s07 + 2.7); await bulle(p, lien, 'Retirer ce partage');
      await at(plan.p2.longueur); await sansBulle(p);
    },
  }),
  // Phrases 9 et 10 : section « Partager par lien » (les boutons sont survolés, jamais cliqués).
  p3: () => clip('p3', {
    url: BASE + '/carnet',
    prep: async p => {
      await sleep(1800); await boutonCarnet(p).click(); await dialogue(p, 'Partager mon carnet').waitFor(); await sleep(800);
      await p.mouse.move(640, 400); await p.mouse.wheel(0, 700); await sleep(900);
    },
    act: async (p, { at }) => {
      const d = plan.p3.decalages, fen = dialogue(p, 'Partager mon carnet'), B = t => fen.getByText(t, { exact: true }).first(), BTN = t => fen.locator('button, a', { hasText: t }).first();
      await at(d.s09 + 0.6); await glideTo(p, B('Partager par lien'));
      await at(d.s09 + 2.2); await glideTo(p, BTN('Facebook'));
      await at(d.s09 + 3.4); await glideTo(p, BTN('WhatsApp'));
      await at(d.s09 + 4.4); await glideTo(p, BTN('E-mail'));
      await at(d.s09 + 5.6); await glideTo(p, BTN('Copier'));
      await at(d.s09 + 6.9); await glideTo(p, fen.getByText(/brouillons exclus/), 900);
      await at(d.s10 + 0.3); await glideTo(p, fen.getByText(/Le lien est permanent/), 700);
      await at(plan.p3.longueur);
    },
  }),
  // Phrase 12 : « Partagées avec moi », lien barré d'une carte.
  p4: () => clip('p4', {
    url: BASE + '/carnet', prep: async () => sleep(1800),
    act: async (p, { at }) => {
      const d = plan.p4.decalages, pastille = p.locator('main').getByRole('link', { name: /^Partagées avec moi/ }).first();
      await at(d.s12 + 1.6); await glideTo(p, pastille); await at(d.s12 + 2.4); await pastille.click();
      await p.waitForURL(/scope=shared/); await sleep(1500);
      const lien = p.locator('div.group.relative.border button[title="Retirer ce partage"]').first();
      await at(d.s12 + 5.0); await glideTo(p, lien, 900); await at(d.s12 + 5.7); await bulle(p, lien);
      await at(plan.p4.longueur); await sansBulle(p);
    },
  }),
  // Phrase 13 : conclusion, plan fixe.
  p5: () => clip('p5', {
    url: BASE + '/carnet?scope=shared', prep: async p => { await sleep(1800); await p.mouse.move(1240, 700); },
    act: async (p, { at }) => { await at(plan.p5.longueur); },
  }),
};

(async () => {
  for (const n of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PLANS)) await PLANS[n]();
})();
