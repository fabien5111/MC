'use client';

// Tuile d'ajout du portfolio (JEP-420) : le même emplacement vide que les
// photos de recette — dépôt, glisser-déposer, Ctrl+V, pastille « Coller » et
// nuage « Depuis… » (disque, Drive, Photos, Dropbox selon la formule), plus
// l'entrée « Mes réalisations » : celles qu'on y choisit deviennent visibles
// sur le profil (`publiee`), sans copie.
import { ImageSlot } from '@/components/ImageSlot';
import { SourceFourneesProvider } from '@/components/recipe/PhotosDeMesFournees';
import type { PhotoDeFournee } from '@/lib/batch-photos-client';

export function TuileAjoutPortfolio({
  places,
  onFichiers,
  onMontrer,
}: {
  /** Places libres dans le portfolio (les réalisations montrées n'en prennent aucune). */
  places: number;
  onFichiers: (fichiers: File[]) => void;
  onMontrer: (ids: number[]) => void;
}) {
  // Un seul fichier : l'emplacement le rend en data-URL déjà compressée.
  const ajouterUne = (dataUrl: string) => {
    void fetch(dataUrl)
      .then((r) => r.blob())
      .then((blob) => onFichiers([new File([blob], 'photo.jpg', { type: blob.type || 'image/jpeg' })]));
  };
  return (
    <SourceFourneesProvider
      valeur={{
        recipeId: null,
        stepId: null,
        titreEtape: '',
        // Réalisations déjà sur le profil : aucun plafond du portfolio ne s'y applique.
        places: 24,
        onChoisir: () => undefined,
        mode: 'realisations',
        onChoisirPhotos: (photos: PhotoDeFournee[]) => onMontrer(photos.map((p) => p.id)),
      }}
    >
      <div className="relative aspect-square overflow-hidden border border-dashed border-outline-variant">
        <ImageSlot
          src={null}
          onChange={ajouterUne}
          onFilesAdded={onFichiers}
          shape="rect"
          maxWidth={1600}
          placeholder={places > 0 ? 'Ajouter des photos' : 'Portfolio plein'}
          className="h-full w-full"
        />
      </div>
    </SourceFourneesProvider>
  );
}
