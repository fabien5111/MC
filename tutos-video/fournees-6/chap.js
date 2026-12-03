// Tournage de « Les fournées », partie 6 : le planning (En cuisine → Par jour). Bureau 1920 × 1080 à la souris, sauf PI (téléphone).
// Usage : node chap.js <plan> | all. PF, PG et PI modifient l'ordre ou le jour d'une étape et le rétablissent (`after`) ; PK entre en mode Pâtisser
// (pose batches.date_debut : remis à vide par reset.sh).
const { clip, glide, glideTo } = require('../../.claude/skills/tuto-video/scripts/rec.js');
const fs = require('fs'); const PL = require('./plan.json');
const URL = 'https://dev.jepatisse.com/en-cuisine';
const D = (c, s) => PL[c].decalages[s]; const LEN = c => PL[c].longueur;
const which = process.argv[2] || 'all';
const run = async (nom, o) => { if (which !== 'all' && which !== nom) return; const r = await clip(nom, o); console.log(nom, 'prévu', LEN(nom).toFixed(2), 'filmé', r.dur.toFixed(2)); };
const repos = async p => { await p.waitForTimeout(600); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(900); };
const carte = (p, t) => p.locator('li[draggable="true"]').filter({ hasText: t }).first();
const entete = (p, t) => p.getByText(new RegExp('^' + t.replace(/\./g, '\\.') + '$', 'i')).filter({ visible: true }).first();
// REST (session de Julie) pour décaler une date hors caméra : tok.json est écrit par fournees-5/../scratchpad (login.js), relu ici.
const { execSync } = require('child_process');
const V = '/tmp/claude-0/-home-user-MC/95061908-8c52-55d0-a30f-9d1a5169d55a/scratchpad/v';
const api = async (corps, id) => { execSync('node login.js', { cwd: V, stdio: 'ignore' }); const t = JSON.parse(fs.readFileSync(V + '/tok.json', 'utf8'));
  const r = await fetch('https://auth.jepatisse.com/rest/v1/batches?id=eq.' + id, { method: 'PATCH', headers: { apikey: t.anon, Authorization: 'Bearer ' + t.tok, 'Content-Type': 'application/json' }, body: JSON.stringify(corps) }); if (!r.ok) throw new Error('REST ' + r.status); };
