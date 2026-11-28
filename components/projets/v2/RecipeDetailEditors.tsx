'use client';

// Éditeurs des éléments de recette de la v2 du mode projet : photo d'en-tête,
// type et catégories, ustensiles, difficulté, temps, conseils et source.
//
// Ils écrivent les MÊMES colonnes et tables que l'éditeur de recette
// (`CreerForm`), section par section — jamais par son enregistrement global,
// qui supprime et réinsère toutes les étapes et effacerait les
// `component_id` du projet (cf. CLAUDE.md « Dissolution assumée »). Plus de
// bouton « Enregistrer » (JEP-403) : chaque éditeur se déclare au registre des
// sections (`sections.ts`), qui l'enregistre tout seul, en silence, quelques
// secondes après la dernière modification. La référence de « modifié » est une
// empreinte tenue localement (posée à l'ouverture, puis à chaque écriture
// réussie), jamais les props : le rendu serveur n'est resynchronisé qu'une fois
// la saisie terminée, et un champ qui se remettrait à zéro en cours de frappe
// serait pire que tout.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useDialog } from '@/components/Dialog';
import { revalidateReference } from '@/lib/revalidate-reference';
import { normLoose } from '@/lib/search-params';
import { capitalizeSentences, slugify } from '@/lib/text';
import type { useMutation } from '@/lib/use-mutation';
import { ImageSlot } from '@/components/ImageSlot';
import { MaryseIcon } from '@/components/MaryseIcon';
import { DureeInput } from '@/components/DureeInput';
import { formatTime } from '@/lib/format';

// Une durée en minutes, suivie de son équivalent en heures dès 1 h (JEP-403) :
// « 962 min (16h02) ».
const avecHeures = (n: number) => (n >= 60 ? `${n} min (${formatTime(n)})` : `${n} min`);
import { resizeDataUrlToThumb } from '@/lib/images';
import { televerserImage } from '@/lib/storage-client';
import { estDataUrlImage } from '@/lib/storage';
import type { RecipeFull } from '@/lib/recipes';
import { stepTimeSums } from '@/lib/recipe-view';
import { autoGrow, regrowAll } from '@/lib/auto-grow';
import { ZoneRedaction } from '@/components/redaction/RedactionIA';
import { ajouterTexte } from '@/lib/redaction-ia';
import { useRegisterSection, type OptionsSauvegarde, type SectionRegistry } from '@/components/projets/v2/sections';

type Mutate = ReturnType<typeof useMutation>['mutate'];
export type RefOption = { id: number; name: string };
export type DifficultyOption = { id: number; name: string; level: number };

const champ =
  'w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 font-body-md text-[15px] outline-none focus:border-primary';
const etiquette = 'mb-1 block font-label-md text-label-md text-outline';

// Écriture d'un ensemble de colonnes de la recette du projet.
function majRecette(recipeId: string, payload: Record<string, unknown>) {
  return createClient().from('recipes').update(payload as never).eq('id', recipeId);
}

// Ustensiles par ordre alphabétique (sans accents ni casse) ; les lignes encore
// vides restent en fin de liste, pour ne pas faire sauter une ligne en cours
// de saisie.
function trierUstensiles<T extends { name: string }>(liste: T[]): T[] {
  return [...liste].sort((a, b) => {
    const na = normLoose(a.name.trim());
    const nb = normLoose(b.name.trim());
    if (!na !== !nb) return na ? -1 : 1;
    return na.localeCompare(nb, 'fr');
  });
}

function minutes(v: string): number | null {
  const n = parseInt(v, 10);
  return isNaN(n) || n <= 0 ? null : n;
}

