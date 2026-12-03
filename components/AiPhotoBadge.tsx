// Filigrane discret signalant qu'une photo a été retravaillée par IA — même
// rendu partout où la photo est affichée (création/édition, relecture d'import,
// fiche recette). Le conteneur parent doit être `position: relative`.
// Toujours sur UNE ligne : `compact` (vignettes de 80 à 160 px, où la phrase ne
// tient pas) réduit le texte à « IA », la phrase restant en infobulle.
const TEXTE = 'Retravaillée avec l’IA';

export function AiPhotoBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      title={TEXTE}
      aria-label={TEXTE}
      className="absolute left-2 bottom-1.5 z-10 flex items-center gap-1 whitespace-nowrap text-[10px] font-medium text-white/85 [text-shadow:0_1px_3px_rgba(0,0,0,0.6)] select-none"
    >
      <span className="material-symbols-outlined text-[12px] leading-none" aria-hidden="true">auto_awesome</span>
      <span aria-hidden="true">{compact ? 'IA' : TEXTE}</span>
    </span>
  );
}
