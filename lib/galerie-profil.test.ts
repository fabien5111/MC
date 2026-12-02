import { describe, expect, it } from 'vitest';
import { PORTFOLIO_MAX, changementsOrdre, compterPubliees, decalerGalerie, fusionnerGalerie, reordonnerGalerie, ordreSuivantPortfolio, placesPortfolio, type GaleriePhoto } from './galerie-profil';

const photo = (cle: string, date: string, publiee = true, ordreProfil: number | null = null): GaleriePhoto => ({
  cle, id: 1, source: cle.startsWith('f') ? 'fournee' : 'portfolio', url: 'u', thumb_url: null, legende: null, date, dateFournee: null, recette: null, publiee, ordre: 0, ordreProfil,
});

describe('fusionnerGalerie', () => {
  it('trie par date décroissante, toutes sources confondues', () => {
    const r = fusionnerGalerie([photo('f-1', '2026-11-01'), photo('f-2', '2026-11-20')], [photo('p-1', '2026-11-10')]);
    expect(r.map((p) => p.cle)).toEqual(['f-2', 'p-1', 'f-1']);
  });
  it('garde l’ordre d’origine à date égale', () => {
    const r = fusionnerGalerie([photo('f-1', '2026-11-01')], [photo('p-1', '2026-11-01')]);
    expect(r.map((p) => p.cle)).toEqual(['f-1', 'p-1']);
  });
  it('accepte des listes vides', () => {
    expect(fusionnerGalerie([], [])).toEqual([]);
  });
});

describe('ordre du profil', () => {
  it('met les photos jamais rangées en tête, puis celles du membre par rang', () => {
    const r = fusionnerGalerie(
      [photo('f-1', '2026-11-01', true, 1), photo('f-2', '2026-11-20', true, 0)],
      [photo('p-1', '2026-11-10'), photo('p-2', '2026-11-30')],
    );
    expect(r.map((p) => p.cle)).toEqual(['p-2', 'p-1', 'f-2', 'f-1']);
  });
  const base = [photo('a', 'd', true, 0), photo('b', 'd', true, 1), photo('c', 'd', true, 2), photo('d', 'd', true, 3)];
  it('échange au centre', () => {
    expect(reordonnerGalerie(base, 'a', 'c', 'centre').map((p) => p.cle)).toEqual(['c', 'b', 'a', 'd']);
  });
  it('insère avant ou après le bord visé', () => {
    expect(reordonnerGalerie(base, 'd', 'b', 'avant').map((p) => p.cle)).toEqual(['a', 'd', 'b', 'c']);
    expect(reordonnerGalerie(base, 'a', 'c', 'apres').map((p) => p.cle)).toEqual(['b', 'c', 'a', 'd']);
  });
  it('laisse la liste telle quelle pour une clé inconnue ou identique', () => {
    expect(reordonnerGalerie(base, 'a', 'a', 'centre')).toBe(base);
    expect(reordonnerGalerie(base, 'x', 'a', 'centre')).toBe(base);
  });
  it('décale d’un cran sans sortir de la liste', () => {
    expect(decalerGalerie(base, 'b', -1).map((p) => p.cle)).toEqual(['b', 'a', 'c', 'd']);
    expect(decalerGalerie(base, 'a', -1)).toBe(base);
    expect(decalerGalerie(base, 'd', 1)).toBe(base);
  });
  it('ne réécrit que les rangs qui changent', () => {
    const apres = decalerGalerie(base, 'b', -1);
    expect(changementsOrdre(apres)).toEqual([
      { source: 'portfolio', id: 1, ordre: 0 },
      { source: 'portfolio', id: 1, ordre: 1 },
    ]);
    expect(changementsOrdre(base)).toEqual([]);
    expect(changementsOrdre([photo('n', 'd')])).toEqual([{ source: 'portfolio', id: 1, ordre: 0 }]);
  });
});

describe('portfolio', () => {
  it('calcule les places restantes sans descendre sous zéro', () => {
    expect(placesPortfolio(0)).toBe(PORTFOLIO_MAX);
    expect(placesPortfolio(10)).toBe(PORTFOLIO_MAX - 10);
    expect(placesPortfolio(40)).toBe(0);
  });
  it('place une nouvelle photo en fin', () => {
    expect(ordreSuivantPortfolio([])).toBe(0);
    expect(ordreSuivantPortfolio([{ order_index: 0 }, { order_index: 4 }])).toBe(5);
  });
  it('compte les photos de fournée publiées', () => {
    expect(compterPubliees([photo('f-1', 'a', true), photo('f-2', 'a', false)])).toBe(1);
  });
});
