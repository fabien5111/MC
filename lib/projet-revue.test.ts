import { describe, expect, it } from 'vitest';
import {
  ajouterAuPoint,
  ajustementsDansFlux,
  etapeDeAjustement,
  lireRevueEnregistree,
  normaliserRevue,
  projetEnTexte,
  refEtape,
  texteAjustement,
  type EtapeRevue,
  type ProjetRevue,
} from '@/lib/projet-revue';

const etape = (id: number, ref: string, extra: Partial<EtapeRevue> = {}): EtapeRevue => ({
  id,
  ref,
  titre: `Étape ${id}`,
  description: null,
  sousEtapes: [],
  jour: null,
  preparation: null,
  cuisson: null,
  repos: null,
  temperature: null,
  conseils: null,
  ingredients: [],
  ...extra,
});

const projet: ProjetRevue = {
  titre: 'Entremets framboise',
  intention: 'Un entremets léger',
  format: 'Cercle — Ø 20 cm × 4,5 cm',
  parts: 8,
  description: null,
  preparations: [
    {
      nom: 'Biscuit joconde',
      role: 'Base',
      etapes: [
        etape(11, 'P1E1', {
          cuisson: 10,
          temperature: 200,
          ingredients: [{ nom: 'Œufs', quantite: '3', unite: 'unité(s)', commentaire: null }],
          sousEtapes: ['Monter les œufs', 'Incorporer la farine'],
        }),
      ],
    },
    { nom: 'Crémeux framboise', role: 'Insert', etapes: [etape(21, 'P2E1'), etape(22, 'P2E2')] },
    { nom: 'Glaçage', role: null, etapes: [] },
  ],
  assemblage: [etape(31, 'A1', { titre: 'Montage' })],
};

describe('refEtape', () => {
  it('numérote préparations et assemblage à partir de 1', () => {
    expect(refEtape(0, 0)).toBe('P1E1');
    expect(refEtape(2, 3)).toBe('P3E4');
    expect(refEtape(null, 0)).toBe('A1');
  });
});

describe('projetEnTexte', () => {
  const t = projetEnTexte(projet);
  it('porte les repères, quantités, temps et sous-étapes', () => {
    expect(t).toContain('PRÉPARATION 1 — Biscuit joconde (rôle : Base)');
    expect(t).toContain('[P1E1] Étape 11 (cuisson 10 min, 200 °C)');
    expect(t).toContain('  - 3 unité(s) Œufs');
    expect(t).toContain('  2. Incorporer la farine');
    expect(t).toContain('[A1] Montage');
  });
  it('signale une préparation sans recette', () => {
    expect(t).toMatch(/Glaçage\n {2}\(pas encore de recette\)/);
  });
});

describe('etapeDeAjustement', () => {
  it('retrouve par repère, insensible à la casse et aux espaces', () => {
    expect(etapeDeAjustement(projet, 'p2e2', '')).toBe(22);
    expect(etapeDeAjustement(projet, ' P2 E1 ', '')).toBe(21);
  });
  it('se replie sur la première étape de la préparation citée', () => {
    expect(etapeDeAjustement(projet, 'P9E9', 'Crémeux framboise — quantité')).toBe(21);
  });
  it('rattache le montage à l’assemblage, sinon rien', () => {
    expect(etapeDeAjustement(projet, '', 'Montage final')).toBe(31);
    expect(etapeDeAjustement(projet, '', 'Le dessert entier')).toBeNull();
  });
});

