const { clip, glide, glideTo, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const URL = 'https://dev.jepatisse.com/relecture/244';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const haut = async (p, loc, marge = 150) => { await loc.evaluate(e => e.scrollIntoView({ block: 'start' })); await p.evaluate(m => window.scrollBy(0, -m), marge); await p.waitForTimeout(500); };
const doux = async (p, loc, marge = 150) => { await loc.evaluate((e, m) => window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - m, behavior: 'smooth' }), marge); await p.waitForTimeout(1100); };
const ca = (loc, tag = 'input') => loc.locator(`xpath=following::${tag}[1]`);
const aprep = p => p.getByText(/^À préparer$/i).first();
const avance = p => p.getByText(/^À l.avance/i).first();
const ajust = p => p.locator('select').filter({ hasText: "Pas d'ajustement" }).first();
(async () => {
  await run('P1', { url: URL, prep: async p => { await p.waitForTimeout(1000); await haut(p, aprep(p), 330); },
    act: async (p, { at }) => { const t = s => D('P1', s);
      const jour = ca(aprep(p));
      await at(t('s03') + 0.8); await glideTo(p, aprep(p), 800);
      await at(t('s03') + 3.4); await glideTo(p, jour, 800);
      await at(t('s03') + 6.9); await jour.fill('1');
      await at(t('s03') + 9.2); await jour.fill('0');
      await at(LEN('P1')); } });
  await run('P2', { url: URL, prep: async p => { await p.waitForTimeout(1000); await haut(p, aprep(p), 330); },
    act: async (p, { at }) => { const t = s => D('P2', s);
      const chk = ca(avance(p));
      await at(t('s05') + 0.5); await glideTo(p, chk, 800); await at(t('s05') + 1.8); await chk.check(); await p.waitForTimeout(600);
      await at(t('s05') + 5.2); await glideTo(p, chk, 700, 38);
      await at(t('s05') + 8.0); await glideTo(p, avance(p), 700);
      const note = p.getByPlaceholder(/À l.avance : précisions/).first();
      await at(t('s06') + 0.3); await glideTo(p, note, 800);
      await at(t('s06') + 1.4); await note.click(); await at(t('s06') + 2.0); await p.keyboard.type('3 jours au frais, filmée au contact', { delay: 70 });
      await at(t('s06') + 5.8); await glideTo(p, p.getByText(/visible sur la fiche recette/).first(), 800, 60);
      const ia = p.getByRole('button', { name: /Proposer avec l.IA · 2 crédits/ }).first();
      await at(t('s07') + 0.8); await glideTo(p, ia, 800);
      await at(t('s07') + 4.4); await glideTo(p, ia, 500, 40, 4);
      await at(LEN('P2')); } });
  await run('P3', { url: URL, prep: async p => { await p.waitForTimeout(1000); await ca(aprep(p)).fill('1'); await ca(avance(p)).check(); await p.waitForTimeout(500);
      await haut(p, p.getByRole('heading', { name: /Planning de préparation/ }).first(), 120); },
    act: async (p, { at }) => { const t = s => D('P3', s);
      const sec = p.getByRole('heading', { name: /Planning de préparation/ }).first().locator('xpath=ancestor::*[.//text()[contains(.,"JOUR J")]][1]');
      await at(t('s09') + 0.5); await glideTo(p, p.getByRole('heading', { name: /Planning de préparation/ }).first(), 800, 150);
      await at(t('s09') + 2.4); await glideTo(p, sec.getByText('Pâte sucrée').first(), 800);
      await at(t('s09') + 4.2); await glideTo(p, sec.getByText('Lemon curd').first(), 800);
      await at(t('s09') + 5.8); await glideTo(p, sec.getByText('Meringue').first(), 700);
      await at(t('s09') + 7.2); await glideTo(p, sec.getByText('Dégustation').first(), 700);
      await at(LEN('P3')); } });
  await run('P4', { url: URL, prep: async p => { await p.waitForTimeout(1000); await haut(p, p.getByText(/Ajustement des quantités de cette étape/i).first(), 230); },
    act: async (p, { at }) => { const t = s => D('P4', s);
      const sel = ajust(p);
      await at(t('s11') + 0.8); await glideTo(p, sel, 900);
      await at(t('s11') + 5.8); await glideTo(p, sel, 500, 60, 3);
      await at(t('s11') + 9.4); await sel.selectOption({ label: "Pas d'ajustement" });
      await at(t('s12') + 0.1); await sel.selectOption({ index: 0 });
      await doux(p, p.getByText(/Taille \/ nombre de portions/i).first(), 140);
      await at(t('s12') + 1.6); await p.getByText(/Par type de moule/).first().click(); await p.waitForTimeout(400);
      await at(t('s12') + 2.0); await p.locator('select').filter({ hasText: 'Choisir le type de moule' }).first().selectOption({ label: 'Cercle à tarte' }); await p.waitForTimeout(300);
      await doux(p, p.getByText(/Ajustement des quantités de cette étape/i).first(), 230);
      const sel2 = p.locator('select').filter({ hasText: 'Recouvre une surface' }).first();
      await at(t('s12') + 4.2); await glideTo(p, sel2, 800);
      await at(t('s12') + 5.9); await sel2.selectOption({ index: 1 });
      await at(LEN('P4')); } });
  await run('P5', { url: URL, prep: async p => { await p.waitForTimeout(1000); },
    act: async (p, { at }) => { await at(0.8); await glide(p, 980, 420, 900); await at(LEN('P5')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
