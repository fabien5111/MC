'use client';

// Page des formules sous 768 px (maquette validée le 06/12/2026).
//
// Le tableau de `PlansPage` exige 720 px de large : sur téléphone il défilait
// de côté et on perdait les colonnes. Ici, deux affichages d'une même grille :
//  - « Les formules » (par défaut) : une carte par formule, en défilement
//    horizontal avec accrochage ; un en-tête (nom, tarif, accroche) reste collé
//    sous l'en-tête du site quand on descend dans la carte ;
//  - « Comparer 2 formules » : le tableau réduit à deux colonnes au choix, dont
//    l'en-tête reste collé.
//
// Rien n'est recalculé ici : formules, rubriques, droits et boutons viennent de
// `PlansPage` (`bouton` est un rendu passé en paramètre, donc les règles de
// `BoutonPlan` — essai, rétrogradation, plan actuel — ne sont écrites qu'une fois).
//
// Pas d'`overflow` sur les ancêtres du bandeau collé (un `overflow` coupe le
// `sticky`) : il est donc posé AVANT le défilement horizontal, et suit la carte
// active par sa position mesurée.
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Grid } from '@/lib/entitlements';
import { lignesDeFonction } from './lignes';
import { ValeurDroit } from './ValeurDroit';

type Plan = Grid['plans'][number];

export type TarifAffiche = { texte: string; periode: string | null; economie: number | null };

// Bord collant = bas RÉEL de l'en-tête du site, mesuré (`--plans-top`, posé par
// `caler`) : sa hauteur change au défilement (la bande « Suivre » se replie et
// se déplie, `header.has-social-strip`). Une valeur fixe laissait un vide sous
// l'en-tête en descendant, et le laissait recouvrir le bandeau en remontant.
const DECALAGE_ENTETE = 'var(--plans-top, var(--site-header-h, 72px))';

