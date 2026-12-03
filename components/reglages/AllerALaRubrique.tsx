'use client';

// `/reglages` n'est plus qu'une liste de rubriques sur téléphone. Deux cas où le
// navigateur doit rejoindre une rubrique à notre place — un fragment (`#…`) ne
// va jamais jusqu'au serveur :
//  1. une ancienne adresse `/reglages#notifications` (e-mails déjà envoyés,
//     notifications déjà lues) → la rubrique qui porte ce bloc ;
//  2. un écran large (≥ 1 024 px, menu latéral visible) → `Profil`, la
//     première rubrique, pour ne jamais montrer un contenu vide à droite.
// Les paramètres (`?impersonation=`) sont conservés.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { adresseDepuisAncienneAncre } from '@/lib/reglages-rubriques';

export function AllerALaRubrique() {
  const router = useRouter();

  useEffect(() => {
    const ancienne = adresseDepuisAncienneAncre(window.location.hash);
    if (ancienne) {
      router.replace(ancienne);
      return;
    }
    if (window.matchMedia('(min-width: 1024px)').matches) {
      router.replace(`/reglages/profil${window.location.search}`);
    }
  }, [router]);

  return null;
}
