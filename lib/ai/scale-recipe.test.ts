import { describe, expect, it } from 'vitest';

import { REGLES_ASSEMBLAGE, REGLES_COUCHES, ROLES_GEOMETRIE, buildContenu, estDessertACouches, normaliseAssemblage, normaliseEtapes, normaliseResultat } from './scale-recipe';

describe('normaliseResultat — rendement ajusté', () => {
  it('reprend les propositions et le complément réécrits par l\'IA', () => {
    const r = normaliseResultat({
      coefficient: 2,
      explication: 'Ratio des portions.',
      rendement_ajuste: {
        propositions: [' 1 brownie de 22 à 24 cm de diamètre (≈ 22,6 cm) ', '2 brownies de 16 cm de diamètre'],
        complement: 'environ 12 personnes',
      },
    });
    expect(r.coefficient).toBe(2);
    expect(r.rendement_ajuste).toEqual({
      propositions: ['1 brownie de 22 à 24 cm de diamètre (≈ 22,6 cm)', '2 brownies de 16 cm de diamètre'],
      complement: 'environ 12 personnes',
    });
  });

  it('garde au plus 3 propositions, sans doublon ni entrée vide', () => {
    const r = normaliseResultat({
      coefficient: 2,
      rendement_ajuste: { propositions: ['a', 'a', '  ', null, 'b', 'c', 'd'] },
    });
    expect(r.rendement_ajuste?.propositions).toEqual(['a', 'b', 'c']);
  });

  it('accepte encore l\'ancien champ `quantite`', () => {
    const r = normaliseResultat({ coefficient: 1.5, rendement_ajuste: { quantite: '9 tartelettes', complement: 'null' } });
    expect(r.rendement_ajuste).toEqual({ propositions: ['9 tartelettes'], complement: null });
  });

  it('garde le complément seul quand il n\'y a aucune proposition', () => {
    const r = normaliseResultat({ coefficient: 2, rendement_ajuste: { propositions: [], complement: 'environ 12 personnes' } });
    expect(r.rendement_ajuste).toEqual({ propositions: [], complement: 'environ 12 personnes' });
  });

  it('vaut null quand l\'IA ne rend rien d\'exploitable', () => {
    expect(normaliseResultat({ coefficient: 2 }).rendement_ajuste).toBeNull();
    expect(normaliseResultat({ coefficient: 2, rendement_ajuste: 'texte' }).rendement_ajuste).toBeNull();
    expect(normaliseResultat({ coefficient: 2, rendement_ajuste: { propositions: ['  '], complement: 3 } }).rendement_ajuste).toBeNull();
  });

  it('ignore le rendement quand il n\'y a pas de coefficient', () => {
    const r = normaliseResultat({ coefficient: null, rendement_ajuste: { propositions: ['x'], complement: 'y' } });
    expect(r.coefficient).toBeNull();
    expect(r.rendement_ajuste).toBeNull();
  });

  it('tronque un texte trop long', () => {
    const r = normaliseResultat({ coefficient: 2, rendement_ajuste: { propositions: ['a'.repeat(500)] } });
    expect(r.rendement_ajuste?.propositions[0]).toHaveLength(200);
  });
});

describe('buildContenu', () => {
  it('transmet le rendement et le complément d\'origine à l\'IA', () => {
    const txt = buildContenu(
      { titre: 'Brownie', rendement: '1 brownie de 16cm de diamètre', yield_notes: 'environ 6 personnes' },
      'pour 12 personnes',
      [],
    );
    expect(txt).toContain('Rendement actuel : 1 brownie de 16cm de diamètre');
    expect(txt).toContain("Complément d'informations sur les quantités : environ 6 personnes");
    expect(txt).toContain('rendement_ajuste');
    expect(txt).toContain('PLUSIEURS PROPOSITIONS');
  });
});

describe('buildContenu — plusieurs exemplaires', () => {
  it('explique que « N × » en tête est un nombre d\'exemplaires, pour le volume comme pour la surface', () => {
    const c = buildContenu({ titre: 'Mousse', rendement: '1 bûche de 27 cm' }, 'format Bûche — 2 × 27 cm × 10 cm', []);
    expect(c).toContain("NOMBRE D'EXEMPLAIRES, pas une dimension");
    expect(c).toContain('vaut pour le CAS A comme pour le CAS B');
    expect(c).toContain("multiplie par le nombre d'exemplaires");
    expect(c).toContain('« × 2 bûches »');
  });
});

