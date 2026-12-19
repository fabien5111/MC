'use client';

// Grille des photos d'une étape, cliquable : ouvre un diaporama plein écran
// (flèches, clavier ← → Échap) pour parcourir les autres photos de la même
// étape sans revenir à la grille. Le wrapper de chaque vignette reste un
// `<div>` (pas un `<button>`) : la mise en page d'impression
// (`.print-step-photos > div`, app/globals.css) cible ce tag directement.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AiPhotoBadge } from '@/components/AiPhotoBadge';
import { useDialog } from '@/components/Dialog';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { estAdresseDistante } from '@/lib/telechargement';
import { telechargerPhoto } from '@/lib/telechargement-client';

// `thumb_url` (vignette de la grille) et `legende` (sous la photo du
// diaporama) : photos de réalisation d'une fournée (JEP-382), facultatifs.
type StepPhoto = { url: string; ai_retouched?: boolean; thumb_url?: string | null; legende?: string | null };

const overlayIconBtn =
  'w-11 h-11 rounded-full bg-surface-container/90 text-on-surface flex items-center justify-center hover:bg-surface-container-high transition-colors';

export function StepPhotoGallery({
  photos,
  // Grille sur 2 colonnes fixes, sans passer à 4 en desktop : pour un usage
  // dans un conteneur volontairement étroit (galerie d'un avis, 2 photos
  // max), où `md:grid-cols-4` réduirait les vignettes à une poignée de
  // pixels plutôt que d'élargir la grille (le conteneur, lui, ne s'élargit
  // pas avec le viewport).
  compact = false,
  // Contenu posé sous chaque vignette (légende modifiable, corbeille…) —
  // photos de réalisation d'une fournée. Hors du bouton qui ouvre le diaporama.
  sousVignette,
  // Classes de colonnes de la grille, à la place des deux réglages par défaut
  // (galeries « Mes réalisations » : 3 à 6 colonnes).
  grille,
  // Cellule posée après la dernière vignette (tuile « ajouter une photo »).
  fin,
  // Attributs ajoutés à chaque vignette (glisser-déposer pour réordonner) et
  // contenu posé dessus (flèches du doigt) — galerie du profil.
  propsVignette,
  surVignette,
  // Classes ajoutées à la cellule de la grille (mosaïque : première photo en grand).
  classeCellule,
  // Bouton « Télécharger » dans le diaporama : à n'activer que pour les photos
  // du membre connecté (« mes photos seulement », 19/12/2026) — la route le
  // revérifie de toute façon. `nomTelechargement` : base du nom de fichier
  // (titre de la recette), la légende de la photo prime.
  telechargeable = false,
  nomTelechargement,
}: {
  photos: StepPhoto[];
  compact?: boolean;
  sousVignette?: (index: number) => ReactNode;
  grille?: string;
  fin?: ReactNode;
  propsVignette?: (index: number) => React.HTMLAttributes<HTMLDivElement>;
  surVignette?: (index: number) => ReactNode;
  classeCellule?: (index: number) => string;
  telechargeable?: boolean;
  nomTelechargement?: string | null;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [telechargement, setTelechargement] = useState(false);
  const dialog = useDialog();

  const telecharger = useCallback(
    async (photo: StepPhoto, rang: number) => {
      setTelechargement(true);
      const base = photo.legende?.trim() || [nomTelechargement, photos.length > 1 ? String(rang + 1) : ''].filter(Boolean).join(' ');
      const erreur = await telechargerPhoto(photo.url, base);
      setTelechargement(false);
      if (erreur) void dialog.alert(erreur);
    },
    [dialog, nomTelechargement, photos.length],
  );
  // Glissement du doigt sur la photo : précédente / suivante (téléphone).
  const debutGlisse = useRef<number | null>(null);

  const close = useCallback(() => setOpenIndex(null), []);
  const prev = useCallback(
    () => setOpenIndex((i) => (i === null ? null : (i - 1 + photos.length) % photos.length)),
    [photos.length],
  );
  const next = useCallback(
    () => setOpenIndex((i) => (i === null ? null : (i + 1) % photos.length)),
    [photos.length],
  );

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openIndex, close, prev, next]);

  if (photos.length === 0) return null;

  return (
    <>
      <div className={`print-step-photos grid ${grille ?? `grid-cols-2 ${compact ? '' : 'md:grid-cols-4'}`} gap-4`}>
        {photos.map((p, k) => {
          const extra = propsVignette?.(k);
          const vignette = (
            <div
              key={k}
              {...extra}
              role="button"
              tabIndex={0}
              onClick={() => setOpenIndex(k)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOpenIndex(k);
                }
              }}
              className={`relative aspect-square bg-surface-container-high border border-outline-variant overflow-hidden cursor-zoom-in ${extra?.className ?? ''}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- data-URL / cross-origin */}
              <img src={p.thumb_url || p.url} alt={p.legende ?? ''} className="w-full h-full object-cover" />
              {p.ai_retouched && <AiPhotoBadge compact />}
              {surVignette?.(k)}
            </div>
          );
          // Enveloppe seulement s'il y a un contenu sous la vignette : la règle
          // d'impression vise la vignette, enfant direct de la grille.
          if (!sousVignette) return vignette;
          return (
            <div key={k} className={`flex flex-col gap-1.5 min-w-0 ${classeCellule?.(k) ?? ''}`}>
              {vignette}
              {sousVignette(k)}
            </div>
          );
        })}
        {fin}
      </div>

      {openIndex !== null && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-background/90 backdrop-blur-[2px] p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          onClick={close}
          onTouchStart={(e) => {
            debutGlisse.current = e.touches.length === 1 ? e.touches[0].clientX : null;
          }}
          onTouchEnd={(e) => {
            const debut = debutGlisse.current;
            debutGlisse.current = null;
            if (debut == null || photos.length < 2) return;
            const dx = e.changedTouches[0].clientX - debut;
            if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
          }}
        >
          <button type="button" onClick={close} title="Fermer" className={`absolute top-4 right-4 z-10 ${overlayIconBtn}`}>
            <span className="material-symbols-outlined">close</span>
          </button>

          {telechargeable && estAdresseDistante(photos[openIndex].url) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void telecharger(photos[openIndex], openIndex);
              }}
              disabled={telechargement}
              title="Télécharger la photo"
              aria-label="Télécharger la photo"
              className={`absolute top-4 right-[4.25rem] z-10 ${overlayIconBtn}`}
            >
              <span className="material-symbols-outlined">download</span>
            </button>
          )}

          {photos.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                prev();
              }}
              title="Photo précédente"
              className={`absolute left-2 md:left-6 top-1/2 -translate-y-1/2 z-10 ${overlayIconBtn}`}
            >
              <span className="material-symbols-outlined">chevron_left</span>
            </button>
          )}

          <div className="relative" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element -- data-URL / cross-origin */}
            <img src={photos[openIndex].url} alt="" className="max-w-full max-h-[85vh] object-contain" />
            {photos[openIndex].ai_retouched && <AiPhotoBadge />}
            {photos[openIndex].legende && (
              <p className="mt-2 max-w-xl text-center font-body-md text-sm text-on-surface bg-surface-container/90 px-3 py-1.5 rounded">
                {photos[openIndex].legende}
              </p>
            )}
          </div>

          {photos.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                next();
              }}
              title="Photo suivante"
              className={`absolute right-2 md:right-6 top-1/2 -translate-y-1/2 z-10 ${overlayIconBtn}`}
            >
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
          )}

          {photos.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 font-label-md text-label-md text-on-surface bg-surface-container/90 px-3 py-1 rounded-full">
              {openIndex + 1} / {photos.length}
            </div>
          )}
        </div>
      )}
      {/* Hors du diaporama : un clic sur le voile ne doit pas le fermer. */}
      <LoadingOverlay visible={telechargement} label="Téléchargement de la photo" couche="z-[115]" />
    </>
  );
}
