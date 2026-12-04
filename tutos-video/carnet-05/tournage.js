// Tournage — Mon carnet de recettes, partie 5 : Imprimer ses recettes et son carnet CAP.
// Usage : node tournage.js [p1..p5]. Prérequis : `node prep.js ajouter` (Ganache et Mousse dans la liste CAP de Julie).
// ÉCRITURE (défaite ensuite) : p3 ajoute « Caramel coulant fleur de sel » à la liste CAP ; le retirer après (node tournage.js nettoyer).
// La boîte d'impression du navigateur n'est jamais ouverte : « Imprimer » est seulement survolé.
const { chromium } = require('playwright');
const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const plan = require('./plan.json');
const BASE = 'https://dev.jepatisse.com';
const FICHE = BASE + '/recette/b05103db-3b31-4b0a-9b0a-a0dd0b9418b4';
const bouton = p => p.locator('main [title*="mprimer"]').first();
const item = (p, t) => p.locator(`[role=menuitem]:has-text("${t}"), a:has-text("${t}")`).first();
const pastilleCap = p => p.locator('main').getByRole('link', { name: /^Carnet CAP/ }).first();


// Génère le PDF de la fiche complète (média « print », A4) et prépare un faux aperçu d'impression au-dessus de la page.
async function installerApercu(p) {
  const fs = require('fs'), cp = require('child_process');
  if (!fs.existsSync('apercu/page-1.png')) {
    fs.mkdirSync('apercu', { recursive: true }); await p.pdf({ path: 'apercu/fiche.pdf', format: 'A4', printBackground: true });
    cp.execSync('pdftoppm -r 110 -png apercu/fiche.pdf apercu/page');
  }
  const n = fs.readdirSync('apercu').filter(f => /^page-\d+\.png$/.test(f)).sort();
  const imgs = n.map(f => 'data:image/png;base64,' + fs.readFileSync('apercu/' + f).toString('base64'));
  await p.evaluate(imgs => {
    window.__page = i => { const el = document.querySelectorAll('#__pages img')[i]; el && document.getElementById('__pages').scrollTo({ top: el.offsetTop - 24, behavior: 'smooth' });
      document.getElementById('__num').textContent = (i + 1) + ' sur ' + imgs.length; };
    window.print = () => {
      const o = document.createElement('div'); o.id = '__apercu';
      o.style.cssText = 'position:fixed;inset:0;z-index:2147483645;display:flex;background:#525659;font:13px system-ui,sans-serif;color:#202124';
      o.innerHTML = '<div style="width:300px;background:#fff;padding:20px 22px;box-sizing:border-box;display:flex;flex-direction:column;gap:14px">' +
        '<div style="font-size:20px">Imprimer</div><div style="color:#5f6368">' + imgs.length + ' pages</div>' +
        '<div><div style="color:#5f6368">Destination</div><div style="border:1px solid #dadce0;border-radius:4px;padding:8px 10px;margin-top:4px">Enregistrer au format PDF</div></div>' +
        '<div><div style="color:#5f6368">Pages</div><div style="border:1px solid #dadce0;border-radius:4px;padding:8px 10px;margin-top:4px">Toutes</div></div>' +
        '<div><div style="color:#5f6368">Mise en page</div><div style="border:1px solid #dadce0;border-radius:4px;padding:8px 10px;margin-top:4px">Portrait</div></div>' +
        '<div style="margin-top:auto;display:flex;gap:8px;justify-content:flex-end"><span style="padding:8px 16px;border:1px solid #dadce0;border-radius:4px;color:#1a73e8">Annuler</span><span style="padding:8px 16px;background:#1a73e8;color:#fff;border-radius:4px">Enregistrer</span></div></div>' +
        '<div style="flex:1;position:relative"><div id="__pages" style="position:absolute;inset:0;overflow:hidden;padding:24px 0;text-align:center">' +
        imgs.map(s => '<img src="' + s + '" style="height:92%;display:block;margin:0 auto 24px;box-shadow:0 2px 8px rgba(0,0,0,.5);background:#fff">').join('') +
        '</div><div id="__num" style="position:absolute;bottom:12px;left:50%;transform:translateX(-50%);background:#323639;color:#fff;padding:4px 12px;border-radius:12px">1 sur ' + imgs.length + '</div></div>';
      document.body.appendChild(o);
    };
  }, imgs);
}

