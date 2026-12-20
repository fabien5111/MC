import { describe, expect, it } from 'vitest';

import { coefficientsSignificatifs, libelleAvecPerte, lireAjustementIA, lirePerte, multiplicateurPerte } from './batch-ai';
import { aPlusieursPreparations, empreinteCoefs, etapesDeFournee, etapesDeRecette, multiplierCoefs } from './ajustement-couches';
import { coefEtape, materializeBatch } from './recipe-plan';

describe('étapes envoyées à l’IA', () => {
  it('recette : appariement étape ↔ groupe par order_index, texte du montage', () => {
    const e = etapesDeRecette(
      [
        { order_index: 1, title: 'Biscuit', description: null, sous_etapes: [] },
        { order_index: 0, title: 'Ganache', description: null, sous_etapes: ['Chauffer', 'Verser'] },
        { order_index: 2, title: 'Montage', description: 'Insert au centre', sous_etapes: [] },
      ],
      [
        { order_index: 0, scaling_mode: 'simple', ingredients: [{ name: 'Chocolat', quantity: '127', unit: 'g', order_index: 0 }] },
        { order_index: 1, scaling_mode: null, ingredients: [{ name: 'Farine', quantity: '87', unit: 'g', order_index: 0 }] },
      ],
    );
    expect(e.map((x) => x.cle)).toEqual(['0', '1', '2']);
    expect(e[0]).toMatchObject({ titre: 'Ganache', mode: 'simple', texte: 'Chauffer ; Verser' });
    expect(e[2]).toMatchObject({ texte: 'Insert au centre', ingredients: [] });
    expect(aPlusieursPreparations(e)).toBe(true);
  });

  it('fournée : quantités d’origine, lignes ajoutées ou retirées écartées', () => {
    const e = etapesDeFournee(
      [{ id: 10, order_index: 0, title: 'Ganache', description: null, scaling_mode: 'simple', batch_substeps: [] }],
      [
        { batch_step_id: 10, name: 'Chocolat', base_quantity: 127, unit: 'g', added: false, removed: false, order_index: 0 },
        { batch_step_id: 10, name: 'Ajout', base_quantity: 5, unit: 'g', added: true, removed: false, order_index: 1 },
        { batch_step_id: 10, name: 'Retiré', base_quantity: 5, unit: 'g', added: false, removed: true, order_index: 2 },
      ],
    );
    expect(e[0].ingredients).toEqual([{ nom: 'Chocolat', quantite: '127', unite: 'g' }]);
    expect(aPlusieursPreparations(e)).toBe(false);
  });
});

describe('coefficient d’une étape', () => {
  it('le coefficient propre prime, « aucun » reste à 1, sinon le calcul habituel', () => {
    const coefs = { '0': 2.2 };
    expect(coefEtape(0, 'simple', 1.38, null, coefs)).toBe(2.2);
    expect(coefEtape(0, 'aucun', 1.38, null, coefs)).toBe(1);
    expect(coefEtape(1, 'simple', 1.38, null, coefs)).toBe(1.38);
    expect(coefEtape(1, 'foncage', 1.38, { surface: 1.7, volume: 1.38 }, coefs)).toBe(1.7);
  });

  it('materializeBatch applique les coefficients par étape', () => {
    const recette = {
      recipe_steps: [
        { id: 1, order_index: 0, title: 'Ganache', sous_etapes: [] },
        { id: 2, order_index: 1, title: 'Mousse', sous_etapes: [] },
      ],
      ingredient_groups: [
        { order_index: 0, scaling_mode: 'simple', ingredients: [{ name: 'Chocolat', quantity: '100', unit: 'g', order_index: 0 }] },
        { order_index: 1, scaling_mode: 'simple', ingredients: [{ name: 'Crème', quantity: '100', unit: 'g', order_index: 0 }] },
      ],
      recipe_utensils: [],
    } as unknown as Parameters<typeof materializeBatch>[0];
    const m = materializeBatch(recette, { factor: 1.38, coefsEtapes: { '0': 2.2 } });
    expect(m.steps[0].ingredients[0].quantity).toBe(220);
    expect(m.steps[1].ingredients[0].quantity).toBe(138);
  });
});

describe('seuil d’affichage et perte', () => {
  it('coefficients par préparation montrés seulement au-delà de 5 % d’écart', () => {
    expect(coefficientsSignificatifs(1.44, [{ coefficient: 1.49 }, { coefficient: 1.43 }])).toBe(false);
    expect(coefficientsSignificatifs(1.38, [{ coefficient: 2.2 }])).toBe(true);
  });

  it('perte : multiplicateur, libellé aller-retour', () => {
    expect(multiplicateurPerte(10)).toBe(1.1);
    expect(multiplicateurPerte(0)).toBeNull();
    expect(multiplicateurPerte(80)).toBe(1.5);
    const l = libelleAvecPerte('IA : 2 bûches', 7.5);
    expect(l).toBe('IA : 2 bûches · perte 7,5 %');
    expect(lirePerte(l)).toEqual({ pct: 7.5, label: 'IA : 2 bûches' });
    expect(lirePerte('Moule : 2 × Bûche')).toEqual({ pct: null, label: 'Moule : 2 × Bûche' });
    expect(libelleAvecPerte('Moule', null)).toBe('Moule');
  });

  it('empreinte et multiplication des coefficients', () => {
    expect(empreinteCoefs({ b: 1.5, a: 2 })).toBe('a:2|b:1.5');
    expect(empreinteCoefs(null)).toBe('');
    expect(multiplierCoefs({ a: 2 }, 1.1)).toEqual({ a: 2.2 });
  });

  it('relit les coefficients par étape conservés sur la fournée', () => {
    const d = lireAjustementIA({
      demande: '2 bûches',
      coefficient: 1.38,
      etapes: [{ cle: '0', titre: 'Ganache', role: 'insert', propose: 2.2, coefficient: 2.3, raison: 'x' }, { cle: '1' }],
    });
    expect(d?.etapes).toEqual([{ cle: '0', titre: 'Ganache', role: 'insert', propose: 2.2, coefficient: 2.3, raison: 'x' }]);
    expect(lireAjustementIA({ coefficient: 1.38 })?.etapes).toBeUndefined();
  });
});
