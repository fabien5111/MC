'use client';

// Gestion de la galerie de réalisations par son propriétaire (JEP-420) : état
// local et gestes d'écriture (sous la session, RLS propriétaire), partagés par
// la bande « Dernières réalisations » et l'onglet « Réalisations ». Aucune
// resynchronisation serveur bloquante : l'état local répond tout de suite, le
// `router.refresh()` rend les props à jour (d'où la remise à niveau de l'état
// quand elles changent — les deux écrans peuvent être montés ensemble).
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDialog } from '@/components/Dialog';
import { useReadOnly, useWriteGuard } from '@/components/ImpersonationProvider';
import {
  changementsOrdre,
  decalerGalerie,
  fusionnerGalerie,
  ordreSuivantPortfolio,
  placesPortfolio,
  reordonnerGalerie,
  type GaleriePhoto,
} from '@/lib/galerie-profil';
import {
  ajouterPhotoPortfolio,
  enregistrerOrdre,
  modifierLegendePortfolio,
  publierPhotoFournee,
  supprimerPhotoPortfolio,
} from '@/lib/galerie-profil-client';

export function useGestionGalerie({
  userId,
  portfolio: portfolioInitial,
  fournees: fourneesInitiales,
}: {
  userId: string;
  portfolio: GaleriePhoto[];
  fournees: GaleriePhoto[];
}) {
  const router = useRouter();
  const dialog = useDialog();
  const writeGuard = useWriteGuard();
  const lectureSeule = useReadOnly();
  const [portfolio, setPortfolio] = useState(portfolioInitial);
  const [fournees, setFournees] = useState(fourneesInitiales);
  const [busy, setBusy] = useState(false);
  const entree = useRef<HTMLInputElement>(null);

  useEffect(() => setPortfolio(portfolioInitial), [portfolioInitial]);
  useEffect(() => setFournees(fourneesInitiales), [fourneesInitiales]);

  const places = placesPortfolio(portfolio.length);

  async function ajouter(fichiers: FileList | File[] | null) {
    if (!fichiers || fichiers.length === 0 || !writeGuard('Portfolio')) return;
    const choisis = Array.from(fichiers);
    const retenus = choisis.slice(0, places);
    if (retenus.length < choisis.length) {
      await dialog.alert(`${places} place${places > 1 ? 's' : ''} restante${places > 1 ? 's' : ''} : seules les ${retenus.length} première${retenus.length > 1 ? 's' : ''} photo${retenus.length > 1 ? 's' : ''} sont ajoutées.`);
    }
    setBusy(true);
    const ajoutees: GaleriePhoto[] = [];
    let ordre = ordreSuivantPortfolio(portfolio.map((p) => ({ order_index: p.ordre })));
    try {
      for (const file of retenus) {
        // Une par une : le dépôt est lourd, et un échec ne doit pas perdre les précédentes.
        ajoutees.push(await ajouterPhotoPortfolio({ file, userId, ordre: ordre++ }));
      }
    } catch (e) {
      await dialog.alert(e instanceof Error ? e.message : 'La photo n’a pas pu être ajoutée.');
    } finally {
      if (ajoutees.length) setPortfolio((prev) => [...prev, ...ajoutees]);
      setBusy(false);
      if (entree.current) entree.current.value = '';
      if (ajoutees.length) router.refresh();
    }
  }

  async function supprimer(id: number) {
    if (!writeGuard('Portfolio')) return;
    if (!(await dialog.confirm('Supprimer cette photo de votre portfolio ?', { okLabel: 'Supprimer', focus: 'annuler' }))) return;
    const erreur = await supprimerPhotoPortfolio(id);
    if (erreur) {
      await dialog.alert('La photo n’a pas pu être supprimée. Réessayez.');
      return;
    }
    setPortfolio((prev) => prev.filter((p) => p.id !== id));
    router.refresh();
  }

  async function legende(id: number, texte: string, ancienne: string | null) {
    if (texte.trim() === (ancienne ?? '') || !writeGuard('Portfolio')) return;
    const erreur = await modifierLegendePortfolio(id, texte);
    if (erreur) {
      await dialog.alert('La légende n’a pas pu être enregistrée.');
      return;
    }
    setPortfolio((prev) => prev.map((p) => (p.id === id ? { ...p, legende: texte.trim() || null } : p)));
  }

  /** Montre ou retire du profil une photo de fournée (jamais une suppression). */
  async function basculer(photo: GaleriePhoto) {
    if (!writeGuard('Photo de fournée')) return;
    const voulue = !photo.publiee;
    // Optimiste, avec retour arrière en cas d'échec.
    setFournees((prev) => prev.map((p) => (p.id === photo.id ? { ...p, publiee: voulue } : p)));
    const erreur = await publierPhotoFournee(photo.id, voulue);
    if (erreur) {
      setFournees((prev) => prev.map((p) => (p.id === photo.id ? { ...p, publiee: !voulue } : p)));
      await dialog.alert('Le choix n’a pas pu être enregistré. Réessayez.');
      return;
    }
    router.refresh();
  }

  /** Rend visibles sur le profil plusieurs photos de fournée d'un coup (nuage « Mes réalisations »). */
  async function montrer(ids: number[]) {
    if (!ids.length || !writeGuard('Photo de fournée')) return;
    setFournees((prev) => prev.map((p) => (ids.includes(p.id) ? { ...p, publiee: true } : p)));
    const echecs: number[] = [];
    for (const id of ids) {
      if (await publierPhotoFournee(id, true)) echecs.push(id);
    }
    if (echecs.length) {
      setFournees((prev) => prev.map((p) => (echecs.includes(p.id) ? { ...p, publiee: false } : p)));
      await dialog.alert('Certaines photos n’ont pas pu être montrées. Réessayez.');
    }
    router.refresh();
  }

  // Ce que voit le public, dans l'ordre du profil : base du déplacement des photos.
  const visibles = fusionnerGalerie(portfolio, fournees.filter((p) => p.publiee));

  /** Applique un nouvel ordre : état local d'abord, écriture ensuite, retour arrière si elle échoue. */
  async function appliquerOrdre(nouvelle: GaleriePhoto[]) {
    const changements = changementsOrdre(nouvelle);
    if (!changements.length || !writeGuard('Galerie')) return;
    const rang = new Map(nouvelle.map((p, i) => [p.cle, i]));
    const place = (liste: GaleriePhoto[]) => liste.map((p) => (rang.has(p.cle) ? { ...p, ordreProfil: rang.get(p.cle)! } : p));
    const avantPortfolio = portfolio;
    const avantFournees = fournees;
    setPortfolio(place);
    setFournees(place);
    const erreur = await enregistrerOrdre(changements);
    if (erreur) {
      setPortfolio(avantPortfolio);
      setFournees(avantFournees);
      await dialog.alert('L’ordre n’a pas pu être enregistré. Réessayez.');
      return;
    }
    router.refresh();
  }
  const reordonner = (de: string, vers: string, zone: 'avant' | 'centre' | 'apres') =>
    appliquerOrdre(reordonnerGalerie(visibles, de, vers, zone));
  const decaler = (cle: string, delta: -1 | 1) => appliquerOrdre(decalerGalerie(visibles, cle, delta));

  return { portfolio, fournees, visibles, busy, entree, places, lectureSeule, ajouter, supprimer, legende, basculer, montrer, reordonner, decaler };
}
