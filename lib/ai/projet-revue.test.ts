import { describe, expect, it } from 'vitest';

import { buildRevueMof, VERSION_REVUE } from './projet-revue';
import { ROLES_GEOMETRIE } from './scale-recipe';
import type { ProjetRevue } from '@/lib/projet-revue';

const projet: ProjetRevue = {
  titre: 'Tarte aux poires',
  intention: 'Pocher une ganache montée sur environ 1 cm',
  format: 'Cercle à tarte — Ø 24 cm × 3,5 cm',
  parts: 8,
  description: null,
  preparations: [],
  assemblage: [],
} as unknown as ProjetRevue;

describe('invite du chef IA (v3)', () => {
  const t = buildRevueMof(projet);

  it('partage la géométrie des rôles avec l’ajustement des quantités', () => {
    expect(VERSION_REVUE).toBe('v3');
    expect(t).toContain(ROLES_GEOMETRIE);
  });

  it('épaisseur écrite = minimum, aucun taux de vide, aucune réduction sur hypothèse', () => {
    expect(t).toContain('est un MINIMUM');
    expect(t).toContain('N’applique JAMAIS de taux de vide'.replace('’', "'"));
    expect(t).toContain('ne propose JAMAIS de RÉDUIRE');
    expect(t).not.toContain('vides entre les motifs');
  });
});
