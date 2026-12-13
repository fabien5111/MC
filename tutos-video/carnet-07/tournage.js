// Tournage — Mon carnet de recettes, partie 7 : Gérer ses abonnements et ses partages.
// Usage : node tournage.js [p0..p4]. Lecture seule : aucun lien barré ni silhouette n'est cliqué (survol + infobulle simulée).
const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const plan = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';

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
const bloc = (p, titre) => p.locator('main').getByText(new RegExp('^' + titre)).first();

const PLANS = {
  // Phrase 2 : photo → « Réglages du compte » → « Partages et abonnements ».
  p0: () => clip('p0', {
    url: BASE + '/', prep: async () => sleep(1800),
    act: async (p, { at }) => {
      const d = plan.p0.decalages, av = p.locator('header button[aria-label="Mon compte"]:visible').first();
      await at(d.s02 + 0.4); await glideTo(p, av); await at(d.s02 + 1.0); await av.click(); await sleep(500);
      const reg = p.locator('[role=menuitem], a').filter({ hasText: 'Réglages du compte' }).first();
      await at(d.s02 + 1.8); await glideTo(p, reg, 600); await at(d.s02 + 2.4); await reg.click();
      await p.waitForURL(/\/reglages/); await sleep(500);
      const item = p.locator('a').filter({ hasText: 'Partages et abonnements' }).first();
      await at(d.s02 + 3.9); await glideTo(p, item, 700); await at(d.s02 + 4.7); await item.click();
      await p.waitForURL(/partages/); await sleep(600);
      await at(plan.p0.longueur);
    },
  }),
  // Phrase 4 : « Mes abonnements », silhouette barrée (survol, infobulle).
  p1: () => clip('p1', {
    url: BASE + '/reglages/partages', prep: async () => sleep(1800),
    act: async (p, { at }) => {
      const d = plan.p1.decalages, sil = p.locator('main button[aria-label*="suivre" i], main button[title*="suivre" i]').first();
      await at(d.s04 + 0.6); await glideTo(p, bloc(p, 'Mes abonnements'), 700);
      await at(d.s04 + 2.0); await glideTo(p, p.locator('main').getByText(/Depuis le/).first(), 700);
      await at(d.s04 + 3.8); await glideTo(p, sil, 700); await at(d.s04 + 4.3); await bulle(p, sil, 'Ne plus suivre Ann');
      await at(plan.p1.longueur); await sansBulle(p);
    },
  }),
  // Phrase 6 : « Partages de mon carnet », ligne Perceval, lien barré (survol, infobulle).
  p2: () => clip('p2', {
    url: BASE + '/reglages/partages', prep: async p => { await sleep(1800); await p.evaluate(() => scrollBy(0, 220)); await sleep(700); },
    act: async (p, { at }) => {
      const d = plan.p2.decalages, lien = p.locator('main button[aria-label*="Retirer" i], main button[title*="Retirer" i]').first();
      await at(d.s06 + 0.6); await glideTo(p, bloc(p, 'Partages de mon carnet'), 700);
      await at(d.s06 + 2.2); await glideTo(p, p.locator('main').getByText('Perceval', { exact: true }).first(), 700);
      await at(d.s06 + 3.6); await glideTo(p, p.locator('main').getByText(/Toutes mes recettes privées/).first(), 700);
      await at(d.s06 + 5.6); await glideTo(p, lien, 700); await at(d.s06 + 6.1); await bulle(p, lien, 'Retirer ce partage');
      await at(plan.p2.longueur); await sansBulle(p);
    },
  }),
  // Phrase 8 : « Partages de mes recettes », vide ; le membre du carnet n'y figure pas.
  p3: () => clip('p3', {
    url: BASE + '/reglages/partages', prep: async p => { await sleep(1800); await p.evaluate(() => scrollBy(0, 330)); await sleep(700); },
    act: async (p, { at }) => {
      const d = plan.p3.decalages;
      await at(d.s08 + 0.6); await glideTo(p, bloc(p, 'Partages de mes recettes'), 700);
      await at(d.s08 + 2.4); await glideTo(p, p.locator('main').getByText(/Uniquement les partages/).first(), 800);
      await at(d.s08 + 5.0); await glideTo(p, p.locator('main').getByText(/Aucune recette partagée/).first(), 800);
      await at(plan.p3.longueur);
    },
  }),
  p4: () => clip('p4', {
    url: BASE + '/reglages/partages', prep: async p => { await sleep(1800); await p.mouse.move(1240, 700); },
    act: async (p, { at }) => { await at(plan.p4.longueur); },
  }),
};
(async () => { const a = process.argv.slice(2); for (const n of a.length ? a : Object.keys(PLANS)) await PLANS[n](); })();