const PLANS = {
  // Phrase 3 : bouton d'impression, menu à deux formats, puis « Fiche complète » → faux aperçu d'impression
  // (la vraie boîte du navigateur ne se filme pas : on la remplace par les pages réellement produites, rendues en PDF A4).
  p1: () => clip('p1', {
    url: FICHE, prep: async p => { await sleep(1500); await installerApercu(p); },
    act: async (p, { at }) => {
      const d = plan.p1.decalages;
      await at(d.s03 + 0.6); await glideTo(p, bouton(p)); await at(d.s03 + 1.4); await bouton(p).click(); await sleep(500);
      const fc = item(p, 'Fiche complète'), cap = item(p, 'Carnet CAP');
      await at(d.s03 + 2.4); await glideTo(p, cap, 600); await at(d.s03 + 3.2); await glideTo(p, fc, 500);
      await at(d.s03 + 4.0); await fc.click(); await sleep(400);
      for (let i = 1; i < 4; i++) { await at(d.s03 + 4.4 + i * 1.3); await p.evaluate(i => window.__page(i), i); }
      await at(plan.p1.longueur);
    },
  }),
  // Phrases 5 et 6 : menu → « Carnet CAP » → fiche CAP, poids total, bouton « Imprimer ».
  p2: () => clip('p2', {
    url: FICHE, prep: async () => sleep(1500),
    act: async (p, { at }) => {
      const d = plan.p2.decalages;
      await at(d.s05 + 0.5); await glideTo(p, bouton(p)); await at(d.s05 + 1.2); await bouton(p).click(); await sleep(500);
      const cap = item(p, 'Carnet CAP'); await at(d.s05 + 2.0); await glideTo(p, cap, 700); await at(d.s05 + 2.8); await cap.click();
      await p.waitForURL(/\/cap$/); await sleep(1200);
      await at(d.s05 + 5.8); await glide(p, 640, 500, 900);
      const poids = p.getByText('Poids total des préparations').first(), imp = p.getByRole('button', { name: 'Imprimer' }).first();
      await at(d.s06 + 0.4); await glideTo(p, poids); await at(d.s06 + 1.4); await poids.click();
      await at(d.s06 + 2.6); await poids.click(); await at(d.s06 + 3.0); await glideTo(p, imp, 800);
      await at(plan.p2.longueur);
    },
  }),
  // Phrase 8 : fiche, « Listes », case « CAP » cochée, puis rubrique « Carnet CAP » (3 recettes).
  p3: () => clip('p3', {
    url: FICHE, prep: async () => sleep(1500),
    act: async (p, { at }) => {
      const d = plan.p3.decalages, listes = p.locator('main [title="Ajouter à une liste"]').first();
      await at(d.s08 + 0.6); await glideTo(p, listes); await at(d.s08 + 1.4); await listes.click();
      const fen = p.locator('[role=dialog][aria-label="Ajouter à une liste"]'); await fen.waitFor(); await sleep(700);
      const cap = fen.getByText('CAP', { exact: true }).first();
      await at(d.s08 + 3.0); await glideTo(p, cap, 700); await at(d.s08 + 3.8); await cap.click(); await sleep(2500);
      await at(d.s08 + 4.9); await fen.getByRole('button', { name: 'Fermer' }).click(); await sleep(500);
      await p.goto(BASE + '/carnet?scope=cap', { waitUntil: 'networkidle' }); await sleep(600);
      await at(d.s08 + 7.8); await p.evaluate(() => scrollBy({ top: 330, behavior: 'smooth' })); await sleep(900);
      await glide(p, 640, 420, 800);
      await at(plan.p3.longueur);
    },
  }),
  // Phrases 10 et 11 : « Imprimer (3) » → sélection → « Préparer l'impression » → aperçu et ses options.
  p4: () => clip('p4', {
    url: BASE + '/carnet?scope=cap', prep: async () => sleep(1800),
    act: async (p, { at }) => {
      const d = plan.p4.decalages, imp = p.getByRole('link', { name: /Imprimer \(/ }).or(p.getByRole('button', { name: /Imprimer \(/ })).first();
      await at(d.s10 + 0.8); await glideTo(p, imp); await at(d.s10 + 1.6); await imp.click();
      await p.waitForURL(/choisir=1/); await sleep(1200);
      const onglet = p.getByRole('link', { name: 'Tout mon carnet' }).or(p.getByRole('button', { name: 'Tout mon carnet' })).first();
      await at(d.s10 + 4.0); await glideTo(p, onglet);
      const prep = p.getByRole('button', { name: /Préparer l.impression/ }).or(p.getByRole('link', { name: /Préparer l.impression/ })).first();
      await at(d.s11 + 0.0); await glideTo(p, prep); await at(d.s11 + 0.6); await prep.click();
      await p.waitForURL(/[?&]r=/); await sleep(1500);
      const deux = p.getByText('Deux colonnes'), une = p.getByText('Une recette par page');
      await at(d.s11 + 2.6); await glideTo(p, p.locator('main h3, main [data-nom-preparation]').first().or(p.getByText('Ganache au chocolat').nth(1)), 700);
      await at(d.s11 + 3.6); await glideTo(p, deux); await at(d.s11 + 4.2); await deux.click();
      await at(d.s11 + 4.8); await glideTo(p, une);
      await at(plan.p4.longueur);
    },
  }),
  // Phrases 12 et 13 : conclusion, plan fixe sur la rubrique.
  p5: () => clip('p5', {
    url: BASE + '/carnet?scope=cap', prep: async p => { await sleep(1800); await p.mouse.move(1240, 700); },
    act: async (p, { at }) => { await at(plan.p5.longueur); },
  }),
};

// Retire « Caramel coulant fleur de sel » de la liste CAP (ajouté à l'écran par p3).
async function nettoyer() {
  const b = await chromium.launch({ args: ['--lang=fr-FR'] });
  const c = await b.newContext({ storageState: 'state.json', viewport: { width: 1280, height: 720 }, locale: 'fr-FR' });
  const p = await c.newPage(); await p.goto(FICHE, { waitUntil: 'networkidle' }); await sleep(1200);
  await p.locator('main [title="Ajouter à une liste"]').first().click();
  const fen = p.locator('[role=dialog][aria-label="Ajouter à une liste"]'); await fen.waitFor(); await sleep(1200);
  const cap = fen.locator('input[type=checkbox]').nth(1);
  if (await cap.isChecked()) { await cap.click(); await sleep(2500); }
  console.log('CAP coché =', await cap.isChecked()); await b.close();
}
(async () => {
  const a = process.argv.slice(2); if (a[0] === 'nettoyer') return nettoyer();
  for (const n of a.length ? a : Object.keys(PLANS)) await PLANS[n]();
})();
