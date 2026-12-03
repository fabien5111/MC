import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth';
import { getMesDemandes } from '@/lib/contact-member-data';
import { MesDemandesCard } from '@/components/profile/MesDemandesCard';

export const metadata: Metadata = { title: 'Mes demandes | Réglages du compte | Je pâtisse !' };
export const dynamic = 'force-dynamic';

// Rubrique Mes demandes : suivi des demandes de contact (fiche détaillée :
// `/reglages/mes-demandes/[reference]`, adresse inchangée).
export default async function ReglagesDemandesPage() {
  const user = await requireUser('/reglages/demandes');
  const mesDemandes = await getMesDemandes(user.id);
  return <MesDemandesCard demandes={mesDemandes} />;
}
