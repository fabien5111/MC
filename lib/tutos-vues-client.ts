'use client';

// Écriture de la progression d'une vidéo (tutos vidéo, lot 2) : upsert par le
// navigateur sous la session (RLS : propriétaire seul). Silencieux : une
// progression perdue ne vaut pas une alerte. Renvoie `true` si l'écriture a abouti.
import { createClient } from '@/lib/supabase/client';
import type { VueTuto } from '@/lib/tutos';

export async function ecrireVue(userId: string, vue: VueTuto): Promise<boolean> {
  try {
    const { error } = await (createClient().from('tuto_vues' as never) as unknown as {
      upsert: (v: object, o: { onConflict: string }) => Promise<{ error: { message: string } | null }>;
    }).upsert(
      {
        user_id: userId,
        tuto_id: vue.tuto_id,
        progress: vue.progress,
        position_seconds: vue.position_seconds,
        seen: vue.seen,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,tuto_id' },
    );
    return !error;
  } catch {
    return false;
  }
}
