import { describe, expect, it } from 'vitest';
import { dureeIsoEnSecondes, dureeTexte, idYoutube, sectionsDeTutos, titreAffiche, type Tuto, type TutoSection } from './tutos';

describe('idYoutube', () => {
  it('lit les formes courantes de lien', () => {
    expect(idYoutube('https://www.youtube.com/watch?v=Xr7kQe2mP4s&t=10')).toBe('Xr7kQe2mP4s');
    expect(idYoutube('https://youtu.be/Xr7kQe2mP4s?si=abc')).toBe('Xr7kQe2mP4s');
    expect(idYoutube('https://m.youtube.com/shorts/Xr7kQe2mP4s')).toBe('Xr7kQe2mP4s');
    expect(idYoutube(' https://youtube.com/embed/Xr7kQe2mP4s ')).toBe('Xr7kQe2mP4s');
  });
  it('refuse ce qui n’est pas une vidéo YouTube', () => {
    expect(idYoutube('https://vimeo.com/123456')).toBeNull();
    expect(idYoutube('https://youtube.com.evil.fr/watch?v=Xr7kQe2mP4s')).toBeNull();
    expect(idYoutube('https://www.youtube.com/@jepatisse')).toBeNull();
    expect(idYoutube('https://www.youtube.com/watch?v=court')).toBeNull();
    expect(idYoutube('javascript:alert(1)')).toBeNull();
    expect(idYoutube('pas un lien')).toBeNull();
  });
});

describe('durées', () => {
  it('formate', () => {
    expect(dureeTexte(245)).toBe('4:05');
    expect(dureeTexte(3750)).toBe('1:02:30');
    expect(dureeTexte(null)).toBe('');
  });
  it('lit la durée ISO 8601', () => {
    expect(dureeIsoEnSecondes('PT4M5S')).toBe(245);
    expect(dureeIsoEnSecondes('PT1H2M30S')).toBe(3750);
    expect(dureeIsoEnSecondes('P0D')).toBeNull();
    expect(dureeIsoEnSecondes('n’importe quoi')).toBeNull();
  });
});

const s = (id: string, position: number): TutoSection => ({ id, title: id, description: null, position });
const t = (id: string, section_id: string, position: number, visible = true): Tuto => ({
  id, section_id, youtube_id: 'Xr7kQe2mP4s', youtube_title: `YT ${id}`, title: null, author: null, duration_seconds: null, position, visible,
});

describe('sectionsDeTutos', () => {
  const sections = [s('b', 2), s('a', 1), s('vide', 3)];
  const tutos = [t('2', 'a', 2), t('1', 'a', 1), t('3', 'b', 1, false)];
  it('trie, masque les vidéos cachées et les sections vides', () => {
    const r = sectionsDeTutos(sections, tutos);
    expect(r.map((x) => x.id)).toEqual(['a']);
    expect(r[0].videos.map((v) => v.id)).toEqual(['1', '2']);
  });
  it('garde tout pour l’admin', () => {
    const r = sectionsDeTutos(sections, tutos, { garderVides: true, garderMasquees: true });
    expect(r.map((x) => x.id)).toEqual(['a', 'b', 'vide']);
    expect(r[1].videos).toHaveLength(1);
  });
});

describe('titreAffiche', () => {
  it('préfère le titre de l’admin, sinon celui de YouTube', () => {
    expect(titreAffiche({ title: ' Mon titre ', youtube_title: 'YT' })).toBe('Mon titre');
    expect(titreAffiche({ title: '  ', youtube_title: 'YT' })).toBe('YT');
  });
});
