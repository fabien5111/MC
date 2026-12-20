import { describe, expect, it } from 'vitest';
import {
  basculerConseil,
  changementConseil,
  conseilDepuisAjustement,
  fusionnerConseils,
  lireConseils,
  rattacherConseils,
  essaisEnTexte,
  mouleEnTexte,
  progressionRevue,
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
    expect(texteAjustement(a)).toBe('Chef IA n° 4 — Gélatine : 2 feuilles → 3 feuilles (détail dans la relecture)');
    expect(texteAjustement({ ...a, champ: '', avant: '', raison: '' })).toBe('Chef IA n° 4 — 3 feuilles');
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

describe('mouleEnTexte', () => {
  it('nomme chaque dimension et le nombre d’exemplaires', () => {
    expect(mouleEnTexte({ nom: 'Cercle à tarte', forme: 'cylindre', dims: { diametre: 24, hauteur: 2 }, exemplaires: 1 })).toBe(
      'Cercle à tarte — rond — diamètre 24 cm, hauteur 2 cm',
    );
    expect(mouleEnTexte({ nom: null, forme: 'cylindre', dims: { diametre: 8 }, exemplaires: 6 })).toBe(
      'rond — diamètre 8 cm — 6 exemplaires',
    );
  });
  it('dit quand les dimensions manquent, plutôt que de laisser deviner', () => {
    expect(mouleEnTexte({ nom: 'Cadre', forme: 'pave', dims: null, exemplaires: null })).toBe(
      'Cadre — rectangulaire — dimensions non renseignées',
    );
  });
});

describe('essaisEnTexte', () => {
  it('rend les constats (manque, quantités réelles, commentaires) et omet les étapes muettes', () => {
    const t = essaisEnTexte([
      {
        date: '2026-12-10',
        statut: 'terminee',
        verdict: 'to_review',
        commentaireGlobal: 'Pas assez de ganache.',
        etapes: [
          { ref: 'P2E1', titre: 'Ganache', commentaire: 'Trop juste', ecartG: -120, sousEtapes: [], ingredients: [] },
          { ref: 'P1E1', titre: 'Pâte', commentaire: null, ecartG: null, sousEtapes: [], ingredients: [] },
          {
            ref: null,
            titre: 'Ancienne étape',
            commentaire: null,
            ecartG: null,
            sousEtapes: [{ texte: 'Pocher', commentaire: 'Douille trop grosse' }],
            ingredients: [{ nom: 'Crème', prevu: 365, reel: 400, unite: 'g', commentaire: null }],
          },
        ],
      },
    ]).join('\n');
    expect(t).toContain('ESSAI 1 du 2026-12-10 (fournée terminée, verdict de l\'auteur : à revoir)');
    expect(t).toContain('Bilan de l\'auteur : Pas assez de ganache.');
    expect(t).toContain('[P2E1] Ganache');
    expect(t).toContain('120 g MANQUANTS');
    expect(t).not.toContain('Pâte');
    expect(t).toContain("Ancienne étape (étape qui n'existe plus dans le projet)");
    expect(t).toContain('Sous-étape « Pocher » : Douille trop grosse');
    expect(t).toContain('Crème : 400 g utilisés au lieu de 365 g');
  });
});

describe('progressionRevue', () => {
  it('avance avec le temps sans jamais atteindre la fin pendant la lecture', () => {
    expect(progressionRevue(0, false, 0)).toBe(0);
    expect(progressionRevue(90_000, false, 0)).toBeGreaterThan(0.45);
    expect(progressionRevue(600_000, false, 0)).toBeLessThan(0.7);
  });
  it('repart du point atteint à la rédaction et plafonne sous 95 %', () => {
    const lecture = progressionRevue(30_000, false, 0);
    expect(progressionRevue(30_000, true, 0)).toBeGreaterThanOrEqual(lecture);
    expect(progressionRevue(30_000, true, 12)).toBeLessThan(0.95);
    expect(progressionRevue(30_000, true, 6)).toBeGreaterThan(progressionRevue(30_000, true, 2));
  });
});

describe('conseils du chef IA', () => {
  const aj = {
    numero: 2,
    categorie: 'correction' as const,
    stepId: 10,
    partie: 'Ganache',
    champ: 'Crème',
    avant: '200 g',
    apres: '260 g',
    raison: 'Pochage trop maigre à l’essai.',
  };
  const c = conseilDepuisAjustement(aj, '2026-12-19T20:00:00Z', { id: 10, preparation: 'Ganache montée', titre: 'Infusion' });

  it('naît actif, avec un id stable et le changement en une ligne', () => {
    expect(c).toMatchObject({ id: '2026-12-19T20:00:00Z#2', actif: true, preparation: 'Ganache montée', etape: 'Infusion' });
    expect(changementConseil(c)).toBe('Crème : 200 g → 260 g');
    expect(changementConseil({ champ: '', avant: '', apres: 'Pocher à 2 cm' })).toBe('Pocher à 2 cm');
  });

  it('fusionne sans doublon et réactive un conseil traité', () => {
    const traite = basculerConseil([c], c.id);
    expect(traite[0].actif).toBe(false);
    const fus = fusionnerConseils(traite, [c, { ...c, id: 'x#3', numero: 3 }]);
    expect(fus).toHaveLength(2);
    expect(fus[0].actif).toBe(true);
  });

  it('se rattache par id, sinon par préparation + titre, sinon « sans étape »', () => {
    const etapes = [
      { id: 11, preparation: 'Ganache montee', titre: 'infusion' },
      { id: 12, preparation: 'Pâte sucrée', titre: 'Crémage' },
    ];
    const autre = { ...c, id: 'y#5', stepId: 12 };
    const perdu = { ...c, id: 'z#6', stepId: 99, etape: 'Disparue' };
    const r = rattacherConseils([c, autre, perdu], etapes);
    expect(r.parEtape.get(11)?.map((x) => x.id)).toEqual([c.id]);
    expect(r.parEtape.get(12)?.map((x) => x.id)).toEqual(['y#5']);
    expect(r.sansEtape.map((x) => x.id)).toEqual(['z#6']);
  });

  it('relit la colonne sans lever, et écarte une entrée illisible', () => {
    expect(lireConseils(null)).toEqual([]);
    const relus = lireConseils([JSON.parse(JSON.stringify(c)), { id: 3 }, 'x', { id: 'a#1', apres: 'B', actif: false }]);
    expect(relus).toHaveLength(2);
    expect(relus[0]).toEqual(c);
    expect(relus[1]).toMatchObject({ id: 'a#1', actif: false, categorie: 'a_verifier', stepId: null });
  });
});
