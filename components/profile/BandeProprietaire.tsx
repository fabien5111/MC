'use client';

// Bande « Dernières réalisations » vue par son propriétaire (JEP-420) : la même
// bande que celle des visiteurs, avec les gestes à portée de main — tuile
// d'ajout au bout, corbeille sur une photo du portfolio, « Ne plus montrer »
// sur une photo de fournée (elle reste privée dans sa fournée, jamais
// supprimée). Les gestes sont ceux de l'onglet « Réalisations »
// (`useGestionGalerie`), qui garde la gestion complète.
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { Legende, GRILLE_MOSAIQUE, cellulePremiere } from '@/components/profile/GaleriePublique';
import { TuileAjoutPortfolio } from '@/components/profile/TuileAjoutPortfolio';
import { useGestionGalerie } from '@/components/profile/useGestionGalerie';
import { StepPhotoGallery } from '@/components/recipe/StepPhotoGallery';
import { LEGENDE_MAX } from '@/lib/batch-photos';
import { BoutonsOrdrePhoto } from '@/components/BoutonsOrdrePhoto';
import { usePhotoDragReorder } from '@/lib/use-photo-drag-reorder';
import { BANDE_MAX, type GaleriePhoto } from '@/lib/galerie-profil';

export function BandeProprietaire({
  userId,
  portfolio: portfolioInitial,
  fournees: fourneesInitiales,
  portfolioDisponible,
  ordreDisponible,
}: {
  userId: string;
  portfolio: GaleriePhoto[];
  fournees: GaleriePhoto[];
  portfolioDisponible: boolean;
  ordreDisponible: boolean;
}) {
  const { visibles, busy, places, lectureSeule, ajouter, supprimer, legende, basculer, montrer, reordonner, decaler } =
    useGestionGalerie({ userId, portfolio: portfolioInitial, fournees: fourneesInitiales });

  // Ce que voit le public, dans l'ordre du profil : les 8 premières photos.
  const photos = visibles.slice(0, BANDE_MAX);
  // Glisser-déposer (souris) ; les flèches de chaque photo servent au doigt.
  const deplacable = ordreDisponible && !lectureSeule;
  const reorder = usePhotoDragReorder(
    (de, vers) => void reordonner(de, vers, 'centre'),
    (de, vers, zone) => void reordonner(de, vers, zone),
  );

  const tuileAjout =
    portfolioDisponible && !lectureSeule ? (
      <TuileAjoutPortfolio places={places} onFichiers={(f) => void ajouter(f)} onMontrer={(ids) => void montrer(ids)} />
    ) : null;

  if (photos.length === 0 && !tuileAjout) return null;

  return (
    <>
      <LoadingOverlay visible={busy} />
      <StepPhotoGallery
        photos={photos}
        telechargeable
        nomTelechargement="realisation"
        grille={GRILLE_MOSAIQUE}
        classeCellule={cellulePremiere}
        fin={tuileAjout}
        propsVignette={
          deplacable
            ? (k) => ({
                ...reorder.dragProps(photos[k].cle),
                ...reorder.dropProps(photos[k].cle),
                title: 'Glisser pour changer l’ordre',
                className: `cursor-grab active:cursor-grabbing ${reorder.overKey === photos[k].cle ? 'ring-2 ring-primary' : ''} ${reorder.classeDepot(photos[k].cle)}`,
              })
            : undefined
        }
        surVignette={deplacable ? (k) => <BoutonsOrdrePhoto index={k} total={visibles.length} onDeplacer={(d) => void decaler(photos[k].cle, d)} /> : undefined}
        sousVignette={(i) => {
          const p = photos[i];
          if (p.source === 'portfolio') {
            return (
              <div className="flex items-start gap-1">
                <input
                  type="text"
                  defaultValue={p.legende ?? ''}
                  maxLength={LEGENDE_MAX}
                  disabled={lectureSeule}
                  placeholder="Légende"
                  aria-label="Légende de la photo"
                  onBlur={(e) => void legende(p.id, e.target.value, p.legende)}
                  className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-[12px] text-on-surface-variant outline-none placeholder:text-outline focus:border-outline-variant focus:bg-white"
                />
                {!lectureSeule && (
                  <button
                    type="button"
                    onClick={() => void supprimer(p.id)}
                    title="Supprimer cette photo"
                    aria-label="Supprimer cette photo"
                    className="shrink-0 rounded p-1 text-error transition-colors hover:bg-error/10"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden>
                      delete
                    </span>
                  </button>
                )}
              </div>
            );
          }
          return (
            <div className="flex flex-col items-start gap-1">
              <Legende photo={p} />
              {!lectureSeule && (
                <button
                  type="button"
                  onClick={() => void basculer(p)}
                  title="Retirer cette photo de votre profil (elle reste dans la fournée)"
                  className="flex items-center gap-1 rounded-pill border border-outline-variant px-2 py-0.5 font-label-md text-[11px] text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden>
                    visibility_off
                  </span>
                  Ne plus montrer
                </button>
              )}
            </div>
          );
        }}
      />
    </>
  );
}