describe('normaliserRevue', () => {
  it('lit contrôles, ajustements et verdict, et trie par numéro', () => {
    const r = normaliserRevue(
      {
        controles: [{ point: 'Proportions — crémeux', statut: 'OK', detail: 'ratio 1/3' }, { point: 'Cuisson', statut: 'ajustement' }],
        ajustements: [
          { numero: 2, categorie: 'suggestion', etape: 'P1E1', champ: 'Cuisson', avant: '10 min', apres: '8 min', raison: 'biscuit fin' },
          { numero: 1, categorie: 'CORRECTION', etape: 'P2E1', champ: 'Gélatine', apres: '3 feuilles', raison: 'tenue' },
          { numero: 3, categorie: 'à vérifier', etape: 'X', partie: 'tout', apres: 'x', raison: 'y' },
        ],
        verdict: 'Projet validé avec réserves : gélatine',
      },
      projet,
    );
    expect(r.controles).toEqual([
      { point: 'Proportions — crémeux', ok: true, detail: 'ratio 1/3' },
      { point: 'Cuisson', ok: false, detail: '' },
    ]);
    expect(r.ajustements.map((a) => [a.numero, a.categorie, a.stepId])).toEqual([
      [1, 'correction', 21],
      [2, 'suggestion', 11],
      [3, 'a_verifier', null],
    ]);
    expect(r.verdict).toBe('Projet validé avec réserves : gélatine');
  });
  it('renumérote un doublon ou un numéro absent, écarte une entrée vide', () => {
    const r = normaliserRevue({ ajustements: [{ numero: 1, apres: 'a' }, { numero: 1, apres: 'b' }, { apres: 'c' }, {}] }, projet);
    expect(r.ajustements.map((a) => a.numero)).toEqual([1, 2, 3]);
  });
  it('ne lève jamais sur une réponse inattendue', () => {
    expect(normaliserRevue(null, projet)).toEqual({ verdict: 'Revue sans verdict.', controles: [], ajustements: [], humain: [] });
  });
});

describe('lireRevueEnregistree', () => {
  it('relit une revue gardée et écarte une valeur illisible', () => {
    const r = lireRevueEnregistree({ verdict: 'ok', ajustements: [], date: '2026-12-19T10:00:00Z', retenus: [1, 'x'] });
    expect(r?.retenus).toEqual([1]);
    expect(lireRevueEnregistree({ verdict: 'ok' })).toBeNull();
    expect(lireRevueEnregistree(null)).toBeNull();
  });
});

describe('points à vérifier', () => {
  const a = {
    numero: 4,
    categorie: 'correction' as const,
    stepId: 21,
    partie: '',
    champ: 'Gélatine',
    avant: '2 feuilles',
    apres: '3 feuilles',
    raison: 'tenue au démoulage',
  };
  it('compose le texte d’un ajustement', () => {
    expect(texteAjustement(a)).toBe('Chef MOF n° 4 — Gélatine : 2 feuilles → 3 feuilles (tenue au démoulage)');
    expect(texteAjustement({ ...a, champ: '', avant: '', raison: '' })).toBe('Chef MOF n° 4 — 3 feuilles');
  });
  it('ajoute sur une nouvelle ligne, sans doublon', () => {
    expect(ajouterAuPoint(null, 'B')).toEqual({ texte: 'B', tronque: false });
    expect(ajouterAuPoint('A', 'B')).toEqual({ texte: 'A\nB', tronque: false });
    expect(ajouterAuPoint('A\nB', 'B')).toEqual({ texte: 'A\nB', tronque: false });
  });
  it('tient le plafond : tronque, ou refuse quand la note est pleine', () => {
    const r = ajouterAuPoint('x'.repeat(50), 'y'.repeat(100), 100);
    expect(r?.tronque).toBe(true);
    expect(r?.texte.length).toBe(100);
    expect(r?.texte.endsWith('…')).toBe(true);
    expect(ajouterAuPoint('x'.repeat(90), 'y', 100)).toBeNull();
  });
});

describe('ajustementsDansFlux', () => {
  it('compte les ajustements déjà écrits, pas avant leur liste', () => {
    expect(ajustementsDansFlux('{"controles":[{"point":"numero"}')).toBe(0);
    expect(ajustementsDansFlux('{"controles":[],"ajustements":[{"numero": 1},{"numero":2')).toBe(2);
  });
});