describe('dessert à plusieurs couches', () => {
  const etapesBrutes = [
    { cle: '0', titre: 'La ganache', mode: 'simple', ingredients: [{ nom: 'Chocolat noir', quantite: '127', unite: 'g' }] },
    { cle: '1', titre: 'Le biscuit', mode: 'simple', ingredients: [{ nom: 'Farine', quantite: 87, unite: 'g' }] },
    { cle: '4', titre: 'Montage', texte: 'Biscuit au fond, mousse, ganache en insert au centre', ingredients: [] },
  ];

  it('normalise les étapes reçues (clés uniques, bornes)', () => {
    const e = normaliseEtapes([...etapesBrutes, { cle: '0', titre: 'doublon' }, null, { titre: 'sans clé' }]);
    expect(e.map((x) => x.cle)).toEqual(['0', '1', '4']);
    expect(e[1].ingredients[0]).toEqual({ nom: 'Farine', quantite: '87', unite: 'g' });
    expect(estDessertACouches(e)).toBe(true);
    expect(estDessertACouches(e.slice(0, 1))).toBe(false);
    expect(normaliseEtapes('n’importe quoi')).toEqual([]);
  });

  it('n’ajoute les règles et les étapes que pour un dessert à couches', () => {
    const avec = buildContenu({ titre: 'Entremets' }, '2 bûches', [], normaliseEtapes(etapesBrutes));
    expect(avec).toContain(REGLES_COUCHES);
    expect(avec).toContain('[0] La ganache (mode : simple)');
    expect(avec).toContain('Déroulé : Biscuit au fond, mousse, ganache en insert au centre');
    const sans = buildContenu({ titre: 'Entremets' }, '2 bûches', []);
    expect(sans).not.toContain('DESSERT À PLUSIEURS COUCHES');
    expect(sans).not.toContain('Étapes de la recette');
  });

  it('ne garde que les coefficients des clés envoyées, valides et arrondis', () => {
    const r = normaliseResultat(
      {
        coefficient: 1.38,
        explication: 'x',
        coefficients_etapes: [
          { cle: '0', role: 'insert', coefficient: 2.234, raison: 'insert sur toute la longueur' },
          { cle: '0', role: 'insert', coefficient: 9 },
          { cle: '1', role: 'inconnu', coefficient: '1,72' },
          { cle: '9', coefficient: 2 },
          { cle: '4', coefficient: -1 },
        ],
      },
      new Set(['0', '1']),
    );
    expect(r.coefficients_etapes).toEqual([
      { cle: '0', role: 'insert', coefficient: 2.23, raison: 'insert sur toute la longueur' },
      { cle: '1', role: null, coefficient: 1.72, raison: '' },
    ]);
  });

  it('recalcule le remplissage à partir des volumes rendus, jamais le coefficient de l’IA', () => {
    const r = normaliseResultat(
      {
        coefficient: 1.38,
        explication: 'x',
        volume_moule_cible_cm3: '2 600',
        coefficients_etapes: [
          { cle: '0', role: 'insert', coefficient: 1.38, volume_origine_cm3: 257, volume_cible_cm3: 400 },
          { cle: '1', role: 'fond', coefficient: 1.72, volume_origine_cm3: 400, volume_cible_cm3: 688 },
          { cle: '3', role: 'remplissage', coefficient: 3.39, masse_g: 628.6, masse_volumique: 0.95 },
        ],
      },
      new Set(['0', '1', '3']),
      new Map([['0', 'La ganache'], ['1', 'Le biscuit'], ['3', 'La mousse']]),
    );
    expect(r.coefficients_etapes?.find((c) => c.cle === '3')?.coefficient).toBe(2.29);
    expect(r.coefficients_etapes?.find((c) => c.cle === '0')?.coefficient).toBe(1.56);
  });

  it('retient la valeur haute de la fourchette de masse volumique', () => {
    // Bûche de 1 200 ml (02/01/2027) : 0,9 choisi par l'IA donnait 477 g de
    // mousse pour 500 g réellement utilisés ; la valeur haute (0,95) en donne 502.
    const r = normaliseResultat(
      {
        coefficient: 0.64,
        explication: 'x',
        volume_moule_cible_cm3: 1200,
        coefficients_etapes: [
          { cle: '0', role: 'fond', coefficient: 0.86, volume_origine_cm3: 257, volume_cible_cm3: 221 },
          { cle: '1', role: 'fond', coefficient: 0.86, volume_origine_cm3: 525, volume_cible_cm3: 451 },
          { cle: '3', role: 'remplissage', coefficient: 0.76, masse_g: 628.6, masse_volumique_min: 0.85, masse_volumique_max: 0.95 },
        ],
      },
      new Set(['0', '1', '3']),
    );
    const mousse = r.coefficients_etapes!.find((c) => c.cle === '3')!;
    expect(mousse.coefficient).toBe(0.8);
    expect(mousse.raison).toContain('valeur haute de 0,85 à 0,95');
  });

  it('garde la mousse même sans coefficient de l’IA, et montre les étapes oubliées', () => {
    const brut = {
      coefficient: 0.64,
      explication: 'x',
      volume_moule_cible_cm3: 1200,
      coefficients_etapes: [
        { cle: '0', role: 'fond', coefficient: 0.86, volume_origine_cm3: 257, volume_cible_cm3: 221 },
        { cle: '1', role: 'fond', coefficient: 0.86, volume_origine_cm3: 525, volume_cible_cm3: 451 },
        { cle: '3', role: 'remplissage', coefficient: null, masse_g: 628.6, masse_volumique_min: 0.85, masse_volumique_max: 0.95 },
      ],
    };
    const r = normaliseResultat(brut, new Set(['0', '1', '3', '4']), undefined, ['0', '1', '3', '4']);
    expect(r.coefficients_etapes?.map((c) => [c.cle, c.coefficient])).toEqual([
      ['0', 0.86],
      ['1', 0.86],
      ['3', 0.8],
      ['4', 0.64],
    ]);
  });

  it('un remplissage incalculable et sans coefficient revient au coefficient global', () => {
    const r = normaliseResultat(
      {
        coefficient: 0.64,
        coefficients_etapes: [
          { cle: '0', role: 'fond', coefficient: 0.86 },
          { cle: '3', role: 'remplissage', coefficient: null },
        ],
      },
      new Set(['0', '3']),
      undefined,
      ['0', '3'],
    );
    expect(r.coefficients_etapes?.find((c) => c.cle === '3')?.coefficient).toBe(0.64);
  });

  it('ignore les coefficients par étape quand aucune étape n’a été envoyée', () => {
    const r = normaliseResultat({ coefficient: 1.38, coefficients_etapes: [{ cle: '0', coefficient: 2 }] });
    expect(r.coefficients_etapes).toBeUndefined();
  });
});

