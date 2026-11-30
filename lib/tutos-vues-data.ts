// Lecture des vidéos vues par le membre connecté (tutos vidéo, lot 2). Sous sa
// session (RLS : ses lignes seulement), jamais en cache partagé. `null` = pas de
// suivi : visiteur, ou table absente (migration pas jouée) — l'onglet n'affiche
// alors ni badges ni progression. Table absente de `database.types.ts` : accès non typé.
import { createClient } from '@/lib/supabase/server';
import type { VueTuto } from '@/lib/tutos';

export async function getVuesDuMembre(userId: string | null): Promise<Record<string, VueTuto> | null> {
  if (!userId) return null;
  const supabase = await createClient();
  const { data, error } = await (supabase.from('tuto_vues' as never) as unknown as {
    select: (c: string) => Promise<{ data: VueTuto[] | null; error: { message: string } | null }>;
  }).select('tuto_id, progress, position_seconds, seen');
  if (error) return null;
  return Object.fromEntries((data ?? []).map((v) => [v.tuto_id, v]));
}
