import { describe, expect, it } from 'vitest';
import { taillesDansTextes, taillesDeMoule } from './taille-moule';

describe('taillesDeMoule', () => {
  it('repère diamètres, formats et tailles de moule', () => {
    expect(taillesDeMoule('Couler dans le cercle de 20 cm')).toEqual(['20 cm']);
    expect(taillesDeMoule('20 cm de diamètre')).toEqual(['20 cm']);
    expect(taillesDeMoule('Entremets Ø 18')).toEqual(['Ø 18']);
    expect(taillesDeMoule('Cadre 18 x 18 cm')).toEqual(['18 x 18 cm']);
    expect(taillesDeMoule('Gouttière 30 cm')).toEqual(['30 cm']);
  });
  it('laisse passer épaisseurs, hauteurs et écarts relatifs', () => {
    expect(taillesDeMoule("Étaler sur 1 cm d'épaisseur")).toEqual([]);
    expect(taillesDeMoule('Cercle de 4,5 cm de haut')).toEqual([]);
    expect(taillesDeMoule('Cercle 2 cm plus petit que la taille finale')).toEqual([]);
    expect(taillesDeMoule('Étaler sur 1 cm')).toEqual([]);
    expect(taillesDeMoule('Cuire 12 min à 180 °C')).toEqual([]);
    expect(taillesDeMoule(null)).toEqual([]);
  });
  it('réunit les textes sans doublon', () => {
    expect(taillesDansTextes(['cercle de 20 cm', 'Ø 16', 'le cercle de 20 cm'])).toEqual(['20 cm', 'Ø 16']);
  });
});
