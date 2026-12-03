import type { Metadata } from 'next';
import { requireUser, isManager } from '@/lib/auth';
import { getVisibleHelpBlocks } from '@/lib/help';
import { countPushDevices, getNotificationPreferences } from '@/lib/notifications-data';
import { clePubliquePush } from '@/lib/push-data';
import { NotificationPreferencesCard } from '@/components/profile/NotificationPreferencesCard';

export const metadata: Metadata = { title: 'Notifications | Réglages du compte | Je pâtisse !' };
export const dynamic = 'force-dynamic';

// Rubrique Notifications : grille cloche / e-mail / téléphone. C'est la cible
// du pied de page des e-mails facultatifs (`CHEMIN_PREFERENCES`).
export default async function ReglagesNotificationsPage() {
  const user = await requireUser('/reglages/notifications');
  const [manager, notificationPrefs, appareilsPush, helpBlocks] = await Promise.all([
    isManager(user.id),
    getNotificationPreferences(user.id),
    countPushDevices(user.id),
    getVisibleHelpBlocks('reglages', user.id),
  ]);

  return (
    <NotificationPreferencesCard
      userId={user.id}
      preferences={notificationPrefs}
      backOffice={manager}
      clePushPublique={clePubliquePush()}
      appareilsPush={appareilsPush}
      helpBlocks={helpBlocks}
    />
  );
}
