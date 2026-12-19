import { Spinner } from '@/components/Spinner';

// Overlay plein écran avec le spinner « Le Fouet », pour toute action
// asynchrone dont l'attente doit bloquer visuellement l'interface (écriture
// serveur suivie d'une navigation, traitement IA…). Cf. CLAUDE.md, section
// « Spinner ». Factorisé depuis NavigationSpinner pour être réutilisable par
// les actions déclenchées hors navigation par lien (router.push programmatique).
export function LoadingOverlay({
  visible,
  label,
  // Par défaut le libellé n'est qu'un nom accessible : l'overlay reste muet à
  // l'écran, comme partout dans l'application. `showLabel` l'affiche, pour les
  // attentes longues où l'utilisateur a besoin de savoir où en est le
  // traitement (lecture de plusieurs photos, par exemple).
  showLabel = false,
  // Avancement de 0 à 1 : barre sous le libellé, pour une attente longue dont
  // on peut estimer la progression (relecture d'un projet par le chef IA).
  // Absent : pas de barre, comportement d'origine.
  progression,
}: {
  visible: boolean;
  label?: string;
  showLabel?: boolean;
  progression?: number;
}) {
  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-background/40 backdrop-blur-[2px] transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      {visible ? (
        <div className="flex flex-col items-center gap-4">
          <Spinner size={84} label={label} />
          {showLabel && label ? (
            // Déjà annoncé par le nom accessible du spinner : on ne le fait pas
            // lire deux fois.
            <p aria-hidden="true" className="text-body-md text-secondary text-center px-6">
              {label}
            </p>
          ) : null}
          {progression != null ? (
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(Math.min(1, Math.max(0, progression)) * 100)}
              className="h-2 w-64 max-w-[80vw] overflow-hidden rounded-full bg-surface-container-high"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out"
                style={{ width: `${Math.round(Math.min(1, Math.max(0, progression)) * 100)}%` }}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
