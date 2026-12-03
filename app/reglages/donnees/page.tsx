import type { Metadata } from 'next';
import { requireUser, isAdmin } from '@/lib/auth';
import { chargerProfilReglages } from '@/lib/reglages-data';
import { ExportDonneesCard } from '@/components/profile/ExportDonneesCard';
import { DeleteAccountCard } from '@/components/profile/DeleteAccountCard';

export const metadata: Metadata = { title: 'Mes données | Réglages du compte | Je pâtisse !' };
export const dynamic = 'force-dynamic';

// Rubrique Mes données : export (droit d'accès, JEP-362) et suppression du
// compte (JEP-33).
export default async function ReglagesDonneesPage() {
  const user = await requireUser('/reglages/donnees');
  const [admin, { profile }] = await Promise.all([isAdmin(user.id), chargerProfilReglages(user)]);

  return (
    <>
      {/* JEP-362 — ouvert à tous, administrateur compris (droit d'accès). */}
      <ExportDonneesCard />
      {/* JEP-33 — fermé à l'administrateur (la route le refuse aussi). */}
      {!admin && profile?.full_name && <DeleteAccountCard pseudo={profile.full_name} />}
    </>
  );
}