function reduireMouvement(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function PlansMobile({
  plans,
  sections,
  grid,
  currentPlanCode,
  tarif,
  bouton,
}: {
  plans: Plan[];
  sections: [string, Grid['features']][];
  grid: Grid;
  currentPlanCode: string | null;
  tarif: (p: Plan) => TarifAffiche;
  // `compact` : colonnes étroites du comparateur, libellés raccourcis.
  bouton: (p: Plan, compact: boolean) => ReactNode;
}) {
  const peutComparer = plans.length > 2;
  const [mode, setMode] = useState<'formules' | 'comparer'>('formules');

  // Formule d'arrivée : celle du membre si elle est payante, sinon la première
  // formule payante (un membre gratuit vient pour voir ce qu'il peut prendre).
  const depart = useMemo(() => {
    const courante = plans.findIndex((p) => p.code === currentPlanCode && !p.isDefault);
    if (courante >= 0) return courante;
    const payante = plans.findIndex((p) => !p.isDefault);
    return payante >= 0 ? payante : 0;
  }, [plans, currentPlanCode]);

  const [actif, setActif] = useState(depart);
  const [duo, setDuo] = useState<[number, number]>(() => paireAutour(depart, plans.length));
  const [colle, setColle] = useState(false);

  const racine = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const ancre = useRef<HTMLDivElement>(null);
  const barre = useRef<HTMLDivElement>(null);

  const aller = useCallback((i: number, doux: boolean) => {
    const r = rail.current;
    if (!r) return;
    const carte = r.children[i] as HTMLElement | undefined;
    if (!carte) return;
    r.scrollTo({
      left: carte.offsetLeft - (r.clientWidth - carte.offsetWidth) / 2,
      behavior: doux && !reduireMouvement() ? 'smooth' : 'auto',
    });
  }, []);

  // Pose le bas de l'en-tête du site en variable CSS. L'en-tête s'anime (200 ms)
  // en repliant sa bande : on suit sa position image par image le temps de
  // l'animation, au lieu de ne la lire qu'à l'évènement de défilement.
  const suiviEntete = useRef(0);
  const caler = useCallback(() => {
    const entete = document.querySelector('header');
    const el = racine.current;
    if (!entete || !el) return;
    el.style.setProperty('--plans-top', `${Math.max(0, Math.round(entete.getBoundingClientRect().bottom))}px`);
  }, []);
  const suivreEntete = useCallback(() => {
    cancelAnimationFrame(suiviEntete.current);
    const fin = performance.now() + 400;
    const pas = () => {
      caler();
      if (performance.now() < fin) suiviEntete.current = requestAnimationFrame(pas);
    };
    pas();
  }, [caler]);

  useEffect(() => {
    caler();
    window.addEventListener('scroll', suivreEntete, { passive: true });
    window.addEventListener('resize', suivreEntete);
    return () => {
      cancelAnimationFrame(suiviEntete.current);
      window.removeEventListener('scroll', suivreEntete);
      window.removeEventListener('resize', suivreEntete);
    };
  }, [caler, suivreEntete]);

  // Carte au centre du défilement + position et visibilité du bandeau collé.
  const suivre = useCallback(() => {
    const r = rail.current;
    const a = ancre.current;
    const b = barre.current;
    if (!r || !a || !b) return;
    const cartes = Array.from(r.children) as HTMLElement[];
    const centre = r.getBoundingClientRect().left + r.clientWidth / 2;
    let meilleur = 0;
    let ecart = Infinity;
    cartes.forEach((el, i) => {
      const rect = el.getBoundingClientRect();
      const d = Math.abs(rect.left + rect.width / 2 - centre);
      if (d < ecart) {
        ecart = d;
        meilleur = i;
      }
    });
    setActif(meilleur);
    const carte = cartes[meilleur];
    const cr = carte.getBoundingClientRect();
    const ar = a.getBoundingClientRect();
    b.style.left = `${cr.left - ar.left}px`;
    b.style.width = `${cr.width}px`;
    // Visible dès que l'en-tête de la carte est passé sous le bord collant.
    const accroche = carte.querySelector('[data-accroche]');
    const sorti = accroche ? accroche.getBoundingClientRect().bottom < ar.top + 4 : false;
    setColle(sorti);
  }, []);

  useEffect(() => {
    if (mode !== 'formules') return;
    aller(actif, false);
    suivre();
    window.addEventListener('scroll', suivre, { passive: true });
    window.addEventListener('resize', suivre);
    return () => {
      window.removeEventListener('scroll', suivre);
      window.removeEventListener('resize', suivre);
    };
    // `actif` volontairement absent : il ne sert qu'à replacer le rail à
    // l'ouverture ; le suivre en dépendance le ramènerait de force à chaque glissement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, aller, suivre]);

  // Défilement vers le haut de la vue de comparaison, APRÈS son rendu (la
  // hauteur de la page change) et sous le bas réel de l'en-tête (bande + logo).
  const aDefiler = useRef(false);
  useEffect(() => {
    if (mode !== 'comparer' || !aDefiler.current) return;
    aDefiler.current = false;
    const el = racine.current;
    if (!el) return;
    caler();
    const haut = parseFloat(el.style.getPropertyValue('--plans-top')) || 0;
    window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - haut - 8) });
  }, [mode, caler]);

  function ouvrirComparaison(i?: number) {
    setDuo(paireAutour(i ?? actif, plans.length));
    setMode('comparer');
    aDefiler.current = true;
  }

  function choisirDuo(i: number) {
    if (duo.includes(i)) return;
    setDuo([duo[1], i]);
  }

  function touche(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      aller(Math.min(plans.length - 1, actif + 1), true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      aller(Math.max(0, actif - 1), true);
    }
  }

  const colonnes = [...duo].sort((a, b) => a - b);
  const planActif = plans[actif];
  const tarifActif = planActif ? tarif(planActif) : null;

  return (
    <div ref={racine}>
      {peutComparer && (
        <div role="group" aria-label="Affichage" className="mx-auto mb-4 flex max-w-sm rounded-pill bg-surface-container p-1">
          {(
            [
              ['formules', 'Les formules'],
              ['comparer', 'Comparer 2 formules'],
            ] as const
          ).map(([m, libelle]) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => (m === 'comparer' ? ouvrirComparaison() : setMode('formules'))}
              className={`flex-1 whitespace-nowrap rounded-pill px-1 py-2 text-[13px] font-semibold transition-colors ${
                mode === m ? 'bg-primary text-on-primary' : 'text-primary'
              }`}
            >
              {libelle}
            </button>
          ))}
        </div>
      )}

      {mode === 'formules' || !peutComparer ? (
        <>
          {/* Bandeau collé : hauteur nulle pour ne pas pousser le contenu, le bandeau
              flotte dessous. Calé sur la largeur de la carte affichée (`suivre`). */}
          <div ref={ancre} className="sticky z-30 h-0" style={{ top: DECALAGE_ENTETE }}>
            <div
              ref={barre}
              aria-hidden="true"
              className={`pointer-events-none absolute -top-px left-0 w-full rounded-b-2xl border-2 border-t-0 border-outline-variant bg-surface-container-lowest px-4 pb-2 pt-3 shadow-md transition-opacity duration-150 ${
                colle ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {planActif && tarifActif && (
                <>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-display text-lg leading-tight text-primary">{planActif.label}</span>
                    <span className="whitespace-nowrap text-[15px] font-semibold text-primary">
                      {tarifActif.texte}
                      {tarifActif.periode && (
                        <span className="text-xs font-normal text-on-surface-variant"> / {tarifActif.periode}</span>
                      )}
                    </span>
                  </div>
                  {planActif.tagline && <span className="text-xs text-on-surface-variant">{planActif.tagline}</span>}
                </>
              )}
            </div>
          </div>

          <div
            ref={rail}
            role="region"
            aria-roledescription="carrousel"
            aria-label="Formules : faire défiler de côté"
            tabIndex={0}
            onKeyDown={touche}
            onScroll={suivre}
            className="relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {plans.map((p, i) => {
              const t = tarif(p);
              return (
                <article
                  key={p.code}
                  aria-label={`Formule ${p.label}`}
                  className="min-w-0 shrink-0 basis-[82%] snap-center snap-always rounded-2xl border-2 border-outline-variant bg-surface-container-lowest px-4 pb-2 pt-4"
                >
                  <h3 className="font-display text-titre-sous text-primary">{p.label}</h3>
                  <p data-accroche className="mb-3 text-sm text-on-surface-variant">
                    {p.tagline ?? ' '}
                  </p>
                  <p className="font-headline-md text-3xl text-primary">
                    {t.texte}
                    {t.periode && <span className="text-sm font-normal text-on-surface-variant"> / {t.periode}</span>}
                  </p>
                  <p className="min-h-4 text-xs text-tertiary">{t.economie !== null ? `Soit ${t.economie} % d’économie` : ''}</p>
                  {/* Hauteur de deux boutons, calé en bas : « Votre plan actuel » (un seul
                      bouton) tombe à la hauteur de « S'abonner » et les rubriques commencent
                      au même niveau d'une carte à l'autre. */}
                  <div className="mb-1 mt-3 flex min-h-[5.75rem] flex-col justify-end gap-2">{bouton(p, false)}</div>
                  {peutComparer && (
                    <button
                      type="button"
                      onClick={() => ouvrirComparaison(i)}
                      className="mb-3 block w-full py-1.5 text-center text-[13px] text-primary underline underline-offset-4"
                    >
                      Comparer avec une autre formule
                    </button>
                  )}
                  {sections.map(([section, fonctions]) => (
                    <section key={section}>
                      <h4 className="mb-1 mt-4 font-label-md text-[11.5px] uppercase tracking-wider text-on-primary-fixed-variant">
                        {section}
                      </h4>
                      <ul>
                        {[...fonctions]
                          .sort((a, b) => a.orderIndex - b.orderIndex)
                          .flatMap(lignesDeFonction)
                          .map(({ cle, label, cout, fonction }) => {
                            const right = grid.rights[p.code]?.[fonction.key];
                            const absent = right?.value === 'NO' || (!!cout && !right);
                            return (
                              <li
                                key={cle}
                                className="flex items-start justify-between gap-3 border-b border-outline-variant/40 py-2 text-sm last:border-b-0"
                              >
                                <span className={`min-w-0 flex-1 ${absent ? 'text-on-surface-variant/60' : 'text-on-surface-variant'}`}>
                                  {label}
                                </span>
                                <span className="max-w-[48%] shrink-0 text-right">
                                  <ValeurDroit right={right} fonction={fonction} cout={cout} essai={!p.active} />
                                </span>
                              </li>
                            );
                          })}
                      </ul>
                    </section>
                  ))}
                </article>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-3 pb-2">
            <button
              type="button"
              aria-label="Formule précédente"
              disabled={actif === 0}
              onClick={() => aller(actif - 1, true)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-outline-variant text-primary disabled:opacity-40"
            >
              <span className="material-symbols-outlined">chevron_left</span>
            </button>
            <div className="flex items-center gap-2" aria-hidden="true">
              {plans.map((p, i) => (
                <span
                  key={p.code}
                  className={`h-2 rounded-full transition-all ${i === actif ? 'w-5 bg-primary' : 'w-2 bg-outline-variant'}`}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Formule suivante"
              disabled={actif === plans.length - 1}
              onClick={() => aller(actif + 1, true)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-outline-variant text-primary disabled:opacity-40"
            >
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mb-2 text-center text-xs text-on-surface-variant">Choisissez deux formules à comparer</p>
          <div className="mb-3 flex flex-wrap justify-center gap-2">
            {plans.map((p, i) => (
              <button
                key={p.code}
                type="button"
                aria-pressed={duo.includes(i)}
                onClick={() => choisirDuo(i)}
                className={`rounded-pill border px-4 py-1.5 text-[13px] font-semibold ${
                  duo.includes(i) ? 'border-primary bg-secondary-container text-primary' : 'border-outline-variant text-primary'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
            <colgroup>
              <col className="w-[36%]" />
              <col />
              <col />
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="sticky z-20 border-b border-outline-variant bg-surface" style={{ top: DECALAGE_ENTETE }}>
                  <span className="sr-only">Fonctionnalité</span>
                </th>
                {colonnes.map((i) => {
                  const p = plans[i];
                  const t = tarif(p);
                  return (
                    <th
                      key={p.code}
                      scope="col"
                      className="sticky z-20 border-b border-outline-variant bg-surface px-1 py-2 align-top shadow-[0_2px_6px_rgb(0_0_0/0.06)]"
                      style={{ top: DECALAGE_ENTETE }}
                    >
                      <span className="block font-display text-lg leading-tight text-primary">{p.label}</span>
                      {/* « / mois » toujours sur sa ligne : sans cela, un prix qui passe à la
                          ligne dans une colonne et pas dans l'autre décale les boutons. */}
                      <span className="block font-headline-md text-xl text-primary">{t.texte}</span>
                      <span className="block min-h-4 text-xs font-normal text-on-surface-variant">
                        {t.periode ? `/ ${t.periode}` : ''}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td />
                {colonnes.map((i) => (
                  <td key={plans[i].code} className="px-1 py-3 align-top">
                    <div className="flex flex-col gap-2">{bouton(plans[i], true)}</div>
                  </td>
                ))}
              </tr>
              {sections.map(([section, fonctions]) => (
                <SectionComparaison key={section} section={section} fonctions={fonctions} colonnes={colonnes} plans={plans} grid={grid} />
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

function SectionComparaison({
  section,
  fonctions,
  colonnes,
  plans,
  grid,
}: {
  section: string;
  fonctions: Grid['features'];
  colonnes: number[];
  plans: Plan[];
  grid: Grid;
}) {
  return (
    <>
      <tr>
        <th colSpan={3} scope="colgroup" className="bg-surface-container px-3 py-2 text-left font-label-md text-[13px] text-primary">
          {section}
        </th>
      </tr>
      {[...fonctions]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .flatMap(lignesDeFonction)
        .map(({ cle, label, cout, fonction }) => (
          <tr key={cle}>
            <th scope="row" className="border-b border-outline-variant/40 py-2.5 pl-3 pr-2 text-left align-top text-[13.5px] font-normal text-on-surface-variant">
              {label}
            </th>
            {colonnes.map((i) => {
              const p = plans[i];
              return (
                <td key={p.code} className="break-words border-b border-outline-variant/40 px-1 py-2.5 text-center align-top text-[13.5px]">
                  <ValeurDroit right={grid.rights[p.code]?.[fonction.key]} fonction={fonction} cout={cout} essai={!p.active} />
                </td>
              );
            })}
          </tr>
        ))}
    </>
  );
}

// Deux formules à comparer : celle demandée et sa voisine (la suivante, à
// défaut la précédente).
function paireAutour(i: number, n: number): [number, number] {
  const autre = i < n - 1 ? i + 1 : Math.max(0, i - 1);
  return i <= autre ? [i, autre] : [autre, i];
}
