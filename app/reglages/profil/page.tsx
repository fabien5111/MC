import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth';
import { lireIdentiteProprietaire } from '@/lib/profil-identite-data';
import { chargerProfilReglages } from '@/lib/reglages-data';
import { isAdmin } from '@/lib/auth';
import { getFollowCounts } from '@/lib/follows';
import { dernierChangementPseudo } from '@/lib/pseudo-data';
import { prochainChangementPseudo } from '@/lib/pseudo';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { Bandeaux } from '@/components/reglages/Bandeaux';

export const metadata: Metadata = { title: 'Profil | Réglages du compte | Je pâtisse !' };
export const dynamic = 'force-dynamic';

// Rubrique Profil : avatar, bannière, pseudo, biographie, liens — la vitrine
// que les autres voient sur `/u/[handle]`, réglée ici depuis l'atelier.
export default async function ReglagesProfilPage({
  searchParams,
}: {
  searchParams: Promise<{ impersonation?: string }>;
}) {
  const user = await requireUser('/reglages/profil');
  const { impersonation } = await searchParams;
  const { profile, fallbackName, fallbackAvatar } = await chargerProfilReglages(user);

  // Délai entre deux changements de pseudo (lib/pseudo.ts) : calculé ici, côté
  // serveur, pour que l'éditeur grise le message sans deviner une date.
  const echeancePseudo = prochainChangementPseudo(await dernierChangementPseudo(user.id));
  const [identite, admin, followCounts] = await Promise.all([
    lireIdentiteProprietaire(user.id),
    isAdmin(user.id),
    getFollowCounts(user.id),
  ]);

  return (
    <>
      <Bandeaux impersonation={impersonation} />
      <ProfileHeader
        userId={user.id}
        profile={profile}
        fallbackName={fallbackName}
        fallbackAvatar={fallbackAvatar}
        isAdmin={admin}
        followCounts={followCounts}
        prochainChangementPseudo={echeancePseudo?.toISOString() ?? null}
        identite={identite}
        editeurEnLigne
      />
    </>
  );
}
