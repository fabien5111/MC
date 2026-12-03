import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth';
import { getFollowing } from '@/lib/follows';
import { getBookSharesGiven, getRecipeSharesGiven } from '@/lib/shares-data';
import { FollowingCard } from '@/components/profile/FollowingCard';
import { BookSharesCard } from '@/components/profile/BookSharesCard';
import { RecipeSharesCard } from '@/components/profile/RecipeSharesCard';

export const metadata: Metadata = { title: 'Partages et abonnements | Réglages du compte | Je pâtisse !' };
export const dynamic = 'force-dynamic';

// Rubrique Partages et abonnements : les trois relations révocables côté
// propriétaire (pâtissiers suivis, partages du carnet, partages de recettes).
export default async function ReglagesPartagesPage() {
  const user = await requireUser('/reglages/partages');
  const [following, bookSharesGiven, recipeSharesGiven] = await Promise.all([
    getFollowing(user.id),
    getBookSharesGiven(user.id),
    getRecipeSharesGiven(user.id),
  ]);

  return (
    <>
      <FollowingCard userId={user.id} following={following} />
      <BookSharesCard ownerId={user.id} given={bookSharesGiven} />
      <RecipeSharesCard ownerId={user.id} given={recipeSharesGiven} />
    </>
  );
}
