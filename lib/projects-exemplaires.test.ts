import { describe, expect, it } from 'vitest';

import { nombreExemplaires, phraseExemplairesIA } from './projects';

describe('nombreExemplaires', () => {
  it('lit yield_qty, 1 par défaut', () => {
    expect(nombreExemplaires('2')).toBe(2);
    expect(nombreExemplaires(null)).toBe(1);
    expect(nombreExemplaires('')).toBe(1);
    expect(nombreExemplaires('abc')).toBe(1);
    expect(nombreExemplaires('0')).toBe(1);
  });
});

describe('phraseExemplairesIA', () => {
  it('rien pour un seul exemplaire', () => {
    expect(phraseExemplairesIA(1, 'log')).toBeNull();
  });
  it('nomme les exemplaires d\'après le format', () => {
    expect(phraseExemplairesIA(2, 'log')).toContain('à réaliser : 2 bûches.');
    expect(phraseExemplairesIA(3, 'round')).toContain('à réaliser : 3 gâteaux.');
    expect(phraseExemplairesIA(6, 'individual')).toContain('à réaliser : 6 empreintes.');
  });
  it('sans format connu, nombre seul, et précise que les dimensions sont celles d\'un exemplaire', () => {
    const p = phraseExemplairesIA(2, null)!;
    expect(p).toContain('à réaliser : 2.');
    expect(p).toContain('celles d’UN exemplaire');
  });
});
