import { describe, expect, it } from 'vitest';
import { PORTFOLIO_MAX, compterPubliees, fusionnerGalerie, ordreSuivantPortfolio, placesPortfolio, type GaleriePhoto } from './galerie-profil';

const photo = (cle: string, date: string, publiee = true): GaleriePhoto => ({
  cle, id: 1, source: cle.startsWith('f') ? 'fournee' : 'portfolio', url: 'u', thumb_url: null, legende: null, date, dateFournee: null, recette: null, publiee, ordre: 0,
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
