'use client';

// Bouton rond « Télécharger » posé sur une photo affichée hors du diaporama
// (photo d'en-tête de la fiche recette). À ne monter que pour le propriétaire
// de la photo : la route le revérifie (« mes photos seulement », 19/12/2026).
import { useState } from 'react';

import { useDialog } from '@/components/Dialog';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { estAdresseDistante } from '@/lib/telechargement';
import { telechargerPhoto } from '@/lib/telechargement-client';

export function BoutonTelechargerPhoto({
  url,
  nom,
  className = '',
}: {
  url: string | null | undefined;
  nom?: string | null;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const dialog = useDialog();
  if (!estAdresseDistante(url)) return null;
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const erreur = await telechargerPhoto(url, nom);
          setBusy(false);
          if (erreur) void dialog.alert(erreur);
        }}
        title="Télécharger la photo"
        aria-label="Télécharger la photo"
        className={`no-print w-10 h-10 rounded-full bg-surface-container/90 text-on-surface flex items-center justify-center hover:bg-surface-container-high transition-colors ${className}`}
      >
        <span className="material-symbols-outlined">download</span>
      </button>
      <LoadingOverlay visible={busy} label="Téléchargement de la photo" />
    </>
  );
}
