import { describe, expect, it } from 'vitest';
import { ageAffichable, ageDepuis, erreurNaissance, ligneIdentite, nettoyerDevise, nettoyerVille } from './profil-identite';

const now = new Date('2026-12-03T10:00:00Z');

describe('profil-identite', () => {
  it('nettoie devise et ville', () => {
    expect(nettoyerDevise('  Du beurre  \n partout ')).toBe('Du beurre partout');
    expect(nettoyerDevise('   ')).toBeNull();
    expect(nettoyerVille('x'.repeat(80))).toHaveLength(60);
  });
  it('calcule l\'âge révolu', () => {
    expect(ageDepuis('1992-12-03', now)).toBe(34);
    expect(ageDepuis('1992-12-04', now)).toBe(33);
    expect(ageDepuis('2027-01-01', now)).toBeNull();
    expect(ageDepuis('1992-02-30', now)).toBeNull();
    expect(ageDepuis('abc', now)).toBeNull();
  });
  it('contrôle la saisie', () => {
    expect(erreurNaissance('', now)).toBeNull();
    expect(erreurNaissance('1990-05-01', now)).toBeNull();
    expect(erreurNaissance('2015-05-01', now)).toMatch(/au moins 15/);
    expect(erreurNaissance('1800-01-01', now)).toMatch(/invalide/);
  });
  it('n\'affiche pas l\'âge d\'un mineur', () => {
    expect(ageAffichable('2010-01-01', now)).toBeNull();
    expect(ageAffichable('2008-12-03', now)).toBe(18);
    expect(ageAffichable(null, now)).toBeNull();
  });
  it('compose la ligne d\'identité', () => {
    expect(ligneIdentite({ ville: 'Reims', age: 34, depuis: 'mars 2026' })).toBe('Reims · 34 ans · Membre depuis mars 2026');
    expect(ligneIdentite({ depuis: 'mars 2026' })).toBe('Membre depuis mars 2026');
    expect(ligneIdentite({})).toBe('');
  });
});
