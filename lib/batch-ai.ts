// Détail d'un ajustement par IA, conservé sur la fournée (`batches.adjust_ai`,
// jsonb) pour être relu après le lancement : la demande, ce que l'IA a
// proposé et pourquoi. Affichage seul — le calcul des quantités ne lit que
// `batches.factor`. Logique pure, utilisable côté serveur comme côté client.
//
// La colonne est ajoutée à la main (DDL par `psql`) et absente de
// `lib/database.types.ts` jusqu'à la régénération : elle est lue par le
// `select('*')` de `BATCH_FULL_SELECT`, et écrite à part de la création de la
// fournée, en ignorant l'échec (colonne absente → fournée créée sans détail).

export type AjustementIA = {
  demande: string;
  // Coefficient PROPOSÉ par l'IA — le coefficient appliqué (`factor`) peut
  // différer si le membre l'a retouché avant de lancer la fournée.
  coefficient: number;
  explication: string;
  propositions: string[];
  complement: string | null;
  // Coefficients par préparation (dessert à plusieurs couches dont le moule
  // change de forme, de hauteur ou de taille) : absent quand l'IA a jugé que
  // les proportions entre couches ne changent pas. `coefficient` = appliqué
  // (retouchable avant le lancement), `propose` = celui de l'IA.
  etapes?: CoefficientEtapeIA[];
};

/** Rôle d'une préparation dans le montage (cf. `REGLES_COUCHES`). */
export const ROLES_COUCHE = ['remplissage', 'fond', 'insert', 'foncage', 'accompagnement'] as const;
export type RoleCouche = (typeof ROLES_COUCHE)[number];
export const LIBELLE_ROLE: Record<RoleCouche, string> = {
  remplissage: 'Remplissage',
  fond: 'Couche (fond, dessus)',
  insert: 'Insert',
  foncage: 'Fonçage',
  accompagnement: 'Accompagnement',
};

export type CoefficientEtapeIA = {
  cle: string;
  titre: string;
  role: RoleCouche | null;
  propose: number;
  coefficient: number;
  raison: string;
};

/**
 * Écart à partir duquel des coefficients par préparation valent d'être montrés
 * et appliqués : en deçà de 5 % du coefficient global, la répartition est la
 * même qu'avant (agrandissement homothétique) et le coefficient global suffit.
 */
export const ECART_COUCHES_MIN = 0.05;
export function coefficientsSignificatifs(global: number, coefs: { coefficient: number }[]): boolean {
  if (!(global > 0)) return false;
  return coefs.some((c) => c.coefficient > 0 && Math.abs(c.coefficient / global - 1) > ECART_COUCHES_MIN);
}

function lireEtapes(v: unknown): CoefficientEtapeIA[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const nombre = (x: unknown) => (typeof x === 'number' && isFinite(x) && x > 0 ? x : null);
  const etapes = v
    .map((e): CoefficientEtapeIA | null => {
      if (!e || typeof e !== 'object') return null;
      const o = e as Record<string, unknown>;
      const cle = texte(o.cle, 40);
      const coefficient = nombre(o.coefficient);
      if (!cle || coefficient == null) return null;
      const role = (ROLES_COUCHE as readonly string[]).includes(String(o.role)) ? (o.role as RoleCouche) : null;
      return {
        cle,
        titre: texte(o.titre, 120) ?? '',
        role,
        propose: nombre(o.propose) ?? coefficient,
        coefficient,
        raison: texte(o.raison, 300) ?? '',
      };
    })
    .filter((e): e is CoefficientEtapeIA => e !== null)
    .slice(0, 30);
  return etapes.length ? etapes : undefined;
}

function texte(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

// Relit `batches.adjust_ai` tel qu'il vient de la base : `null` dès que la
// valeur n'a pas la forme attendue (colonne absente, ligne antérieure, JSON
// abîmé), jamais d'exception à l'affichage.
export function lireAjustementIA(v: unknown): AjustementIA | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const coefficient = typeof o.coefficient === 'number' && isFinite(o.coefficient) && o.coefficient > 0 ? o.coefficient : null;
  if (coefficient == null) return null;
  const propositions = Array.isArray(o.propositions)
    ? o.propositions.map((p) => texte(p, 200)).filter((p): p is string => p !== null).slice(0, 3)
    : [];
  return {
    demande: texte(o.demande, 1000) ?? '',
    coefficient,
    explication: texte(o.explication, 400) ?? '',
    propositions,
    complement: texte(o.complement, 200),
    ...(lireEtapes(o.etapes) ? { etapes: lireEtapes(o.etapes) } : {}),
  };
}

// ── Perte de réalisation d'une fournée ──────────────────────────────
// Ce qui reste dans le bol, sur le fouet, dans la poche, multiplié par le
// nombre de moules. Facultative (0 % par défaut : rien ne change sans geste),
// proposée pour les recettes en moule seulement — ailleurs, le coefficient sert
// aussi à afficher la quantité produite (« 22 personnes » au lieu de 20).
// Elle multiplie TOUS les coefficients et se retrouve dans le libellé
// (`batches.adjust_label`), d'où elle est relue en modification : aucune colonne.
export const PERTE_MAX = 50;
const MOTIF_PERTE = /\s*· perte (\d+(?:[.,]\d+)?) %$/;

/** Pourcentage saisi → multiplicateur (`null` si vide ou nul). */
export function multiplicateurPerte(pct: number | null | undefined): number | null {
  if (pct == null || !isFinite(pct) || pct <= 0) return null;
  return 1 + Math.min(pct, PERTE_MAX) / 100;
}

/** Ajoute la perte au libellé d'ajustement. */
export function libelleAvecPerte(label: string | null, pct: number | null | undefined): string | null {
  if (multiplicateurPerte(pct) == null) return label;
  const p = String(Math.min(pct!, PERTE_MAX)).replace('.', ',');
  return `${label ?? 'Ajustement'} · perte ${p} %`;
}

/** Relit la perte d'un libellé et rend le libellé sans elle. */
export function lirePerte(label: string | null | undefined): { pct: number | null; label: string } {
  const l = label ?? '';
  const m = MOTIF_PERTE.exec(l);
  if (!m) return { pct: null, label: l };
  return { pct: parseFloat(m[1].replace(',', '.')), label: l.slice(0, m.index) };
}

// Le coefficient appliqué diffère-t-il de celui que l'IA a proposé ? (même
// arrondi à 2 décimales que la route, pour ne pas signaler un faux écart).
export function coefficientRetouche(ai: AjustementIA, applique: number): boolean {
  return Math.round(applique * 100) !== Math.round(ai.coefficient * 100);
}

// Libellé d'ajustement (`batches.adjust_label`) tel qu'affiché : les fournées
// lancées par ingrédient avant le 22/10/2026 portent « Base <ingrédient> : … »,
// devenu « Ajustement <ingrédient> : … ». Traduit à la lecture, sans migration.
export function libelleAjustement(label: string | null | undefined): string | null {
  if (!label) return null;
  return label.replace(/^Base /, 'Ajustement ');
}

// Ajustement par ingrédient relu depuis son libellé (« Ajustement Levain :
// 350 g ») pour pré-remplir la modification d'une fournée. `null` pour tout
// autre libellé.
export function lireAjustementIngredient(label: string | null | undefined): { nom: string; quantite: string } | null {
  const m = /^(?:Base|Ajustement) (.+) : ([\d.,]+)(?:\s.*)?$/.exec(libelleAjustement(label) ?? '');
  return m ? { nom: m[1].trim(), quantite: m[2] } : null;
}
