// « Points à vérifier » posés sur l'étape du projet (JEP-403) et conseils du
// chef IA à toque pleine (19/12/2026) : rappel en lecture seule dans la fournée
// d'essai, hors du volet replié — c'est ce qu'on vient contrôler en cuisinant.
// Rien si l'étape n'a ni note ni conseil.
// Partagé par le déroulé (`StepCookCard`), la vue « une étape à la fois » et le
// mode Préparer (`BatchStepDonePanel`).
import { ConseilsChefFournee } from '@/components/projets/v2/ConseilsChef';
import type { PointsFournee } from '@/lib/projet-revue';

export function PointsAVerifierFournee({ points, compact = false }: { points: PointsFournee | null; compact?: boolean }) {
  if (!points || (!points.note && !points.conseils.length)) return null;
  return (
    <div className={`${compact ? 'rounded' : 'rounded-lg'} flex flex-col gap-2 border border-amber-600/60 bg-amber-50 px-3 py-2`}>
      <p className="flex items-center gap-1.5 font-label-md text-[12px] uppercase tracking-widest text-amber-800">
        <span className="material-symbols-outlined text-[18px]">flag</span>
        Points à vérifier
      </p>
      {points.note && <div className="font-body-md text-[15px] whitespace-pre-line text-on-surface">{points.note}</div>}
      <ConseilsChefFournee conseils={points.conseils} />
    </div>
  );
}
