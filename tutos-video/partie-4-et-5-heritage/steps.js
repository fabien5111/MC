const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, storageState: 'state.json' });
  const p = await c.newPage();
  await p.goto('https://dev.jepatisse.com/creer?id=087b7eb7-dc78-496f-ad20-052b89d8de18', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2000);
  const titres = await p.$$eval('input[placeholder^="Titre de l\'étape"]', els => els.map(e => e.value));
  console.log('étapes:', JSON.stringify(titres));
  const sels = await p.$$eval('select', els => els.map(e => ({ opts: [...e.options].map(o => o.text).join(' / '), val: e.options[e.selectedIndex]?.text })));
  sels.filter(s => /surface|Proportionnel|ajustement/i.test(s.opts)).forEach((s, i) => console.log('ajustement', i + 1, '=', s.val));
  const jour = await p.$$eval('input[placeholder="0"]', els => els.map(e => e.value));
  console.log('valeurs placeholder 0:', JSON.stringify(jour));
  const avance = await p.$$eval('input[type=checkbox]', els => els.length);
  console.log('cases à cocher:', avance);
  const t = await p.innerText('body');
  console.log('Pâte' + (/Pâte sucrée/i.test(t) ? ' sucrée présente' : ' sucrée absente'));
  await b.close();
})();
