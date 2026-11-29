'use client';

// « Remplacer un ingrédient par une recette » — sur la fiche d'une fournée :
// le praliné acheté devient le praliné qu'on fabrique, à partir d'une autre
// recette de l'application dont les étapes viennent s'insérer dans le
// déroulé de la fournée.
//
// Le parcours se fait en deux temps dans une seule fenêtre :
//   1. « Quelle recette ? » — recherche par titre sur trois portées
//      cumulables (mes recettes / mes favoris / toutes).
//   2. « Combien, et où ? » — quantité à produire (→ coefficient) puis
//      position et jour de chacune des étapes à insérer.
//
// L'écriture est séquentielle (chaque `batch_step` doit exister avant ses
// sous-étapes et ses ingrédients) et annulée en bloc au moindre échec : une
// fournée à moitié éclatée serait pire que pas d'éclatement du tout. Le
// contenu inséré est une copie, comme le reste de la fournée — la
// sous-recette peut évoluer ou disparaître ensuite sans rien changer ici
// (cf. CLAUDE.md « Fournées »).
import { useVoile } from '@/lib/use-voile';
import { PickerStatusBadge, pickerRatingText } from '@/components/recipe/PickerStatusBadge';
import { SearchResultsBusy } from '@/components/SearchResultsBusy';
import { PICKER_SCOPES, PICKER_SCOPE_LABELS, type PickerScope } from '@/lib/projects';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useMutation } from '@/lib/use-mutation';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { useDialog } from '@/components/Dialog';
import { useSeuilsArrondi } from '@/components/SeuilsArrondiProvider';
import { formatTime } from '@/lib/format';
import { convertQty, type ConversionRef, type UnitRef } from '@/lib/ingredient-conversions';
import { UNITS_LBL, dayLabel, effectiveTimes } from '@/lib/recipe-view';
import {
  computeInsertOrderIndexes,
  fmtNum,
  materializeBatch,
  batchDayLabel,
  suggestedExpansionDay,
  RECIPE_SOURCE_SELECT,
  type BatchFull,
  type BatchIngredientRow,
  type RecipeSource,
} from '@/lib/recipe-plan';

// Une recette proposée par la recherche. Volontairement sans vignette : les
// images sont des data-URL en base (cf. app/api/recipes/picker/route.ts).
type PickerItem = {
  id: string;
  title: string;
  status: string | null;
  is_public: boolean | null;
  author_id: string;
  measure_type: string | null;
  yield_qty: string | null;
  yield_unit: string | null;
  yield_desc: string | null;
  prep_time: number | null;
  cook_time: number | null;
  wait_time: number | null;
  total_time: number | null;
  rating_avg: number | null;
  rating_count: number | null;
  profiles: { full_name: string | null } | null;
  recipe_types: { name: string } | null;
  difficulties: { name: string; level: number } | null;
  recipe_steps: { prep_time: number | null; cook_time: number | null; wait_time: number | null }[];
};

// Mêmes portées que la résolution d'une préparation du mode projet (lib/projects.ts).
type Scope = PickerScope;
const SCOPE_LABELS = PICKER_SCOPE_LABELS;

// Position d'insertion choisie pour une étape de la sous-recette : `anchor` =
// `order_index` de l'étape du plan après laquelle elle se pose (null = en
// tête), `day` = jour retenu, `suggested` = jour proposé par le calcul (gardé
// pour `base_day_offset`, ce qui permettra de rétablir la proposition depuis
// la fiche comme pour une étape déplacée).
type Placement = { anchor: number | null; day: number; suggested: number };

const num = (v: string | number | null | undefined): number | null => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return isNaN(n) ? null : n;
};
const normUnit = (u: string | null | undefined) => (u || '').toLowerCase().trim();

const INPUT = 'border border-outline-variant rounded px-3 py-2 bg-white font-body-md text-sm text-on-surface focus:outline-none focus:border-primary';
const LBL = 'font-label-md text-[10px] uppercase tracking-widest text-on-surface-variant';

