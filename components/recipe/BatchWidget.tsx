'use client';

// Création d'une fournée (porté du panneau « Planifier » de recette.html) :
// date de dégustation + ajustement (quantité produite / par ingrédient / moule
// via volume-surface / dimensions par IA) → matérialise une copie indépendante
// de la recette (batches + batch_steps/batch_substeps/batch_ingredients/
// batch_utensils, scalés par le facteur choisi), y compris son contenu
// éditorial (description, conseils, provenance, difficulté, moule, tags —
// jamais les photos, lues en direct sur la recette de base tant qu'elle est
// accessible). Une fois créée, la fournée vit sur son propre écran
// (`/fournee/[id]`) — cette fiche n'en garde aucune trace.
//
// En mode édition (bouton « Modifier l'ajustement » de la fournée, où
// `recipe` est reconstituée depuis la fournée elle-même), modifie l'entrée
// existante à la place d'en créer une nouvelle. Pré-remplissage : date,
// commentaire, quantité (mode « unités »), ingrédient de référence (relu dans
// `adjust_label`), demande et coefficient de l'IA, coefficient manuel ; le
// mode moule repart d'un formulaire vierge (dimensions non reconstituées). Un changement d'ajustement en édition réapplique le nouveau
// facteur à toutes les lignes issues de la recette (base_quantity connu) —
// les quantités individuellement modifiées dans l'éditeur d'ingrédients sont
// alors réinitialisées, faute de distinguer un ajustement automatique d'une
// modification manuelle dans ce modèle.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useWriteGuard } from '@/components/ImpersonationProvider';
import { useDialog } from '@/components/Dialog';
import { useSeuilsArrondi } from '@/components/SeuilsArrondiProvider';
import type { SeuilsArrondi } from '@/lib/arrondi-unite';
import { COUT_AJUSTEMENT, COUT_AJUSTEMENT_COUCHES, creditsRestants, libelleCredits } from '@/lib/credits-ia';
import { aPlusieursPreparations, empreinteCoefs, etapesDeFournee, etapesDeRecette, multiplierCoefs } from '@/lib/ajustement-couches';
import { insertMaterializedBatch, recipeContentColumns } from '@/lib/batch-write';
import { UNITS_LBL, moldMetrics, moldLbl, yieldInfo, MOLD_FORME_DIMS, DIM_LABELS } from '@/lib/recipe-view';
import type { MergedIngredient } from '@/lib/recipe-view';
import type { RecipeFull } from '@/lib/recipes';
import { coefEtape, fmtNum, scaleFromBase, type BatchFull, type CoefsEtapes } from '@/lib/recipe-plan';
import { usePlanCtx } from '@/components/recipe/PlanContext';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { translateQuotaError } from '@/lib/quota-message-client';
import { connexionHref } from '@/lib/nav';
import { trackEvent } from '@/lib/analytics';
import { HelpBlockSlot } from '@/components/help/HelpBlockSlot';
import { useHelpBlocks } from '@/components/help/useHelpBlocks';
import type { VisibleHelpBlock } from '@/lib/help';
import {
  LIBELLE_ROLE,
  coefficientsSignificatifs,
  libelleAjustement,
  libelleAvecPerte,
  lireAjustementIA,
  lireAjustementIngredient,
  lirePerte,
  multiplicateurPerte,
  type AjustementIA,
  type RoleCouche,
} from '@/lib/batch-ai';
import { ingredientKey } from '@/lib/ingredient-name';

const num = (v: string | number | null | undefined): number | null => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return isNaN(n) ? null : n;
};
const fr = (n: number): string => String(n).replace('.', ',');

type Supabase = ReturnType<typeof createClient>;

// Réapplique un nouveau facteur/coefficients moule aux lignes issues de la
// recette (base_quantity connu) d'une fournée déjà matérialisée. Les lignes
// ajoutées à la main dans l'éditeur d'ingrédients ne sont jamais touchées.
async function rescaleBatchIngredients(
  supabase: Supabase,
  batch: BatchFull,
  factor: number,
  moldCoefs: { surface: number; volume: number } | null,
  seuils: SeuilsArrondi,
  coefsEtapes: CoefsEtapes | null,
) {
  for (const step of batch.batch_steps) {
    const coef = coefEtape(step.order_index, step.scaling_mode, factor, moldCoefs, coefsEtapes);
    const rows = batch.batch_ingredients.filter((it) => it.batch_step_id === step.id && !it.added);
    for (const it of rows) {
      const { quantity, quantity_text } = scaleFromBase(it.base_quantity, it.quantity_text, coef, it.unit, seuils);
      const { error } = await supabase.from('batch_ingredients').update({ quantity, quantity_text }).eq('id', it.id);
      if (error) throw error;
    }
  }
}

// Quantité ACTUELLE d'un ingrédient dans la fournée (somme de ses lignes issues
// de la recette, même filtre que `ingredientsDeBase` de BatchView) : en
// modification, c'est elle qu'on propose dans « Quantité disponible » — le
// membre pèse ce qu'il a face à ce que la fournée demande, pas face à la
// recette d'origine. Le coefficient reste calculé sur la quantité d'origine
// (saisie ÷ base), donc la ligne retombe exactement sur la quantité saisie.
function quantiteDansFournee(batch: BatchFull, m: MergedIngredient | undefined): number | null {
  if (!m) return null;
  const cle = ingredientKey(m.name);
  const unite = m.unit || '';
  let total = 0;
  let trouve = false;
  for (const it of batch.batch_ingredients) {
    if (it.added || it.removed || !(Number(it.base_quantity) > 0)) continue;
    if (ingredientKey(it.name) !== cle || (it.unit || '') !== unite) continue;
    const q = it.quantity != null ? Number(it.quantity) : Number(it.base_quantity) * (Number(batch.factor) || 1);
    if (!Number.isFinite(q)) continue;
    total += q;
    trouve = true;
  }
  return trouve ? Math.round(total * 100) / 100 : null;
}

