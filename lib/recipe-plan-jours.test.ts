import { describe, expect, it } from 'vitest';
import { joursProposes, suggestedExpansionDay } from './recipe-plan';

describe('joursProposes', () => {
  it('garde les jours de la fournée plus deux', () => {
    expect(joursProposes([{ day_offset: 1 }, { day_offset: 0 }])).toEqual([0, 1, 2, 3]);
  });
  it('inclut le jour proposé d\'une étape insérée plus tôt que toute la fournée', () => {
    // Coques à J-1, blancs à clarifier 4 jours avant dans leur recette : J-5.
    const j = suggestedExpansionDay(1, 4);
    expect(j).toBe(5);
    expect(joursProposes([{ day_offset: 1 }], [j])).toContain(5);
    expect(joursProposes([{ day_offset: 1 }], [j]).at(-1)).toBe(7);
  });
  it('tient compte du jour d\'origine d\'une étape déplacée', () => {
    expect(joursProposes([{ day_offset: 0, base_day_offset: 3 }])).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
