import { LienFormules } from '@/components/home/LienFormules';
import { formulesProposees, prixFormule } from '@/lib/formules-accueil';
import type { GridPlan } from '@/lib/entitlements';

// Accueil : accès direct à la page des formules, pour le visiteur et le membre
// en formule gratuite (la condition est posée par la page). Les formules, leurs
// accroches et leurs prix viennent de la grille — rien n'est écrit ici. Aucune
// formule n'est mise en avant ; seule la formule ACTUELLE d'un membre connecté
// est signalée. Composant serveur sans état.
export function FormulesAccueil({ plans, formuleActuelle }: { plans: GridPlan[]; formuleActuelle: string | null }) {
  const liste = formulesProposees(plans);
  if (liste.length === 0) return null;
  return (
    <section className="mb-12 md:mb-20" aria-labelledby="formules-accueil-titre">
      <div className="mb-3 flex items-end justify-between gap-3 md:mb-4">
        <h2 id="formules-accueil-titre" className="font-headline-lg text-primary text-titre-section">
          Nos formules
        </h2>
        <LienFormules
          emplacement="accueil_comparer"
          className="shrink-0 text-[14px] font-semibold text-primary underline underline-offset-4 hover:text-secondary"
        >
          Tout comparer
        </LienFormules>
      </div>
      <ul className="flex flex-col gap-2 md:grid md:grid-cols-3 md:gap-4">
        {liste.map((p) => {
          const prix = prixFormule(p);
          const actuelle = formuleActuelle === p.code;
          return (
            <li key={p.code} className="min-w-0">
              <LienFormules
                emplacement="accueil_carte"
                formule={p.code}
                className="flex h-full items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 transition-shadow hover:shadow-lg"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-headline-md text-[18px] text-primary">{p.label}</span>
                    {prix && prix !== p.label && <span className="text-[13px] font-semibold text-secondary">{prix}</span>}
                  </span>
                  {p.tagline && <span className="mt-0.5 block text-[13px] leading-snug text-on-surface-variant">{p.tagline}</span>}
                </span>
                {actuelle ? (
                  <span className="shrink-0 rounded-pill bg-surface-container-high px-2.5 py-1 text-[12px] font-semibold text-primary">
                    Votre formule
                  </span>
                ) : (
                  <span className="material-symbols-outlined shrink-0 text-[22px] text-primary" aria-hidden="true">
                    chevron_right
                  </span>
                )}
              </LienFormules>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
