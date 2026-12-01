'use client';

// Gestion de la galerie de réalisations par son propriétaire (JEP-420), sur
// son profil, onglet « Réalisations ». Deux sources :
//   - le portfolio : photos sans fournée, déposées ici (24 au plus) ;
//   - les photos de ses fournées : privées par défaut, le membre choisit une
//     à une celles qu'il montre (`batch_photos.publiee`).
// Tout est tenu en état local (écriture sous la session, RLS propriétaire) :
// aucune resynchronisation serveur bloquante, le profil public se met à jour
// au prochain rendu.
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDialog } from '@/components/Dialog';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { useReadOnly, useWriteGuard } from '@/components/ImpersonationProvider';
import { StepPhotoGallery } from '@/components/recipe/StepPhotoGallery';
import { formatDate } from '@/lib/format';
import { LEGENDE_MAX } from '@/lib/batch-photos';
import {
  PORTFOLIO_MAX,
  compterPubliees,
  messagePortfolioPlein,
  ordreSuivantPortfolio,
  placesPortfolio,
  type GaleriePhoto,
} from '@/lib/galerie-profil';
import {
  ajouterPhotoPortfolio,
  modifierLegendePortfolio,
  publierPhotoFournee,
  supprimerPhotoPortfolio,
} from '@/lib/galerie-profil-client';

const GRILLE = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';

