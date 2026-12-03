'use client';

// Menu des réglages du compte : rubriques + champ « Chercher un réglage ».
// Deux présentations d'un même composant :
//  - `lateral` : colonne fixe à gauche, dès 1 024 px (`ReglagesShell`) ;
//  - `liste`   : écran d'entrée de `/reglages` sur téléphone et tablette,
//    une rangée par rubrique avec son titre et sa description.
// La recherche remplace la liste par les réglages trouvés (casse et accents
// ignorés, `chercherReglages`) ; un résultat mène à la rubrique ET au bloc.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  chercherReglages,
  lienReglage,
  RECHERCHE_REGLAGES_MIN,
  RUBRIQUES,
  rubriqueParId,
  type Rubrique,
} from '@/lib/reglages-rubriques';

function Recherche({ valeur, onChange, id }: { valeur: string; onChange: (v: string) => void; id: string }) {
  return (
    <div className="relative mb-4">
      <label htmlFor={id} className="sr-only">
        Chercher un réglage
      </label>
      <span
        className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline"
        aria-hidden
      >
        search
      </span>
      <input
        id={id}
        type="search"
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Chercher un réglage"
        autoComplete="off"
        className="w-full border border-outline-variant bg-surface-container-lowest py-2.5 pl-10 pr-3 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
      />
    </div>
  );
}

function Resultats({ terme, onChoix }: { terme: string; onChoix: () => void }) {
  const trouves = chercherReglages(terme);
  if (terme.trim().length < RECHERCHE_REGLAGES_MIN) {
    return <p className="px-1 text-sm text-on-surface-variant">Tapez au moins {RECHERCHE_REGLAGES_MIN} lettres.</p>;
  }
  if (trouves.length === 0) {
    return <p className="px-1 text-sm text-on-surface-variant">Aucun réglage ne correspond à « {terme.trim()} ».</p>;
  }
  return (
    <ul className="flex flex-col gap-2" aria-label={`${trouves.length} résultat${trouves.length > 1 ? 's' : ''}`}>
      {trouves.map((r) => {
        const rub = rubriqueParId(r.rubrique);
        return (
          <li key={`${r.rubrique}-${r.libelle}`}>
            <Link
              href={lienReglage(r)}
              onClick={onChoix}
              className="flex items-center gap-3 border border-outline-variant bg-surface-container-lowest px-4 py-3 hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[20px] text-secondary" aria-hidden>
                {rub.icon}
              </span>
              <span className="min-w-0">
                <span className="block font-medium text-on-surface">{r.libelle}</span>
                <span className="block text-xs text-on-surface-variant">{rub.libelle}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function groupes(): { nom: Rubrique['groupe']; items: Rubrique[] }[] {
  const out: { nom: Rubrique['groupe']; items: Rubrique[] }[] = [];
  for (const r of RUBRIQUES) {
    const g = out.find((x) => x.nom === r.groupe);
    if (g) g.items.push(r);
    else out.push({ nom: r.groupe, items: [r] });
  }
  return out;
}

export function MenuReglages({ variante }: { variante: 'lateral' | 'liste' }) {
  const pathname = usePathname();
  const [terme, setTerme] = useState('');
  const cherche = terme.trim().length > 0;
  const idChamp = `recherche-reglages-${variante}`;

  return (
    <div>
      <Recherche valeur={terme} onChange={setTerme} id={idChamp} />
      {cherche ? (
        <Resultats terme={terme} onChoix={() => setTerme('')} />
      ) : variante === 'lateral' ? (
        <nav aria-label="Rubriques des réglages" className="flex flex-col gap-0.5">
          {groupes().map((g) => (
            <div key={g.nom} className="flex flex-col gap-0.5">
              <p className="mb-1 mt-4 px-3 font-label-md text-[10px] font-semibold uppercase tracking-[0.16em] text-outline first:mt-0">
                {g.nom}
              </p>
              {g.items.map((r) => {
                const actif = pathname === r.route || pathname.startsWith(`${r.route}/`) || (r.id === 'demandes' && pathname.startsWith('/reglages/mes-demandes'));
                return (
                  <Link
                    key={r.id}
                    href={r.route}
                    aria-current={actif ? 'page' : undefined}
                    className={`flex items-center gap-3 px-3 py-2.5 text-body-md transition-colors ${
                      actif ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-low'
                    }`}
                  >
                    <span className={`material-symbols-outlined text-[20px] ${actif ? 'text-primary-fixed-dim' : 'text-secondary'}`} aria-hidden>
                      {r.icon}
                    </span>
                    <span className="font-medium">{r.libelle}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      ) : (
        <nav aria-label="Rubriques des réglages" className="flex flex-col border border-outline-variant bg-surface-container-lowest">
          {RUBRIQUES.map((r, i) => (
            <Link
              key={r.id}
              href={r.route}
              className={`flex min-h-[56px] items-center gap-4 px-4 py-3 hover:bg-surface-container-low ${i > 0 ? 'border-t border-outline-variant' : ''}`}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center bg-surface-container-low text-secondary">
                <span className="material-symbols-outlined text-[20px]" aria-hidden>
                  {r.icon}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-on-surface">{r.libelle}</span>
                <span className="block text-sm text-on-surface-variant">{r.description}</span>
              </span>
              <span className="material-symbols-outlined text-outline" aria-hidden>
                chevron_right
              </span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
