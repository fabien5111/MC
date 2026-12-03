'use client';

// Filtres des recettes d'un profil public (JEP-420) — le principe de ceux du
// carnet, version publique : recherche, catégories, difficulté, note minimale,
// tri. Pas de statut ni de portée : un profil ne montre que du publié.
//
// L'URL est le seul état de l'écran (`lib/profil-params.ts`) : chaque réglage
// réécrit l'adresse et le Server Component re-rend, sans seconde liste côté
// client. Au-dessus de 1024 px une barre de réglages ; en dessous, la languette
// au bord gauche et le panneau latéral du carnet (`CarnetFiltersSheet`), avec un
// **brouillon local appliqué par « Afficher les résultats »**.
//
// La saisie du texte navigue « en silence » (debounce 400 ms, sans voile) : un
// voile qui clignote à chaque pause de frappe cache le champ qu'on remplit. Les
// autres réglages passent sous le fouet plein écran.
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BottomSheet } from '@/components/BottomSheet';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import {
  EMPTY_PROFIL_PARAMS,
  PROFIL_NOTES_MIN,
  PROFIL_TRIS,
  PROFIL_TRI_LABELS,
  filtresActifs,
  noteLabel,
  profilParamsToQuery,
  termeEffectif,
  type ProfilParams,
} from '@/lib/profil-params';

type Categorie = { name: string; slug: string };
type Difficulte = { id: number; name: string; level: number };

const CHAMP =
  'rounded-pill border border-outline-variant bg-white px-4 py-2 text-[13px] font-semibold text-on-surface-variant outline-none focus:ring-1 focus:ring-primary';
const PASTILLE = 'whitespace-nowrap rounded-pill px-4 py-1.5 font-label-md text-[12.5px] transition-all';
const LEGENDE = 'mb-2 font-label-md text-[10px] font-semibold uppercase tracking-[0.18em] text-outline';

