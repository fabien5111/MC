// Envoi d'e-mails applicatifs (hors e-mails Supabase Auth, qui passent par
// leur propre config SMTP côté dashboard Supabase) via un SMTP unique —
// client commun à l'outil de test du back-office (app/admin/test-email) ET
// aux notifications d'abonnement par e-mail (app/api/cron/abonnements) : un
// seul jeu de variables d'environnement pour un seul fournisseur, plutôt que
// deux implémentations qui se seraient silencieusement désynchronisées.
//
// Fournisseur Brevo depuis la migration Infomaniak (docs/migration-infomaniak.md
// § 7.9 bis) — AWS SES a été retiré : le compte restait en bac à sable sans
// perspective de sortie, ce qui n'atteignait aucun destinataire non vérifié.
// Les variables gardent un nom neutre vis-à-vis du fournisseur : SMTP est un
// protocole standard, rien dans le code n'est spécifique à Brevo.
//
// Deux façons d'appeler, pour deux contextes différents :
//  - `sendEmail` lève `MissingSmtpConfigError` (ou l'erreur d'envoi telle
//    quelle) — c'est ce que veut un admin qui teste sa configuration : voir
//    l'échec immédiatement, jamais un succès silencieux qui masquerait une
//    panne.
//  - `sendEmailBestEffort` ne lève jamais et renvoie `true`/`false` — c'est
//    ce que veut le cron d'expiration : un e-mail qui ne part pas dégrade
//    l'information du membre, il ne doit jamais interrompre le traitement
//    des autres abonnements de la même passe.
//
// **Habillage (JEP-277)** : tout e-mail traverse ici le gabarit unique
// (`habillerEmail`, `lib/email-gabarit.ts`) — en-tête de marque, signature,
// photo de signature (JEP-378), pied. `html` n'est donc que le CORPS du
// message, et `pied` est obligatoire : chaque envoi dit s'il est facultatif
// (lien vers les préférences), obligatoire ou interne.
//
// **Expéditeur (JEP-377)** : le nom affiché est « Je pâtisse ! » (variable
// `EMAIL_SENDER_NAME` pour le changer), jamais la partie locale de l'adresse
// — Gmail affichait « noreply ».
import nodemailer from 'nodemailer';
import { createAdminClient } from '@/lib/supabase/admin';
import { siteUrl } from '@/lib/site-url';
import { CLE_LIEN_SIGNATURE, CLE_PHOTO_SIGNATURE, habillerEmail, lienSignatureValide, type PiedEmail, type ReseauSignature } from '@/lib/email-gabarit';
import { liensAffichables, type LienSocial } from '@/lib/social-links';

export class MissingSmtpConfigError extends Error {
  constructor() {
    super('Configuration SMTP manquante (variables SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASSWORD / EMAIL_SENDER).');
    this.name = 'MissingSmtpConfigError';
  }
}

/** Nom affiché de l'expéditeur. */
export const NOM_EXPEDITEUR_DEFAUT = 'Je pâtisse !';

/**
 * `EMAIL_SENDER` peut porter une adresse nue (`noreply@…`) ou déjà un nom
 * (`"X" <noreply@…>`) : dans le second cas on la garde telle quelle.
 */
export function expediteur(brut: string, nom = process.env.EMAIL_SENDER_NAME || NOM_EXPEDITEUR_DEFAUT) {
  const adresse = brut.trim();
  if (adresse.includes('<')) return adresse;
  return { name: nom, address: adresse };
}

// `replyTo` : optionnel, pour les courriels transactionnels du module contact
// (§10 de docs/contact-jira.md) — le membre répond directement à
// EMAIL_REPLY_TO, jamais à `notifications@`.
// `headers` : en-têtes supplémentaires, ex. `List-Unsubscribe` des e-mails de
// notification facultatifs (JEP-279).
export type EmailAEnvoyer = {
  to: string;
  subject: string;
  /** Corps en texte brut, SANS signature ni pied (posés par le gabarit). */
  text: string;
  /** Corps HTML, SANS enveloppe ni signature ; absent : le texte mis en paragraphes. */
  html?: string;
  pied: PiedEmail;
  replyTo?: string;
  headers?: Record<string, string>;
};

// Photo de signature et son lien (JEP-378) : lus au plus toutes les 5 minutes
// par processus (un récapitulatif peut partir vers des dizaines de membres
// d'affilée). Une lecture impossible vaut « pas de photo » : jamais un e-mail
// bloqué pour ça.
const DUREE_CACHE_PHOTO_MS = 5 * 60_000;
export type SignatureEmail = { photo: string | null; lien: string | null; reseaux: ReseauSignature[]; tutos: boolean };
const cachePhoto = globalThis as typeof globalThis & { __mcSignatureEmail?: SignatureEmail & { jusqua: number } };

