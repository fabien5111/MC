'use client';

// Galerie de réalisations d'un profil public (JEP-420) : ce que voit un
// visiteur — les photos de fournée que le membre a choisi de montrer et son
// portfolio, la plus récente d'abord. Un clic ouvre le diaporama de
// `StepPhotoGallery` ; le nom de la recette mène à sa fiche quand elle est
// publiée. Jamais de lien vers une fournée (elle est privée).
import Link from 'next/link';
import { StepPhotoGallery } from '@/components/recipe/StepPhotoGallery';
import { formatDate } from '@/lib/format';
import type { GaleriePhoto } from '@/lib/galerie-profil';

const GRILLE = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';

export function Legende({ photo }: { photo: GaleriePhoto }) {
  if (!photo.legende && !photo.recette && !photo.dateFournee) return null;
  return (
    <div className="flex min-w-0 flex-col">
      {photo.dateFournee && (
        <span className="truncate text-[11px] text-on-surface-variant">Fournée du {formatDate(photo.dateFournee)}</span>
      )}
      {photo.recette && (
        <Link
          href={`/recette/${photo.recette.id}`}
          className="truncate font-label-md text-[12px] text-primary underline-offset-2 hover:underline"
          title={photo.recette.titre}
        >
          {photo.recette.titre}
        </Link>
      )}
      {photo.legende && <span className="truncate text-[11px] text-on-surface-variant">{photo.legende}</span>}
    </div>
  );
}

export function GaleriePublique({ photos }: { photos: GaleriePhoto[] }) {
  if (photos.length === 0) return null;
  return <StepPhotoGallery photos={photos} grille={GRILLE} sousVignette={(i) => <Legende photo={photos[i]} />} />;
}

/** Bande d'aperçu posée avant les onglets : défile sur le côté, ouvre le diaporama. */
export function BandeRealisations({ photos }: { photos: GaleriePhoto[] }) {
  if (photos.length === 0) return null;
  return (
    <StepPhotoGallery
      photos={photos}
      grille="grid-flow-col auto-cols-[8.5rem] sm:auto-cols-[12.5rem] overflow-x-auto pb-2 snap-x"
      sousVignette={(i) => <Legende photo={photos[i]} />}
    />
  );
}
