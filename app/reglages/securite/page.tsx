import type { Metadata } from 'next';
import { requireUser, getUserIdentities } from '@/lib/auth';
import { EmailChangeCard } from '@/components/profile/EmailChangeCard';
import { PasswordChangeCard } from '@/components/profile/PasswordChangeCard';

export const metadata: Metadata = { title: 'Connexion et sécurité | Réglages du compte | Je pâtisse !' };
export const dynamic = 'force-dynamic';

// Rubrique Connexion et sécurité : adresse e-mail et mot de passe.
export default async function ReglagesSecuritePage() {
  const user = await requireUser('/reglages/securite');
  // Un compte lié à Google n'a pas forcément de mot de passe — présent
  // uniquement si une identité e-mail existe (inscription directe, ou compte
  // Google ayant ensuite lié un mot de passe).
  // `identities` n'est pas dans le JWT : cet appel-ci interroge réellement le
  // serveur d'authentification (cf. lib/auth.ts `getUserIdentities`). C'est
  // assumé pour cet écran, qui est rare — ne pas le reproduire ailleurs.
  const identities = await getUserIdentities();
  const hasPassword = identities ? identities.some((i) => i.provider === 'email') : true;

  return (
    <>
      {user.email && <EmailChangeCard email={user.email} hasPassword={hasPassword} />}
      {user.email && <PasswordChangeCard email={user.email} hasPassword={hasPassword} />}
    </>
  );
}
