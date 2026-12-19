// Une étape de recette, telle que la fiche la présente : titre numéroté,
// pastilles de temps, ingrédients de l'étape, photos, vidéo, sous-étapes (ou
// description) et conseils. Rendu pur, sans état — partagé par la fiche
// recette (`app/recette/[id]`) et le mode projet v2, pour que les deux ne
// divergent jamais. Pas de `'use client'` : un Server Component peut le
// rendre ; seul `qty` (rendu d'une quantité, qui dépend des conversions de
// l'appelant) est fourni par l'appelant.
import { TapTip } from '@/components/TapTip';
import { NomIngredient } from '@/components/IngredientNomsProvider';
import type { ReactNode } from 'react';
import { formatTime } from '@/lib/format';
import { dayLabel } from '@/lib/recipe-view';
import type { IngredientView, RecipeStepView } from '@/lib/recipes';
import { StepPhotoGallery } from '@/components/recipe/StepPhotoGallery';
import { StepVideoPlayer } from '@/components/recipe/StepVideoPlayer';

export function RecipeStep({
  step: s,
  index: i,
  anchorId,
  ingredients,
  qty,
  last,
  action,
  ajustement,
  note,
  piedIngredients,
  photosEdition,
  retoursEtape,
  retoursIngredient,
  retoursSousEtape,
  crayon,
  decalage = 'scroll-mt-28',
  telechargeable = false,
  nomTelechargement,
}: {
  step: RecipeStepView;
  index: number;
  // Ancre du sommaire (`sec-etape-N`, cf. `stepAnchorId` de RecipeToc, recalculée
  // par l'appelant : cette fonction vit dans un module « use client »).
  anchorId: string;
  ingredients: IngredientView[];
  qty: (it: IngredientView) => ReactNode;
  last: boolean;
  // Action facultative à droite du titre (picto « modifier » du mode projet) ;
  // absente, l'étape se rend comme sur la fiche recette.
  action?: ReactNode;
  // Réglage facultatif posé en tête du bloc « Ingrédients de l'étape », au-dessus
  // des quantités qu'il gouverne (mode projet : « Ajustement des quantités de
  // cette étape », JEP-432 — il était sous le titre, parmi les gestes). Absent,
  // l'étape se rend comme sur la fiche.
  ajustement?: ReactNode;
  // Note facultative sous le titre (mode projet : « points à vérifier »,
  // JEP-403). Absente, l'étape se rend comme sur la fiche.
  note?: ReactNode;
  // Contenu facultatif sous la liste des ingrédients de l'étape (mode projet :
  // case et ligne « Total de l'étape », JEP-403).
  piedIngredients?: ReactNode;
  // Photos éditables à la place de la galerie (mode projet, JEP-403).
  photosEdition?: ReactNode;
  // Retours de mes fournées (JEP-381) : posés sous la ligne qu'ils concernent.
  // Absents, l'étape se rend comme sur la fiche recette.
  retoursEtape?: ReactNode;
  retoursIngredient?: (it: IngredientView) => ReactNode;
  retoursSousEtape?: (texte: string) => ReactNode;
  // Crayon « modifier » posé sur la ligne qu'on est en train de lire (mode
  // projet, JEP-403) : sous-étape ou description, conseils, ingrédients. Absent,
  // l'étape se rend comme sur la fiche recette.
  crayon?: (zone: 'sous-etape' | 'conseil' | 'ingredients', index?: number) => ReactNode;
  // Décalage de défilement de l'ancre (le mode projet porte un bandeau collant
  // sous l'en-tête du site).
  decalage?: string;
  // Bouton « Télécharger » dans le diaporama des photos : auteur de la recette
  // seulement (« mes photos seulement »). `nomTelechargement` : base du nom de fichier.
  telechargeable?: boolean;
  nomTelechargement?: string | null;
}) {
  const ings = [...ingredients].sort((a, b) => (a.order_index || 0) - (b.order_index || 0));
  const photos = [...(s.step_photos || [])].sort((a, b) => (a.order_index || 0) - (b.order_index || 0));
  const stepTotal = (s.prep_time || 0) + (s.wait_time || 0) + (s.cook_time || 0);
  const badges: string[] = [
    dayLabel(Math.max(0, s.day_offset || 0)),
    s.prep_time ? `PRÉP ${formatTime(s.prep_time).toUpperCase()}` : '',
    s.wait_time ? `ATTENTE ${formatTime(s.wait_time).toUpperCase()}` : '',
    s.cook_time
      ? `CUISSON ${formatTime(s.cook_time).toUpperCase()}${s.cook_temp ? ' · ' + s.cook_temp + ' °C' : ''}`
      : s.cook_temp
        ? `CUISSON ${s.cook_temp} °C`
        : '',
  ].filter(Boolean);
  return (
    <div
      id={anchorId}
      className={`${decalage} flex flex-col gap-6${last ? '' : ' pb-14 border-b-2 border-outline-variant'}`}
    >
      <div className="flex items-center justify-between border-b border-outline pb-4 flex-wrap gap-3">
        {/* Crayon en début de ligne (JEP-403) : à gauche du titre qu'il modifie. */}
        <div className="flex min-w-0 items-center gap-1">
          {action}
          <h4 className="font-headline-md text-headline-md text-primary">
            {i + 1}. {s.title || 'Étape ' + (i + 1)}
          </h4>
        </div>
        <div className="print-fs-9 flex gap-4 text-on-surface-variant font-label-md text-[12px] flex-wrap">
          {/* JEP-19 : picto seul, l'explication est dans l'infobulle (même
              repère que la carte recette). */}
          {s.can_prepare_ahead && (
            <span className="bg-surface-variant px-2 py-1 flex items-center">
              <TapTip message="Cette étape peut être préparée à l'avance">
                <span className="material-symbols-outlined text-[16px] leading-none text-primary">event_upcoming</span>
              </TapTip>
            </span>
          )}
          {badges.map((b, k) => (
            <span key={k} className="bg-surface-variant px-3 py-1">
              {b}
            </span>
          ))}
          {stepTotal > 0 && (
            <span className="bg-primary text-white px-3 py-1">TOTAL {formatTime(stepTotal).toUpperCase()}</span>
          )}
        </div>
      </div>
      {/* JEP-19 : précisions de l'auteur, seulement si l'étape peut se faire à
          l'avance (une note laissée sur une étape décochée reste masquée). */}
      {note}
      {retoursEtape}
      {s.can_prepare_ahead && s.advance_note && (
        <p className="font-body-md text-body-md text-on-surface-variant -mt-2 flex items-start gap-2">
          <span className="material-symbols-outlined text-[18px] leading-none text-primary mt-1 shrink-0" aria-hidden="true">
            event_upcoming
          </span>
          <span>
            <span className="font-label-md text-label-md text-primary">À l&apos;avance : </span>
            {s.advance_note}
          </span>
        </p>
      )}
      {ings.length > 0 && (
        <details className="group border border-outline-variant mb-2" open>
          <summary className={`flex items-center gap-2 py-4 ${crayon ? 'pl-1' : 'pl-4'} pr-4 cursor-pointer bg-surface-container-low list-none`}>
            {crayon?.('ingredients')}
            <span className="min-w-0 flex-1 font-label-md text-label-md text-primary">Ingrédients de l&apos;étape</span>
            <span className="material-symbols-outlined group-open:rotate-180 transition-transform">expand_more</span>
          </summary>
          <div className="p-4 bg-white">
            {ajustement && <div className="mb-3">{ajustement}</div>}
            <ul className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 sm:gap-x-10 print:gap-x-10">
              {ings.map((it) => (
                <li key={it.id} className="py-2 border-b border-outline-variant/30" style={{ display: 'grid', gridTemplateColumns: 'subgrid', gridColumn: '1/-1' }}>
                  <span className="font-label-md text-label-md text-primary">
                    <span className="hidden print:inline-block align-text-bottom w-4 h-4 border-2 border-on-surface mr-2" />
                    {qty(it)}
                  </span>
                  <span className="font-body-md text-body-md break-words">
                    <NomIngredient nom={it.name} quantite={it.quantity} unite={it.unit} refId={it.ref_id} />
                    {it.comment && <span className="print-fs-9 text-on-surface-variant text-sm italic"> — {it.comment}</span>}
                  </span>
                  {retoursIngredient?.(it) && (
                    <div style={{ gridColumn: '1/-1' }} className="empty:hidden">
                      {retoursIngredient(it)}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {piedIngredients}
          </div>
        </details>
      )}
      {photosEdition ?? <StepPhotoGallery photos={photos} telechargeable={telechargeable} nomTelechargement={nomTelechargement} />}
      {s.video_url && <StepVideoPlayer url={s.video_url} />}
      {Array.isArray(s.sous_etapes) && s.sous_etapes.length > 0 ? (
        <ul className="flex flex-col gap-3 font-body-lg text-body-md leading-relaxed text-on-surface">
          {s.sous_etapes.map((t, k) => (
            <li key={k} className="flex flex-col">
              <div className="flex items-start gap-3">
                {crayon?.('sous-etape', k)}
                <span className="text-primary shrink-0">–</span>
                <span className="min-w-0 flex-1">{t}</span>
              </div>
              {retoursSousEtape?.(t)}
            </li>
          ))}
        </ul>
      ) : s.description ? (
        <div className="flex items-start gap-3">
          {crayon?.('sous-etape')}
          <div className="min-w-0 flex-1 font-body-lg text-body-md leading-relaxed text-on-surface whitespace-pre-line">{s.description}</div>
        </div>
      ) : null}
      {s.tips && (
        <details className="group border border-outline-variant" open>
          <summary className={`flex items-center gap-2 py-4 ${crayon ? 'pl-1' : 'pl-4'} pr-4 cursor-pointer bg-surface-container-low list-none`}>
            {crayon?.('conseil')}
            <span className="min-w-0 flex-1 font-label-md text-label-md text-primary">Conseils &amp; Astuces de l&apos;étape</span>
            <span className="material-symbols-outlined group-open:rotate-180 transition-transform">expand_more</span>
          </summary>
          <div className="p-4 bg-white font-body-md text-body-md italic whitespace-pre-line">{s.tips}</div>
        </details>
      )}
    </div>
  );
}
