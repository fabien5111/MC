import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { Bandeaux } from '@/components/reglages/Bandeaux';
import { MenuReglages } from '@/components/reglages/MenuReglages';
import { AllerALaRubrique } from '@/components/reglages/AllerALaRubrique';

export const metadata: Metadata = { title: 'Réglages du compte | Je pâtisse !' };
export const dynamic = 'force-dynamic';

type SearchParams = { searchParams: Promise<{ impersonation?: string; abonnement?: string }> };

// Entrée des réglages du compte (l'atelier — ce qu'on règle pour soi, distinct
// de la vitrine `/u/[handle]`). Le contenu vit dans `/reglages/<rubrique>` ; ici,
// sur téléphone et tablette, la liste des rubriques et la recherche. Dès
// 1 024 px le menu latéral du layout la remplace (`AllerALaRubrique` renvoie
// alors vers Profil, et les anciennes ancres vers leur rubrique).
export default async function ReglagesPage({ searchParams }: SearchParams) {
  await requireUser('/reglages');
  const { impersonation, abonnement } = await searchParams;
  // Retour de paiement Stripe (success_url antérieur au découpage) : le serveur
  // connaît le paramètre, pas le fragment — il peut donc rediriger lui-même.
  if (abonnement === 'confirme') redirect('/reglages/forfait?abonnement=confirme');

  return (
    <div className="lg:hidden">
      <AllerALaRubrique />
      <Bandeaux impersonation={impersonation} />
      <MenuReglages variante="liste" />
    </div>
  );
}
