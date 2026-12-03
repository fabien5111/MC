// Route Handler — envoi d'un e-mail de test depuis le back-office, pour
// vérifier la configuration SMTP (Brevo) sans passer par le flux
// d'inscription Supabase. Fermée au gestionnaire, comme les autres routes
// /api/admin/* (cf. CLAUDE.md, « Rôles du back-office »).
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sendEmail, signatureEmail, MissingSmtpConfigError } from '@/lib/email';
import { habillerEmail } from '@/lib/email-gabarit';
import { PREFIXE_TEST, typeEmailTest, type EmailTest } from '@/lib/email-tests';
import { siteUrl } from '@/lib/site-url';

// Outil de test du back-office. Trois usages, une seule route :
//  - POST { email, objet, corps } : saisie libre (comportement d'origine) ;
//  - POST { email, type }         : un type d'e-mail existant, composé sur des
//    données FICTIVES (`lib/email-tests.ts`), objet préfixé « [TEST] » ;
//  - GET ?type=                   : aperçu du même e-mail (objet + HTML habillé),
//    sans rien envoyer.
// Aucune écriture en base, ni `notifier()`, ni cloche, ni file : on compose, on envoie.

async function adminConnecte() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erreur: NextResponse.json({ erreur: 'Connexion requise.' }, { status: 401 }) };
  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (me?.role !== 'admin') {
    return { erreur: NextResponse.json({ erreur: 'Réservé aux administrateurs.' }, { status: 403 }) };
  }
  return { user };
}

async function composerTest(cle: string): Promise<{ mail: EmailTest; tutos: boolean } | null> {
  const type = typeEmailTest(cle);
  if (!type) return null;
  const sig = await signatureEmail();
  const mail = type.composer({ urlSite: siteUrl(), prenom: 'Camille', tutos: sig.tutos });
  return { mail, tutos: sig.tutos };
}

export async function GET(req: Request) {
  const a = await adminConnecte();
  if (a.erreur) return a.erreur;
  const cle = new URL(req.url).searchParams.get('type') ?? '';
  const compose = await composerTest(cle);
  if (!compose) return NextResponse.json({ erreur: 'Type d’e-mail inconnu.' }, { status: 404 });
  const sig = await signatureEmail();
  const habille = habillerEmail({
    texte: compose.mail.texte,
    contenuHtml: compose.mail.html,
    pied: compose.mail.pied,
    urlSite: siteUrl(),
    photoSignature: sig.photo,
    lienSignature: sig.lien,
    reseaux: sig.reseaux,
    tutos: sig.tutos,
  });
  return NextResponse.json({ sujet: `${PREFIXE_TEST}${compose.mail.sujet}`, html: habille.html });
}

export async function POST(req: Request) {
  const a = await adminConnecte();
  if (a.erreur) return a.erreur;

  const body = await req.json().catch(() => ({}));
  const cle = typeof body?.type === 'string' ? body.type : '';
  if (cle) {
    const destinataire = typeof body?.email === 'string' ? body.email.trim() : '';
    if (!destinataire) return NextResponse.json({ erreur: 'Destinataire requis.' }, { status: 400 });
    const compose = await composerTest(cle);
    if (!compose) return NextResponse.json({ erreur: 'Type d’e-mail inconnu.' }, { status: 404 });
    try {
      await sendEmail({
        to: destinataire,
        subject: `${PREFIXE_TEST}${compose.mail.sujet}`,
        text: compose.mail.texte,
        html: compose.mail.html,
        pied: compose.mail.pied,
      });
    } catch (e) {
      if (e instanceof MissingSmtpConfigError) return NextResponse.json({ erreur: e.message }, { status: 503 });
      return NextResponse.json({ erreur: `Envoi impossible : ${(e as Error).message}` }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  }

  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  const objet = typeof body?.objet === 'string' ? body.objet.trim() : '';
  const corps = typeof body?.corps === 'string' ? body.corps : '';
  if (!email || !objet || !corps) {
    return NextResponse.json({ erreur: 'Destinataire, objet et corps sont requis.' }, { status: 400 });
  }

  try {
    // Le gabarit unique s'applique aussi au test : c'est ce qu'un membre recevra.
    await sendEmail({ to: email, subject: objet, text: corps, pied: 'interne' });
  } catch (e) {
    if (e instanceof MissingSmtpConfigError) {
      return NextResponse.json({ erreur: e.message }, { status: 503 });
    }
    return NextResponse.json({ erreur: `Envoi impossible : ${(e as Error).message}` }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
