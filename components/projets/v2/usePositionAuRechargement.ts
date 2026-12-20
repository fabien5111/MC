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
// Ancres connues de la page, de la plus fine à la plus large.
const MOTIF = /^(etape-\d+|prep-\d+-(etapes|quantites|recette)|bloc-[\w-]+|revue-mof|reste-a-faire)$/;
// Ligne de lecture : juste sous l'en-tête du site et le bandeau collant.
const LIGNE = 140;

function ancreLue(): { ancre: string; decalage: number } | null {
  let meilleure: { ancre: string; decalage: number; hauteur: number } | null = null;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[id]'))) {
    if (!MOTIF.test(el.id)) continue;
    const r = el.getBoundingClientRect();
    if (r.height === 0) continue; // volet replié, élément masqué
    // L'élément qui contient la ligne de lecture ; le plus petit est le plus précis.
    if (r.top <= LIGNE && r.bottom > LIGNE && (!meilleure || r.height < meilleure.hauteur)) {
      meilleure = { ancre: el.id, decalage: r.top, hauteur: r.height };
    }
  }
  return meilleure ? { ancre: meilleure.ancre, decalage: meilleure.decalage } : null;
}

function estRechargement(): boolean {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === 'reload';
}

export function usePositionAuRechargement(projetId: string) {
  useEffect(() => {
    const cle = CLE + projetId;

    // Retour après un rechargement.
    let lu: { ancre: string; decalage: number } | null = null;
    try {
      // Effacée seulement après usage : en mode strict (dev), l'effet joue deux fois.
      const brut = sessionStorage.getItem(cle);
      if (brut && estRechargement()) lu = JSON.parse(brut);
      else if (brut) sessionStorage.removeItem(cle); // arrivée par un lien : position oubliée
    } catch {
      lu = null;
    }
    if (lu && typeof lu.ancre === 'string') {
      const { ancre, decalage } = lu;
      const replacer = () => {
        const el = document.getElementById(ancre);
        if (!el) return;
        if (el instanceof HTMLDetailsElement) el.open = true;
        for (let d = el.parentElement?.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
        const haut = el.getBoundingClientRect().top + window.scrollY - (Number.isFinite(decalage) ? decalage : 0);
        window.scrollTo({ top: Math.max(0, haut), behavior: 'instant' as ScrollBehavior });
      };
      // Une fois au rendu, puis une seconde fois quand images et volets ont
      // fini de prendre leur place.
      requestAnimationFrame(replacer);
      const t = setTimeout(() => {
        replacer();
        try {
          sessionStorage.removeItem(cle);
        } catch {
          /* rien */
        }
      }, 400);
      return () => {
        clearTimeout(t);
      };
    }
    return undefined;
  }, [projetId]);

  useEffect(() => {
    const cle = CLE + projetId;
    const memoriser = () => {
      const lu = ancreLue();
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
