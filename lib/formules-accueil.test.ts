import { describe, expect, it } from 'vitest';
import { formulesAccueilVisibles, formulesProposees, prixFormule } from './formules-accueil';
import type { GridPlan } from './entitlements';

const plan = (p: Partial<GridPlan>): GridPlan => ({
  code: 'X', label: 'X', tagline: null, orderIndex: 0, isDefault: false, trialAllowed: false,
  active: true, priceMonthly: null, priceYearly: null, currency: 'EUR', ...p,
});

describe('formulesAccueilVisibles', () => {
  it('visiteur et formule gratuite : oui', () => {
    expect(formulesAccueilVisibles(undefined)).toBe(true);
    expect(formulesAccueilVisibles('DEFAULT')).toBe(true);
    expect(formulesAccueilVisibles(null)).toBe(true);
  });
  it('essai, payant, offert : non', () => {
    for (const t of ['TRIAL', 'PAID', 'GIFT']) expect(formulesAccueilVisibles(t)).toBe(false);
  });
});

describe('formulesProposees', () => {
  it('écarte les inactives et trie par ordre', () => {
    const r = formulesProposees([
      plan({ code: 'PRO', orderIndex: 3 }),
      plan({ code: 'ESSAI', orderIndex: 9, active: false }),
      plan({ code: 'FREE', orderIndex: 1 }),
    ]);
    expect(r.map((p) => p.code)).toEqual(['FREE', 'PRO']);
  });
});

describe('prixFormule', () => {
  it('gratuit', () => {
    expect(prixFormule(plan({ isDefault: true }))).toBe('Gratuit');
    expect(prixFormule(plan({ priceMonthly: 0 }))).toBe('Gratuit');
  });
  it('mensuel, sinon annuel, sinon rien', () => {
    expect(prixFormule(plan({ priceMonthly: 4.9 }))).toMatch(/^4,90\s€ \/ mois$/);
    expect(prixFormule(plan({ priceYearly: 49 }))).toMatch(/^49,00\s€ \/ an$/);
    expect(prixFormule(plan({}))).toBeNull();
  });
});