describe('préparation d’un projet monté (lot 2)', () => {
  const brut = {
    preparation: { nom: 'Ganache montée', role: 'Mousse' },
    autres: [
      { nom: 'Pâte sucrée', role: 'Fond', masse_g: 359.4 },
      { nom: 'Insert poires', role: null, masse_g: 'x' },
      { nom: '' },
    ],
    montage: 'Pocher la ganache sur la compotée',
    intention: 'Pocher une ganache sur 1 cm',
  };

  it('normalise l’assemblage et le refuse sans autre préparation', () => {
    const a = normaliseAssemblage(brut);
    expect(a?.autres).toEqual([
      { nom: 'Pâte sucrée', role: 'Fond', masse_g: 359 },
      { nom: 'Insert poires', role: null, masse_g: null },
    ]);
    expect(normaliseAssemblage({ ...brut, autres: [] })).toBeNull();
    expect(normaliseAssemblage({ autres: brut.autres })).toBeNull();
    expect(normaliseAssemblage(null)).toBeNull();
  });

  it('ajoute les règles et l’assemblage à l’invite', () => {
    const t = buildContenu({ titre: 'Ganache' }, 'Adapter', [], [], normaliseAssemblage(brut));
    expect(t).toContain(REGLES_ASSEMBLAGE);
    expect(t).toContain('- Pâte sucrée (Fond) : environ 359 g');
    expect(t).toContain('Montage : Pocher la ganache sur la compotée');
    expect(t).toContain('Intention du pâtissier : Pocher une ganache sur 1 cm');
    expect(buildContenu({ titre: 'Ganache' }, 'Adapter', [])).not.toContain('DESSERT MONTÉ');
  });

  it('les règles des couches et de l’assemblage partagent la géométrie des rôles', () => {
    expect(REGLES_COUCHES).toContain(ROLES_GEOMETRIE);
    expect(REGLES_ASSEMBLAGE).toContain(ROLES_GEOMETRIE);
  });

  it('le remplissage d’origine part de la masse produite, jamais du moule supposé plein', () => {
    // Entremets Ø 20 × 6 en 2 bûches (20/12/2026) : l'origine calculée « moule
    // moins couches » (1 317 cm³) gonflait l'origine, mousse à ×1,25 au lieu de ×1,7 à ×2.
    expect(ROLES_GEOMETRIE).toContain('masse de la préparation ÷ sa masse');
    expect(ROLES_GEOMETRIE).toContain('Ne calcule JAMAIS l\'origine');
    expect(ROLES_GEOMETRIE).toContain('la PLUS GRANDE');
  });

  it('masse volumique incertaine : la plus haute, mousse au mascarpone dense', () => {
    // Même cas, nouvel essai (21/12/2026) : 0,7 retenu (valeur médiane), ×1,64 ;
    // la mousse au mascarpone (≈ 0,9) et la perte redonnaient le manque constaté (≈ ×2,3).
    expect(ROLES_GEOMETRIE).toContain('masse volumique la\n  PLUS HAUTE de la fourchette');
    expect(ROLES_GEOMETRIE).toContain('mascarpone');
    expect(ROLES_GEOMETRIE).toContain('type de mousse incertain : 0,85 à 0,95');
  });
});