export function IngredientExpandDialog({
  batch,
  rows,
  conversions,
  units,
  onClose,
  onDone,
}: {
  batch: BatchFull;
  // Pour additionner des occurrences en unités différentes (clic sur le total) ;
  // facultatifs : sans eux, des unités différentes ne se convertissent pas.
  conversions?: ConversionRef[];
  units?: UnitRef[];
  // Toutes les occurrences de l'ingrédient à remplacer — le même ingrédient
  // (nom + unité) peut être utilisé dans plusieurs étapes (JEP-254, ex. le
  // praliné d'une ganache ET d'un croustillant) : les étapes de la
  // sous-recette ne s'insèrent qu'UNE fois, mais TOUTES les occurrences
  // sortent des courses et de la mise en place. Jamais vide, jamais une ligne
  // déjà remplacée (le déclencheur disparaît dans ce cas, cf.
  // BatchStepIngredients).
  rows: BatchIngredientRow[];
  onClose: () => void;
  // Écriture aboutie — le parent resynchronise l'éditeur.
  onDone: () => void | Promise<void>;
}) {
  // Occurrence-repère : celle dont l'étape est la plus tôt dans la fournée
  // (jour, puis position) — c'est elle qui porte `source_ingredient_id` sur
  // les étapes insérées (pour l'annulation) et sert de base au jour/position
  // par défaut, les autres occurrences n'ayant pas à être prêtes aussi tôt.
  const row = useMemo(() => {
    const stepOf = (r: BatchIngredientRow) => batch.batch_steps.find((s) => s.id === r.batch_step_id) ?? null;
    return [...rows].sort((a, b) => {
      const sa = stepOf(a);
      const sb = stepOf(b);
      const da = sa?.day_offset ?? 0;
      const db = sb?.day_offset ?? 0;
      if (da !== db) return da - db;
      return (sa?.order_index ?? 0) - (sb?.order_index ?? 0);
    })[0];
  }, [rows, batch.batch_steps]);
  const { mutate, busy } = useMutation();
  const dialog = useDialog();

  const [stage, setStage] = useState<'search' | 'setup'>('search');
  // Chargement de la recette choisie (étape 2) : seul cas couvert par le
  // spinner plein écran, cf. plus bas.
  const [loading, setLoading] = useState(false);

  // ── Étape 1 : recherche ────────────────────────────────────────────────
  // Pré-rempli avec le nom de l'ingrédient tel que saisi dans la recette
  // (« Praliné ») : on cherche presque toujours la recette du même nom. Reste
  // modifiable ; la recherche ignore casse et accents.
  const [term, setTerm] = useState(() => (row?.name ?? '').trim());
  const [scopes, setScopes] = useState<Set<Scope>>(new Set<Scope>(['mine', 'draft', 'fav']));
  const [items, setItems] = useState<PickerItem[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  // État distinct de `loading` : la frappe déclenche une requête à chaque
  // caractère (après débounce), et le spinner plein écran clignoterait sur
  // chaque lettre — la liste se met simplement à jour sous les yeux, sans
  // voile, comme la recherche avancée du site.
  const [searching, setSearching] = useState(false);
  // Vrai dès qu'une recherche a abouti (résultats ou erreur) une première
  // fois. Sert à ne couvrir que le chargement initial de la fenêtre — le
  // temps, sinon silencieux, avant que la première liste n'apparaisse — sans
  // reproduire ce voile à chaque frappe suivante. Doublé d'un ref : lu au
  // déclenchement de l'effet pour choisir le délai (voir plus bas) sans en
  // faire une dépendance, ce qui redéclencherait inutilement une recherche
  // juste après que la première ait abouti.
  const [hasSearchedOnce, setHasSearchedOnce] = useState(false);
  const hasSearchedOnceRef = useRef(false);

  useEffect(() => {
    if (stage !== 'search') return;
    const params = new URLSearchParams({ scopes: [...scopes].join(','), q: term.trim() });
    const controller = new AbortController();
    // Débounce : la frappe ne déclenche pas une requête par caractère (même
    // réglage que la réécriture d'URL de la recherche avancée) — sauf pour la
    // toute première recherche à l'ouverture de la fenêtre, qui part sans
    // attendre : personne ne « tape » encore, différer ne ferait qu'allonger
    // l'attente avant la première liste.
    const t = setTimeout(
      async () => {
        setSearching(true);
        setSearchError(null);
        try {
          const resp = await fetch(`/api/recipes/picker?${params.toString()}`, { signal: controller.signal });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.erreur || `Erreur ${resp.status}`);
          setItems(data.items as PickerItem[]);
          setSearching(false);
          hasSearchedOnceRef.current = true;
          setHasSearchedOnce(true);
        } catch (e) {
          // Une frappe suivante annule la requête en vol (ci-dessous) : ce
          // n'est pas un échec de recherche, `searching` reste porté par la
          // requête qui la remplace — sans ce filtre, la réponse annulée
          // éteignait quand même `searching` juste avant que la nouvelle ne le
          // rallume, provoquant un clignotement, et pouvait recevoir sa propre
          // réponse tardive après celle-ci et écraser des résultats plus
          // récents.
          if ((e as Error).name === 'AbortError') return;
          setItems([]);
          setSearchError((e as Error).message);
          setSearching(false);
          hasSearchedOnceRef.current = true;
          setHasSearchedOnce(true);
        }
      },
      hasSearchedOnceRef.current ? 300 : 0,
    );
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [term, scopes, stage]);

  function toggleScope(s: Scope) {
    setScopes((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  }

  // ── Étape 2 : quantité + positionnement ────────────────────────────────
  const [source, setSource] = useState<RecipeSource | null>(null);
  const [wantQty, setWantQty] = useState('');
  const [coefStr, setCoefStr] = useState('1');
  const [placements, setPlacements] = useState<Placement[]>([]);

  const sortedBatchSteps = useMemo(() => [...batch.batch_steps].sort((a, b) => a.order_index - b.order_index), [batch.batch_steps]);
  const batchOrders = useMemo(() => sortedBatchSteps.map((s) => s.order_index), [sortedBatchSteps]);
  // Étape de la fournée qui utilise l'ingrédient : sert de repère par défaut
  // (les sous-étapes se posent juste avant) et de base au calcul du jour.
  const consumingIndex = sortedBatchSteps.findIndex((s) => s.id === row.batch_step_id);
  const consuming = consumingIndex >= 0 ? sortedBatchSteps[consumingIndex] : null;

  // Jours proposés : ceux déjà utilisés par la fournée, plus deux
  // d'anticipation — une sous-recette demande souvent d'attaquer plus tôt que
  // la recette.
  const dayOptions = useMemo(() => {
    const used = batch.batch_steps.flatMap((s) => [Math.max(0, s.day_offset || 0), Math.max(0, s.base_day_offset ?? 0)]);
    const max = Math.max(0, ...used) + 2;
    return Array.from({ length: max + 1 }, (_, i) => i);
  }, [batch.batch_steps]);

  const dayText = (offset: number) => (batch.planned_date ? batchDayLabel(offset, batch.planned_date) : dayLabel(offset));

  // Quantité totale à couvrir : la SOMME de toutes les occurrences (déjà ce
  // qu'affiche la « Liste totale des ingrédients » d'où vient le clic) — la
  // sous-recette doit produire assez pour l'ensemble des étapes concernées,
  // pas seulement la première.
  // Occurrences en plusieurs unités (clic sur le total d'un ingrédient dont les
  // lignes sont en cl et en g) : chaque quantité est convertie dans l'unité de
  // l'occurrence-repère par la table de conversions de l'ingrédient. Une seule
  // conversion manquante et on ne propose AUCUNE quantité (`null`) : additionner
  // des unités sans conversion connue donnerait un nombre faux, à saisir à la main.
  const unitesMelangees = useMemo(() => new Set(rows.map((r) => normUnit(r.unit))).size > 1, [rows]);
  const totalQty = useMemo(() => {
    let sum = 0;
    let any = false;
    for (const r of rows) {
      if (r.quantity == null) continue;
      let q: number | null = r.quantity;
      if (normUnit(r.unit) !== normUnit(row.unit)) {
        q = convertQty(conversions ?? [], units ?? [], r.ref_id, r.unit, r.quantity, row.unit);
        if (q == null) return null;
      }
      sum += q;
      any = true;
    }
    return any ? sum : null;
  }, [rows, row, conversions, units]);

  // Charge le contenu de la recette choisie (RLS via la session) et prépare
  // les valeurs par défaut : quantité visée = celle de l'ingrédient remplacé,
  // étapes posées juste avant celle qui le consomme, dans leur ordre.
  async function selectRecipe(item: PickerItem) {
    setLoading(true);
    const { data, error } = await createClient().from('recipes').select(RECIPE_SOURCE_SELECT).eq('id', item.id).maybeSingle();
    setLoading(false);
    if (error || !data) {
      dialog.alert('Recette illisible : ' + (error?.message || 'contenu introuvable'));
      return;
    }
    const rec = data as unknown as RecipeSource;
    if (!(rec.recipe_steps || []).length) {
      dialog.alert(`« ${rec.title} » n'a aucune étape : il n'y a rien à insérer dans le déroulé.`);
      return;
    }
    const steps = [...rec.recipe_steps].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
    const defaultAnchor = consumingIndex > 0 ? sortedBatchSteps[consumingIndex - 1].order_index : null;
    setSource(rec);
    setWantQty(totalQty != null ? fmtNum(totalQty) : rec.yield_qty || '');
    setCoefStr('1');
    setPlacements(
      steps.map((s) => {
        const suggested = suggestedExpansionDay(consuming?.day_offset ?? 0, s.day_offset || 0);
        return { anchor: defaultAnchor, day: suggested, suggested };
      }),
    );
    setStage('setup');
  }

  const sourceYield = num(source?.yield_qty);
  // Le coefficient se déduit d'une quantité à produire quand la recette
  // annonce un rendement numérique (« 500 g de praliné ») ; sinon (moule,
  // dimensions) il n'y a rien à diviser, l'utilisateur le saisit.
  const byQuantity = source?.measure_type === 'units' && sourceYield != null && sourceYield > 0;
  const factor = useMemo(() => {
    if (!source) return 1;
    if (byQuantity) {
      const want = num(wantQty);
      if (!want || want <= 0 || !sourceYield) return 0;
      return Math.round((want / sourceYield) * 1000) / 1000;
    }
    const c = num(coefStr);
    return c && c > 0 ? Math.round(c * 1000) / 1000 : 0;
  }, [source, byQuantity, wantQty, coefStr, sourceYield]);

  // Aperçu : exactement ce qui sera écrit (même fonction que la
  // matérialisation d'une fournée), pour que le résumé ne puisse pas
  // diverger.
  const seuils = useSeuilsArrondi();
  const mat = useMemo(() => (source && factor > 0 ? materializeBatch(source, { factor, seuils }) : null), [source, factor, seuils]);

  // Un ustensile déjà présent dans la fournée n'est pas dupliqué.
  const utensilsToAdd = useMemo(() => {
    if (!mat) return [];
    const known = new Set(batch.batch_utensils.map((u) => u.name.toLowerCase().trim()));
    return mat.utensils.filter((u) => u.name && !known.has(u.name.toLowerCase().trim()));
  }, [mat, batch.batch_utensils]);

  const addedTime = mat ? mat.steps.reduce((n, s) => n + (s.prep_time || 0) + (s.wait_time || 0) + (s.cook_time || 0), 0) : 0;
  const addedIngredients = mat ? mat.steps.reduce((n, s) => n + s.ingredients.length, 0) : 0;

  // L'unité de l'ingrédient remplacé et celle du rendement de la sous-recette
  // ne sont pas converties : signalées quand elles diffèrent, la quantité
  // proposée n'étant alors qu'un point de départ.
  const unitMismatch =
    byQuantity && normUnit(row.unit) && normUnit(source?.yield_unit) && normUnit(row.unit) !== normUnit(source?.yield_unit);

  function setPlacement(i: number, patch: Partial<Placement>) {
    setPlacements((prev) => prev.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  }

  // ── Écriture ───────────────────────────────────────────────────────────
  async function insert() {
    if (!source || !mat) return;
    if (factor <= 0) {
      dialog.alert(byQuantity ? 'Indiquez une quantité à produire valide.' : 'Indiquez un coefficient valide.');
      return;
    }
    const orders = computeInsertOrderIndexes(batchOrders, placements.map((p) => p.anchor));
    const supabase = createClient();
    const createdSteps: number[] = [];
    const createdUtensils: number[] = [];

    const ok = await mutate(
      async () => {
        try {
          // Toutes les étapes en une seule requête : contrairement à la
          // matérialisation d'une fournée entière (BatchWidget), elles ne
          // dépendent pas les unes des autres — seules leurs sous-étapes et
          // leurs ingrédients ont besoin des `id` générés. Une insertion par
          // étape coûtait trois allers-retours réseau par étape ; le tout
          // tient désormais en cinq requêtes, quel que soit le nombre
          // d'étapes.
          const { data: stepRows, error: stepErr } = await supabase
            .from('batch_steps')
            .insert(
              mat.steps.map((st, i) => ({
                batch_id: batch.id,
                order_index: orders[i],
                day_offset: placements[i].day,
                // Le « jour d'origine » d'une étape insérée est le jour
                // proposé par la sous-recette, pas celui de la recette du
                // plan : c'est lui qu'on pourra rétablir depuis la fiche.
                base_day_offset: placements[i].suggested,
                title: st.title,
                description: st.description,
                tips: st.tips,
                video_url: st.video_url,
                prep_time: st.prep_time,
                cook_time: st.cook_time,
                wait_time: st.wait_time,
                cook_temp: st.cook_temp,
                scaling_mode: st.scaling_mode,
                source_recipe_id: source.id,
                source_step_id: st.source_step_id,
                source_ingredient_id: row.id,
              })),
            )
            .select('id, source_step_id');
          if (stepErr || !stepRows) throw stepErr || new Error('Étapes non créées');
          stepRows.forEach((s) => createdSteps.push(s.id));

          // Le rapprochement se fait par `source_step_id` (l'étape de la
          // sous-recette dont chaque ligne provient, unique dans ce lot) et
          // non par la position dans le tableau renvoyé : PostgREST ne
          // garantit pas l'ordre des lignes insérées.
          const idBySourceStep = new Map(stepRows.map((s) => [s.source_step_id, s.id]));
          const stepIdOf = (sourceStepId: number): number => {
            const id = idBySourceStep.get(sourceStepId);
            if (id == null) throw new Error('Étape insérée introuvable');
            return id;
          };

          const substeps = mat.steps.flatMap((st) =>
            st.substeps.map((texte, k) => ({ batch_step_id: stepIdOf(st.source_step_id), order_index: k, texte })),
          );
          if (substeps.length) {
            const { error } = await supabase.from('batch_substeps').insert(substeps);
            if (error) throw error;
          }

          const ingredients = mat.steps.flatMap((st) =>
            st.ingredients.map((it) => ({
              batch_id: batch.id,
              batch_step_id: stepIdOf(st.source_step_id),
              order_index: it.order_index,
              ref_id: it.ref_id,
              name: it.name,
              base_quantity: it.base_quantity,
              quantity: it.quantity,
              quantity_text: it.quantity_text,
              unit: it.unit,
              comment: it.comment,
              url: it.url,
              allergen: it.allergen,
              source_recipe_id: source.id,
              // Ligne absente de la recette de la fournée : vert à
              // l'affichage, et surtout jamais reprise par un réajustement
              // global du facteur (cf. lib/recipe-plan.ts).
              added: true,
            })),
          );
          if (ingredients.length) {
            const { error } = await supabase.from('batch_ingredients').insert(ingredients);
            if (error) throw error;
          }

          if (utensilsToAdd.length) {
            const { data, error } = await supabase
              .from('batch_utensils')
              .insert(
                utensilsToAdd.map((u) => ({
                  batch_id: batch.id,
                  order_index: u.order_index,
                  name: u.name,
                  comment: u.comment,
                  url: u.url,
                  source_recipe_id: source.id,
                })),
              )
              .select('id');
            if (error) throw error;
            (data ?? []).forEach((u) => createdUtensils.push(u.id));
          }

          // En dernier : tant qu'AUCUNE ligne n'est marquée, l'éclatement n'a
          // pas eu lieu du point de vue de la fiche — un échec en amont se
          // rattrape donc par la seule suppression de ce qui a été inséré.
          // TOUTES les occurrences du groupe sont marquées, pas seulement
          // celle qui porte les étapes insérées (`row`) : sans ça, les autres
          // resteraient dans les courses et la mise en place alors qu'elles
          // sont, elles aussi, désormais fabriquées.
          const { error } = await supabase
            .from('batch_ingredients')
            .update({ expanded_into_recipe_id: source.id })
            .in('id', rows.map((r) => r.id));
          if (error) throw error;
          return { error: null };
        } catch (e) {
          await rollback(supabase, createdSteps, createdUtensils);
          return { error: { message: (e as Error).message || 'insertion impossible' } };
        }
      },
      // La resynchronisation n'est pas faite ici : cette fenêtre se ferme dans
      // la foulée, et une transition meurt avec le composant qui la porte — le
      // spinner s'éteindrait avant le retour du rendu serveur. C'est le parent,
      // qui reste monté, qui la déclenche (`onDone`).
      { errorLabel: 'Remplacement impossible', refresh: false },
    );

    if (ok) {
      // `onDone` avant `onClose`, et sans `await` : son rafraîchissement part
      // dans le même bloc synchrone que la fermeture, donc dans le même rendu
      // — le voile du parent prend le relais sans laisser d'interstice.
      void onDone();
      onClose();
    }
  }

  const replacedQty = totalQty != null ? fmtNum(totalQty) : unitesMelangees ? '' : row.quantity_text || '';
  // Étapes de la fournée où l'ingrédient apparaît (JEP-254) — affiché quand il
  // y en a plusieurs, pour que le pâtissier sache ce qu'englobe le
  // remplacement avant de le lancer.
  const usedInSteps = rows
    .map((r) => sortedBatchSteps.find((s) => s.id === r.batch_step_id))
    .filter((s): s is NonNullable<typeof s> => !!s);

  const voile = useVoile(onClose, busy || loading);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Remplacer un ingrédient par une recette"
      className="fixed inset-0 z-[95] flex items-start justify-center bg-background/60 backdrop-blur-[2px] p-4 overflow-y-auto"
      {...voile}
    >
      {/* Le spinner « Le Fouet » est monté au-dessus (z-100) : il couvre le
          chargement initial de la liste (avant la première recherche
          aboutie), la lecture de la recette choisie et l'insertion — jamais
          les recherches suivantes, déclenchées à chaque frappe. */}
      <LoadingOverlay visible={(searching && !hasSearchedOnce) || loading || busy} label={busy ? 'Insertion des étapes…' : 'Chargement…'} />
      <div
        className="w-full max-w-3xl my-8 bg-surface-container-low border border-outline-variant rounded-xl shadow-lg flex flex-col"
      >
        <div className="flex items-start justify-between gap-4 p-6 border-b border-outline-variant">
          <div className="flex flex-col gap-1">
            <h3 className="font-headline-md text-primary flex items-center gap-3 text-titre-section">
              <span className="material-symbols-outlined">swap_horiz</span>
              Remplacer par une recette
            </h3>
            <p className="font-body-md text-sm text-on-surface-variant">
              {replacedQty || row.unit ? (
                <>
                  <span className="text-primary">
                    {replacedQty} {row.unit || ''}
                  </span>{' '}
                  de{' '}
                </>
              ) : null}
              <span className="font-semibold text-on-surface">{row.name}</span>
              {' — à fabriquer à partir d’une recette de l’application.'}
            </p>
            {usedInSteps.length > 1 && (
              <p className="font-body-md text-[12px] text-on-surface-variant">
                Utilisé dans {usedInSteps.length} étapes : {usedInSteps.map((s, i) => s.title || `Étape ${i + 1}`).join(', ')} — toutes
                sortiront des courses et de la mise en place.
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="text-on-surface-variant hover:text-primary">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {stage === 'search' ? (
          <div className="p-6 flex flex-col gap-5">
            <div className="flex flex-col gap-3">
              <label className={LBL} htmlFor="expand-search">
                Chercher une recette
              </label>
              <input
                id="expand-search"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                autoFocus
                placeholder="ex : praliné noisette"
                className={INPUT}
              />
              <div className="flex flex-wrap gap-4">
                {PICKER_SCOPES.map((s) => (
                  <label key={s} className="flex items-center gap-2 cursor-pointer font-body-md text-sm">
                    <input
                      type="checkbox"
                      checked={scopes.has(s)}
                      onChange={() => toggleScope(s)}
                      className="w-5 h-5 rounded border-outline accent-primary cursor-pointer"
                    />
                    {SCOPE_LABELS[s]}
                  </label>
                ))}
              </div>
            </div>

            {searchError && <p className="font-body-md text-sm text-error">Recherche impossible : {searchError}</p>}
            {!searchError && !scopes.size && (
              <p className="font-body-md text-sm text-on-surface-variant italic">Cochez au moins une portée de recherche.</p>
            )}
            {/* `hasSearchedOnce` évite un « Aucune recette » affiché une
                fraction de seconde avant même que la première recherche
                n'ait démarré. */}
            {!searchError && scopes.size > 0 && !items.length && !searching && hasSearchedOnce && (
              <p className="font-body-md text-sm text-on-surface-variant italic">Aucune recette ne correspond.</p>
            )}

            <SearchResultsBusy busy={searching && hasSearchedOnce}>
            <ul className="flex flex-col divide-y divide-outline-variant/40 max-h-[45vh] min-h-[6rem] overflow-y-auto">
              {items.map((it) => (
                <li key={it.id}>
                  <button type="button" onClick={() => selectRecipe(it)} className="w-full text-left py-3 px-2 hover:bg-surface-container transition-colors flex flex-col gap-1">
                    <span className="flex items-center gap-3 flex-wrap">
                      <span className="font-body-lg text-body-lg text-primary">{it.title}</span>
                      <PickerStatusBadge status={it.status} isPublic={it.is_public} />
                    </span>
                    <span className="font-body-md text-[12px] text-on-surface-variant flex items-center gap-3 flex-wrap">
                      <span>Par {it.profiles?.full_name || 'Auteur'}</span>
                      {it.recipe_types?.name && <span>· {it.recipe_types.name}</span>}
                      {it.difficulties?.name && <span>· {it.difficulties.name}</span>}
                      <span>· {formatTime(totalTime(it))}</span>
                      {yieldText(it) && <span>· {yieldText(it)}</span>}
                      {pickerRatingText(it.rating_avg, it.rating_count) && (
                        <span>· {pickerRatingText(it.rating_avg, it.rating_count)}</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            </SearchResultsBusy>
          </div>
        ) : source ? (
          <div className="p-6 flex flex-col gap-6">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-headline-md text-headline-md text-primary">{source.title}</span>
              <button
                type="button"
                onClick={() => {
                  setSource(null);
                  setStage('search');
                }}
                className="font-label-md text-[12px] text-primary hover:underline flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[16px]">arrow_back</span>Changer de recette
              </button>
            </div>

            {/* Quantité à produire → coefficient */}
            <div className="flex flex-col gap-3">
              <span className={LBL}>Quantité à produire</span>
              {byQuantity ? (
                <div className="flex flex-wrap items-end gap-4">
                  <input type="number" min={0} step="any" value={wantQty} onChange={(e) => setWantQty(e.target.value)} className={INPUT} style={{ width: '8rem' }} />
                  <span className="font-body-md text-sm text-on-surface-variant pb-2">
                    {UNITS_LBL[source.yield_unit || ''] || source.yield_unit || ''}
                  </span>
                  <span className="font-body-md text-sm text-on-surface-variant pb-2">
                    (la recette en produit {source.yield_qty} {UNITS_LBL[source.yield_unit || ''] || source.yield_unit || ''})
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-end gap-4">
                  <div className="flex flex-col gap-1">
                    <span className={LBL}>Coefficient</span>
                    <input type="number" min={0} step="any" value={coefStr} onChange={(e) => setCoefStr(e.target.value)} className={INPUT} style={{ width: '7rem' }} />
                  </div>
                  <span className="font-body-md text-sm text-on-surface-variant pb-2">
                    {source.yield_desc ? `La recette produit : ${source.yield_desc}` : 'Cette recette n’annonce pas de rendement chiffré.'}
                  </span>
                </div>
              )}
              {unitMismatch && (
                <p className="font-body-md text-sm italic text-on-surface-variant">
                  L’unité de l’ingrédient ({row.unit}) diffère de celle du rendement de la recette ({source.yield_unit}) : la quantité
                  proposée n’est qu’un point de départ, ajustez-la.
                </p>
              )}
              {factor > 0 && <p className="font-body-md text-sm text-primary">Quantités de la recette multipliées par {fmtNum(factor)}.</p>}
            </div>

            {/* Positionnement de chaque étape */}
            <div className="flex flex-col gap-3">
              <span className={LBL}>Où insérer les étapes</span>
              <p className="font-body-md text-[12px] text-on-surface-variant">
                Par défaut, elles se posent juste avant {usedInSteps.length > 1 ? 'la première étape qui utilise l’ingrédient' : 'l’étape qui utilise l’ingrédient'}, au jour qu’impose la recette (une nuit de repos
                recule d’un jour).
              </p>
              <ul className="flex flex-col gap-3">
                {mat?.steps.map((st, i) => (
                  <li key={i} className="border border-outline-variant rounded-lg p-3 flex flex-col gap-3 bg-white">
                    <span className="font-body-md text-body-md text-on-surface">
                      <span className="text-green-700 font-semibold">{i + 1}. {st.title || `Étape ${i + 1}`}</span>
                      {(st.prep_time || st.wait_time || st.cook_time) && (
                        <span className="text-on-surface-variant text-[12px]">
                          {' '}
                          — {formatTime((st.prep_time || 0) + (st.wait_time || 0) + (st.cook_time || 0))}
                        </span>
                      )}
                    </span>
                    <div className="flex flex-wrap items-end gap-4">
                      <div className="flex flex-col gap-1">
                        <span className={LBL}>Position</span>
                        <select
                          value={placements[i]?.anchor ?? ''}
                          onChange={(e) => setPlacement(i, { anchor: e.target.value === '' ? null : Number(e.target.value) })}
                          className={INPUT}
                          style={{ minWidth: '16rem' }}
                        >
                          <option value="">Tout au début du déroulé</option>
                          {sortedBatchSteps.map((s, k) => (
                            <option key={s.id} value={s.order_index}>
                              Après {k + 1}. {s.title || `Étape ${k + 1}`}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className={LBL}>Jour</span>
                        <select
                          value={placements[i]?.day ?? 0}
                          onChange={(e) => setPlacement(i, { day: Number(e.target.value) })}
                          className={INPUT}
                        >
                          {dayOptions.map((o) => (
                            <option key={o} value={o}>
                              {dayText(o)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Résumé de ce qui sera ajouté */}
            {mat && (
              <p className="font-body-md text-sm text-on-surface bg-surface-container rounded-lg p-4">
                <span className="text-green-700 font-semibold">{mat.steps.length}</span> étape{mat.steps.length > 1 ? 's' : ''},{' '}
                <span className="text-green-700 font-semibold">{addedIngredients}</span> ingrédient{addedIngredients > 1 ? 's' : ''}
                {utensilsToAdd.length > 0 && (
                  <>
                    {' '}et <span className="text-green-700 font-semibold">{utensilsToAdd.length}</span> ustensile
                    {utensilsToAdd.length > 1 ? 's' : ''}
                  </>
                )}{' '}
                s’ajouteront à la fournée{addedTime > 0 ? `, soit ${formatTime(addedTime)} de plus` : ''}. « {row.name} »
                {usedInSteps.length > 1 ? ` (${usedInSteps.length} étapes)` : ''} sortira de la liste de courses et de la mise en place.
              </p>
            )}

            <div className="flex items-center gap-4 flex-wrap">
              <button
                type="button"
                onClick={insert}
                disabled={busy || factor <= 0}
                className="bg-primary text-on-primary px-8 py-3 rounded-full font-label-md text-label-md uppercase tracking-[0.15em] hover:shadow-xl active:scale-95 transition-all disabled:opacity-60"
              >
                Insérer les étapes
              </button>
              <button
                type="button"
                onClick={onClose}
                className="border border-outline px-6 py-3 rounded-full font-label-md text-label-md text-on-surface-variant hover:bg-surface-container transition-colors"
              >
                Annuler
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// Suppression de tout ce qui vient d'être inséré, dans l'ordre inverse des
// dépendances — on ne s'appuie pas sur un éventuel ON DELETE CASCADE, dont le
// réglage exact n'a pas à être supposé ici.
async function rollback(supabase: ReturnType<typeof createClient>, stepIds: number[], utensilIds: number[]) {
  try {
    if (stepIds.length) {
      await supabase.from('batch_ingredients').delete().in('batch_step_id', stepIds);
      await supabase.from('batch_substeps').delete().in('batch_step_id', stepIds);
      await supabase.from('batch_steps').delete().in('id', stepIds);
    }
    if (utensilIds.length) await supabase.from('batch_utensils').delete().in('id', utensilIds);
  } catch {
    // Le message d'erreur d'origine reste le plus utile : un échec du
    // nettoyage ne doit pas le masquer.
  }
}

// Même règle que partout ailleurs : le temps saisi prime, sinon la somme des
// étapes (cf. effectiveTimes) — la durée annoncée ici doit être celle de la
// carte et de la fiche, pas un troisième calcul.
function totalTime(it: PickerItem): number | null {
  return effectiveTimes({
    prep_time: it.prep_time,
    cook_time: it.cook_time,
    wait_time: it.wait_time,
    total_time: it.total_time,
    recipe_steps: it.recipe_steps,
  }).total;
}

function yieldText(it: PickerItem): string {
  if (it.measure_type === 'units' && it.yield_qty) {
    return `${it.yield_qty} ${UNITS_LBL[it.yield_unit || ''] || it.yield_unit || ''}`.trim();
  }
  return it.yield_desc || '';
}
