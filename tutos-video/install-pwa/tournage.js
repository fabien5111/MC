// Tournage des deux vraies bannières (Android sans invite native, Samsung Internet). Lancer depuis ce dossier :
//   NODE_PATH=$(npm root -g) node tournage.js        (plan.json produit par monter.py --plan)
const { clip, glideTo, glide, sleep } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const plan = require('./plan.json');
const UA = {
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36',
};
const BANNIERE = '[aria-label="Installer l\'application"]';
async function banniere(nom, ua) {
  const L = plan[nom].longueur + 0.6;
  await clip(nom, {
    url: 'https://dev.jepatisse.com/', mobile: true, ua,
    prep: async p => { await p.locator(BANNIERE).waitFor({ state: 'visible', timeout: 15000 }); await sleep(300); },
    act: async (p, { at }) => {
      const texte = p.locator(BANNIERE + ' p').nth(1), croix = p.locator(BANNIERE + ' button[aria-label="Fermer"]');
      await at(0.9); await glideTo(p, texte, 900);
      if (nom === 'ban_android') { await at(L - 3.2); await glideTo(p, croix, 800); }   // le curseur montre la croix, sans cliquer
      await at(L);
    },
  });
}
(async () => { await banniere('ban_android', UA.android); await banniere('ban_samsung', UA.samsung); })();
