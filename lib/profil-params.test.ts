import { describe, expect, it } from 'vitest';
import { EMPTY_PROFIL_PARAMS, filtresActifs, noteLabel, parseProfilParams, profilParamsToQuery, termeEffectif } from './profil-params';

describe('parseProfilParams', () => {
  it('retombe sur les défauts quand l’adresse est vide', () => {
    expect(parseProfilParams({})).toEqual(EMPTY_PROFIL_PARAMS);
  });
  it('lit chaque réglage', () => {
    expect(parseProfilParams({ onglet: 'realisations', q: ' tarte ', cat: 'tartes', diff: '2', note: '4', tri: 'note' })).toEqual({
      onglet: 'realisations', q: 'tarte', cat: 'tartes', diff: 2, note: 4, tri: 'note',
    });
  });
  it('accepte la virgule décimale et refuse un seuil inconnu', () => {
    expect(parseProfilParams({ note: '4,5' }).note).toBe(4.5);
    expect(parseProfilParams({ note: '2' }).note).toBeNull();
  });
  it('ignore les valeurs invalides', () => {
    const p = parseProfilParams({ onglet: 'x', tri: 'x', diff: '-3', cat: 'a b/c' });
    expect(p).toEqual(EMPTY_PROFIL_PARAMS);
  });
  it('borne la longueur de la recherche', () => {
    expect(parseProfilParams({ q: 'a'.repeat(200) }).q).toHaveLength(60);
  });
  it('prend la première valeur d’un paramètre répété', () => {
    expect(parseProfilParams({ tri: ['alpha', 'note'] }).tri).toBe('alpha');
  });
});

describe('profilParamsToQuery', () => {
  it('n’écrit aucun défaut', () => {
    expect(profilParamsToQuery(EMPTY_PROFIL_PARAMS)).toBe('');
  });
  it('fait l’aller-retour', () => {
    const p = { onglet: 'realisations' as const, q: 'choux', cat: 'choux', diff: 3, note: 4.5, tri: 'alpha' as const };
    expect(parseProfilParams(Object.fromEntries(new URLSearchParams(profilParamsToQuery(p).slice(1))))).toEqual(p);
  });
});

describe('termeEffectif / filtresActifs', () => {
  it('ignore un terme de moins de 3 caractères', () => {
    expect(termeEffectif('ta')).toBe('');
    expect(termeEffectif(' tar ')).toBe('tar');
  });
  it('compte les réglages actifs', () => {
    expect(filtresActifs(EMPTY_PROFIL_PARAMS)).toBe(0);
    expect(filtresActifs({ ...EMPTY_PROFIL_PARAMS, q: 'ta', cat: 'x', note: 4 })).toBe(2);
  });
  it('libelle une note', () => {
    expect(noteLabel(4.5)).toBe('4,5 et plus');
  });
});
