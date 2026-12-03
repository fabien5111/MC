'use client';

// Picto de partage du profil public (JEP-420), rond comme les réseaux sociaux
// dont il suit la rangée. Même comportement que `ShareButton` pour un visiteur :
// feuille native du téléphone si elle existe, sinon copie du lien.
import { useState } from 'react';

export function PartageProfilButton({ titre }: { titre: string }) {
  const [copie, setCopie] = useState(false);

  async function partager() {
    const url = window.location.origin + window.location.pathname;
    if (navigator.share) {
      try {
        await navigator.share({ title: titre, url });
      } catch {
        // annulation par l'utilisateur : rien à faire
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      // presse-papiers indisponible : rien à faire
    }
  }

  return (
    <button
      type="button"
      onClick={() => void partager()}
      title={copie ? 'Lien copié' : 'Partager ce profil'}
      aria-label="Partager ce profil"
      className="ml-1 flex h-10 w-10 items-center justify-center rounded-pill bg-surface-container text-on-secondary-container transition-all hover:bg-primary hover:text-on-primary"
    >
      <span className="material-symbols-outlined text-[20px]" aria-hidden>
        {copie ? 'check' : 'share'}
      </span>
    </button>
  );
}
