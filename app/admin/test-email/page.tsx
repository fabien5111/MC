import type { Metadata } from 'next';
import { getCurrentUser, requireFullAdmin } from '@/lib/auth';
import { TestEmailForm } from '@/components/admin/TestEmailForm';
import { FAMILLES_TEST, TYPES_EMAIL_TEST } from '@/lib/email-tests';

export const metadata: Metadata = { title: 'Test e-mail | Admin — Je pâtisse !' };

export default async function AdminTestEmailPage() {
  await requireFullAdmin(); // outil technique (config SMTP) : admin complet
  const user = await getCurrentUser();
  // Seuls libellés et familles partent au navigateur : le contenu est composé par la route.
  const types = TYPES_EMAIL_TEST.map(({ cle, famille, libelle }) => ({ cle, famille, libelle }));
  return <TestEmailForm types={types} familles={FAMILLES_TEST} emailParDefaut={user?.email ?? ''} />;
}
