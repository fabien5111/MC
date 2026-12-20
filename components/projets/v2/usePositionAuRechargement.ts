'use client';

// Après un RECHARGEMENT de la page projet, revenir sur ce qu'on regardait.
//
// Le navigateur restaure la position en pixels ; or la page change de longueur
// au rechargement (un volet « Étapes » relu se replie, un conseil traité
// disparaît) : la même hauteur tombait sur une autre préparation. On retient
// donc, à la sortie de la page, l'ancre lue (étape, sinon volet ou bloc) et son
// décalage sous l'en-tête ; au retour, on rouvre ses volets et on s'y replace.
// Seulement sur un rechargement : une arrivée par un lien garde son
// comportement. Rien en base : `sessionStorage`, le temps de l'onglet.
import { useEffect } from 'react';

const CLE = 'projet-position:';
// Ancres connues de la page (`id`), plus les repères posés pour cet usage
// seul (`data-position`, en-tête de chaque préparation du bloc « Étapes »).
const MOTIF = /^(etape-\d+|prep-\d+-(etapes|quantites|recette)|bloc-[\w-]+|revue-mof|reste-a-faire)$/;
// Ligne de lecture : juste sous l'en-tête du site et le bandeau collant.
const LIGNE = 140;

type Position = { ancre: string; bord: 'haut' | 'bas'; decalage: number; ouvert?: boolean };

function cleDe(el: HTMLElement): string | null {
  const repere = el.dataset.position;
  if (repere) return 'pos:' + repere;
  return MOTIF.test(el.id) ? el.id : null;
}

function trouver(ancre: string): HTMLElement | null {
  if (ancre.startsWith('pos:')) return document.querySelector<HTMLElement>(`[data-position="${CSS.escape(ancre.slice(4))}"]`);
  return document.getElementById(ancre);
}

// Le repère le plus PROCHE de la ligne de lecture : soit un élément qui la
// contient (on retient son haut), soit un élément qui finit juste au-dessus
// (on retient son bas). Un repère lointain — le haut du bloc « Étapes », des
// milliers de pixels plus haut — ne vaut rien : tout ce qui change de hauteur
// entre lui et la ligne (volets relus repliés au chargement, photos) décale
// le retour, ce qui renvoyait sur une autre préparation.
function positionLue(): Position | null {
  let meilleure: (Position & { distance: number; hauteur: number }) | null = null;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[id], [data-position]'))) {
    const ancre = cleDe(el);
    if (!ancre) continue;
    const r = el.getBoundingClientRect();
    if (r.height === 0) continue; // volet replié, élément masqué
    let cand: Position & { distance: number; hauteur: number };
    if (r.top <= LIGNE && r.bottom > LIGNE) cand = { ancre, bord: 'haut', decalage: r.top, distance: LIGNE - r.top, hauteur: r.height };
    else if (r.bottom <= LIGNE) cand = { ancre, bord: 'bas', decalage: r.bottom, distance: LIGNE - r.bottom, hauteur: r.height };
    else continue;
    if (el instanceof HTMLDetailsElement) cand.ouvert = el.open;
    if (!meilleure || cand.distance < meilleure.distance || (cand.distance === meilleure.distance && cand.hauteur < meilleure.hauteur)) meilleure = cand;
  }
  if (!meilleure) return null;
  const { distance: _d, hauteur: _h, ...pos } = meilleure;
  return pos;
}

function estRechargement(): boolean {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === 'reload';
}

export function usePositionAuRechargement(projetId: string) {
  useEffect(() => {
    const cle = CLE + projetId;

    // Retour après un rechargement.
    let lu: Position | null = null;
    try {
      // Effacée seulement après usage : en mode strict (dev), l'effet joue deux fois.
      const brut = sessionStorage.getItem(cle);
      if (brut && estRechargement()) lu = JSON.parse(brut);
      else if (brut) sessionStorage.removeItem(cle); // arrivée par un lien : position oubliée
    } catch {
      lu = null;
    }
    if (lu && typeof lu.ancre === 'string') {
      const { ancre, bord, decalage, ouvert } = lu;
      // Le navigateur ne doit pas réappliquer ses pixels par-dessus.
      history.scrollRestoration = 'manual';
      const replacer = () => {
        const el = trouver(ancre);
        if (!el) return;
        // Le volet retrouve l'état qu'il avait (pas plus : un volet fermé reste fermé).
        if (el instanceof HTMLDetailsElement && ouvert !== undefined && el.open !== ouvert) el.open = ouvert;
        for (let d = el.parentElement?.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
        const r = el.getBoundingClientRect();
        const repere = bord === 'bas' ? r.bottom : r.top;
        const haut = repere + window.scrollY - (Number.isFinite(decalage) ? decalage : 0);
        window.scrollTo({ top: Math.max(0, haut), behavior: 'instant' as ScrollBehavior });
      };
      // Tenir la position tant que la page prend sa forme : les photos qui se
      // chargent et les volets qui se replient au-dessus allongent ou raccourcissent
      // la page après le premier rendu (une seconde replacée à 400 ms ne suffisait
      // pas : on retombait sur la préparation d'avant). Chaque changement de taille
      // et chaque image chargée replace la page, pendant 4 s au plus ; le premier
      // geste du membre (molette, doigt, touche, clic) rend la main aussitôt.
      let fini = false;
      let image = 0;
      const planifier = () => {
        if (fini) return;
        cancelAnimationFrame(image);
        image = requestAnimationFrame(replacer);
      };
      const obs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(planifier) : null;
      obs?.observe(document.body);
      const gestes = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;
      const terminer = () => {
        if (fini) return;
        fini = true;
        cancelAnimationFrame(image);
        obs?.disconnect();
        document.removeEventListener('load', planifier, true);
        for (const g of gestes) window.removeEventListener(g, terminer, true);
        clearTimeout(t);
        try {
          sessionStorage.removeItem(cle);
        } catch {
          /* rien */
        }
      };
      document.addEventListener('load', planifier, true); // images (l'évènement ne remonte pas : capture)
      for (const g of gestes) window.addEventListener(g, terminer, { capture: true, passive: true });
      planifier();
      const t = setTimeout(terminer, 4000);
      return () => {
        // Mode strict : la clé reste, le second passage la relit.
        fini = true;
        cancelAnimationFrame(image);
        obs?.disconnect();
        document.removeEventListener('load', planifier, true);
        for (const g of gestes) window.removeEventListener(g, terminer, true);
        clearTimeout(t);
      };
    }
    return undefined;
  }, [projetId]);

  useEffect(() => {
    const cle = CLE + projetId;
    const memoriser = () => {
      const lu = positionLue();
      try {
        if (lu) sessionStorage.setItem(cle, JSON.stringify(lu));
        else sessionStorage.removeItem(cle);
      } catch {
        /* stockage indisponible : position du navigateur */
      }
      // Le navigateur ne doit pas réappliquer ses pixels par-dessus.
      if (lu) history.scrollRestoration = 'manual';
    };
    window.addEventListener('pagehide', memoriser);
    return () => {
      window.removeEventListener('pagehide', memoriser);
      history.scrollRestoration = 'auto';
    };
  }, [projetId]);
}