// ── Photo d'en-tête ─────────────────────────────────────────────────────
// Même dépôt que `CreerForm` : la photo, son original et deux vignettes
// (listes « En cuisine » ~96 px, cartes ~480 px), recalculées seulement pour
// un dépôt frais — jamais en rechargeant dans un canvas une image déjà sur le
// stockage (cf. CLAUDE.md, « Image illisible »).
export function HeroEditor({
  recipe,
  mutate,
  sections,
}: {
  recipe: RecipeFull;
  mutate: Mutate;
  busy?: boolean;
  sections?: SectionRegistry;
}) {
  const [hero, setHero] = useState<string | null>(recipe.hero_image_url ?? null);
  const [original, setOriginal] = useState<string | null>(recipe.hero_image_original_url ?? recipe.hero_image_url ?? null);
  const [ai, setAi] = useState(recipe.hero_image_ai_retouched);
  const signature = `${hero ?? ''}§${ai}`;
  const [base, setBase] = useState(() => `${recipe.hero_image_url ?? ''}§${recipe.hero_image_ai_retouched}`);
  const modifie = signature !== base;
  useRegisterSection(sections, 'photo', { label: 'Photo', dirty: modifie, signature, save: enregistrer });

  async function enregistrer(options?: OptionsSauvegarde) {
    const sigAppel = signature;
    const heroAppel = hero;
    let deposee: { url: string; originalUrl: string | null } | null = null;
    const ok = await mutate(
      async () => {
        try {
          if (!hero) {
            return await majRecette(recipe.id, {
              hero_image_url: null,
              hero_image_original_url: null,
              hero_thumb_url: null,
              hero_card_url: null,
              hero_image_ai_retouched: false,
            });
          }
          const frais = estDataUrlImage(hero);
          const [url, originalUrl, thumb, card] = await Promise.all([
            televerserImage('recette', hero),
            televerserImage('recette', original),
            frais ? televerserImage('recette', await resizeDataUrlToThumb(hero)) : Promise.resolve(undefined),
            frais
              ? televerserImage('recette', await resizeDataUrlToThumb(hero, 480, 'image/jpeg', 0.7))
              : Promise.resolve(undefined),
          ]);
          deposee = { url, originalUrl: originalUrl ?? null };
          return await majRecette(recipe.id, {
            hero_image_url: url,
            hero_image_original_url: originalUrl,
            ...(thumb !== undefined ? { hero_thumb_url: thumb } : {}),
            ...(card !== undefined ? { hero_card_url: card } : {}),
            hero_image_ai_retouched: ai,
          });
        } catch (e) {
          return { error: { message: (e as Error).message } };
        }
      },
      { errorLabel: 'Enregistrement de la photo', silent: options?.silencieux },
    );
    if (!ok) return false;
    // La photo déposée remplace la data-URL locale : un second enregistrement
    // (la case « retravaillée avec l'IA », par exemple) ne la redépose pas.
    const d = deposee as { url: string; originalUrl: string | null } | null;
    if (d && hero === heroAppel) {
      setHero(d.url);
      setOriginal(d.originalUrl ?? d.url);
      setBase(`${d.url}§${ai}`);
    } else {
      setBase(sigAppel);
    }
    return true;
  }

  return (
    <div className="space-y-3">
      <label className={etiquette}>PHOTO DU DESSERT</label>
      <div className="aspect-[16/9] w-full max-w-xl">
        <ImageSlot
          src={hero}
          originalSrc={original}
          aiRetouched={ai}
          onChange={(url) => {
            setHero(url);
            setAi(false);
          }}
          promptAiRetouched
          onAiRetouchedChange={setAi}
          onOriginalChange={setOriginal}
          onClear={() => {
            setHero(null);
            setOriginal(null);
            setAi(false);
          }}
          shape="rounded"
          maxWidth={1400}
          aspectRatio={16 / 9}
          placeholder="Déposez la photo du dessert fini"
          className="h-full w-full"
        />
      </div>
      {hero && (
        <label className="flex items-start gap-1.5 text-[11px] leading-tight text-on-surface-variant cursor-pointer">
          <input
            type="checkbox"
            checked={ai}
            onChange={(e) => setAi(e.target.checked)}
            className="w-3.5 h-3.5 mt-0.5 rounded border-outline accent-primary cursor-pointer shrink-0"
          />
          Indication photo retravaillée avec l&apos;IA
        </label>
      )}
    </div>
  );
}

