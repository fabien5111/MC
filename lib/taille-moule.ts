// Repérage des tailles de moule écrites dans un texte de recette (« cercle de
// 20 cm », « Ø 16 », « 18 x 18 cm »). Logique pure, sans effet de bord.
//
// Sert au bandeau d'une fournée ajustée : à ×1,44, « couler dans le cercle de
// 20 cm » reste écrit alors qu'il en faut un de 24. Les épaisseurs, hauteurs et
// écarts relatifs (« 1 cm d'épaisseur », « 4,5 cm de haut », « 2 cm plus
// petit ») ne changent pas avec le format : ils ne sont pas retenus.
// Jumeau Python : `.claude/skills/fiche-composant/controle.py` (`tailles_de_moule`),
// à garder aligné.

const USTENSILE_MOULE =
  /(cercle|moule|cadre|gouttière|gouttiere|plaque|empreinte|tapis|carré|rhodoïd|rhodoid|feuille|entremets?|insert|tarte|tartelette)\b[^.;:]*$/i;
const SUITE_PERMISE =
  /^\s*(de\s+haut|de\s+hauteur|d['’]\s*épaisseur|d['’]\s*epaisseur|de\s+profondeur|d['’]\s*écart|de\s+bord|plus\s+petit|plus\s+grand|de\s+moins|de\s+plus)/i;
const SUITE_DIMENSION = /^\s*de\s+(diamètre|diametre|côté|cote|large|long)/i;

/** Mentions de diamètre ou de format de moule trouvées dans `texte`, sans doublon. */
export function taillesDeMoule(texte: string | null | undefined): string[] {
  const t = texte ?? '';
  const trouve: string[] = [];
  for (const m of t.matchAll(/[Øø]\s*\d+(?:[.,]\d+)?/g)) trouve.push(m[0]);
  // Formats « 18 x 18 cm » : leur « 18 cm » final n'est pas compté une seconde fois.
  const formats: [number, number][] = [];
  for (const m of t.matchAll(/\d+(?:[.,]\d+)?\s*[x×]\s*\d+(?:[.,]\d+)?(?:\s*cm)?/g)) {
    trouve.push(m[0]);
    formats.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
  }
  for (const m of t.matchAll(/\d+(?:[.,]\d+)?\s*cm\b/g)) {
    const fin = (m.index ?? 0) + m[0].length;
    if (formats.some(([a, b]) => (m.index ?? 0) >= a && fin <= b)) continue;
    const apres = t.slice(fin);
    if (SUITE_PERMISE.test(apres)) continue;
    const avant = t.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0);
    if (SUITE_DIMENSION.test(apres) || USTENSILE_MOULE.test(avant)) trouve.push(m[0]);
  }
  return [...new Set(trouve.map((x) => x.replace(/\s+/g, ' ').trim()))];
}

/** Toutes les tailles de moule trouvées dans une liste de textes (ordre d'apparition, sans doublon). */
export function taillesDansTextes(textes: (string | null | undefined)[]): string[] {
  return [...new Set(textes.flatMap(taillesDeMoule))];
}
