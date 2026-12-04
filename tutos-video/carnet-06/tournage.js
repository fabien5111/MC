// Tournage — Mon carnet de recettes, partie 6 : Trouver une recette, suivre un pâtissier.
// Usage : node tournage.js [p1 p2 p3 p4 nettoyer]. ÉCRITURE réversible : p3 suit puis ne suit plus « Fabien » (compte Julie) ;
// « nettoyer » rétablit « Suivre » si un tournage s'est arrêté entre les deux. La recherche n'écrit rien (état dans l'adresse).
const { chromium } = require('playwright');
const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const plan = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';
const champ = p => p.locator('main').getByRole('searchbox');
const suivi = p => p.locator('main button').filter({ hasText: /Suivre|Abonné/ }).first();

const PLANS = {
  // Phrases 3 à 6 : terme libre, ingrédient à inclure / à exclure, autres critères, tri.
  p1: () => clip('p1', {
    url: BASE + '/recherche', prep: async () => sleep(1800),
    act: async (p, { at }) => {
      const d = plan.p1.decalages;
      await at(d.s03 + 0.6); await glideTo(p, champ(p)); await champ(p).click();
      await at(d.s03 + 1.4); await champ(p).pressSequentially('creme', { delay: 190 });
      await at(d.s03 + 4.0); await glide(p, 780, 400, 800);
      const ing = p.getByPlaceholder(/Tapez un ingrédient/);
      await at(d.s04 + 0.4); await glideTo(p, ing); await ing.click();
      await at(d.s04 + 1.2); await ing.pressSequentially('choc', { delay: 120 }); await sleep(600); await p.keyboard.press('ArrowDown').catch(() => {}); await p.keyboard.press('Enter');
      await sleep(700);
      const excl = p.locator('main button, main [role=tab], main label').filter({ hasText: 'À exclure' }).first();
      await at(d.s04 + 3.0); await glideTo(p, excl, 500); await excl.click();
      await sleep(300); await ing.pressSequentially('noisette', { delay: 90 }); await sleep(600); await p.keyboard.press('ArrowDown').catch(() => {}); await p.keyboard.press('Enter'); await sleep(700);
      const defiler = async dy => { for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, dy / 12); await sleep(60); } };
      await at(d.s05 + 0.3); await glide(p, 150, 450, 500); await defiler(420);
      await at(d.s05 + 1.7); await defiler(420);
      await at(d.s05 + 3.2); await defiler(420);
      await at(d.s05 + 4.7); await defiler(500);
      await at(d.s05 + 5.8); await p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })); await sleep(500);
      const tri = p.locator('main select:visible').first();
      await at(d.s06 + 0.4); await glideTo(p, tri, 600); await at(d.s06 + 1.4); await tri.selectOption({ label: 'Mieux notées' });
      await at(d.s06 + 4.0); await glide(p, 780, 520, 800);
      await at(plan.p1.longueur);
    },
  }),
  // Phrase 8 : « Rechercher parmi » → pâtissiers seuls, clic sur un nom → profil.
  p2: () => clip('p2', {
    url: BASE + '/recherche', prep: async () => sleep(1800),
    act: async (p, { at }) => {
      const d = plan.p2.decalages, rec = p.getByText('Recettes', { exact: true }).first();
      await at(d.s08 + 0.6); await glideTo(p, rec); await at(d.s08 + 1.4); await rec.click(); await sleep(1800);
      const carte = p.locator('main a[href="/u/fabien"]').first();
      await at(d.s08 + 4.0); await glideTo(p, carte); await at(d.s08 + 5.6); await carte.click();
      await p.waitForURL(/\/u\/fabien/); await sleep(1500);
      await at(d.s08 + 7.8); await p.evaluate(() => scrollBy({ top: 300, behavior: 'smooth' }));
      await at(plan.p2.longueur);
    },
  }),
  // Phrases 10 et 11 : « Suivre », « Mes abonnements », puis « Abonné » pour arrêter.
  p3: () => clip('p3', {
    url: BASE + '/u/fabien', prep: async () => sleep(1800),
    act: async (p, { at }) => {
      const d = plan.p3.decalages;
      await at(d.s10 + 0.8); await glideTo(p, suivi(p)); await at(d.s10 + 1.6); await suivi(p).click();
      await p.locator('main button').filter({ hasText: /Abonné/ }).first().waitFor(); await sleep(500);
      await at(d.s10 + 3.6); await glide(p, 700, 600, 700);
      await at(d.s10 + 4.6); await p.goto(BASE + '/carnet?scope=sub', { waitUntil: 'domcontentloaded' }); await sleep(1500);
      await at(d.s10 + 6.8); await p.evaluate(() => scrollBy({ top: 250, behavior: 'smooth' }));
      await at(d.s11 - 0.4); await p.goto(BASE + '/u/fabien', { waitUntil: 'domcontentloaded' }); await sleep(1200);
      await at(d.s11 + 0.6); await glideTo(p, suivi(p), 700); await at(d.s11 + 1.6); await suivi(p).click();
      await p.locator('main button').filter({ hasText: /Suivre/ }).first().waitFor();
      await at(plan.p3.longueur);
    },
  }),
  p4: () => clip('p4', {
    url: BASE + '/carnet', prep: async p => { await sleep(1800); await p.mouse.move(1240, 700); },
    act: async (p, { at }) => { await at(plan.p4.longueur); },
  }),
};

async function nettoyer() {
  const b = await chromium.launch({ args: ['--lang=fr-FR'] });
  const c = await b.newContext({ storageState: 'state.json', viewport: { width: 1280, height: 720 }, locale: 'fr-FR' });
  const p = await c.newPage(); await p.goto(BASE + '/u/fabien', { waitUntil: 'networkidle' }); await sleep(1200);
  if ((await suivi(p).innerText()).includes('Abonné')) { await suivi(p).click(); await sleep(2500); }
  console.log(await suivi(p).innerText()); await b.close();
}
(async () => {
  const a = process.argv.slice(2); if (a[0] === 'nettoyer') return nettoyer();
  for (const n of a.length ? a : Object.keys(PLANS)) await PLANS[n]();
})();
