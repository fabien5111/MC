import { describe, expect, it } from 'vitest';

import {
  cleTelechargeable,
  estAdresseDistante,
  lienTelechargement,
  nomFichierTelechargement,
} from '@/lib/telechargement';

describe('cleTelechargeable', () => {
  it('accepte les photos de recette et de réalisation', () => {
    expect(cleTelechargeable('recettes/abc.webp')).toBe(true);
    expect(cleTelechargeable('realisations/abc.jpg')).toBe(true);
  });
  it('refuse le reste', () => {
    expect(cleTelechargeable(null)).toBe(false);
    expect(cleTelechargeable('')).toBe(false);
    expect(cleTelechargeable('recettes/')).toBe(false);
    expect(cleTelechargeable('articles/abc.jpg')).toBe(false);
    expect(cleTelechargeable('contact/abc.jpg')).toBe(false);
    expect(cleTelechargeable('recettes/../contact/x.jpg')).toBe(false);
    expect(cleTelechargeable('recettes/a\nb.jpg')).toBe(false);
  });
});

describe('estAdresseDistante', () => {
  it('distingue une adresse d’une data-URL', () => {
    expect(estAdresseDistante('https://x/v1/a.jpg')).toBe(true);
    expect(estAdresseDistante('data:image/png;base64,AAA')).toBe(false);
    expect(estAdresseDistante(undefined)).toBe(false);
  });
});

describe('nomFichierTelechargement', () => {
  it('nettoie le titre et ajoute l’extension du type', () => {
    expect(nomFichierTelechargement('Crème brûlée — étape 2', 'image/jpeg')).toBe('creme-brulee-etape-2.jpg');
    expect(nomFichierTelechargement('Bœuf', 'image/webp')).toBe('boeuf.webp');
    expect(nomFichierTelechargement('Tarte', 'image/png; charset=binary')).toBe('tarte.png');
  });
  it('retombe sur « photo » et sur jpg', () => {
    expect(nomFichierTelechargement('', 'application/octet-stream')).toBe('photo.jpg');
    expect(nomFichierTelechargement('!!!', 'image/jpeg')).toBe('photo.jpg');
  });
  it('borne la longueur sans tiret final', () => {
    const nom = nomFichierTelechargement('a'.repeat(59) + ' bcd', 'image/jpeg');
    expect(nom).toBe('a'.repeat(59) + '.jpg');
  });
});

describe('lienTelechargement', () => {
  it('encode l’adresse et le nom', () => {
    expect(lienTelechargement('https://x/a b.jpg', ' Tarte ')).toBe(
      '/api/stockage/telecharger?url=https%3A%2F%2Fx%2Fa+b.jpg&nom=Tarte',
    );
    expect(lienTelechargement('https://x/a.jpg')).toBe('/api/stockage/telecharger?url=https%3A%2F%2Fx%2Fa.jpg');
  });
});