export function GalerieProprietaire({
  userId,
  portfolio: portfolioInitial,
  fournees: fourneesInitiales,
  publicationDisponible,
  portfolioDisponible,
}: {
  userId: string;
  portfolio: GaleriePhoto[];
  fournees: GaleriePhoto[];
  publicationDisponible: boolean;
  portfolioDisponible: boolean;
}) {
  const router = useRouter();
  const dialog = useDialog();
  const writeGuard = useWriteGuard();
  const lectureSeule = useReadOnly();
  const [portfolio, setPortfolio] = useState(portfolioInitial);
  const [fournees, setFournees] = useState(fourneesInitiales);
  const [busy, setBusy] = useState(false);
  const entree = useRef<HTMLInputElement>(null);

  const places = placesPortfolio(portfolio.length);

  async function ajouter(fichiers: FileList | null) {
    if (!fichiers || fichiers.length === 0 || !writeGuard('Portfolio')) return;
    const choisis = Array.from(fichiers);
    const retenus = choisis.slice(0, places);
    if (retenus.length < choisis.length) {
      await dialog.alert(`${places} place${places > 1 ? 's' : ''} restante${places > 1 ? 's' : ''} : seules les ${retenus.length} première${retenus.length > 1 ? 's' : ''} photo${retenus.length > 1 ? 's' : ''} sont ajoutées.`);
    }
    setBusy(true);
    const ajoutees: GaleriePhoto[] = [];
    let ordre = ordreSuivantPortfolio(portfolio.map((p) => ({ order_index: p.ordre })));
    try {
      for (const file of retenus) {
        // Une par une : le dépôt est lourd, et un échec ne doit pas perdre les précédentes.
        ajoutees.push(await ajouterPhotoPortfolio({ file, userId, ordre: ordre++ }));
      }
    } catch (e) {
      await dialog.alert(e instanceof Error ? e.message : 'La photo n’a pas pu être ajoutée.');
    } finally {
      if (ajoutees.length) setPortfolio((prev) => [...prev, ...ajoutees]);
      setBusy(false);
      if (entree.current) entree.current.value = '';
      if (ajoutees.length) router.refresh();
    }
  }

  async function supprimer(id: number) {
    if (!writeGuard('Portfolio')) return;
    if (!(await dialog.confirm('Supprimer cette photo de votre portfolio ?', { okLabel: 'Supprimer', focus: 'annuler' }))) return;
    const erreur = await supprimerPhotoPortfolio(id);
    if (erreur) {
      await dialog.alert('La photo n’a pas pu être supprimée. Réessayez.');
      return;
    }
    setPortfolio((prev) => prev.filter((p) => p.id !== id));
    router.refresh();
  }

  async function legende(id: number, texte: string, ancienne: string | null) {
    if (texte.trim() === (ancienne ?? '') || !writeGuard('Portfolio')) return;
    const erreur = await modifierLegendePortfolio(id, texte);
    if (erreur) {
      await dialog.alert('La légende n’a pas pu être enregistrée.');
      return;
    }
    setPortfolio((prev) => prev.map((p) => (p.id === id ? { ...p, legende: texte.trim() || null } : p)));
  }

  async function basculer(photo: GaleriePhoto) {
    if (!writeGuard('Photo de fournée')) return;
    const voulue = !photo.publiee;
    // Optimiste, avec retour arrière en cas d'échec.
    setFournees((prev) => prev.map((p) => (p.id === photo.id ? { ...p, publiee: voulue } : p)));
    const erreur = await publierPhotoFournee(photo.id, voulue);
    if (erreur) {
      setFournees((prev) => prev.map((p) => (p.id === photo.id ? { ...p, publiee: !voulue } : p)));
      await dialog.alert('Le choix n’a pas pu être enregistré. Réessayez.');
      return;
    }
    router.refresh();
  }

  const tuileAjout =
    !lectureSeule && places > 0 ? (
      <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-outline-variant text-on-surface-variant transition-colors hover:border-primary hover:text-primary focus-within:ring-2 focus-within:ring-primary">
        <span className="material-symbols-outlined text-[32px]" aria-hidden>
          add_photo_alternate
        </span>
        <span className="px-2 text-center font-label-md text-[12px]">Ajouter des photos</span>
        <input
          ref={entree}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          onChange={(e) => void ajouter(e.target.files)}
        />
      </label>
    ) : null;

  return (
    <div className="flex flex-col gap-10">
      <LoadingOverlay visible={busy} />

      <p className="flex items-start gap-1.5 text-[13px] text-on-surface-variant">
        <span className="material-symbols-outlined shrink-0 text-[18px]" aria-hidden>
          visibility
        </span>
        Les visiteurs de votre profil voient votre portfolio et les photos de fournée que vous choisissez de montrer ci-dessous.
      </p>

      {portfolioDisponible && (
        <section aria-labelledby="titre-portfolio">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="titre-portfolio" className="text-titre-sous font-headline-md text-primary">
              Mon portfolio
            </h2>
            <span className="text-[13px] text-on-surface-variant">
              {portfolio.length} / {PORTFOLIO_MAX}
            </span>
          </div>
          <p className="mb-4 text-[13px] text-on-surface-variant">
            Des photos de vos réalisations qui ne viennent pas d’une fournée. Cliquez sur une photo pour l’agrandir.
          </p>
          {portfolio.length === 0 && !tuileAjout ? (
            <p className="text-[13px] italic text-on-surface-variant">Aucune photo pour le moment.</p>
          ) : (
            <StepPhotoGallery
              photos={portfolio}
              grille={GRILLE}
              fin={tuileAjout}
              sousVignette={(i) => {
                const p = portfolio[i];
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
              }}
            />
          )}
          {places === 0 && <p className="mt-3 text-[13px] text-on-surface-variant">{messagePortfolioPlein()}</p>}
        </section>
      )}

      {publicationDisponible && (
        <section aria-labelledby="titre-fournees">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="titre-fournees" className="text-titre-sous font-headline-md text-primary">
              Photos de mes fournées
            </h2>
            <span className="text-[13px] text-on-surface-variant">
              {compterPubliees(fournees)} visible{compterPubliees(fournees) > 1 ? 's' : ''}
            </span>
          </div>
          <p className="mb-4 flex items-start gap-1.5 text-[13px] text-on-surface-variant">
            <span className="material-symbols-outlined shrink-0 text-[18px]" aria-hidden>
              lock
            </span>
            Ces photos sont privées tant que vous ne les montrez pas. Seul le résultat de la fournée est proposé, jamais les photos de travail des étapes.
          </p>
          {fournees.length === 0 ? (
            <p className="text-[13px] italic text-on-surface-variant">
              Vous n’avez pas encore de photo de fournée. Ajoutez-en depuis l’écran de fin d’une fournée.
            </p>
          ) : (
            <ul className={`grid gap-4 ${GRILLE}`}>
              {fournees.map((p) => (
                <li key={p.cle} className="flex flex-col gap-2">
                  <div className="relative aspect-square overflow-hidden rounded-xl bg-surface-container-high">
                    {/* eslint-disable-next-line @next/next/no-img-element -- photo du stockage objet */}
                    <img
                      src={p.thumb_url || p.url}
                      alt={p.legende || p.recette?.titre || 'Photo de fournée'}
                      loading="lazy"
                      className={`h-full w-full object-cover transition-opacity ${p.publiee ? '' : 'opacity-60'}`}
                    />
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={p.publiee}
                    disabled={lectureSeule}
                    onClick={() => void basculer(p)}
                    className={`flex items-center justify-center gap-1.5 rounded-pill px-3 py-1.5 font-label-md text-[12px] transition-all disabled:opacity-50 ${
                      p.publiee ? 'bg-primary text-on-primary' : 'border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden>
                      {p.publiee ? 'visibility' : 'visibility_off'}
                    </span>
                    {p.publiee ? 'Visible sur mon profil' : 'Privée'}
                  </button>
                  <span className="truncate text-[11px] text-on-surface-variant">
                    {[p.dateFournee ? `Fournée du ${formatDate(p.dateFournee)}` : formatDate(p.date), p.recette?.titre ?? p.legende ?? '']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!portfolioDisponible && !publicationDisponible && (
        <p className="text-[13px] italic text-on-surface-variant">La galerie de réalisations n’est pas encore disponible.</p>
      )}
    </div>
  );
}