const pastille = (p, i) => p.locator('button[title^="Masquer les étapes"], button[title^="Afficher les étapes"]').nth(i);
const glisser = async (p, src, dest, ms = 1300) => { const A = await src.boundingBox(); await glide(p, A.x + A.width / 2, A.y + 26, 600); await p.mouse.down(); await glide(p, dest.x, dest.y, ms); await p.mouse.up(); };
const versCarte = async (p, t) => { const B = await carte(p, t).boundingBox(); return { x: B.x + B.width / 2, y: B.y + 8 }; };
const versColonne = async (p, jour) => { const B = await entete(p, jour).boundingBox(); return { x: B.x + 140, y: B.y + 140 }; };
const pateVersSamedi = async p => { await glisser(p, carte(p, 'La Pâte Sucrée'), await versColonne(p, 'Sam. 5 déc.'), 900); await repos(p); };
const pateRetour = async p => { await glisser(p, carte(p, 'La Pâte Sucrée'), await versCarte(p, 'La Ganache et Cuisson finale'), 900); await repos(p); };
(async () => {
  await run('PA', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PA', 'q03'), M = D('PA', 'q04');
      await at(L + 0.8); await glideTo(p, p.getByRole('heading', { name: /Mes fournées/ }).first(), 700);
      await at(L + 3.2); await glideTo(p, p.getByRole('button', { name: 'Par jour', exact: true }), 600);
      await at(M + 0.8); await glideTo(p, carte(p, 'Coques'), 700);
      await at(M + 3.4); await glideTo(p, carte(p, 'La Pâte Sucrée'), 800);
      await at(LEN('PA')); } });
  await run('PB', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PB', 'q05'); const e = await entete(p, 'Ven. 4 déc.').boundingBox();
      await at(L + 0.8); await glide(p, e.x + 280, e.y + e.height / 2, 800);
      await at(L + 4.6); await glideTo(p, p.getByText(/de travail actif/).first(), 800);
      await at(LEN('PB')); } });
  // PC : le planning ne couvre que 5 jours (4 → 8 déc.) : les flèches sont grisées. La tarte est décalée au 09/12 hors caméra, puis rétablie.
  if (which === 'all' || which === 'PC') await api({ planned_date: '2026-12-09' }, 234);
  await run('PC', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PC', 'q06'); const suiv = p.locator('button[title="Jour suivant"]'), prec = p.locator('button[title="Jour précédent"]');
      await at(L + 0.6); await glideTo(p, suiv, 600); await suiv.click(); await p.waitForTimeout(600);
      await at(L + 2.2); await glideTo(p, prec, 500); await prec.click(); await p.waitForTimeout(600);
      await at(L + 3.8); await glideTo(p, p.getByRole('button', { name: /Jour en cours/ }), 600);
      await at(LEN('PC')); } });
  if (which === 'all' || which === 'PC') await api({ planned_date: '2026-12-06' }, 234);
  await run('PD', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PD', 'q07');
      await at(L + 0.6); await glideTo(p, pastille(p, 0), 700);
      await at(L + 2.6); await glideTo(p, pastille(p, 1), 500); await pastille(p, 1).click(); await p.waitForTimeout(500);
      await at(L + 4.8); await pastille(p, 1).click(); await p.waitForTimeout(400);
      await at(LEN('PD')); } });
  await run('PE', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PE', 'q08'); const f = p.getByRole('button', { name: 'Par fournée', exact: true }), j = p.getByRole('button', { name: 'Par jour', exact: true });
      await at(L + 0.4); await glideTo(p, f, 500); await f.click(); await p.waitForTimeout(700);
      await at(L + 2.7); await glideTo(p, j, 600); await j.click(); await p.waitForTimeout(400);
      await at(LEN('PE')); } });
  await run('PF', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PF', 'q10');
      await at(L + 1.2); await glisser(p, carte(p, 'Ganache à la pistache'), await versCarte(p, 'Coques'), 1400); await repos(p);
      await glideTo(p, carte(p, 'Ganache à la pistache'), 500);
      await at(LEN('PF')); return { after: async p2 => { await glisser(p2, carte(p2, 'Coques'), await versCarte(p2, 'Ganache à la pistache'), 900); await repos(p2); } }; } });
  await run('PG', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PG', 'q11');
      await at(L + 1.0); await glisser(p, carte(p, 'La Pâte Sucrée'), await versColonne(p, 'Sam. 5 déc.'), 1500); await repos(p);
      await glideTo(p, carte(p, 'La Pâte Sucrée'), 500);
      await at(LEN('PG')); return { after: pateRetour }; } });
  await run('PH', { url: URL, prep: pateVersSamedi,
    act: async (p, { at }) => { const L = D('PH', 'q12');
      await at(L + 0.5); await glisser(p, carte(p, 'La Pâte Sucrée'), await versCarte(p, 'La Ganache et Cuisson finale'), 1300); await repos(p);
      await glideTo(p, carte(p, 'La Pâte Sucrée'), 400);
      await at(LEN('PH')); } });
  await run('PI', { url: URL, mobile: true, prep: async p => { await p.locator('button', { hasText: 'more_vert' }).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PI', 'q13'); const plus = p.locator('button', { hasText: 'more_vert' }).first();
      await at(L + 0.4); await glideTo(p, plus, 500); await plus.click(); await p.waitForTimeout(600);
      const desc = p.getByRole('button', { name: /Descendre/ }).filter({ visible: true }).first(); await at(L + 2.6); await glideTo(p, desc, 600);
      await at(L + 3.7); await desc.click(); await repos(p);
      await at(L + 5.6); await p.keyboard.press('Escape'); await p.waitForTimeout(700);
      await at(LEN('PI')); return { after: async p2 => { const m = p2.locator('li', { hasText: 'Coques' }).locator('button', { hasText: 'more_vert' }).first(); await m.evaluate(e => e.scrollIntoView({ block: 'center' })); await p2.waitForTimeout(500); await m.click({ force: true }); await p2.waitForTimeout(600);
        await p2.getByRole('button', { name: /Monter/ }).filter({ visible: true }).first().click(); await repos(p2); } }; } });
  await run('PJ', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PJ', 'q15'); const b = carte(p, 'Coques').getByText('Préparer').first();
      await at(L + 0.8); await glideTo(p, b, 700);
      await at(L + 2.8); await b.click(); await p.waitForURL(/\/fournee\//, { timeout: 40000 }); await repos(p);
      await at(LEN('PJ')); } });
  await run('PK', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PK', 'q16'); const b = carte(p, 'Coques').getByText('Pâtisser').first(); const t = carte(p, 'Coques').getByText('Coques en meringue française').first();
      await at(L + 0.6); await glideTo(p, b, 700);
      await at(L + 2.6); await glideTo(p, t, 600);
      await at(L + 4.0); await t.click(); await p.waitForURL(/\/fournee\//, { timeout: 40000 }); await repos(p);
      await at(LEN('PK')); } });
  await run('PL', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { const L = D('PL', 'q17'); const c = carte(p, 'Coques').locator('input[type=checkbox]').first();
      await at(L + 0.8); await glideTo(p, c, 600); await c.click(); await repos(p);
      await glideTo(p, entete(p, 'Ven. 4 déc.'), 500);
      await at(L + 3.8); await glideTo(p, c, 500); await c.click(); await repos(p);
      await at(LEN('PL')); } });
  await run('PM', { url: URL, prep: async p => { await p.waitForTimeout(500); },
    act: async (p, { at }) => { await at(1.0); await glide(p, 900, 600, 1400); await at(LEN('PM')); } });
})().catch(e => { console.error('ERREUR', e.message.split('\n').slice(0,7).join(' | ')); process.exit(1); });
