import { describe, expect, it } from 'vitest';
import {
  ACTIONS_CREDITS,
  COUT_AJUSTEMENT,
  COUT_AJUSTEMENT_COUCHES,
  COUT_PROJET_COMPOSANT,
  COUT_PROJET_REVUE,
  COUT_PROJET_STRUCTURE,
  ETAPES_MAX_COMPLETION,
  PLAFOND_CREDITS_ACTION,
  coutCompletion,
  DROIT_ACTION,
  LIBELLE_ACTION,
  coutImportPhoto,
  coutImportTexte,
  creditsRestants,
  groupeValide,
  libelleCredits,
  lignesCoutIA,
  seuilFranchi,
  soldeSuffisant,
} from '@/lib/credits-ia';

describe('grille des crédits IA (JEP-405)', () => {
  it('coûts fixes arbitrés le 11/11/2026', () => {
    expect(COUT_AJUSTEMENT).toBe(1);
    expect(COUT_PROJET_STRUCTURE).toBe(1);
    expect(COUT_PROJET_COMPOSANT).toBe(5);
  });

  it('import texte ou PDF : 3 / 6 / 9 selon la longueur', () => {
    expect(coutImportTexte(0)).toBe(3);
    expect(coutImportTexte(1_400)).toBe(3);
    expect(coutImportTexte(8_000)).toBe(3);
    expect(coutImportTexte(8_001)).toBe(6);
    expect(coutImportTexte(20_000)).toBe(6);
    expect(coutImportTexte(20_001)).toBe(9);
    expect(coutImportTexte(60_000)).toBe(9);
    expect(coutImportTexte(Number.NaN)).toBe(3);
  });

  it('import photo : 2 + 3 par page', () => {
    expect(coutImportPhoto(1)).toBe(5);
    expect(coutImportPhoto(3)).toBe(11);
    expect(coutImportPhoto(8)).toBe(26);
  });

  it('chaque action a un droit d’accès et un libellé', () => {
    for (const a of ACTIONS_CREDITS) {
      // `redaction_ia` (JEP-414) : clé « oui / non » créée pour la fonction, sans suffixe.
      expect(DROIT_ACTION[a]).toMatch(/_ia(_mensuel)?$/);
      expect(LIBELLE_ACTION[a].length).toBeGreaterThan(0);
    }
  });
});

describe('plafond par action de la base', () => {
  it('chaque débit reste sous le plafond de mc_debiter_credits', () => {
    const completionMax = coutCompletion([
      'description',
      'conseils',
      'degustation',
      'complement',
      ...Array.from({ length: ETAPES_MAX_COMPLETION }, () => ['conseil_etape', 'avance_etape']).flat(),
    ]);
    for (const cout of [COUT_AJUSTEMENT, COUT_AJUSTEMENT_COUCHES, COUT_PROJET_STRUCTURE, COUT_PROJET_COMPOSANT, COUT_PROJET_REVUE, coutImportTexte(1e9), completionMax]) {
      expect(cout).toBeLessThanOrEqual(PLAFOND_CREDITS_ACTION);
    }
  });
});

describe('solde', () => {
  it('crédits restants, inconnus si la lecture manque', () => {
    expect(creditsRestants({ limite: 120, utilises: 30 })).toBe(90);
    expect(creditsRestants({ limite: 120, utilises: 130 })).toBe(0);
    expect(creditsRestants({ limite: null, utilises: 3 })).toBeNull();
    expect(creditsRestants(null)).toBeNull();
  });

  it('solde inconnu : on laisse passer, la base tranche', () => {
    expect(soldeSuffisant(null, 9)).toBe(true);
    expect(soldeSuffisant({ limite: 120, utilises: 112 }, 9)).toBe(false);
    expect(soldeSuffisant({ limite: 120, utilises: 111 }, 9)).toBe(true);
  });

  it('libellé accordé', () => {
    expect(libelleCredits(1)).toBe('1 crédit');
    expect(libelleCredits(6)).toBe('6 crédits');
  });

  it('groupe : identifiant v4 seulement', () => {
    expect(groupeValide('3F2504E0-4F89-41D3-9A0C-0305E82C3301')).toBe('3f2504e0-4f89-41d3-9a0c-0305e82c3301');
    expect(groupeValide('pas-un-uuid')).toBeNull();
    expect(groupeValide(42)).toBeNull();
  });
});

describe('tarif affiché sur la page des plans', () => {
  it('import : trois lignes, fourchettes calculées depuis la grille', () => {
    const l = lignesCoutIA('import_ia_mensuel');
    expect(l?.map((x) => [x.label, x.texte])).toEqual([
      ['Import par texte collé', '3 à 9 crédits IA'],
      ['Import par PDF', '3 à 9 crédits IA'],
      ['Import par photos', '5 à 26 crédits IA'],
    ]);
    expect(l?.[2].precision).toBe('2 + 3 par page, 8 pages au plus');
  });

  it('ajustement : 1 crédit, 2 pour un dessert à plusieurs préparations', () => {
    expect(lignesCoutIA('ajustement_ia_mensuel')).toEqual([
      { label: null, texte: '1 à 2 crédits IA', precision: '1 par ajustement, 2 pour un dessert à plusieurs préparations' },
    ]);
  });

  it('mode projet : de 1 à 5 crédits selon la demande', () => {
    const l = lignesCoutIA('mode_projet_ia_mensuel');
    expect(l?.[0].texte).toBe('1 à 5 crédits IA');
    expect(l?.[0].precision).toBe('1 par proposition de structure, 5 par préparation');
    expect(l?.[1]).toMatchObject({ label: 'Relecture par le chef IA', texte: '90 crédits IA' });
  });

  it('une fonctionnalité qui n’est pas une IA n’a pas de ligne de coût', () => {
    expect(lignesCoutIA('fournees_actives_max')).toBeNull();
    expect(lignesCoutIA('credits_ia_mensuel')).toBeNull();
  });

  it('suit la grille : chaque tranche d’import entre dans la fourchette', () => {
    for (const n of [0, 8_000, 8_001, 20_000, 20_001, 60_000]) {
      expect([3, 6, 9]).toContain(coutImportTexte(n));
    }
  });
});

describe('alerte à 80 %', () => {
  it('se déclenche au débit qui franchit le seuil, une fois', () => {
    // Dotation 120 : seuil à 96 crédits.
    expect(seuilFranchi(95, 120, 3)).toBe(false); // reste sous le seuil
    expect(seuilFranchi(96, 120, 3)).toBe(true); // 93 -> 96 : franchi
    expect(seuilFranchi(98, 120, 3)).toBe(true); // 95 -> 98 : franchi
    expect(seuilFranchi(99, 120, 3)).toBe(false); // 96 -> 99 : déjà au-dessus
    expect(seuilFranchi(120, 120, 1)).toBe(false);
  });
  it('un gros débit qui saute le seuil le franchit aussi', () => {
    expect(seuilFranchi(100, 120, 26)).toBe(true); // 74 -> 100
  });
  it('dotation illimitée ou inconnue : jamais', () => {
    expect(seuilFranchi(90, null, 3)).toBe(false);
    expect(seuilFranchi(undefined, 120, 3)).toBe(false);
    expect(seuilFranchi(90, 0, 3)).toBe(false);
  });
});
