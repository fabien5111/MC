const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const ID = fs.readFileSync('copie-id.txt', 'utf8').trim(); const ED = `https://dev.jepatisse.com/creer?id=${ID}`;
const D = (clipNom, seg) => PL[clipNom].decalages[seg]; const LEN = n => PL[n].longueur;
const CHEV = p => p.locator('button[title="Replier / déplier l\'étape"]');
// centre (coordonnées de la fenêtre) du n-ième élément feuille dont le texte correspond, dans la section d'un titre h2
const ptIn = (p, titre, texte, n = 0) => p.evaluate(([t, x, k]) => { const h = [...document.querySelectorAll('h2')].find(e => new RegExp(t).test(e.textContent)); const sec = h.closest('section') || h.parentElement; const re = new RegExp(x); const tous = [...sec.querySelectorAll('*')].filter(e => re.test(e.textContent.trim())); const profonds = tous.filter(e => ![...e.children].some(c => re.test(c.textContent.trim()))); const e = profonds[k]; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + Math.min(r.width / 2, 120), y: r.y + r.height / 2 }; }, [titre.source, texte.source, n]);
const versTitre = (p, titre, haut = 120) => p.evaluate(([t, hy]) => { const h = [...document.querySelectorAll('h2')].find(e => new RegExp(t).test(e.textContent)); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - hy); }, [titre.source, haut]);
const versTitreLisse = (p, titre, haut = 120) => p.evaluate(([t, hy]) => { const h = [...document.querySelectorAll('h2')].find(e => new RegExp(t).test(e.textContent)); window.scrollTo({ top: h.getBoundingClientRect().top + scrollY - hy, behavior: 'smooth' }); }, [titre.source, haut]);
const go = async (p, pt, ms = 800) => { if (pt) await glide(p, pt.x, pt.y, ms); };
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const PLAN = /Planning de préparation/, DIFF = /Difficulté & temps/, REC = /Récapitulatif des ingrédients/;
const replier = async p => { await p.getByText('Tout replier').click(); await p.waitForTimeout(500); };
(async () => {
  await run('Cplan', { url: ED, prep: async p => { await replier(p); await versTitre(p, PLAN, 150); await p.waitForTimeout(600); },
    act: async (p, { at }) => {
      const L = D('Cplan', 'p03');
      await at(L + 0.6); await go(p, await ptIn(p, PLAN, /^Planning de préparation/), 700);
      await at(L + 3.4); await go(p, await ptIn(p, PLAN, /^Pâte sucrée/), 900);
      await at(L + 6.6); await go(p, await ptIn(p, PLAN, /^Lemon curd/), 1000);
      await at(LEN('Cplan'));
    } });
  await run('Cdiff', { url: ED, prep: async p => { await replier(p); await versTitre(p, DIFF, 120); await p.waitForTimeout(600); },
    act: async (p, { at }) => {
      const a = D('Cdiff', 'p05'), b = D('Cdiff', 'p06'), c = D('Cdiff', 'p07');
      await at(a + 0.3); await glide(p, 925, 252, 600);
      await at(a + 1.1); await glide(p, 989, 252, 500); await p.mouse.down(); await p.mouse.up();
      await at(b + 0.3); await glide(p, 989, 352, 700);
      await at(b + 4.3); await glide(p, 600, 420, 700);
      await at(b + 5.8); await glide(p, 840, 420, 700);
      await at(b + 7.0); await glide(p, 1090, 420, 700);
      await at(c + 0.4); await glide(p, 1362, 558, 800);
      await at(c + 2.0); await p.mouse.down(); await p.mouse.up(); await p.keyboard.type('150', { delay: 120 });
      await at(c + 4.8); await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace');
      await at(LEN('Cdiff'));
    } });
  await run('Crecap', { url: ED, prep: async p => { await replier(p); await versTitre(p, REC, 120); await p.waitForTimeout(600); },
    act: async (p, { at }) => {
      const a = D('Crecap', 'p09'), b = D('Crecap', 'p10');
      await at(a + 0.4); await glide(p, 980, 146, 800);
      await at(a + 2.2); await glide(p, 820, 520, 1000);
      await at(b + 1.2); await go(p, await ptIn(p, REC, /^Zeste de citron jaune/), 900);
      await at(b + 3.2); await go(p, await ptIn(p, REC, /^Zestes de citron/), 900);
      await at(b + 6.0); await glide(p, 700, 958, 900);
      await at(LEN('Crecap'));
    } });
  await run('Crename', { url: ED, prep: async p => { await replier(p); await CHEV(p).last().click(); await p.waitForTimeout(800); await p.locator('input[placeholder="Ingrédient"]:visible').first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500); },
    act: async (p, { at }) => {
      const L = D('Crename', 'p11'); const ing = p.locator('input[placeholder="Ingrédient"]:visible').first();
      await at(L + 0.4); await glideTo(p, ing, 700);
      await at(L + 1.3); await ing.click(); await p.keyboard.press('Control+A'); await p.keyboard.type('Zeste de citron jaune', { delay: 45 });
      await at(L + 3.0); await versTitreLisse(p, REC, 120);
      await at(L + 4.4); await go(p, await ptIn(p, REC, /^Zeste de citron jaune/), 900);
      await at(LEN('Crename'));
    } });
  await run('Ctotal', { url: ED,
    prep: async p => {
      await p.getByText('Tout déplier').click(); await p.waitForTimeout(1500);
      const beurre = p.locator('input[placeholder="Ingrédient"]').filter({ has: p.locator('xpath=self::*') });
      const vals = await p.locator('input[placeholder="Ingrédient"]').evaluateAll(e => e.map((x, i) => [i, x.value]).filter(([i, v]) => v === 'Beurre').map(([i]) => i));
      console.log('lignes Beurre:', JSON.stringify(vals));
      const coms = ['pommade', 'froid'];
      for (let k = 0; k < Math.min(2, vals.length); k++) {
        const h = await p.locator('input[placeholder="Ingrédient"]').nth(vals[k]).evaluateHandle(e => { let n = e; for (let i = 0; i < 8 && n; i++) { n = n.parentElement; const c = n && n.querySelector('input[placeholder^="Commentaire"], textarea[placeholder^="Commentaire"]'); if (c) return c; } return null; });
        const el = h.asElement(); if (!el) { console.log('commentaire introuvable pour', k); continue; }
        await el.scrollIntoViewIfNeeded(); await el.fill(coms[k]);
      }
      await p.waitForTimeout(600); await versTitre(p, REC, 120); await p.waitForTimeout(700);
      console.log("ligne 165 g présente:", await p.evaluate(() => /165 g/.test(document.body.innerText)));
    },
    act: async (p, { at }) => {
      const L = D('Ctotal', 'p12');
      await at(L + 1.0); await go(p, await ptIn(p, REC, /pommade/i), 900);
      await at(L + 4.6); await go(p, await ptIn(p, REC, /pommade/i), 600);
      await at(L + 6.3); await go(p, await ptIn(p, REC, /froid/i), 800);
      await at(L + 8.6); await go(p, await ptIn(p, REC, /^165 g$/), 900);
      await at(LEN('Ctotal'));
    } });
  await run('Csave', { url: ED, prep: async p => { await replier(p); await versTitre(p, REC, 120); await p.waitForTimeout(600); },
    act: async (p, { at }) => {
      const L = D('Csave', 'p14');
      await at(L + 1.0); await glideTo(p, p.getByRole('button', { name: /Enregistrer en brouillon/ }).first(), 800);
      await at(L + 3.8); await glideTo(p, p.getByRole('button', { name: /Publier en/ }).first(), 800);
      await at(LEN('Csave'));
    } });
  await run('Cend', { url: `https://dev.jepatisse.com/recette/${ID}`, prep: async p => { await p.waitForTimeout(700); },
    act: async (p, { at }) => { const L = D('Cend', 'p15'); await at(L + 1.0); await glide(p, 800, 230, 900); await at(LEN('Cend')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
