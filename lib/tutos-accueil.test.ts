import { describe, expect, it } from 'vitest';
import { premiersTutos, tutoEnCours, tutosAccueilMasque } from '@/lib/tutos-accueil';
import type { Tuto, TutoSection } from '@/lib/tutos';

const sec = (id: string, position: number): TutoSection => ({ id, title: id, description: null, position });
const tuto = (id: string, section_id: string, position: number, visible = true): Tuto => ({
  id,
  section_id,
  youtube_id: 'aaaaaaaaaaa',
  youtube_title: id,
  title: null,
  author: null,
  duration_seconds: 60,
  position,
  visible,
});

describe('tutosAccueilMasque', () => {
  it('ne vaut vrai que pour true', () => {
    expect(tutosAccueilMasque({ tutos_accueil_masque: true })).toBe(true);
    expect(tutosAccueilMasque({ tutos_accueil_masque: 'true' })).toBe(false);
    expect(tutosAccueilMasque({})).toBe(false);
    expect(tutosAccueilMasque(null)).toBe(false);
  });
});

describe('premiersTutos', () => {
  const sections = [sec('b', 2), sec('a', 1)];
  const tutos = [tuto('b1', 'b', 1), tuto('a2', 'a', 2), tuto('a1', 'a', 1), tuto('a3', 'a', 3, false)];
  it('suit l’ordre des sections puis des positions, sans les vidéos masquées', () => {
    expect(premiersTutos(sections, tutos, 3).map((t) => t.id)).toEqual(['a1', 'a2', 'b1']);
  });
  it('rend moins de tutos s’il y en a moins', () => {
    expect(premiersTutos(sections, [tuto('a1', 'a', 1)], 3)).toHaveLength(1);
    expect(premiersTutos([], [], 3)).toEqual([]);
  });
});

describe('tutoEnCours', () => {
  const sections = [sec('a', 1)];
  const tutos = [tuto('t1', 'a', 1), tuto('t2', 'a', 2), tuto('t3', 'a', 3)];
  it('rend le plus avancé parmi ceux commencés et non terminés', () => {
    const vues = {
      t1: { tuto_id: 't1', progress: 20, position_seconds: 10, seen: false },
      t2: { tuto_id: 't2', progress: 60, position_seconds: 40, seen: false },
      t3: { tuto_id: 't3', progress: 100, position_seconds: 0, seen: true },
    };
    expect(tutoEnCours(sections, tutos, vues)).toMatchObject({ tuto: { id: 't2' }, progression: 60 });
  });
  it('rend null sans suivi ou sans tuto en cours', () => {
    expect(tutoEnCours(sections, tutos, null)).toBeNull();
    expect(tutoEnCours(sections, tutos, {})).toBeNull();
  });
});
