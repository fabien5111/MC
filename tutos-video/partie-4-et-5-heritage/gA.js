const { clip, glide, glideTo, sleep } = require('./rec');
const D = [4.00, 4.60, 3.79, 3.58]; const G = 0.5;
const S = []; let c = 0; for (const d of D) { S.push(c); c += d + G; }
const END = c - G + 0.4;
(async () => {
  const r = await clip('A', {
    url: 'https://dev.jepatisse.com/creer?id=f988e9f7-0db4-46ed-8de5-943912dab7ec',
    prep: async p => {
      await p.getByText('Tout replier').click(); await p.waitForTimeout(500);
      await p.locator('input[placeholder^="Titre de l\'étape"]').first().scrollIntoViewIfNeeded();
      await p.mouse.wheel(0, 250); await p.waitForTimeout(600);
    },
    act: async (p, { at, t }) => {
      const titres = p.locator('input[placeholder^="Titre de l\'étape"]');
      // L00 : le curseur survole les trois étapes repliées
      await at(0.4); await glideTo(p, titres.nth(0), 700);
      await at(1.5); await glideTo(p, titres.nth(1), 600);
      await at(2.4); await glideTo(p, titres.nth(2), 600);
      // ouverture de l'étape 1 juste avant L01
      await at(3.0);
      const chev = p.locator('button[title="Replier / déplier l\'étape"]').first();
      await glideTo(p, chev, 500); await p.mouse.down(); await p.mouse.up(); await sleep(500);
      await p.mouse.wheel(0, 430);
      // L01 : champ « À préparer le jour J − »
      await at(S[1] + 0.3);
      const jour = p.locator('label', { hasText: /À préparer le jour J/i }).locator('xpath=following::input[1]');
      await glideTo(p, jour, 700); await jour.click(); await p.keyboard.type('1', { delay: 150 });
      // L02 : case « Peut être préparée à l'avance »
      await at(S[2] + 0.3);
      const box = p.locator('label', { hasText: /peut être préparée à l'avance/i }).locator('xpath=preceding::input[@type="checkbox"][1] | self::*//input[@type="checkbox"]').first();
      await glideTo(p, box, 700); await box.check();
      // L03 : précision de conservation
      await at(S[3] + 0.1);
      const note = p.getByPlaceholder(/Précisions : conservation/);
      await glideTo(p, note, 600); await note.click();
      await p.keyboard.type('3 jours au frais, filmée au contact', { delay: 38 });
      await at(END);
      return { after: async pg => { await pg.screenshot({ path: 'A-fin.png' }); await pg.getByRole('button', { name: /Enregistrer en brouillon/ }).first().click().catch(()=>{}); await pg.waitForTimeout(4000); } };
    },
  });
  console.log('A:', JSON.stringify(r), 'attendu', END.toFixed(2));
})().catch(e => { console.error('ERREUR', e.message.split('\n')[0]); process.exit(1); });
