// Route Handler — « Identité et statut » d'une fiche membre : rôle, compte de
// test, notes et niveau d'accès « en tant que » écrits dans `profiles`.
//
// Pourquoi une route et non une écriture du navigateur : la RLS de `profiles`
// ne laisse un membre écrire que sa propre ligne, et un `UPDATE` qu'elle
// refuse touche 0 ligne SANS erreur — la fiche annonçait un succès, puis la
// valeur (compte de test, rôle) revenait à l'ancienne au rechargement. Même
// doctrine que la modération, la confirmation d'adresse et l'anonymisation :
// toute écriture d'administration sur `profiles` passe par le serveur, admin
// complet (`getVerifiedUser`), clé service_role.
//
// La ligne `allowlist` du membre, elle, reste écrite par le navigateur (la
// fiche l'a toujours fait, sa RLS admin l'accepte).
import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getVerifiedUser, isAdmin } from '@/lib/auth';
import { createAdminClient, MissingServiceKeyError } from '@/lib/supabase/admin';
import { isReadOnlySession } from '@/lib/impersonation';

const ROLES = ['member', 'gestionnaire', 'admin'] as const;
const ACCES = ['read_only', 'write'] as const;
const NOTES_MAX = 2000;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getVerifiedUser();
  if (!user) return NextResponse.json({ erreur: 'Connexion requise.' }, { status: 401 });
  if (!(await isAdmin(user.id))) {
    return NextResponse.json({ erreur: 'Réservé aux administrateurs.' }, { status: 403 });
  }
  if (await isReadOnlySession()) {
    return NextResponse.json({ erreur: 'Session en lecture seule : action refusée.' }, { status: 403 });
  }

  const corps = (await req.json().catch(() => null)) as {
    role?: unknown;
    is_demo?: unknown;
    notes?: unknown;
    impersonation_access?: unknown;
  } | null;
  if (!corps) return NextResponse.json({ erreur: 'Requête illisible.' }, { status: 400 });

  const { role, is_demo, notes, impersonation_access } = corps;
  if (typeof role !== 'string' || !(ROLES as readonly string[]).includes(role)) {
    return NextResponse.json({ erreur: 'Rôle invalide.' }, { status: 400 });
  }
  if (typeof is_demo !== 'boolean') {
    return NextResponse.json({ erreur: 'Valeur « compte de test » invalide.' }, { status: 400 });
  }
  if (notes !== null && (typeof notes !== 'string' || notes.length > NOTES_MAX)) {
    return NextResponse.json({ erreur: `Notes invalides (${NOTES_MAX} caractères au plus).` }, { status: 400 });
  }
  if (impersonation_access !== undefined && !(ACCES as readonly unknown[]).includes(impersonation_access)) {
    return NextResponse.json({ erreur: "Niveau d'accès « en tant que » invalide." }, { status: 400 });
  }

  const { id: cibleId } = await params;
  // Garde-fou : un admin ne se retire pas lui-même son rôle (plus personne
  // pour le lui rendre s'il est le seul).
  if (cibleId === user.id && role !== 'admin') {
    return NextResponse.json({ erreur: "Vous ne pouvez pas retirer votre propre rôle d'administrateur." }, { status: 400 });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (e) {
    if (e instanceof MissingServiceKeyError) return NextResponse.json({ erreur: e.message }, { status: 503 });
    throw e;
  }

  const colonnes: Record<string, unknown> = { role, is_demo, notes };
  if (impersonation_access !== undefined) colonnes.impersonation_access = impersonation_access;

  // Non typé : `impersonation_access` est absent de `database.types.ts`.
  const db = admin as unknown as SupabaseClient;
  const { data, error } = await db.from('profiles').update(colonnes).eq('id', cibleId).select('id');
  if (error) {
    console.error('identite: écriture refusée :', error.message);
    return NextResponse.json({ erreur: `Enregistrement impossible : ${error.message}` }, { status: 500 });
  }
  if (!data || data.length === 0) return NextResponse.json({ erreur: 'Membre introuvable.' }, { status: 404 });

  return NextResponse.json({ ok: true });
}