export async function signatureEmail(): Promise<SignatureEmail> {
  const c = cachePhoto.__mcSignatureEmail;
  if (c && c.jusqua > Date.now()) return { photo: c.photo, lien: c.lien, reseaux: c.reseaux, tutos: c.tutos };
  let signature: SignatureEmail = { photo: null, lien: null, reseaux: [], tutos: false };
  try {
    const { data } = await createAdminClient()
      .from('site_settings' as never)
      .select('key, value')
      .in('key', [CLE_PHOTO_SIGNATURE, CLE_LIEN_SIGNATURE]);
    const valeur = (cle: string) => ((data ?? []) as { key: string; value: unknown }[]).find((l) => l.key === cle)?.value;
    const photo = valeur(CLE_PHOTO_SIGNATURE);
    signature = {
      photo: typeof photo === 'string' && /^https:\/\//.test(photo) ? photo : null,
      lien: lienSignatureValide(valeur(CLE_LIEN_SIGNATURE)),
      reseaux: [],
      tutos: false,
    };
    // Réseaux sociaux (JEP-15) et tutos vidéo (JEP-439) : mêmes règles que le site
    // (`liensAffichables`, vidéo `visible`). Chaque lecture est indépendante : une
    // table absente ou en échec retire seulement son bloc de la signature.
    const admin = createAdminClient();
    try {
      const { data: res } = await admin.from('social_links' as never).select('network, url, is_visible');
      signature.reseaux = liensAffichables((res ?? []) as unknown as LienSocial[]);
    } catch {
      /* pas de réseaux */
    }
    try {
      const { data: videos, error } = await admin.from('tutos' as never).select('id').eq('visible', true).limit(1);
      if (error) {
        // supabase-js ne lève pas : sans ce contrôle, une lecture refusée valait « aucun tuto » sans trace.
        console.error('signatureEmail : lecture des tutos en échec —', error.message);
        // Repli sur la lecture du site (rôle anon, publique), qui sert déjà l'onglet « Tutos vidéo ».
        const { getTutosReference } = await import('@/lib/data/reference');
        signature.tutos = (await getTutosReference()).some((t) => t.visible);
      } else {
        signature.tutos = ((videos ?? []) as unknown[]).length > 0;
      }
    } catch {
      /* pas d'encart tutos */
    }
  } catch {
    signature = { photo: null, lien: null, reseaux: [], tutos: false };
  }
  cachePhoto.__mcSignatureEmail = { ...signature, jusqua: Date.now() + DUREE_CACHE_PHOTO_MS };
  return signature;
}

export async function sendEmail({ to, subject, text, html, pied, replyTo, headers }: EmailAEnvoyer): Promise<void> {
  const { SMTP_HOST: host, SMTP_PORT: port, SMTP_USER: user, SMTP_PASSWORD: pass, EMAIL_SENDER: from } = process.env;
  if (!host || !port || !user || !pass || !from) throw new MissingSmtpConfigError();

  const signature = await signatureEmail();
  const habille = habillerEmail({
    texte: text,
    contenuHtml: html,
    pied,
    urlSite: siteUrl(),
    photoSignature: signature.photo,
    lienSignature: signature.lien,
    reseaux: signature.reseaux,
    tutos: signature.tutos,
  });

  const transport = nodemailer.createTransport({
    host,
    port: Number(port),
    secure: Number(port) === 465,
    auth: { user, pass },
  });
  await transport.sendMail({
    from: expediteur(from),
    to,
    subject,
    text: habille.texte,
    html: habille.html,
    replyTo,
    headers,
  });
}

/** Envoi qui ne lève jamais : `ok` et, en cas d'échec, le message d'erreur (tracé par l'appelant). */
export async function sendEmailResultat(email: EmailAEnvoyer): Promise<{ ok: true } | { ok: false; erreur: string }> {
  try {
    await sendEmail(email);
    return { ok: true };
  } catch (e) {
    const erreur = (e as Error).message;
    console.error(`email: envoi à ${email.to} échoué :`, erreur);
    return { ok: false, erreur };
  }
}

/** Renvoie `true` si l'e-mail est parti, `false` sinon — jamais ne lève. */
export async function sendEmailBestEffort(email: EmailAEnvoyer): Promise<boolean> {
  return (await sendEmailResultat(email)).ok;
}
