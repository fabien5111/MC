'use client';

// « Conseil du chef IA » (19/12/2026) : un ajustement de la relecture par le
// chef IA que le membre a retenu, affiché sous l'étape comme un retour de
// fournée. La toque remplace l'épingle : PLEINE = à prendre en compte (compté
// dans « Reste à faire », rappelé dans les fournées d'essai), VIDE = traité.
// Un conseil traité reste affiché, estompé, jusqu'au rechargement de la page :
// on peut le reprendre d'un clic. Logique pure : lib/projet-revue.ts.
import { changementConseil, type ConseilChef } from '@/lib/projet-revue';

function dateCourte(iso: string): string | null {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
}

export function ToqueConseil({ actif, onClick, disabled }: { actif: boolean; onClick: () => void; disabled?: boolean }) {
  const infobulle = actif
    ? 'À prendre en compte — cliquez quand c’est traité'
    : 'Traité — cliquez pour le reprendre en compte';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={infobulle}
      aria-label={infobulle}
      aria-pressed={actif}
      className={`no-print not-italic inline-flex align-middle mr-1 p-0.5 rounded-full disabled:opacity-40 ${
        actif ? 'text-primary bg-primary/10 hover:bg-primary/20' : 'text-outline hover:bg-surface-container'
      }`}
    >
      {actif ? (
        <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>
          chef_hat
        </span>
      ) : (
        <span className="material-symbols-outlined text-[16px]">chef_hat</span>
      )}
    </button>
  );
}

/** Les conseils d'une étape (ou « sans étape »), avec leur toque. Rien si la liste est vide. */
export function ConseilsChefListe({
  conseils,
  onBasculer,
  disabled,
  avecEtape = false,
}: {
  conseils: ConseilChef[];
  onBasculer: (id: string) => void;
  disabled?: boolean;
  /** Rappeler la préparation et l'étape d'origine (conseils qui ne se rattachent plus). */
  avecEtape?: boolean;
}) {
  if (!conseils.length) return null;
  return (
    <div className="no-print text-sm italic font-normal text-primary border-l-2 border-primary/50 pl-3">
      <div className="not-italic flex items-center gap-1 text-[12px] font-label-md text-primary mb-1">
        <span className="material-symbols-outlined text-[16px]">chef_hat</span>
        {conseils.length > 1 ? 'Conseils du chef IA' : 'Conseil du chef IA'}
      </div>
      <ul className="flex flex-col gap-1.5">
        {conseils.map((c) => {
          const d = dateCourte(c.dateRevue);
          return (
            <li key={c.id} className={`transition-opacity${c.actif ? '' : ' opacity-60'}`}>
              <ToqueConseil actif={c.actif} onClick={() => onBasculer(c.id)} disabled={disabled} />
              {avecEtape && (c.preparation || c.etape) && (
                <span className="not-italic text-on-surface-variant">
                  {[c.preparation, c.etape].filter(Boolean).join(' — ')} :{' '}
                </span>
              )}
              <span className="not-italic font-semibold">{changementConseil(c)}</span>
              {c.raison && <span> — {c.raison}</span>}
              <span className="not-italic text-[11px] text-outline">
                {' '}
                · n° {c.numero}
                {d ? `, relecture du ${d}` : ''}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Rappel en lecture seule dans une fournée d'essai (actifs seulement). */
export function ConseilsChefFournee({ conseils }: { conseils: { numero: number; changement: string; raison: string }[] }) {
  if (!conseils.length) return null;
  return (
    <div className="text-sm italic font-normal text-primary border-l-2 border-primary/50 pl-3">
      <div className="not-italic flex items-center gap-1 text-[12px] font-label-md text-primary mb-1">
        <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>
          chef_hat
        </span>
        {conseils.length > 1 ? 'Conseils du chef IA' : 'Conseil du chef IA'}
      </div>
      <ul className="flex flex-col gap-1.5">
        {conseils.map((c, i) => (
          <li key={i}>
            <span className="not-italic font-semibold">{c.changement}</span>
            {c.raison && <span> — {c.raison}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
