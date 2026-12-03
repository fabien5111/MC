'use client';

// Flèches « monter / descendre » d'une sous-étape, posées À LA PLACE de la
// poignée de glisser-déposer sur appareil tactile (`useTactile`) : le
// glisser-déposer HTML5 ne fonctionne pas au doigt. À la souris, l'appelant
// garde sa poignée. Même motif que `BoutonsOrdrePhoto` pour les photos.
// Utilisé par `/creer`, la relecture d'import, « Modifier cette préparation »
// (mode projet) et le mode Préparer d'une fournée.
export function FlechesSousEtape({
  index,
  total,
  onDeplacer,
  petit = false,
}: {
  index: number;
  total: number;
  /** -1 : monter, +1 : descendre. */
  onDeplacer: (delta: -1 | 1) => void;
  /** Icônes réduites (listes en 16 px, mode Préparer). */
  petit?: boolean;
}) {
  const classes =
    'flex h-7 w-8 items-center justify-center rounded text-secondary active:bg-secondary-container disabled:opacity-25 disabled:active:bg-transparent';
  const taille = petit ? 'text-[18px]' : 'text-[20px]';
  return (
    <div className="no-print flex flex-col shrink-0 -my-0.5">
      <button
        type="button"
        tabIndex={-1}
        disabled={index <= 0}
        onClick={() => onDeplacer(-1)}
        title="Monter"
        aria-label="Monter cette sous-étape"
        className={classes}
      >
        <span className={`material-symbols-outlined ${taille}`}>keyboard_arrow_up</span>
      </button>
      <button
        type="button"
        tabIndex={-1}
        disabled={index >= total - 1}
        onClick={() => onDeplacer(1)}
        title="Descendre"
        aria-label="Descendre cette sous-étape"
        className={classes}
      >
        <span className={`material-symbols-outlined ${taille}`}>keyboard_arrow_down</span>
      </button>
    </div>
  );
}