export function BatchWidget({
  recipe,
  moldTypes,
  ingredients,
  existingBatch,
  peutAjusterIA = false,
  quotaIA = null,
  helpBlocks,
}: {
  recipe: RecipeFull;
  moldTypes: { id: number; name: string; forme: string | null }[];
  ingredients: MergedIngredient[];
  existingBatch?: BatchFull | null;
  // Blocs d'aide de la page `fournee` (JEP-373) : fournis par la fiche recette
  // seulement. Jamais en modification d'un ajustement (`existingBatch`).
  helpBlocks?: VisibleHelpBlock[];
  // Droit d'abonnement `ajustement_ia_mensuel` (cf. docs/abonnements.md §3,
  // JEP-77) : ajustement des quantités par IA (texte libre), proposé comme
  // troisième mode d'ajustement dans les modes « unités » et « moule ». Sur
  // une recette en dimensions libres, c'est le seul mode d'ajustement — sans
  // ce droit, un coefficient manuel reste offert à la place (cf. `aiBlock`).
  peutAjusterIA?: boolean;
  // État du quota (`mc_check_quota`, affichage seulement) quand `peutAjusterIA`
  // est vrai : `null` si le droit n'a jamais été vérifié (droit absent) ou si
  // la lecture a échoué (best-effort, cf. lib/entitlements-data.ts). Sert
  // uniquement à griser le mode IA une fois le quota mensuel épuisé — le vrai
  // refus reste porté par `mc_consume` au moment de l'appel.
  quotaIA?: { allowed: boolean; limit?: number; usage?: number } | null;
}) {
  const router = useRouter();
  const help = useHelpBlocks(helpBlocks ?? []);
  const dialog = useDialog();
  const writeGuard = useWriteGuard();
  const { open, editMode, close } = usePlanCtx();
  // Seuils d'arrondi à l'unité des quantités calculées (JEP-389).
  const seuils = useSeuilsArrondi();
  const today = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  // Quota épuisé malgré le droit : le mode IA reste listé (le membre sait
  // qu'il y a droit) mais n'est plus sélectionnable, avec l'explication en
  // infobulle plutôt qu'un message qui n'apparaîtrait qu'après un clic dans
  // le vide.
  const iaEpuise = peutAjusterIA && quotaIA != null && !quotaIA.allowed;
  // Dimensions libres : l'IA n'est proposée qu'avec le droit et du quota ; sinon
  // seul le coefficient manuel reste. Avec les deux, le membre choisit (radios).
  const dimensionsIADispo = peutAjusterIA && !iaEpuise;
  // JEP-130 : le mode IA est désormais listé même sans le droit — il ne
  // l'était que quota épuisé, si bien qu'une formule sans ajustement par IA
  // ne voyait jamais que cette fonctionnalité existe. Deux motifs distincts,
  // et surtout deux issues distinctes : sans le droit, /plans est la porte de
  // sortie ; crédit épuisé, il n'y en a pas à proposer (il se renouvelle),
  // doctrine JEP-77 conservée.
  // Coût et solde annoncés AVANT le clic (JEP-405) : 1 crédit IA par ajustement.
  // Dessert à plusieurs préparations (20/12/2026) : pour une recette en moule
  // ou en dimensions, l'IA reçoit les étapes et peut rendre un coefficient par
  // préparation (fond, insert, remplissage). Plus cher (modèle plus fort) :
  // le coût affiché suit, et la route recompte les étapes elle-même.
  const etapesIA = useMemo(() => {
    if (recipe.measure_type !== 'mold' && recipe.measure_type !== 'dimensions') return [];
    return editMode && existingBatch
      ? etapesDeFournee(existingBatch.batch_steps, existingBatch.batch_ingredients)
      : etapesDeRecette(recipe.recipe_steps, recipe.ingredient_groups);
  }, [recipe, editMode, existingBatch]);
  const couchesIA = aPlusieursPreparations(etapesIA);
  const coutIA = couchesIA ? COUT_AJUSTEMENT_COUCHES : COUT_AJUSTEMENT;
  const soldeIA = creditsRestants({
    limite: quotaIA?.limit ?? null,
    utilises: quotaIA?.usage ?? null,
  });
  // Libellé de l'option IA de la liste « Type d'ajustement » (JEP-436) : une
  // <option> ne porte que du texte, le coût et le motif y sont donc écrits.
  const optionIA = !peutAjusterIA
    ? 'Par IA (non inclus dans votre formule)'
    : iaEpuise
      ? 'Par IA (crédits IA épuisés ce mois-ci)'
      : `Par IA · ${libelleCredits(coutIA)} IA${soldeIA != null ? ` (il vous en reste ${soldeIA})` : ''}`;
  const iaMessage = peutAjusterIA
    ? `Crédits IA épuisés ce mois-ci (${quotaIA?.usage ?? quotaIA?.limit}/${quotaIA?.limit}). Ils se renouvellent à la prochaine période.`
    : "L'ajustement des quantités par IA n'est pas inclus dans votre formule.";

  const yInfo = yieldInfo(recipe);
  const moldSummary = [recipe.yield_desc, moldLbl(recipe)].filter(Boolean).join(' — ') || null;
  const moldForme = recipe.mold_types?.forme ?? null;
  const moldDims = recipe.mold_dims && typeof recipe.mold_dims === 'object' && !Array.isArray(recipe.mold_dims) ? (recipe.mold_dims as Record<string, number>) : null;

  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState('');
  // Commentaire replié derrière « + Ajouter un commentaire » (JEP-436), déplié
  // d'office quand la fournée modifiée en porte déjà un.
  const [notesOuvertes, setNotesOuvertes] = useState(false);
  const [busy, setBusy] = useState(false);

  // Le panneau est placé en haut de la fiche (avant la photo) : les
  // déclencheurs situés plus bas l'ouvriraient hors écran. `nearest` ne bouge
  // pas s'il est déjà visible.
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open)
      panelRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
  }, [open]);

  // Ré-initialise le formulaire à chaque ouverture, selon le mode (création vs
  // édition de la fournée existante).
  useEffect(() => {
    if (!open) return;
    // Repart d'un mode d'ajustement propre (et efface l'état IA) à chaque
    // ouverture — la reconstitution fine du mode IA n'est pas gérée en édition.
    setUMode('qty');
    setMMode('mold');
    setDMode('ia');
    setAiPrompt('');
    setCoefSaisi('');
    setAiCoef('');
    setAiMsg(null);
    setAiDetail(null);
    setAiEtapes(null);
    setPerte('');
    if (editMode && existingBatch) {
      setDate(existingBatch.planned_date || today);
      setNotes(existingBatch.notes || '');
      setNotesOuvertes(!!existingBatch.notes);
      const facteur = Number(existingBatch.factor) || 1;
      if (recipe.measure_type === 'units') {
        const y = num(recipe.yield_qty);
        if (y) setQty(String(Math.round(y * facteur * 100) / 100));
      }
      // Reprend le mode d'origine de l'ajustement, d'après son libellé (perte
      // de réalisation en suffixe, relue puis retirée).
      const { pct: perteExistante, label } = lirePerte(existingBatch.adjust_label);
      if (perteExistante) setPerte(fr(perteExistante));
      const parIngredient = lireAjustementIngredient(label);
      const idx = parIngredient ? numeric.findIndex((m) => m.name.trim() === parIngredient.nom) : -1;
      if (recipe.measure_type === 'units' && parIngredient && idx >= 0) {
        setUMode('ing');
        setIngIdx(idx);
        setIngQty(String(quantiteDansFournee(existingBatch, numeric[idx]) ?? parIngredient.quantite.replace(',', '.')));
      } else if (recipe.measure_type === 'units' && numeric.length > 0) {
        // Mode d'origine sans ingrédient de référence : le champ part de la
        // quantité de la fournée pour le premier ingrédient de la liste.
        setIngIdx(0);
        const enFournee = quantiteDansFournee(existingBatch, numeric[0]);
        setIngQty(String(enFournee ?? (num(numeric[0]?.qty) || '')));
      }
      if (label.startsWith('IA :')) {
        const detail = lireAjustementIA((existingBatch as { adjust_ai?: unknown }).adjust_ai);
        if (recipe.measure_type === 'units') setUMode('ia');
        else if (recipe.measure_type === 'mold') setMMode('ia');
        else setDMode('ia');
        setAiPrompt(detail?.demande || label.slice(4).trim());
        setAiCoef(fr(facteur));
        setAiDetail(detail);
        setAiMsg(detail?.explication || '');
        // Point décimal : un <input type="number"> refuse « 1,64 » et s'affiche vide.
        setAiEtapes(detail?.etapes ? detail.etapes.map((e) => ({ ...e, saisie: String(e.coefficient) })) : null);
      } else if (label.startsWith('Coefficient :') && recipe.measure_type !== 'dimensions') {
        // Coefficient saisi à la main (libellé posé par `compute`).
        if (recipe.measure_type === 'units') setUMode('coef');
        else if (recipe.measure_type === 'mold') setMMode('coef');
        setCoefSaisi(fr(facteur));
      } else if (recipe.measure_type === 'dimensions' && facteur !== 1) {
        setDMode('manuel');
        setAiCoef(fr(facteur));
      }
    } else if (!editMode) {
      setDate(today);
      setQty(recipe.yield_qty || '');
      setNotes('');
      setNotesOuvertes(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editMode]);

  // Mode « unités »
  const numeric = ingredients.filter((m) => (num(m.qty) || 0) > 0);
  const [uMode, setUMode] = useState<'qty' | 'ing' | 'ia' | 'coef'>('qty');
  const [qty, setQty] = useState(recipe.yield_qty || '');
  const [ingIdx, setIngIdx] = useState(0);
  const [ingQty, setIngQty] = useState('');

  // Mode « moule » (avec, pour les administrateurs, un sous-mode IA en texte libre)
  const [mMode, setMMode] = useState<'mold' | 'ia' | 'coef'>('mold');
  // Coefficient saisi directement (toutes formules, aucun crédit IA) : état propre,
  // distinct de `aiCoef` pour ne jamais mélanger une saisie et une réponse de l'IA.
  const [coefSaisi, setCoefSaisi] = useState('');
  // Recette en dimensions libres : coefficient saisi à la main ou calculé par l'IA.
  const [dMode, setDMode] = useState<'manuel' | 'ia'>('ia');
  const dimensionsParIA = dimensionsIADispo && dMode === 'ia';
  const [moldCount, setMoldCount] = useState(String(parseInt(recipe.yield_qty || '', 10) > 0 ? parseInt(recipe.yield_qty!, 10) : 1));
  const [targetType, setTargetType] = useState(''); // '' = moule de la recette
  const [dims, setDims] = useState<Record<string, string>>({});
  const targetForme = targetType === '' ? moldForme : moldTypes.find((t) => String(t.id) === targetType)?.forme || null;

  // Mode « dimensions » (IA)
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiCoef, setAiCoef] = useState('');
  const [aiMsg, setAiMsg] = useState<string | null>(null);
  // Réponse de l'IA (demande, coefficient PROPOSÉ, explication, rendement
  // d'origine réécrit) : affichée ici, puis conservée sur la fournée
  // (`batches.adjust_ai`) pour être relue après le lancement. Le coefficient
  // proposé est gardé à part du champ, que l'utilisateur peut retoucher.
  const [aiDetail, setAiDetail] = useState<AjustementIA | null>(null);
  // Coefficients par préparation rendus par l'IA (dessert à couches dont le
  // moule change de proportions), retouchables avant le lancement. `null` :
  // l'IA n'en a pas donné, ou ils ne s'écartent pas du coefficient global.
  const [aiEtapes, setAiEtapes] = useState<
    { cle: string; titre: string; role: RoleCouche | null; propose: number; saisie: string; raison: string }[] | null
  >(null);
  // Perte de réalisation (%), recettes en moule seulement (cf. lib/batch-ai.ts).
  const [perte, setPerte] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  // Étapes déjà cochées de la fournée modifiée : un nouvel ajustement recalcule
  // aussi leurs ingrédients — signalé dans le panneau et à la confirmation.
  const etapesCochees = editMode && existingBatch ? existingBatch.batch_steps.filter((st) => st.done).length : 0;

  async function askAi() {
    if (aiPrompt.trim().length < 3) {
      dialog.alert("Décrivez l'ajustement souhaité.");
      return;
    }
    setAiBusy(true);
    setAiMsg(null);
    setAiDetail(null);
    setAiEtapes(null);
    try {
      const resp = await fetch('/api/scale-recipe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          prompt: aiPrompt.trim(),
          recette: {
            titre: recipe.title,
            rendement: yInfo?.value ?? null,
            yield_notes: recipe.yield_notes,
            ingredients: ingredients.map((m) => ({
              nom: m.name,
              quantite: m.qty,
              unite: m.unit,
            })),
          },
          moules_reference: [],
          ...(couchesIA ? { etapes: etapesIA } : {}),
        }),
      });
      const data = await resp.json().catch(() => ({ erreur: `HTTP ${resp.status}` }));
      if (!resp.ok) throw new Error(data.erreur || `Erreur ${resp.status}`);
      setAiMsg(data.explication || '');
      if (data.coefficient != null && data.coefficient > 0) {
        setAiCoef(String(data.coefficient));
        const r = data.rendement_ajuste;
        const propositions: string[] = Array.isArray(r?.propositions) ? r.propositions : [];
        setAiDetail({
          demande: aiPrompt.trim(),
          coefficient: data.coefficient,
          explication: data.explication || '',
          propositions,
          complement: r?.complement ?? null,
        });
        const titres = new Map(etapesIA.map((e) => [e.cle, e.titre]));
        const recus: { cle: string; role: string | null; coefficient: number; raison: string }[] = Array.isArray(data.coefficients_etapes)
          ? data.coefficients_etapes.filter((c: { cle?: unknown }) => titres.has(String(c?.cle)))
          : [];
        // Proportions inchangées (écart < 5 %) : le coefficient global suffit,
        // rien de nouveau à l'écran.
        if (recus.length && coefficientsSignificatifs(data.coefficient, recus)) {
          setAiEtapes(
            recus.map((c) => ({
              cle: String(c.cle),
              titre: titres.get(String(c.cle)) || 'Étape',
              role: (c.role as RoleCouche) ?? null,
              propose: c.coefficient,
              saisie: String(c.coefficient), // point décimal : champ numérique
              raison: c.raison || '',
            })),
          );
        }
      }
    } catch (e) {
      setAiMsg((e as Error).message);
    } finally {
      setAiBusy(false);
    }
  }

  function compute(silencieux = false): {
    factor: number;
    label: string | null;
    moldCoefs: { surface: number; volume: number } | null;
    coefsEtapes: CoefsEtapes | null;
  } | null {
    // `silencieux` : appel de l'aperçu « Calcul » (à chaque rendu), qui ne
    // doit jamais ouvrir d'alerte — seul le lancement explique ce qui manque.
    const echec = (message: string) => {
      if (!silencieux) dialog.alert(message);
      return null;
    };
    const modeIAChoisi = (recipe.measure_type === 'units' && uMode === 'ia') || (recipe.measure_type === 'mold' && mMode === 'ia');
    if (modeIAChoisi && !peutAjusterIA) return echec("L'ajustement par IA n'est pas inclus dans votre formule : choisissez un autre type d'ajustement.");
    let factor = 1;
    let label: string | null = null;
    let moldCoefs: { surface: number; volume: number } | null = null;
    // Coefficients par préparation : seulement si le mode IA est celui appliqué.
    let coefsEtapes: CoefsEtapes | null = null;
    const modeIAApplique =
      (recipe.measure_type === 'units' && uMode === 'ia') ||
      (recipe.measure_type === 'mold' && mMode === 'ia') ||
      (recipe.measure_type === 'dimensions' && dimensionsParIA);
    if (modeIAApplique && aiEtapes?.length) {
      coefsEtapes = {};
      for (const e of aiEtapes) {
        const v = num(e.saisie);
        if (!(v && v > 0)) return echec(`Indiquez un coefficient supérieur à 0 pour « ${e.titre} ».`);
        coefsEtapes[e.cle] = v;
      }
    }

    if (recipe.measure_type === 'units' && (num(recipe.yield_qty) || 0) > 0) {
      const unitLbl = UNITS_LBL[recipe.yield_unit || ''] || recipe.yield_unit || '';
      if (uMode === 'ing') {
        const m = numeric[ingIdx];
        const base = num(m?.qty);
        const want = num(ingQty);
        if (!m || !base || !want || want <= 0) {
          return echec('Indiquez une quantité valide.');
        }
        factor = want / base;
        label = `Ajustement ${m.name} : ${want} ${m.unit || ''}`.trim();
      } else if (uMode === 'coef') {
        const c = num(coefSaisi);
        if (!(c && c > 0)) {
          return echec('Indiquez un coefficient supérieur à 0.');
        }
        factor = c;
        label = `Coefficient : ×${fr(c)}`;
      } else if (uMode === 'ia') {
        const c = num(aiCoef);
        if (!(c && c > 0)) {
          return echec("Cliquez d'abord sur « Calculer le coefficient avec l'IA ».");
        }
        factor = c;
        label = aiPrompt.trim() ? `IA : ${aiPrompt.trim().slice(0, 60)}` : `Coefficient : ×${fr(c)}`;
      } else {
        const want = num(qty);
        if (!want || want <= 0) {
          return echec('Indiquez une quantité valide.');
        }
        factor = want / num(recipe.yield_qty)!;
        label = `Quantité : ${want} ${unitLbl}`.trim();
      }
    } else if (recipe.measure_type === 'mold' && mMode === 'coef') {
      const c = num(coefSaisi);
      if (!(c && c > 0)) {
        return echec('Indiquez un coefficient supérieur à 0.');
      }
      factor = c;
      label = `Coefficient : ×${fr(c)}`;
    } else if (recipe.measure_type === 'mold' && mMode === 'ia') {
      const c = num(aiCoef);
      if (!(c && c > 0)) {
        return echec("Cliquez d'abord sur « Calculer le coefficient avec l'IA ».");
      }
      factor = c;
      label = aiPrompt.trim() ? `IA : ${aiPrompt.trim().slice(0, 60)}` : `Coefficient : ×${fr(c)}`;
    } else if (recipe.measure_type === 'mold') {
      const tgtDims: Record<string, number> = {};
      for (const k of MOLD_FORME_DIMS[targetForme || ''] || []) {
        const v = num(dims[k]);
        if (v && v > 0) tgtDims[k] = v;
      }
      const src = moldMetrics(moldForme, moldDims || {});
      const tgt = moldMetrics(targetForme, tgtDims);
      const srcCount = parseInt(recipe.yield_qty || '', 10) > 0 ? parseInt(recipe.yield_qty!, 10) : 1;
      const tgtCount = parseInt(moldCount, 10) > 0 ? parseInt(moldCount, 10) : srcCount;
      const nRatio = tgtCount / srcCount;
      const coefVol = src.volume && tgt.volume ? (nRatio * tgt.volume) / src.volume : null;
      const coefSurf = src.surface && tgt.surface ? (nRatio * tgt.surface) / src.surface : null;
      const round = (x: number) => Math.round(x * 1000) / 1000;
      if (coefVol || coefSurf || nRatio !== 1) {
        moldCoefs = {
          surface: coefSurf != null ? round(coefSurf) : round(nRatio),
          volume: coefVol != null ? round(coefVol) : round(nRatio),
        };
        factor = moldCoefs.volume;
      }
      const dimTxt = Object.entries(tgtDims).map(([k, v]) => (k === 'diametre' ? 'Ø ' : '') + v + ' cm').join(' × ');
      const tname = targetType === '' ? 'Moule de la recette' : moldTypes.find((t) => String(t.id) === targetType)?.name || 'Moule';
      label = `Moule : ${tgtCount > 1 ? tgtCount + ' × ' : ''}${tname}${dimTxt ? ' — ' + dimTxt : ''}`;
    } else if (recipe.measure_type === 'dimensions') {
      const c = num(aiCoef);
      if (dimensionsParIA && aiPrompt.trim() && !(c && c > 0)) {
        return echec("Cliquez d'abord sur « Calculer le coefficient avec l'IA ».");
      }
      if (c && c > 0) {
        factor = c;
        label = dimensionsParIA && aiPrompt.trim() ? `IA : ${aiPrompt.trim().slice(0, 60)}` : `Coefficient : ×${fr(c)}`;
      }
    }

    // 6 décimales (et non 3) : avec un facteur trop arrondi, le rendement
    // recalculé (base × facteur, cf. BatchView `adjustedYield`) dérive
    // visiblement de la quantité demandée (260 g de base × 1,538 → 399,88 g
    // au lieu des 400 g voulus). 6 décimales absorbe cet écart pour tout
    // rendement de base réaliste, une fois réaffiché arrondi à 2 décimales.
    // Perte de réalisation (recettes en moule) : multiplie tous les coefficients.
    const pctPerte = num(perte);
    const mPerte = recipe.measure_type === 'mold' ? multiplicateurPerte(pctPerte) : null;
    if (mPerte) {
      factor *= mPerte;
      if (moldCoefs) moldCoefs = { surface: Math.round(moldCoefs.surface * mPerte * 1000) / 1000, volume: Math.round(moldCoefs.volume * mPerte * 1000) / 1000 };
      coefsEtapes = multiplierCoefs(coefsEtapes, mPerte);
      label = libelleAvecPerte(label, pctPerte);
    }

    factor = Math.round(factor * 1e6) / 1e6;
    return { factor, label, moldCoefs, coefsEtapes };
  }

  // Mode d'ajustement réellement appliqué, pour la mesure d'audience (JEP-89) :
  // `null` quand rien n'a été ajusté (facteur 1 et aucun coefficient de moule).
  function modeAjustement(res: { factor: number; moldCoefs: unknown }): 'quantite' | 'moule' | 'ingredient' | 'ia' | 'coefficient' | null {
    if (res.factor === 1 && !res.moldCoefs) return null;
    if (recipe.measure_type === 'units') return uMode === 'coef' ? 'coefficient' : uMode === 'ing' ? 'ingredient' : uMode === 'ia' ? 'ia' : 'quantite';
    if (recipe.measure_type === 'mold') return mMode === 'coef' ? 'coefficient' : mMode === 'ia' ? 'ia' : 'moule';
    if (recipe.measure_type === 'dimensions') return dimensionsParIA ? 'ia' : 'quantite';
    return null;
  }

  // Détail IA à conserver sur la fournée : seulement si l'ajustement appliqué
  // est bien celui de l'IA (un autre mode choisi après coup n'en garde rien).
  function detailIAApplique(res: { factor: number; moldCoefs: unknown }): AjustementIA | null {
    if (!aiDetail || modeAjustement(res) !== 'ia') return null;
    const { etapes: _ancien, ...base } = aiDetail;
    void _ancien;
    if (!aiEtapes?.length) return base;
    // Coefficients APPLIQUÉS (avant perte) et proposés, relus en modification.
    return {
      ...base,
      etapes: aiEtapes.map((e) => ({ cle: e.cle, titre: e.titre, role: e.role, propose: e.propose, coefficient: num(e.saisie) || e.propose, raison: e.raison })),
    };
  }

  // Coefficients par préparation déjà appliqués à la fournée modifiée (perte
  // comprise), pour savoir si l'ajustement a changé.
  function coefsExistants(): CoefsEtapes | null {
    if (!existingBatch) return null;
    const etapes = lireAjustementIA((existingBatch as { adjust_ai?: unknown }).adjust_ai)?.etapes;
    if (!etapes?.length || !lirePerte(existingBatch.adjust_label).label.startsWith('IA :')) return null;
    const m = multiplicateurPerte(lirePerte(existingBatch.adjust_label).pct) ?? 1;
    return multiplierCoefs(Object.fromEntries(etapes.map((e) => [e.cle, e.coefficient])), m);
  }

  // `destination` (JEP-436) : mode d'ouverture de la fournée créée, choisi par
  // le bouton de lancement (« Lancer et préparer » / « Lancer et pâtisser »).
  // Sans effet en modification d'un ajustement (on reste sur la fournée).
  async function validate(destination: 'preparer' | 'patisser' = 'preparer') {
    if (!writeGuard('Création d’une fournée')) return;
    if (!date) {
      dialog.alert('Choisissez une date.');
      return;
    }
    if (date < today) {
      dialog.alert("La date doit être aujourd'hui ou dans le futur.");
      return;
    }
    const res = compute();
    if (!res) return;
    const editing = editMode && existingBatch;
    // Rien à réajuster si l'ajustement n'a pas changé — évite d'écraser
    // pour rien les quantités individuellement modifiées dans l'éditeur.
    const adjustmentChanged =
      !!editing &&
      (res.factor !== (existingBatch.factor ?? 1) ||
        libelleAjustement(res.label) !== libelleAjustement(existingBatch.adjust_label) ||
        empreinteCoefs(res.coefsEtapes) !== empreinteCoefs(coefsExistants()));

    // JEP-436 : plus de confirmation au lancement — les deux boutons disent
    // ce qui va se passer, et le résumé « Calcul » montre le coefficient.
    // Elle reste quand on CHANGE l'ajustement d'une fournée existante : ce
    // geste réinitialise des quantités retouchées à la main.
    if (adjustmentChanged) {
      const dateTxt = new Date(date + 'T00:00:00').toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const lines = [`Modifier cette fournée de « ${recipe.title} » pour le ${dateTxt} ?`];
      if (res.label) lines.push(res.label);
      if (res.coefsEtapes) lines.push('Chaque préparation suit son propre coefficient (voir le détail ci-dessus).');
      else if (res.factor !== 1) lines.push(`Les quantités seront multipliées par ${fmtNum(res.factor)}.`);
      lines.push('Les quantités individuellement modifiées dans le détail des ingrédients seront réinitialisées selon ce nouvel ajustement.');
      if (etapesCochees > 0)
        lines.push(
          `Attention : ${etapesCochees} étape${etapesCochees > 1 ? 's sont déjà cochées' : ' est déjà cochée'} — les quantités de leurs ingrédients seront recalculées elles aussi.`,
        );
      if (!(await dialog.confirm(lines.join('\n')))) return;
    }

    setBusy(true);
    const supabase = createClient();

    if (editing) {
      const { error } = await supabase
        .from('batches')
        .update({
          planned_date: date,
          notes: notes.trim() || null,
          ...(adjustmentChanged ? { factor: res.factor, adjust_label: res.label } : {}),
        })
        .eq('id', existingBatch.id);
      if (error) {
        dialog.alert('Erreur : ' + error.message);
        setBusy(false);
        return;
      }
      if (adjustmentChanged) {
        // À part de la mise à jour principale, échec ignoré : la colonne est
        // posée à la main et peut manquer (cf. lib/batch-ai.ts).
        await supabase
          .from('batches')
          .update({ adjust_ai: detailIAApplique(res) } as never)
          .eq('id', existingBatch.id);
        try {
          await rescaleBatchIngredients(supabase, existingBatch, res.factor, res.moldCoefs, seuils, res.coefsEtapes);
        } catch (e) {
          dialog.alert('La date a été mise à jour, mais le nouvel ajustement des quantités a échoué : ' + (e as Error).message);
          setBusy(false);
          return;
        }
        const modeEdit = modeAjustement(res);
        if (modeEdit) trackEvent('ajuster_recette', { mode: modeEdit });
      }
      close();
      router.refresh();
      setBusy(false);
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      // `?planifier=1` rouvre directement ce panneau au retour, cf.
      // `PlanContext`/`autoOpen` — sans ça, se connecter ramènerait sur la
      // fiche mais fermée, geste à refaire depuis le début.
      router.push(connexionHref(`${location.pathname}?planifier=1`));
      return;
    }
    const { data: batchRow, error } = await supabase
      .from('batches')
      .insert({
        user_id: user.id,
        recipe_id: recipe.id,
        recipe_title: recipe.title,
        planned_date: date,
        factor: res.factor,
        adjust_label: res.label,
        status: 'planifiee',
        notes: notes.trim() || null,
        ...recipeContentColumns(recipe),
      })
      .select('id')
      .single();
    if (error || !batchRow) {
      const educatif = await translateQuotaError(error?.message || '');
      dialog.alert(educatif ?? 'Erreur : ' + (error?.message || 'création refusée'));
      setBusy(false);
      return;
    }
    try {
      await insertMaterializedBatch(supabase, batchRow.id, recipe, res.factor, res.moldCoefs, seuils, res.coefsEtapes);
    } catch (e) {
      await supabase.from('batches').delete().eq('id', batchRow.id);
      dialog.alert('Erreur lors de la création de la fournée : ' + (e as Error).message);
      setBusy(false);
      return;
    }
    const detailIA = detailIAApplique(res);
    if (detailIA) {
      // Écrit après la création, échec ignoré (cf. lib/batch-ai.ts) : sans la
      // colonne, la fournée existe quand même, simplement sans ce détail.
      await supabase
        .from('batches')
        .update({ adjust_ai: detailIA } as never)
        .eq('id', batchRow.id);
    }
    trackEvent('creer_fournee', { recipe_id: recipe.id });
    const modeCreation = modeAjustement(res);
    if (modeCreation) trackEvent('ajuster_recette', { mode: modeCreation });
    close();
    // `busy` reste vrai jusqu'au démontage par la navigation : le spinner doit
    // rester affiché pendant la transition vers la fiche de la fournée.
    // Le membre choisit le mode d'ouverture par le bouton de lancement
    // (JEP-436) : Préparer pour planifier, Pâtisser pour commencer tout de suite.
    router.push(`/fournee/${batchRow.id}?mode=${destination}`);
  }

  // Rendu même panneau fermé (après `close()` en fin de validation) : la
  // navigation vers la fournée reste à couvrir par le spinner jusqu'à ce
  // qu'elle prenne effet.
  if (!open) return <LoadingOverlay visible={busy} label="Enregistrement de la fournée…" />;

  const INPUT = 'border border-outline-variant rounded px-3 py-2 bg-white font-body-md text-on-surface focus:outline-none focus:border-primary';
  const LBL = 'font-label-md text-label-md text-on-surface-variant uppercase tracking-widest text-[10px]';

  // Rendement de la recette d'origine (JEP-436) : une ligne, et le complément
  // d'informations (souvent une liste de formats) replié dessous — il prenait
  // tout le haut du panneau, avant même le choix de l'ajustement.
  const premiereLigneNotes = recipe.yield_notes?.split('\n').find((l) => l.trim()) || '';
  const qtyInfoBlock =
    (yInfo?.value || recipe.yield_notes) &&
    (recipe.yield_notes ? (
      <details className="group rounded-lg border border-outline-variant bg-white">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-col">
            <span className="font-body-md text-on-surface">
              <span className="font-semibold">Recette d&apos;origine</span>
              {yInfo?.value ? <> : {yInfo.value}</> : null}
            </span>
            <span className="line-clamp-1 text-xs text-on-surface-variant group-open:hidden">{premiereLigneNotes}</span>
          </span>
          <span className="material-symbols-outlined ml-auto text-on-surface-variant transition-transform group-open:rotate-180">expand_more</span>
        </summary>
        <p className="px-3 pb-3 font-body-md text-sm italic text-on-surface-variant whitespace-pre-line">{recipe.yield_notes}</p>
      </details>
    ) : (
      <p className="font-body-md text-on-surface">
        <span className="font-semibold">Recette d&apos;origine</span> : {yInfo?.value}
      </p>
    ));

  // Bloc d'ajustement par IA (texte libre → coefficient), partagé entre le mode
  // « dimensions » et le troisième mode « unités » réservé aux administrateurs.
  // Coefficient saisi directement, offert à tous (JEP : aucun droit, aucun crédit).
  const coefBlock = (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-2">
        <label className={`${LBL} whitespace-nowrap`}>Coefficient</label>
        <input type="number" min={0} step="any" value={coefSaisi} onChange={(e) => setCoefSaisi(e.target.value)} className={INPUT} style={{ width: '8rem' }} placeholder="ex : 1,5" />
      </div>
      <span className="text-xs text-on-surface-variant pb-2">Toutes les quantités de la recette seront multipliées par ce nombre.</span>
    </div>
  );

  const aiBlock = (
    <div className="flex flex-col gap-3" style={{ maxWidth: '40rem' }}>
      <label className={LBL}>Décrivez l&apos;ajustement souhaité</label>
      <textarea value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} rows={3} className={INPUT} placeholder="ex : pour 12 personnes au lieu de 8, ou moule de 24 cm" />
      <div>
        <button
          type="button"
          onClick={askAi}
          disabled={aiBusy}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-secondary px-5 py-2 font-label-md text-label-md text-on-secondary transition-all hover:shadow-lg active:scale-95 disabled:opacity-60 sm:w-auto"
        >
          <span className={`material-symbols-outlined text-[18px]${aiBusy ? ' animate-spin' : ''}`}>{aiBusy ? 'progress_activity' : 'auto_awesome'}</span>
          Calculer le coefficient avec l&apos;IA
        </button>
      </div>
      {aiMsg != null && (
        <div className="border border-secondary rounded-xl bg-white p-4 flex flex-col gap-3">
          {/* JEP-436 : le raisonnement de l'IA est replié, le coefficient
              (seul utile pour lancer) reste visible. Sans réponse exploitable
              (erreur), le message s'affiche tel quel. */}
          {aiDetail ? (
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-1 font-body-md text-sm text-secondary [&::-webkit-details-marker]:hidden">
                Explication de l&apos;IA
                <span className="material-symbols-outlined text-[18px] transition-transform group-open:rotate-180">expand_more</span>
              </summary>
              <div className="mt-2 flex flex-col gap-3">
                <p className="font-body-md text-on-surface">{aiMsg}</p>
                {aiDetail && (aiDetail.propositions.length > 0 || aiDetail.complement) && (
                  <div className="flex flex-col gap-1">
                    {aiDetail.propositions.length === 1 && (
                      <span className="font-body-md text-on-surface">
                        <span className={LBL}>Quantité produite ajustée </span> {aiDetail.propositions[0]}
                      </span>
                    )}
                    {aiDetail.propositions.length > 1 && (
                      <>
                        <span className={LBL}>Quantité produite ajustée, au choix :</span>
                        <ul className="list-disc pl-5 font-body-md text-on-surface">
                          {aiDetail.propositions.map((p) => (
                            <li key={p}>{p}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {aiDetail.complement && (
                      <p className="font-body-md text-body-md italic text-on-surface-variant whitespace-pre-line">{aiDetail.complement}</p>
                    )}
                    {num(aiCoef) !== aiDetail.coefficient && (
                      <span className="text-xs text-on-surface-variant">
                        Calculé pour le coefficient ×{fmtNum(aiDetail.coefficient)} proposé par l&apos;IA.
                      </span>
                    )}
                  </div>
                )}
              </div>
            </details>
          ) : (
            <p className="font-body-md text-on-surface">{aiMsg}</p>
          )}
          {aiCoef && (
            <div className="flex items-end gap-3">
              <div className="flex flex-col gap-2">
                <label className={LBL}>{aiEtapes ? 'Coefficient global' : 'Coefficient proposé'}</label>
                <input type="number" min={0} step="any" value={aiCoef} onChange={(e) => setAiCoef(e.target.value)} className={INPUT} style={{ width: '8rem' }} />
              </div>
              <span className="text-xs text-on-surface-variant pb-2">
                {aiEtapes
                  ? 'Sert au rendement affiché et aux étapes sans coefficient propre.'
                  : 'Vous pouvez l’ajuster avant de valider.'}
              </span>
            </div>
          )}
          {aiEtapes && aiEtapes.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className={LBL}>Coefficient par préparation</span>
              <p className="text-xs text-on-surface-variant">
                Le moule change de proportions : chaque préparation suit sa propre géométrie (fond, insert, remplissage). Vous pouvez retoucher chaque coefficient avant de lancer.
              </p>
              <ul className="flex flex-col divide-y divide-outline-variant/50">
                {aiEtapes.map((e, i) => (
                  <li key={e.cle} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <span className="min-w-0 flex-1 font-body-md text-on-surface">
                      {e.titre}
                      {e.role && <span className="ml-2 text-xs text-on-surface-variant">{LIBELLE_ROLE[e.role]}</span>}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="text-sm text-on-surface-variant">×</span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={e.saisie}
                        aria-label={`Coefficient de ${e.titre}`}
                        onChange={(ev) => {
                          const v = ev.target.value;
                          setAiEtapes((prev) => prev && prev.map((x, j) => (j === i ? { ...x, saisie: v } : x)));
                        }}
                        className={INPUT}
                        style={{ width: '6.5rem' }}
                      />
                    </span>
                    {(e.raison || num(e.saisie) !== e.propose) && (
                      <span className="w-full text-xs text-on-surface-variant">
                        {e.raison}
                        {num(e.saisie) !== e.propose ? ` (proposé par l’IA : ×${fmtNum(e.propose)})` : ''}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-on-surface-variant">Les étapes non listées suivent le coefficient global.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );

  // Choix du type d'ajustement (JEP-436) : une liste déroulante native plutôt
  // que des boutons radio en ligne, qui passaient à la ligne au milieu d'un
  // libellé sur téléphone ; le système y ouvre sa propre liste, à grandes cibles.
  const selecteurType = (value: string, onChange: (v: string) => void, options: { value: string; label: string; disabled?: boolean }[]) => (
    <div className="flex flex-col gap-2">
      <label htmlFor="plan-type" className={LBL}>
        Type d&apos;ajustement
      </label>
      <select id="plan-type" value={value} onChange={(e) => onChange(e.target.value)} className={`${INPUT} min-h-[46px] w-full sm:max-w-sm`}>
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );

  // Option IA choisie sans le droit : l'option reste listée (le membre sait
  // que la fonction existe, JEP-130) et mène aux formules.
  const iaNonInclus = (
    <p className="rounded-lg border border-outline-variant bg-white px-4 py-3 font-body-md text-sm text-on-surface">
      <span className="material-symbols-outlined align-middle text-[18px] text-on-surface-variant">lock</span> {iaMessage}{' '}
      <Link href="/plans" className="text-primary underline">
        Voir les formules
      </Link>
    </p>
  );

  // Résumé du calcul (JEP-436) : « ×coef → résultat » sur une ligne, détail
  // replié. Recalculé à chaque rendu, sans alerte (`compute(true)`).
  const apercu = compute(true);
  const ajustable =
    (recipe.measure_type === 'units' && (num(recipe.yield_qty) || 0) > 0) || recipe.measure_type === 'mold' || recipe.measure_type === 'dimensions';
  const resultatApercu =
    apercu && recipe.measure_type === 'units' && (num(recipe.yield_qty) || 0) > 0
      ? `${fmtNum(Math.round(num(recipe.yield_qty)! * apercu.factor * 100) / 100)} ${UNITS_LBL[recipe.yield_unit || ''] || recipe.yield_unit || ''}`.trim()
      : null;
  const calcBlock = ajustable && (
    <details className="group rounded-lg border border-outline-variant bg-white">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-body-md [&::-webkit-details-marker]:hidden">
        <span className="text-on-surface-variant">Calcul</span>
        {apercu ? (
          <>
            <span className="font-headline-md text-lg text-primary tabular-nums">×{fmtNum(apercu.factor)}</span>
            {resultatApercu && <span className="text-on-surface-variant tabular-nums">→ {resultatApercu}</span>}
          </>
        ) : (
          <span className="text-sm italic text-on-surface-variant">à compléter</span>
        )}
        <span className="material-symbols-outlined ml-auto text-on-surface-variant transition-transform group-open:rotate-180">expand_more</span>
      </summary>
      <div className="flex flex-col gap-1 px-3 pb-3 font-body-md text-sm text-on-surface-variant">
        {!apercu ? (
          <span>Complétez l&apos;ajustement pour voir le coefficient appliqué.</span>
        ) : (
          <>
            {apercu.label && <span className="text-on-surface">{apercu.label}</span>}
            {apercu.coefsEtapes ? (
              <span>
                Chaque préparation suit son coefficient :{' '}
                {(aiEtapes || [])
                  .map((e) => `${e.titre} ×${fmtNum(apercu.coefsEtapes?.[e.cle] ?? 0)}`)
                  .join(' · ')}
                .
              </span>
            ) : apercu.moldCoefs ? (
              <span>
                Pâtes et glaçages suivent la surface (×
                {fmtNum(apercu.moldCoefs.surface)}), appareils et crèmes le volume (×
                {fmtNum(apercu.moldCoefs.volume)}).
              </span>
            ) : apercu.factor === 1 ? (
              <span>Les quantités de la recette d&apos;origine sont gardées.</span>
            ) : (
              <span>Toutes les quantités sont multipliées par {fmtNum(apercu.factor)}.</span>
            )}
          </>
        )}
      </div>
    </details>
  );

  const BTN =
    'flex items-center justify-center rounded-full px-4 py-3 text-center lg:whitespace-nowrap font-label-md text-label-md uppercase leading-snug tracking-[0.12em] transition-all active:scale-95 disabled:opacity-60';

  return (
    <div ref={panelRef} className="mb-12 rounded-xl border border-secondary bg-surface-container-low p-5 sm:p-8">
      <LoadingOverlay visible={busy} label="Enregistrement de la fournée…" />
      <h3 className="font-headline-md text-primary mb-6 flex items-center gap-3 text-titre-section">
        <span className="material-symbols-outlined">calendar_month</span>
        {editMode && existingBatch ? "Modifier l'ajustement de la fournée" : 'Lancer une fournée'}
        {!(editMode && existingBatch) && <HelpBlockSlot blockKey="fournee.lancer" help={help} className="ml-auto" />}
      </h3>
      {etapesCochees > 0 && (
        <p className="mb-6 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 font-body-md text-sm text-on-surface">
          <span className="material-symbols-outlined text-[18px] text-amber-700">warning</span>
          <span>
            {etapesCochees} étape
            {etapesCochees > 1 ? 's sont déjà cochées' : ' est déjà cochée'} dans cette fournée. Changer l&apos;ajustement recalcule aussi les quantités de
            leurs ingrédients.
          </span>
        </p>
      )}
      {/* Une seule colonne à toute largeur (JEP-436) : l'origine et le calcul sont des
          volets comme les autres, jamais une colonne latérale (illisible dès qu'il y a
          beaucoup de formats). */}
      <div>
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <label className={LBL} htmlFor="plan-date">
              Date de dégustation
            </label>
            <input
              id="plan-date"
              type="date"
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={INPUT}
              style={{ width: '10rem', maxWidth: '100%' }}
            />
          </div>

          {/* Rappel de la production d'origine, au-dessus du choix d'ajustement
            (dans la colonne de droite sur ordinateur). */}
          {ajustable && qtyInfoBlock}

          {/* Ajustement selon le type de mesure */}
          {recipe.measure_type === 'units' && (num(recipe.yield_qty) || 0) > 0 && (
            <div className="flex flex-col gap-4">
              {selecteurType(
              uMode,
              (v) => {
                setUMode(v as typeof uMode);
                // Premier ingrédient présélectionné : sa quantité de la recette sert de
                // point de départ (JEP-436), sans écraser une saisie déjà faite.
                if (v === 'ing' && !ingQty) setIngQty(String(num(numeric[ingIdx]?.qty) || ''));
              },
              [
                { value: 'qty', label: 'Quantité à produire' },
                ...(numeric.length > 0
                  ? [
                      {
                        value: 'ing',
                        label: "D'après un ingrédient disponible",
                      },
                    ]
                  : []),
                { value: 'coef', label: 'Coefficient saisi' },
                {
                  value: 'ia',
                  label: optionIA,
                  disabled: iaEpuise && uMode !== 'ia',
                },
              ]
              )}
              {uMode === 'ia' ? (
                peutAjusterIA ? (
                  aiBlock
                ) : (
                  iaNonInclus
                )
              ) : uMode === 'coef' ? (
                coefBlock
              ) : uMode === 'qty' ? (
                <div className="flex items-end gap-3">
                  <div className="flex flex-col gap-2">
                    <label className={LBL}>Quantité à produire</label>
                    <input type="number" min={0} step="any" value={qty} onChange={(e) => setQty(e.target.value)} className={INPUT} style={{ width: '8rem' }} />
                  </div>
                  <span className="font-body-md text-on-surface-variant pb-2">{UNITS_LBL[recipe.yield_unit || ''] || recipe.yield_unit || ''}</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-end gap-4">
                  <div className="flex min-w-0 max-w-full flex-col gap-2">
                    <label className={LBL}>Ingrédient</label>
                    <select
                      value={ingIdx}
                      onChange={(e) => {
                        const i = Number(e.target.value);
                        setIngIdx(i);
                        const enFournee = editMode && existingBatch ? quantiteDansFournee(existingBatch, numeric[i]) : null;
                        setIngQty(String(enFournee ?? (num(numeric[i]?.qty) || '')));
                      }}
                      className={`${INPUT} max-w-full`}
                      style={{ minWidth: 'min(14rem, 100%)' }}
                    >
                      {numeric.map((m, i) => (
                        <option key={i} value={i}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className={LBL}>Quantité disponible</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={ingQty}
                      onChange={(e) => setIngQty(e.target.value)}
                      className={INPUT}
                      style={{ width: '8rem' }}
                    />
                  </div>
                  <span className="font-body-md text-on-surface-variant pb-2">{numeric[ingIdx]?.unit || ''}</span>
                  {editMode && existingBatch && numeric[ingIdx] && (
                    <p className="w-full font-body-md text-xs italic text-on-surface-variant">
                      Recette d&apos;origine : {fmtNum(num(numeric[ingIdx].qty) || 0)} {numeric[ingIdx].unit || ''}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {recipe.measure_type === 'mold' && (
            <div className="flex flex-col gap-4">
              {selecteurType(mMode, (v) => setMMode(v as typeof mMode), [
                { value: 'mold', label: 'Par moule' },
                { value: 'coef', label: 'Coefficient saisi' },
                {
                  value: 'ia',
                  label: optionIA,
                  disabled: iaEpuise && mMode !== 'ia',
                },
              ])}
              {mMode === 'ia' ? (
                peutAjusterIA ? (
                  aiBlock
                ) : (
                  iaNonInclus
                )
              ) : mMode === 'coef' ? (
                coefBlock
              ) : (
                <div className="flex flex-col gap-3" style={{ maxWidth: '32rem' }}>
                  <div className="flex flex-wrap items-end gap-4">
                    <div className="flex flex-col gap-1">
                      <label className={LBL}>Nombre</label>
                      <input
                        type="number"
                        min={1}
                        value={moldCount}
                        onChange={(e) => setMoldCount(e.target.value)}
                        className={INPUT}
                        style={{ width: '6rem' }}
                      />
                    </div>
                    <select
                      value={targetType}
                      onChange={(e) => {
                        setTargetType(e.target.value);
                        setDims({});
                      }}
                      className={`${INPUT} min-w-0 max-w-full flex-1`}
                      style={{ minWidth: 'min(220px, 100%)' }}
                    >
                      <option value="">{moldSummary ? `Moule de la recette — ${moldSummary}` : 'Moule de la recette'}</option>
                      {moldTypes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-4 items-end">
                    {(MOLD_FORME_DIMS[targetForme || ''] || []).map((k) => (
                      <div key={k} className="flex flex-col">
                        <label className={LBL}>{DIM_LABELS[k] || k}</label>
                        <div className="flex items-baseline gap-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={dims[k] || ''}
                            onChange={(e) => setDims((p) => ({ ...p, [k]: e.target.value }))}
                            className={INPUT}
                            style={{ width: '6.5rem' }}
                          />
                          <span className="text-sm text-on-surface-variant">cm</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    Indiquez le nombre et les dimensions visés : les quantités seront recalculées (pâte et glaçage selon la surface, appareil selon le volume).
                  </p>
                </div>
              )}
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-2">
                  <label className={LBL} htmlFor="plan-perte">
                    Perte (%)
                  </label>
                  <input
                    id="plan-perte"
                    type="number"
                    min={0}
                    max={50}
                    step="any"
                    value={perte}
                    onChange={(e) => setPerte(e.target.value)}
                    className={INPUT}
                    style={{ width: '6rem' }}
                    placeholder="0"
                  />
                </div>
                <span className="text-xs text-on-surface-variant pb-2" style={{ maxWidth: '28rem' }}>
                  Facultatif : ce qui reste dans le bol, sur le fouet et dans la poche. Prévoyez-en davantage si vous remplissez plusieurs moules.
                </span>
              </div>
            </div>
          )}

          {recipe.measure_type === 'dimensions' && (
            <div className="flex flex-col gap-4">
              {dimensionsIADispo &&
                selecteurType(dMode, (v) => setDMode(v as typeof dMode), [
                  { value: 'manuel', label: 'Coefficient saisi' },
                  { value: 'ia', label: optionIA },
                ])}
              {dimensionsParIA ? (
                aiBlock
              ) : (
                // Sans le droit, ou le droit mais quota épuisé, le coefficient
                // manuel est le SEUL mode d'ajustement de ce type de recette
                // (§9, docs/abonnements.md) ; avec le droit, c'est le choix
                // « manuel » du radio.
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="flex flex-col gap-2">
                      <label className={`${LBL} whitespace-nowrap`}>Coefficient d&apos;ajustement</label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={aiCoef}
                        onChange={(e) => setAiCoef(e.target.value)}
                        className={INPUT}
                        style={{ width: '8rem' }}
                      />
                    </div>
                    <span className="text-xs text-on-surface-variant pb-2 whitespace-nowrap">Laissez vide pour garder la recette telle quelle.</span>
                  </div>
                  {!dimensionsIADispo && (
                    <p className="text-xs text-on-surface-variant">
                      {iaEpuise ? (
                        <>
                          Crédits IA épuisés ce mois-ci ({quotaIA?.usage ?? quotaIA?.limit}/{quotaIA?.limit}) — ils se renouvellent à la prochaine période.
                        </>
                      ) : (
                        <>
                          Ajustement automatique par IA non inclus dans votre formule —{' '}
                          <Link href="/plans" className="text-primary underline">
                            voir les formules
                          </Link>
                          .
                        </>
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {calcBlock}

          {notesOuvertes ? (
            <div className="flex flex-col gap-2">
              <label className={LBL} htmlFor="plan-notes">
                Commentaire
              </label>
              <textarea
                id="plan-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className={INPUT}
                placeholder="Une note personnelle sur cette fournée…"
                autoFocus={!notes}
              />
            </div>
          ) : (
            <button type="button" onClick={() => setNotesOuvertes(true)} className="self-start font-body-md text-sm text-secondary hover:underline">
              + Ajouter un commentaire
            </button>
          )}

        </div>

        </div>

      {/* Boutons de lancement (JEP-436) : sur toute la largeur du panneau, les trois
          tiennent sur une seule ligne dès 1024 px. */}
    {editMode && existingBatch ? (
      <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
        <button type="button" onClick={() => validate()} disabled={busy} className={`${BTN} bg-primary px-8 text-on-primary hover:shadow-xl`}>
          Enregistrer les modifications
        </button>
        <button
          type="button"
          onClick={close}
          className="rounded-full border border-outline px-6 py-3 font-label-md text-label-md text-on-surface-variant transition-colors hover:bg-surface-container"
        >
          Annuler
        </button>
      </div>
    ) : (
      // Deux destinations, même largeur, toujours affichées (JEP-436).
      // Sous 1024 px : deux boutons côte à côte, « Annuler » en lien dessous.
      // Dès `lg` : trois boutons de même hauteur sur une rangée. Toujours centrés.
      <div className="mt-6 flex flex-col items-center gap-2 lg:flex-row lg:flex-nowrap lg:justify-center lg:gap-3">
        <div className="grid w-full max-w-md grid-cols-2 gap-3 lg:contents">
          <button type="button" onClick={() => validate('preparer')} disabled={busy} className={`${BTN} bg-primary text-on-primary hover:shadow-xl`}>
            Lancer et préparer
          </button>
          <button
            type="button"
            onClick={() => validate('patisser')}
            disabled={busy}
            className={`${BTN} border border-outline bg-white text-on-surface hover:bg-surface-container`}
          >
            Lancer et pâtisser
          </button>
        </div>
        <button
          type="button"
          onClick={close}
          className="px-1 py-1 font-body-md text-sm text-on-surface-variant hover:underline lg:flex lg:items-center lg:justify-center lg:rounded-full lg:border lg:border-outline lg:px-6 lg:py-3 lg:font-label-md lg:text-label-md lg:uppercase lg:tracking-[0.12em] lg:no-underline lg:transition-colors lg:hover:bg-surface-container lg:hover:no-underline">
          Annuler
        </button>
      </div>
    )}
    </div>
  );
}
