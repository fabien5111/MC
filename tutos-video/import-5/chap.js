const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const URL = 'https://dev.jepatisse.com/relecture/244';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const haut = async (p, loc, marge = 150) => { await loc.evaluate(e => e.scrollIntoView({ block: 'start' })); await p.evaluate(m => window.scrollBy(0, -m), marge); await p.waitForTimeout(500); };
const doux = async (p, loc, marge = 150) => { await loc.evaluate(e => e.scrollIntoView({ block: 'start', behavior: 'smooth' })); await p.waitForTimeout(150); await p.evaluate(m => window.scrollBy({ top: -m, behavior: 'smooth' }), marge); await p.waitForTimeout(900); };
const centre = async (p, loc) => { await loc.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'smooth' })); await p.waitForTimeout(900); };
const lab = (p, re, n = 0) => p.getByText(re).nth(n);
const champApres = (loc, tag = 'input') => loc.locator(`xpath=following::${tag}[1]`);
(async () => {
  await run('P1', { url: URL, prep: async p => { await p.waitForTimeout(1000); await haut(p, p.getByText('Ingrédients (6)').first(), 140); },
    act: async (p, { at }) => { const t = s => D('P1', s);
      const nomB = p.locator('input[value="Beurre"]').first(); const qte = p.locator('input[value="75"]').first(); const uni = champApres(qte, 'select');
      await at(t('s03') + 0.8); await glideTo(p, p.getByText('Ingrédients (6)').first(), 700, 60);
      await at(t('s03') + 3.4); await glideTo(p, p.getByText('• 75 g Beurre').first(), 800);
      await at(t('s03') + 5.8); await glideTo(p, nomB, 700);
      await at(t('s03') + 6.7); await glideTo(p, qte, 600); await at(t('s03') + 7.5); await glideTo(p, uni, 600);
      const croix = p.locator('button[title="Retirer"], button[aria-label="Retirer"]').first(), plus = p.locator('button[title="Ajouter un allergène"], button[aria-label="Ajouter un allergène"]').first();
      await at(t('s04') + 4.0); await glideTo(p, croix, 700, -42);
      await at(t('s04') + 6.2); await glideTo(p, plus, 600);
      await at(t('s04') + 7.6); await glideTo(p, croix, 600);
      await at(t('s04') + 8.8); await glideTo(p, p.locator('textarea').filter({ hasText: /^pommade$/ }).first(), 700);
      // étape 2 : unité en rouge
      const cit = p.locator('input[value="Citrons jaunes"]').first(); const selU = champApres(champApres(cit), 'select');
      await at(t('s05') + 0.2); await centre(p, cit);
      await at(t('s05') + 1.8); await glideTo(p, selU, 800);
      await at(t('s05') + 4.4); await selU.selectOption({ label: 'unité(s)' }); await p.waitForTimeout(300);
      // ajouter / retirer
      const ajout = p.getByText(/Ajouter un ingrédient/).nth(1);
      await at(t('s06') + 0.2); await centre(p, ajout);
      await at(t('s06') + 1.3); await glideTo(p, ajout, 800);
      const corb = p.locator('input[value="Beurre"]').nth(1); await at(t('s06') + 3.4); await glideTo(p, champApres(champApres(champApres(corb), 'select'), 'button'), 800);
      await at(LEN('P1')); } });
  await run('P2', { url: URL, prep: async p => { await p.waitForTimeout(1000); await haut(p, p.getByText(/Sous-étapes importées/i).first(), 150); },
    act: async (p, { at }) => { const t = s => D('P2', s);
      const ta1 = p.locator('textarea').filter({ hasText: 'Crémer le beurre' }).first();
      await at(0.9); await glideTo(p, p.getByText(/Crémer le beurre avec le sucre glace/).first(), 800);
      await at(2.8); await glideTo(p, p.getByText(/Sous-étapes importées/i).first(), 700, 120);
      await at(4.2); await glideTo(p, p.getByText(/Version corrigée/i).first(), 700, 60);
      await at(5.0); await glideTo(p, ta1, 700);
      await at(6.6); await glideTo(p, p.locator('textarea').filter({ hasText: 'Cuire à blanc' }).first(), 800, 100);
      await at(8.0); await glideTo(p, p.getByText(/Ajouter une sous-étape/).first(), 800);
      await at(9.0); await glideTo(p, champApres(ta1, 'button'), 700, 0);
      await at(9.9); await glideTo(p, p.locator('button[title*="glisser"], [aria-label*="glisser"], [draggable="true"]').first(), 700).catch(() => {});
      await at(LEN('P2')); } });
  await run('P3', { url: URL, prep: async p => { await p.waitForTimeout(1000); await haut(p, p.getByText(/^Réalisation$/i).first(), 260); },
    act: async (p, { at }) => { const t = s => D('P3', s);
      const reali = champApres(p.getByText(/^Réalisation$/i).first()), att = champApres(p.getByText(/^Attente$/i).first()), cuis = champApres(p.getByText(/^Cuisson$/i).first());
      await at(t('s10') + 1.0); await glideTo(p, reali, 700); await at(t('s10') + 2.3); await glideTo(p, att, 700);
      await at(t('s10') + 3.4); await glideTo(p, cuis, 700); await at(t('s10') + 4.4); await glideTo(p, champApres(champApres(cuis)), 700);
      await at(t('s10') + 5.3); await glideTo(p, p.getByText('1 h 35 min').first(), 700);
      const att2 = champApres(p.getByText(/^Attente$/i).nth(1)); const nuit = p.getByText('Une nuit (12 h)').nth(1);
      await at(t('s11') + 0.1); await doux(p, p.getByText(/^Réalisation$/i).nth(1), 260);
      await at(t('s11') + 1.8); await glideTo(p, att2, 800); await at(t('s11') + 3.0); await glideTo(p, champApres(att2, 'select'), 600);
      await at(t('s11') + 4.0); await glideTo(p, nuit, 700); await at(t('s11') + 4.8); await nuit.click(); await p.waitForTimeout(400);
      await at(LEN('P3')); } });
  await run('P4', { url: URL, prep: async p => { await p.waitForTimeout(1000); await haut(p, p.getByText(/Visuel 1 —/).first(), 300); },
    act: async (p, { at }) => { const t = s => D('P4', s);
      await at(t('s13') + 0.8); await glideTo(p, p.getByText(/Visuel 1 —/).first(), 800);
      await at(t('s13') + 2.2); await glideTo(p, p.getByText(/Visuel 4 —/).first(), 800);
      await at(t('s13') + 3.4); await glideTo(p, p.getByText(/Visuel 8 —/).first(), 800);
      await at(t('s13') + 4.8); await glideTo(p, p.locator('button[title^="Coller l\'image"]').first(), 800);
      await at(t('s13') + 6.0); await glideTo(p, p.locator('button[title^="Depuis un stockage"]').first(), 800);
      const lien = p.getByText(/Lien vidéo/i).first(), cons = p.getByText(/Conseils & astuces de l.étape/i).first();
      await at(t('s14') + 0.1); await doux(p, p.getByText(/Visuel 5 —/).first(), 120);
      await at(t('s14') + 1.2); await glideTo(p, lien, 800, 60);
      await at(t('s14') + 3.0); await glideTo(p, cons, 800, 60);
      await at(t('s14') + 5.0); await glideTo(p, champApres(cons, 'button'), 800);
      await at(LEN('P4')); } });
  await run('P5', { url: URL, prep: async p => { await p.waitForTimeout(1000); },
    act: async (p, { at }) => { await at(0.8); await glide(p, 980, 420, 900); await at(LEN('P5')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