export function PublicRecipeFilters({
  params,
  categories,
  difficulties,
  total,
}: {
  params: ProfilParams;
  categories: Categorie[];
  difficulties: Difficulte[];
  /** Nombre de recettes affichées avec les réglages appliqués. */
  total: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const silencieux = useRef(false);
  const [q, setQ] = useState(params.q);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ProfilParams>(params);
  const sheetId = useId();

  // Une navigation venue d'ailleurs (retour arrière, lien partagé) resynchronise
  // le champ ; l'écho de notre propre frappe, lui, n'écrase rien.
  const dernierPose = useRef(params.q);
  useEffect(() => {
    if (params.q !== dernierPose.current) {
      dernierPose.current = params.q;
      setQ(params.q);
    }
  }, [params.q]);

  useEffect(() => {
    if (open) setDraft(params);
  }, [open, params]);

  function aller(next: ProfilParams, silent = false) {
    silencieux.current = silent;
    startTransition(() => router.replace(`${pathname}${profilParamsToQuery(next)}`, { scroll: false }));
  }

  // Frappe : appliquée 400 ms après la dernière lettre.
  useEffect(() => {
    if (q.trim() === params.q.trim()) return;
    const t = setTimeout(() => {
      dernierPose.current = q.trim();
      aller({ ...params, q: q.trim() }, true);
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const actifs = filtresActifs(params);
  const nomCat = categories.find((c) => c.slug === params.cat)?.name;
  const nomDiff = difficulties.find((d) => d.id === params.diff)?.name;
  const resume = [
    termeEffectif(params.q) ? `« ${params.q.trim()} »` : null,
    nomCat ?? null,
    nomDiff ?? null,
    params.note != null ? noteLabel(params.note) : null,
    params.tri !== 'recent' ? PROFIL_TRI_LABELS[params.tri] : null,
  ].filter(Boolean);
  const libelleTotal = `${total} recette${total > 1 ? 's' : ''}`;

  function appliquer() {
    aller({ ...draft, q: draft.q.trim() });
    setOpen(false);
  }

  const pastilles = (courant: string, choisir: (slug: string) => void) => (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        aria-pressed={courant === ''}
        onClick={() => choisir('')}
        className={`${PASTILLE} ${courant === '' ? 'bg-primary text-on-primary' : 'border border-outline-variant text-on-surface-variant'}`}
      >
        Tout
      </button>
      {categories.map((c) => (
        <button
          key={c.slug}
          type="button"
          aria-pressed={courant === c.slug}
          onClick={() => choisir(c.slug)}
          className={`${PASTILLE} ${courant === c.slug ? 'bg-primary text-on-primary' : 'border border-outline-variant text-on-surface-variant'}`}
        >
          {c.name}
        </button>
      ))}
    </div>
  );

  return (
    <div className="no-print">
      <LoadingOverlay visible={pending && !silencieux.current} />

      {/* ── Bureau : barre de réglages ─────────────────────────────── */}
      <div className="hidden lg:flex lg:flex-col lg:gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px]">
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Chercher une recette…"
              aria-label="Chercher une recette"
              className="w-full rounded-pill border border-outline-variant bg-white py-2 pl-4 pr-10 text-[13px] outline-none focus:ring-1 focus:ring-primary"
            />
            <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[18px] text-outline" aria-hidden>
              search
            </span>
          </div>
          {difficulties.length > 0 && (
            <select
              aria-label="Difficulté"
              value={params.diff ?? ''}
              onChange={(e) => aller({ ...params, diff: e.target.value ? Number(e.target.value) : null })}
              className={CHAMP}
            >
              <option value="">Toutes difficultés</option>
              {difficulties.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Note de la recette"
            value={params.note ?? ''}
            onChange={(e) => aller({ ...params, note: e.target.value ? Number(e.target.value) : null })}
            className={CHAMP}
          >
            <option value="">Toutes les notes</option>
            {PROFIL_NOTES_MIN.map((n) => (
              <option key={n} value={n}>
                Note : {noteLabel(n)}
              </option>
            ))}
          </select>
          <select
            aria-label="Trier par"
            value={params.tri}
            onChange={(e) => aller({ ...params, tri: e.target.value as ProfilParams['tri'] })}
            className={CHAMP}
          >
            {PROFIL_TRIS.map((t) => (
              <option key={t} value={t}>
                Trier : {PROFIL_TRI_LABELS[t]}
              </option>
            ))}
          </select>
          {actifs > 0 && (
            <button
              type="button"
              onClick={() => {
                setQ('');
                aller({ ...EMPTY_PROFIL_PARAMS, onglet: params.onglet });
              }}
              className="text-[13px] font-semibold text-on-surface-variant underline"
            >
              Réinitialiser
            </button>
          )}
          <span className="ml-auto text-[13px] text-on-surface-variant" aria-live="polite">
            {libelleTotal}
          </span>
        </div>
        {categories.length > 0 && pastilles(params.cat, (slug) => aller({ ...params, cat: slug }))}
        {q.trim() !== '' && termeEffectif(q) === '' && (
          <p className="text-[12px] text-on-surface-variant">Tapez au moins 3 lettres pour lancer la recherche.</p>
        )}
      </div>

      {/* ── Mobile et tablette : rappel + languette + panneau gauche ── */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-controls={sheetId}
          className="flex w-full items-center gap-2 rounded-pill border border-outline-variant bg-white px-4 py-2.5 text-[13px] font-semibold text-on-surface-variant"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden>
            tune
          </span>
          <span className="min-w-0 flex-1 truncate text-left">{resume.length > 0 ? resume.join(' · ') : 'Aucun filtre'}</span>
          <span className="shrink-0 font-normal">{libelleTotal}</span>
        </button>

        <button
          type="button"
          className="recipe-toc-tab no-print"
          data-bp="lg"
          data-hidden={open}
          aria-label={actifs > 0 ? `Filtrer les recettes, ${actifs} actif${actifs > 1 ? 's' : ''}` : 'Filtrer les recettes'}
          title="Filtrer les recettes"
          aria-expanded={open}
          aria-controls={sheetId}
          onClick={() => setOpen(true)}
        >
          <span className="material-symbols-outlined" aria-hidden>
            tune
          </span>
          {actifs > 0 && <span aria-hidden className="dot" />}
        </button>

        <BottomSheet
          id={sheetId}
          open={open}
          onClose={() => setOpen(false)}
          breakpoint="lg"
          side="left"
          label="Filtres des recettes"
          title="Filtrer les recettes"
          sheetClassName="overflow-y-auto"
        >
          <div className="flex flex-col gap-5 px-5 pb-4 pt-2">
            <div className="relative">
              <input
                type="search"
                value={draft.q}
                onChange={(e) => setDraft({ ...draft, q: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') appliquer();
                }}
                placeholder="Chercher une recette…"
                aria-label="Chercher une recette"
                enterKeyHint="search"
                className="w-full rounded-pill border border-outline-variant bg-white py-3 pl-4 pr-11 text-[14px] outline-none focus:ring-1 focus:ring-primary"
              />
              <span className="material-symbols-outlined pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[20px] text-outline" aria-hidden>
                search
              </span>
            </div>
            <p className="-mt-3 text-[12px] text-on-surface-variant">3 lettres au minimum.</p>

            {categories.length > 0 && (
              <fieldset>
                <legend className={LEGENDE}>Catégories</legend>
                {pastilles(draft.cat, (slug) => setDraft({ ...draft, cat: slug }))}
              </fieldset>
            )}

            {difficulties.length > 0 && (
              <label className="flex flex-col">
                <span className={LEGENDE}>Difficulté</span>
                <select
                  value={draft.diff ?? ''}
                  onChange={(e) => setDraft({ ...draft, diff: e.target.value ? Number(e.target.value) : null })}
                  className={`${CHAMP} py-3 text-[14px]`}
                >
                  <option value="">Toutes</option>
                  {difficulties.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex flex-col">
              <span className={LEGENDE}>Note de la recette</span>
              <select
                value={draft.note ?? ''}
                onChange={(e) => setDraft({ ...draft, note: e.target.value ? Number(e.target.value) : null })}
                className={`${CHAMP} py-3 text-[14px]`}
              >
                <option value="">Toutes</option>
                {PROFIL_NOTES_MIN.map((n) => (
                  <option key={n} value={n}>
                    {noteLabel(n)}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col">
              <span className={LEGENDE}>Trier par</span>
              <select
                value={draft.tri}
                onChange={(e) => setDraft({ ...draft, tri: e.target.value as ProfilParams['tri'] })}
                className={`${CHAMP} py-3 text-[14px]`}
              >
                {PROFIL_TRIS.map((t) => (
                  <option key={t} value={t}>
                    {PROFIL_TRI_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-3 border-t border-outline-variant pt-4">
              <button
                type="button"
                onClick={() => setDraft({ ...EMPTY_PROFIL_PARAMS, onglet: params.onglet })}
                disabled={filtresActifs(draft) === 0}
                className="px-2 py-3 text-[13px] font-semibold text-on-surface-variant underline disabled:opacity-40"
              >
                Réinitialiser
              </button>
              <button
                type="button"
                onClick={appliquer}
                className="flex-1 rounded-pill bg-primary px-4 py-3 text-[14px] font-semibold text-on-primary active:scale-95"
              >
                Afficher les résultats
              </button>
            </div>
          </div>
        </BottomSheet>
      </div>
    </div>
  );
}
