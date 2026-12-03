import { describe, expect, it } from 'vitest';
import { apercuAjustement, coefficientAjustement, coefficientSuspect, lignesChiffrees } from './ajustement-etape';

describe('coefficientAjustement', () => {
  it('quantité obtenue en trop : ramène la masse à ce qu\'on visait', () => {
    expect(coefficientAjustement({ mode: 'ecart', valeur: '50', sens: 'trop', masse: 436 })).toBe(0.885);
  });
  it('quantité obtenue manquante : augmente les quantités', () => {
    expect(coefficientAjustement({ mode: 'ecart', valeur: '36', sens: 'manque', masse: 400 })).toBe(1.09);
  });
  it('poids visé : poids ÷ masse actuelle', () => {
    expect(coefficientAjustement({ mode: 'poids', valeur: '500', sens: 'trop', masse: 400 })).toBe(1.25);
  });
  it('coefficient saisi, virgule acceptée, sans masse', () => {
    expect(coefficientAjustement({ mode: 'coefficient', valeur: '0,93', sens: 'trop', masse: 0 })).toBe(0.93);
  });
  it('refuse une saisie vide, invalide ou une masse inconnue', () => {
    expect(coefficientAjustement({ mode: 'ecart', valeur: '', sens: 'trop', masse: 400 })).toBeNull();
    expect(coefficientAjustement({ mode: 'poids', valeur: 'abc', sens: 'trop', masse: 400 })).toBeNull();
    expect(coefficientAjustement({ mode: 'poids', valeur: '300', sens: 'trop', masse: 0 })).toBeNull();
  });
  it('refuse un écart qui efface toute la masse', () => {
    expect(coefficientAjustement({ mode: 'ecart', valeur: '400', sens: 'trop', masse: 400 })).toBeNull();
    expect(coefficientAjustement({ mode: 'ecart', valeur: '500', sens: 'trop', masse: 400 })).toBeNull();
  });
  it('un coefficient nul est refusé', () => {
    expect(coefficientAjustement({ mode: 'coefficient', valeur: '0', sens: 'trop', masse: 400 })).toBeNull();
  });
});

describe('coefficientSuspect', () => {
  it('signale ce qui est très éloigné de ×1', () => {
    expect(coefficientSuspect(0.3)).toBe(true);
    expect(coefficientSuspect(2)).toBe(true);
    expect(coefficientSuspect(0.89)).toBe(false);
  });
});

describe('apercuAjustement', () => {
  const lignes = [
    { name: 'Chocolat noir', qty: '140', unit: 'g' },
    { name: 'Feuille de gélatine', qty: '4', unit: 'g' },
    { name: 'Sel', qty: '1 pincée', unit: '' },
    { name: '', qty: '', unit: 'g' },
  ];
  it('arrondit chaque ligne chiffrée et laisse le reste', () => {
    const r = apercuAjustement(lignes, 0.885);
    expect(r).toHaveLength(3);
    expect(r[0]).toMatchObject({ nom: 'Chocolat noir', avant: 140, apres: 124 });
    expect(r[1].apres).toBe(3.5);
    expect(r[2]).toMatchObject({ avant: null, apres: null });
  });
  it('compte les lignes chiffrées', () => {
    expect(lignesChiffrees(lignes)).toBe(2);
  });
});