// ── Catégories (tags) ───────────────────────────────────────────────────
// Même principe que l'éditeur de recette (`CreerForm`) : les tags choisis
// sont des pastilles pleines qu'un clic retire, « + Ajouter un tag » ouvre une
// liste avec recherche (sans accents ni casse) et cases à cocher, et un tag
// absent du référentiel se crée à la volée — par un admin seulement (`peutCreer`),
// comme dans l'éditeur : un membre choisit parmi les tags existants.
// Différence voulue : la liaison recette ↔ tags ne s'écrit qu'au bouton
// « Enregistrer », section par section ; le tag créé, lui, entre au
// référentiel tout de suite, comme dans l'éditeur.
//
// Pas de « type de recette » : `recipes.type_id` n'est saisi nulle part ailleurs
// sur le site (78 recettes sur 78 sans type au relevé du 06/10/2026).
export function TagsEditor({
  recipe,
  tags,
  mutate,
  sections,
  peutCreer = false,
}: {
  recipe: RecipeFull;
  tags: RefOption[];
  mutate: Mutate;
  busy?: boolean;
  sections?: SectionRegistry;
  peutCreer?: boolean;
}) {
  const router = useRouter();
  const dialog = useDialog();
  const initiaux = new Map(
    recipe.recipe_tags.flatMap((t) => (t.tags ? [[t.tags.id, t.tags.name] as [number, string]] : [])),
  );
  const [selected, setSelected] = useState<Map<number, string>>(new Map(initiaux));
  const [extraTags, setExtraTags] = useState<RefOption[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [newTagName, setNewTagName] = useState('');
  const [creating, setCreating] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Repli de la liste au clic en dehors, comme dans l'éditeur.
  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setPickerOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [pickerOpen]);

  // Dédoublonné par id : un tag créé puis relu depuis le serveur ne doit pas
  // produire deux entrées de même clé React.
  const allTags = useMemo(() => [...new Map([...tags, ...extraTags].map((t) => [t.id, t])).values()], [tags, extraTags]);
  const remaining = useMemo(() => allTags.filter((t) => !selected.has(t.id)), [allTags, selected]);
  const filtered = useMemo(() => {
    const q = normLoose(search.trim());
    return q ? remaining.filter((t) => normLoose(t.name).includes(q)) : remaining;
  }, [remaining, search]);

  const signature = [...selected.keys()].sort((a, b) => a - b).join(',');
  const [base, setBase] = useState(() => [...initiaux.keys()].sort((a, b) => a - b).join(','));
  useRegisterSection(sections, 'tags', { label: 'Catégories', dirty: signature !== base, signature, save: enregistrer });

  async function addTag(name: string) {
    const clean = capitalizeSentences(name.trim());
    if (!clean) return;
    const existing = allTags.find((t) => t.name.trim().toLowerCase() === clean.toLowerCase());
    if (existing) {
      setSelected((prev) => new Map(prev).set(existing.id, existing.name));
      setNewTagName('');
      setPickerOpen(false);
      return;
    }
    setCreating(true);
    const { data, error } = await createClient()
      .from('tags')
      .insert({ name: clean, slug: slugify(clean), status: 'published' })
      .select('id, name, slug')
      .single();
    setCreating(false);
    if (error || !data) return void dialog.alert('Erreur : ' + (error?.message ?? 'insertion impossible'));
    setExtraTags((p) => [...p, { id: data.id, name: data.name }]);
    setSelected((prev) => new Map(prev).set(data.id, data.name));
    setNewTagName('');
    setPickerOpen(false);
    // Référentiel mis en cache : invalidé avant la resynchronisation.
    void revalidateReference('tags');
    router.refresh();
  }

  async function enregistrer(options?: OptionsSauvegarde) {
    const sigAppel = signature;
    const ok = await mutate(
      async () => {
        const supabase = createClient();
        // Même geste que l'éditeur : liaisons supprimées puis réinsérées.
        const { error: delErr } = await supabase.from('recipe_tags').delete().eq('recipe_id', recipe.id);
        if (delErr) return { error: delErr };
        if (!selected.size) return { error: null };
        return supabase.from('recipe_tags').insert([...selected.keys()].map((tag_id) => ({ recipe_id: recipe.id, tag_id })));
      },
      { errorLabel: 'Enregistrement des catégories', silent: options?.silencieux },
    );
    if (ok) setBase(sigAppel);
    return ok;
  }

  return (
    <div className="space-y-4">
      <label className={etiquette}>CATÉGORIES ET TAGS</label>
      <div className="flex flex-wrap items-center gap-2">
        {[...selected].map(([id, name]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSelected((prev) => new Map([...prev].filter(([tid]) => tid !== id)))}
            title="Retirer ce tag"
            className="flex items-center gap-1.5 rounded-full bg-primary-container px-4 py-1.5 font-label-md text-label-md text-white transition-opacity hover:opacity-80"
          >
            {name}
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        ))}
        <div className="relative" ref={pickerRef}>
          <button
            type="button"
            onClick={() => {
              setPickerOpen((v) => !v);
              setSearch('');
            }}
            className="rounded-full border border-outline-variant px-4 py-1.5 font-label-md text-label-md text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
          >
            + Ajouter un tag
          </button>
          {pickerOpen && (
            <div className="absolute left-0 z-20 mt-2 flex max-h-64 w-max min-w-[220px] max-w-[min(32rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-outline-variant bg-white shadow-lg">
              <div className="shrink-0 px-2 pb-2 pt-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un tag…"
                  autoFocus
                  className="w-full rounded-lg border border-outline-variant px-3 py-1.5 text-sm outline-none focus:border-primary"
                />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto pb-2">
                {/* Cale invisible : la liste prend la largeur du plus long tag, filtré ou non. */}
                <div aria-hidden className="invisible h-0 overflow-hidden px-4 pl-10 pr-6">
                  {remaining.map((t) => (
                    <div key={t.id} className="whitespace-nowrap font-label-md text-label-md">{t.name}</div>
                  ))}
                </div>
                {filtered.length ? (
                  filtered.map((t) => (
                    <label
                      key={t.id}
                      className="flex w-full cursor-pointer items-center gap-2 whitespace-nowrap px-4 py-2 text-left font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container"
                    >
                      <input
                        type="checkbox"
                        checked={false}
                        onChange={(e) => {
                          if (!e.target.checked) return;
                          setSelected((prev) => new Map(prev).set(t.id, t.name));
                        }}
                        className="accent-primary"
                      />
                      {t.name}
                    </label>
                  ))
                ) : (
                  <p className="px-4 py-2 text-sm italic text-on-surface-variant">Aucun autre tag disponible</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      {peutCreer && (
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={newTagName}
          onChange={(e) => setNewTagName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void addTag(newTagName);
            }
          }}
          placeholder="Nouveau tag (hors référentiel)"
          className={`${champ} min-w-[200px] flex-1`}
        />
        <button
          type="button"
          disabled={!newTagName.trim() || creating}
          onClick={() => void addTag(newTagName)}
          title="Créer ce tag dans le référentiel et l'ajouter à la recette"
          className="rounded-full border border-primary px-4 py-1.5 font-label-md text-label-md text-primary transition-colors hover:bg-primary hover:text-on-primary disabled:pointer-events-none disabled:opacity-40"
        >
          Créer le tag
        </button>
      </div>
      )}
    </div>
  );
}

// ── Ustensiles, difficulté, temps ───────────────────────────────────────
export function OrganisationEditor({
  recipe,
  difficultyId,
  difficulties,
  utensilNames,
  mutate,
  sections,
  tempsEtapes = [],
  tempsVerrouilles = false,
}: {
  recipe: RecipeFull;
  difficultyId: number | null;
  difficulties: DifficultyOption[];
  utensilNames: string[];
  mutate: Mutate;
  busy?: boolean;
  sections?: SectionRegistry;
  // Temps de chaque étape, par préparation (JEP-427) : rappelés sous la somme
  // pour voir d'où vient un total à ajuster. Un clic mène à l'étape.
  tempsEtapes?: TempsPreparation[];
  // « Modifier cette préparation » ouverte : les temps d'étape s'y modifient,
  // le tableau se fige pour qu'aucun des deux n'écrase l'autre.
  tempsVerrouilles?: boolean;
}) {
  const init = {
    // Affichée triée dès l'ouverture : la référence de « modifié » l'est aussi
    // (sinon l'ordre d'enregistrement passerait pour une modification).
    ustensiles: trierUstensiles(
      [...recipe.recipe_utensils]
        .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
        .map((u) => ({ name: u.name, comment: u.comment ?? '' })),
    ),
    difficulte: difficultyId ? String(difficultyId) : '',
    prep: recipe.prep_time ? String(recipe.prep_time) : '',
    cook: recipe.cook_time ? String(recipe.cook_time) : '',
    wait: recipe.wait_time ? String(recipe.wait_time) : '',
    total: recipe.total_time ? String(recipe.total_time) : '',
  };
  const [ustensiles, setUstensiles] = useState(init.ustensiles);
  const [difficulte, setDifficulte] = useState(init.difficulte);
  const [prep, setPrep] = useState(init.prep);
  const [cook, setCook] = useState(init.cook);
  const [wait, setWait] = useState(init.wait);
  const [total, setTotal] = useState(init.total);
  // Somme des temps des étapes : ce qui sert tant qu'un champ est vide.
  const sommes = stepTimeSums(recipe.recipe_steps);
  const signature = JSON.stringify({ ustensiles, difficulte, prep, cook, wait, total });
  const [base, setBase] = useState(() => JSON.stringify(init));
  useRegisterSection(sections, 'organisation', {
    label: 'Ustensiles, difficulté et temps',
    dirty: signature !== base,
    signature,
    save: enregistrer,
  });

  // Niveau (1 à 5) de la difficulté choisie, 0 si aucune. Un niveau cliqué sans
  // difficulté de ce niveau au référentiel prend la plus proche, comme l'éditeur.
  const niveauActuel = difficulties.find((d) => String(d.id) === difficulte)?.level ?? 0;
  function choisirNiveau(niveau: number) {
    if (niveau === niveauActuel) {
      setDifficulte('');
      return;
    }
    const proche = difficulties.reduce<DifficultyOption | null>(
      (best, d) => (!best || Math.abs(d.level - niveau) < Math.abs(best.level - niveau) ? d : best),
      null,
    );
    setDifficulte(proche ? String(proche.id) : '');
  }

  async function enregistrer(options?: OptionsSauvegarde) {
    const sigAppel = signature;
    const ok = await mutate(
      async () => {
        const supabase = createClient();
        const { error } = await majRecette(recipe.id, {
          difficulty_id: difficulte ? Number(difficulte) : null,
          prep_time: minutes(prep),
          cook_time: minutes(cook),
          wait_time: minutes(wait),
          total_time: minutes(total),
        });
        if (error) return { error };
        const { error: delErr } = await supabase.from('recipe_utensils').delete().eq('recipe_id', recipe.id);
        if (delErr) return { error: delErr };
        // Rattachement au référentiel conservé pour les lignes inchangées
        // (`*` le lit, `RecipeFull` ne le type pas) : sans lui, les ustensiles
        // copiés d'une préparation perdraient leur `ref_id` au premier
        // enregistrement, et le dédoublonnage ne pourrait plus s'y appuyer.
        const refs = new Map(
          (recipe.recipe_utensils as unknown as { name: string; ref_id: number | null }[]).map((u) => [u.name, u.ref_id ?? null]),
        );
        const rows = trierUstensiles(ustensiles)
          .map((u, i) => ({
            recipe_id: recipe.id,
            name: u.name.trim(),
            comment: u.comment.trim() || null,
            order_index: i,
            ref_id: refs.get(u.name.trim()) ?? null,
          }))
          .filter((u) => u.name);
        if (!rows.length) return { error: null };
        return supabase.from('recipe_utensils').insert(rows);
      },
      { errorLabel: 'Enregistrement des ustensiles, de la difficulté et des temps', silent: options?.silencieux },
    );
    if (ok) setBase(sigAppel);
    return ok;
  }

  return (
    <div className="space-y-5">
      <div>
        <label className={etiquette}>USTENSILES</label>
        <ul className="space-y-2">
          {ustensiles.map((u, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <input
                value={u.name}
                onChange={(e) => setUstensiles((prev) => prev.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))}
                list="dl-ustensiles-v2"
                onBlur={() => setUstensiles((prev) => trierUstensiles(prev))}
                placeholder="Cercle à tarte"
                className={`${champ} min-w-0 flex-[2]`}
              />
              <input
                value={u.comment}
                onChange={(e) => setUstensiles((prev) => prev.map((x, k) => (k === i ? { ...x, comment: e.target.value } : x)))}
                placeholder="Commentaire (optionnel)"
                className={`${champ} min-w-0 flex-1`}
              />
              <button
                type="button"
                title="Retirer"
                onClick={() => setUstensiles((prev) => prev.filter((_, k) => k !== i))}
                className="p-1"
              >
                <span className="material-symbols-outlined text-[20px] text-error">delete</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setUstensiles((prev) => [...prev, { name: '', comment: '' }])}
          className="mt-2 text-[12.5px] font-semibold text-primary"
        >
          + Ustensile
        </button>
        <datalist id="dl-ustensiles-v2">
          {utensilNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </div>

      <div>
        <label className={etiquette}>DIFFICULTÉ</label>
        {/* Même rendu que l'éditeur de recette : cinq maryses, le nom du niveau
            dessous. Un second clic sur le niveau atteint efface la difficulté. */}
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((niveau) => (
            <button
              key={niveau}
              type="button"
              onClick={() => choisirNiveau(niveau)}
              className={`transition-transform hover:scale-110 ${niveau <= niveauActuel ? 'text-primary' : 'text-outline-variant'}`}
              aria-label={`Niveau ${niveau}`}
              title={`Niveau ${niveau}`}
            >
              <MaryseIcon size={28} />
            </button>
          ))}
        </div>
        <span className="mt-1 block font-label-md text-label-md text-on-surface">
          {difficulties.find((d) => String(d.id) === difficulte)?.name ?? 'À préciser'}
        </span>
      </div>

      <div>
        <label className={etiquette}>TEMPS (EN MINUTES — REPOS EN MINUTES OU EN HEURES)</label>
        {/* Somme des temps des étapes (lecture seule) : la valeur qui fait foi
            tant qu'un champ ci-dessous est vide, comme dans l'éditeur /creer. */}
        <div className="mb-3 rounded-lg bg-surface-container-low px-3 py-2">
          <span className="mb-1 block font-label-md text-[11.5px] uppercase tracking-widest text-outline">
            Somme des temps des étapes
          </span>
          <div className="grid grid-cols-2 gap-3 text-[14px] text-on-surface sm:grid-cols-4">
            <span>Préparation : {avecHeures(sommes.prep)}</span>
            <span>Cuisson : {avecHeures(sommes.cook)}</span>
            <span>Repos : {avecHeures(sommes.wait)}</span>
            <span>Total : {avecHeures(sommes.total)}</span>
          </div>
        </div>
        {tempsEtapes.some((p) => p.etapes.length > 0) && (
          <TempsDesEtapes
            // Remonté quand la base change (enregistrement, préparation réécrite) :
            // le brouillon repart des valeurs enregistrées.
            key={tempsEtapes.flatMap((p) => p.etapes.map((e) => `${e.id}:${e.prep}:${e.cook}:${e.wait}`)).join(',')}
            preparations={tempsEtapes}
            mutate={mutate}
            sections={sections}
            verrouille={tempsVerrouilles}
          />
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ['Préparation', prep, setPrep, sommes.prep],
              ['Cuisson', cook, setCook, sommes.cook],
              ['Repos', wait, setWait, sommes.wait],
              ['Total', total, setTotal, sommes.total],
            ] as const
          ).map(([libelle, valeur, maj, somme]) => {
            // Saisi et différent de la somme : corrigé à la main.
            const corrige = valeur.trim() !== '' && Number(valeur) !== somme;
            return (
              <div key={libelle}>
                <span className="mb-0.5 block text-[12px] text-on-surface-variant">{libelle}</span>
                {/* Le repos se saisit aussi en heures (JEP-20). */}
                {libelle === 'Repos' ? (
                  <DureeInput
                    value={valeur}
                    onChange={maj}
                    placeholderMinutes={somme || undefined}
                    inputClassName={`${champ} min-w-0 flex-1`}
                    ariaLabel="Temps de repos"
                    pleineLargeur
                  />
                ) : (
                  <input
                    value={valeur}
                    onChange={(e) => maj(e.target.value)}
                    inputMode="numeric"
                    placeholder={somme ? String(somme) : ''}
                    className={champ}
                  />
                )}
                {/* Équivalent en heures de la valeur saisie (JEP-403). */}
                {libelle !== 'Repos' && Number(valeur) >= 60 && (
                  <span className="mt-0.5 block text-[11.5px] text-on-surface-variant">soit {formatTime(Number(valeur))}</span>
                )}
                {corrige && (
                  <button
                    type="button"
                    onClick={() => maj('')}
                    className="mt-0.5 text-left text-[11.5px] text-primary underline underline-offset-2"
                  >
                    corrigé à la main · revenir à {avecHeures(somme)}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-1 text-[12px] text-on-surface-variant">
          Laissés vides, les temps suivent la somme des étapes ; saisis, votre valeur prime.
        </p>
      </div>

    </div>
  );
}

// ── Temps de chaque étape (JEP-427) ──────────────────────────────────────
export type TempsPreparation = {
  nom: string;
  etapes: { id: number | string; titre: string; prep: number; cook: number; wait: number; onAller?: () => void }[];
};

// Tableau des temps de chaque étape, MODIFIABLE (JEP-427) : une ligne par
// étape, groupées par préparation, sous-total par préparation, total recalculé
// à la frappe. Brouillon local déclaré au registre (section « Temps des
// étapes ») : enregistré automatiquement comme le reste de la page, en
// n'écrivant que les étapes modifiées (`recipe_steps.prep_time` / `cook_time`
// / `wait_time`). Le titre de l'étape y mène (défilement).
type TempsSaisis = { prep: string; cook: string; wait: string };
const enTexte = (n: number) => (n ? String(n) : '');
const enMinutes = (v: string): number | null => {
  const n = Math.round(Number(v.replace(',', '.')));
  return v.trim() && Number.isFinite(n) && n > 0 ? n : null;
};

function TempsDesEtapes({
  preparations,
  mutate,
  sections,
  verrouille,
}: {
  preparations: TempsPreparation[];
  mutate: Mutate;
  sections?: SectionRegistry;
  verrouille: boolean;
}) {
  const etapes = preparations.flatMap((p) => p.etapes);
  const initial = (): Record<string, TempsSaisis> =>
    Object.fromEntries(etapes.map((e) => [String(e.id), { prep: enTexte(e.prep), cook: enTexte(e.cook), wait: enTexte(e.wait) }]));
  const [saisie, setSaisie] = useState(initial);
  const [base, setBase] = useState(() => JSON.stringify(initial()));
  const signature = JSON.stringify(saisie);
  useRegisterSection(sections, 'temps_etapes', {
    label: 'Temps des étapes',
    dirty: signature !== base,
    signature,
    save: enregistrer,
  });

  async function enregistrer(options?: OptionsSauvegarde) {
    const sigAppel = signature;
    const avant = JSON.parse(base) as Record<string, TempsSaisis>;
    const modifiees = Object.entries(saisie).filter(([id, t]) => JSON.stringify(t) !== JSON.stringify(avant[id]));
    if (!modifiees.length) {
      setBase(sigAppel);
      return true;
    }
    const ok = await mutate(
      async () => {
        const supabase = createClient();
        for (const [id, t] of modifiees) {
          const { error } = await supabase
            .from('recipe_steps')
            .update({ prep_time: enMinutes(t.prep), cook_time: enMinutes(t.cook), wait_time: enMinutes(t.wait) } as never)
            .eq('id', Number(id));
          if (error) return { error };
        }
        return { error: null };
      },
      { errorLabel: 'Enregistrement des temps des étapes', silent: options?.silencieux },
    );
    if (ok) setBase(sigAppel);
    return ok;
  }

  const maj = (id: string, k: keyof TempsSaisis, v: string) =>
    setSaisie((prev) => ({ ...prev, [id]: { ...prev[id], [k]: v } }));
  const minutes = (id: string) => {
    const t = saisie[id];
    const [p, c, w] = [enMinutes(t?.prep ?? '') ?? 0, enMinutes(t?.cook ?? '') ?? 0, enMinutes(t?.wait ?? '') ?? 0];
    return { p, c, w };
  };
  const cellule = (n: number) => (n ? avecHeures(n) : '—');
  const entete = 'px-2 py-1 text-right font-label-md text-[11.5px] uppercase tracking-widest text-outline';
  const petitChamp =
    'w-20 rounded-lg border border-outline-variant bg-surface-container-lowest px-2 py-1 text-right font-body-md text-[14px] tabular-nums outline-none focus:border-primary disabled:opacity-60';
  return (
    <details className="mb-3 rounded-lg border border-outline-variant/60 px-3 py-2" open>
      <summary className="cursor-pointer font-label-md text-[11.5px] uppercase tracking-widest text-outline">
        Temps de chaque étape
      </summary>
      {verrouille && (
        <p className="mt-2 text-[12.5px] italic text-on-surface-variant">
          Fermez « Modifier cette préparation » pour modifier les temps ici.
        </p>
      )}
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[560px] text-[14px] text-on-surface">
          <thead>
            <tr>
              <th className={`${entete} text-left`}>Étape</th>
              <th className={entete}>Préparation (min)</th>
              <th className={entete}>Cuisson (min)</th>
              <th className={entete}>Repos</th>
              <th className={entete}>Total</th>
            </tr>
          </thead>
          {preparations
            .filter((p) => p.etapes.length > 0)
            .map((p) => {
              const totaux = p.etapes.map((e) => minutes(String(e.id)));
              const [sp, sc, sw] = [
                totaux.reduce((n, t) => n + t.p, 0),
                totaux.reduce((n, t) => n + t.c, 0),
                totaux.reduce((n, t) => n + t.w, 0),
              ];
              return (
                <tbody key={p.nom} className="border-t border-outline-variant/60">
                  {preparations.length > 1 && (
                    <tr>
                      <td colSpan={5} className="px-2 pt-2 font-semibold text-primary">{p.nom}</td>
                    </tr>
                  )}
                  {p.etapes.map((e) => {
                    const id = String(e.id);
                    const t = saisie[id] ?? { prep: '', cook: '', wait: '' };
                    const m = minutes(id);
                    return (
                      <tr key={e.id}>
                        <td className="px-2 py-1">
                          {e.onAller ? (
                            <button type="button" onClick={e.onAller} className="text-left underline-offset-2 hover:underline">
                              {e.titre}
                            </button>
                          ) : (
                            e.titre
                          )}
                        </td>
                        <td className="px-2 py-1 text-right">
                          <input
                            value={t.prep}
                            onChange={(ev) => maj(id, 'prep', ev.target.value)}
                            inputMode="numeric"
                            disabled={verrouille}
                            aria-label={`Temps de préparation de « ${e.titre} », en minutes`}
                            className={petitChamp}
                          />
                        </td>
                        <td className="px-2 py-1 text-right">
                          <input
                            value={t.cook}
                            onChange={(ev) => maj(id, 'cook', ev.target.value)}
                            inputMode="numeric"
                            disabled={verrouille}
                            aria-label={`Temps de cuisson de « ${e.titre} », en minutes`}
                            className={petitChamp}
                          />
                        </td>
                        <td className="px-2 py-1">
                          <div className={`ml-auto w-40 ${verrouille ? 'pointer-events-none opacity-60' : ''}`}>
                            {/* Le repos se saisit en minutes ou en heures (JEP-20). */}
                            <DureeInput
                              value={t.wait}
                              onChange={(v) => maj(id, 'wait', v)}
                              nuit={false}
                              ariaLabel={`Temps de repos de « ${e.titre} »`}
                              inputClassName={`${petitChamp} min-w-0 flex-1`}
                              pleineLargeur
                            />
                          </div>
                        </td>
                        <td className="px-2 py-1 text-right tabular-nums">{cellule(m.p + m.c + m.w)}</td>
                      </tr>
                    );
                  })}
                  {p.etapes.length > 1 && (
                    <tr className="text-on-surface-variant">
                      <td className="px-2 py-0.5 italic">Sous-total</td>
                      <td className="px-2 py-0.5 text-right tabular-nums">{cellule(sp)}</td>
                      <td className="px-2 py-0.5 text-right tabular-nums">{cellule(sc)}</td>
                      <td className="px-2 py-0.5 text-right tabular-nums">{cellule(sw)}</td>
                      <td className="px-2 py-0.5 text-right tabular-nums">{cellule(sp + sc + sw)}</td>
                    </tr>
                  )}
                </tbody>
              );
            })}
        </table>
      </div>
    </details>
  );
}

// ── Conseils et source ──────────────────────────────────────────────────
// Deux blocs de la page projet, aux titres de la fiche recette (JEP-429) :
// « Conseils et astuces de la recette » (conseils + provenance) et « Conseils
// de dégustation et de conservation ». Une instance par bloc (`partie`), chacune
// avec sa section au registre et n'écrivant QUE ses colonnes — sinon
// l'enregistrement de l'une réécrirait l'autre avec sa valeur d'ouverture.
export function ConseilsEditor({
  partie,
  recipe,
  mutate,
  sections,
  ajouts = null,
}: {
  partie: 'conseils' | 'degustation';
  recipe: RecipeFull;
  mutate: Mutate;
  busy?: boolean;
  sections?: SectionRegistry;
  // Propositions retenues dans « Compléter avec l'IA » (JEP-414) : ajoutées à
  // la saisie (chaque nouvel `id` une fois), puis enregistrées automatiquement.
  ajouts?: { id: number; tips?: string; serving?: string } | null;
}) {
  const init = {
    tips: recipe.tips ?? '',
    serving: recipe.serving_advice ?? '',
    source: recipe.source ?? '',
    sourceUrl: recipe.source_url ?? '',
    videoUrl: recipe.video_url ?? '',
  };
  const [v, setV] = useState(init);
  const conseils = partie === 'conseils';
  const signature = JSON.stringify(conseils ? [v.tips, v.source, v.sourceUrl, v.videoUrl] : [v.serving]);
  const [base, setBase] = useState(() =>
    JSON.stringify(conseils ? [init.tips, init.source, init.sourceUrl, init.videoUrl] : [init.serving]),
  );
  useRegisterSection(sections, partie, {
    label: conseils ? 'Conseils de la recette' : 'Dégustation et conservation',
    dirty: signature !== base,
    signature,
    save: enregistrer,
  });
  const maj = (k: keyof typeof init) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const dernierAjout = useRef(0);
  useEffect(() => {
    if (!ajouts || ajouts.id === dernierAjout.current) return;
    dernierAjout.current = ajouts.id;
    setV((p) => ({
      ...p,
      tips: conseils && ajouts.tips ? ajouterTexte(p.tips, ajouts.tips) : p.tips,
      serving: !conseils && ajouts.serving ? ajouterTexte(p.serving, ajouts.serving) : p.serving,
    }));
    regrowAll();
  }, [ajouts, conseils]);

  async function enregistrer(options?: OptionsSauvegarde) {
    const sigAppel = signature;
    const ok = await mutate(
      () =>
        majRecette(
          recipe.id,
          conseils
            ? {
                tips: v.tips.trim() || null,
                source: v.source.trim() || null,
                source_url: v.sourceUrl.trim() || null,
                video_url: v.videoUrl.trim() || null,
              }
            : { serving_advice: v.serving.trim() || null },
        ),
      { errorLabel: conseils ? 'Enregistrement des conseils' : 'Enregistrement des conseils de dégustation', silent: options?.silencieux },
    );
    if (ok) setBase(sigAppel);
    return ok;
  }

  if (!conseils) {
    return (
      <ZoneRedaction cible={{ champ: 'degustation' }} valeur={v.serving} onAppliquer={(t: string) => setV((p) => ({ ...p, serving: t }))}>
        {(boutonIA, panneauIA) => (
          <div>
            {boutonIA && <div className="mb-1 flex justify-end">{boutonIA}</div>}
            <textarea ref={autoGrow} value={v.serving} onChange={(e) => { maj('serving')(e); autoGrow(e.target); }} rows={2} aria-label="Conseils de dégustation et de conservation" className={`${champ} resize-none overflow-hidden`} placeholder="Température de dégustation, accompagnement, conservation…" />
            {panneauIA}
          </div>
        )}
      </ZoneRedaction>
    );
  }

  return (
    <div className="space-y-4">
      <ZoneRedaction cible={{ champ: 'conseils' }} valeur={v.tips} onAppliquer={(t: string) => setV((p) => ({ ...p, tips: t }))}>
        {(boutonIA, panneauIA) => (
          <div>
            {boutonIA && <div className="mb-1 flex justify-end">{boutonIA}</div>}
            <textarea ref={autoGrow} value={v.tips} onChange={(e) => { maj('tips')(e); autoGrow(e.target); }} rows={3} aria-label="Conseils et astuces de la recette" className={`${champ} resize-none overflow-hidden`} placeholder="Astuces de réalisation…" />
            {panneauIA}
          </div>
        )}
      </ZoneRedaction>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={etiquette}>SOURCE</label>
          <input value={v.source} onChange={maj('source')} className={champ} placeholder="Livre, chef…" />
        </div>
        <div>
          <label className={etiquette}>LIEN</label>
          <input value={v.sourceUrl} onChange={maj('sourceUrl')} inputMode="url" className={champ} placeholder="https://…" />
        </div>
        <div>
          <label className={etiquette}>VIDÉO</label>
          <input value={v.videoUrl} onChange={maj('videoUrl')} inputMode="url" className={champ} placeholder="https://youtube.com/…" />
        </div>
      </div>
    </div>
  );
}
