import { execSync } from 'node:child_process';
import { collectMaterialSymbolIcons } from './scripts/material-symbols.mjs';
import { EN_TETE_NON_INDEXABLE, MOTIF_HOTE_NON_INDEXABLE } from './lib/indexation.mjs';

/**
 * Identifiant du build — sert de version au cache du service worker et de
 * numéro de version diagnostique sur `/contact`.
 *
 * POURQUOI IL NE PEUT PAS ÊTRE UNE SIMPLE VARIABLE D'ENVIRONNEMENT. Le nom du
 * cache PWA doit changer à CHAQUE déploiement, sans quoi le worker ne purge
 * jamais le précédent et les navigateurs restent des heures sur une version
 * périmée — la régression que raconte la section « Installation (PWA) » de
 * CLAUDE.md. Une valeur posée à la main dans un panneau ne changerait qu'à la
 * main, donc jamais : c'est exactement ce qui s'est produit en quittant Vercel,
 * qui posait `VERCEL_GIT_COMMIT_SHA` de lui-même (docs/migration-infomaniak.md
 * § 7.16).
 *
 * La valeur est **inlinée au build** par la clé `env` ci-dessous — vérifié
 * dans `.next/server`, y compris pour une route `force-dynamic`. Cette
 * fonction est donc réévaluée à chaque démarrage du serveur, sans effet : le
 * code compilé porte déjà le littéral du build.
 */
function identifiantDeBuild() {
  // Fourni explicitement, ou par Vercel qui le pose seul : on le respecte.
  const fourni = process.env.APP_BUILD_ID || process.env.VERCEL_GIT_COMMIT_SHA;
  if (fourni) return fourni;

  // Le commit courant quand le déploiement est un clone git — le cas sur
  // Virtuozzo. Préféré à un horodatage : il relie une version servie à un
  // commit, ce qui est précisément l'usage de `/contact`.
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    // Ni variable ni dépôt git. Un horodatage garantit l'unicité, seule
    // propriété dont le nom de cache ait réellement besoin.
    return `t${Date.now().toString(36)}`;
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Dossier de build, `.next` par défaut. `NEXT_DIST_DIR` n'est posée QUE par
  // `scripts/deploiement-app.sh`, le temps de construire à côté du build en
  // service (JEP-299) : le dossier est ensuite renommé en `.next`, et
  // `next start`, lancé sans la variable, lit `.next`. Ne jamais la poser sur
  // le processus pm2 ni dans le panneau Virtuozzo — le serveur chercherait
  // alors un build qui n'existe plus sous ce nom.
  distDir: process.env.NEXT_DIST_DIR || '.next',

  // Inlinée au build, côté serveur comme côté navigateur. Ne pas la préfixer
  // `NEXT_PUBLIC_` : ces variables-là restent relues à l'exécution par le code
  // serveur, ce qui rouvrirait la porte à une valeur qui ne change plus
  // (§ 7.16, « Les NEXT_PUBLIC_* comptent aux DEUX moments »).
  //
  // `MATERIAL_SYMBOLS_ICON_NAMES` : sous-ensemble d'icônes Material Symbols
  // réellement utilisées par le code (`scripts/material-symbols.mjs`),
  // recalculé à CHAQUE build — jamais une liste entretenue à la main, sans
  // quoi une icône ajoutée s'afficherait en texte tant que la liste ne
  // serait pas mise à jour. Consommée par `app/layout.tsx` pour ne demander
  // à Google Fonts que ces icônes (`icon_names=`), au lieu de la police
  // variable complète.
  env: {
    APP_BUILD_ID: identifiantDeBuild(),
    MATERIAL_SYMBOLS_ICON_NAMES: collectMaterialSymbolIcons().join(','),
  },

  // `/cookies` n'est pas une page : la politique de cookies est le § 10 de
  // /confidentialite (JEP-128) — un seul texte, sinon les deux finissent par se
  // contredire. Redirection de configuration, évaluée avant `middleware.ts` :
  // elle passe donc aussi sous COMING_SOON, vers une page légale exemptée.
  // Temporaire (307) : un 308 resterait figé dans les navigateurs si l'adresse
  // devenait un jour une vraie page.
  //
  // Raccourcis de la bio Instagram (06/12/2026) : `jepatisse.com/decouvrir`
  // s'affiche à la place d'une adresse à rallonge, et la redirection pose les
  // paramètres `utm_` qui rangent ce trafic à part dans GA4. Notre domaine
  // plutôt qu'un raccourcisseur tiers (confiance, pas de traceur, pas de lien
  // mort si le service ferme). Un raccourci = un réseau : le réutiliser
  // ailleurs (TikTok…) compterait ses visites comme venant d'Instagram.
  // Temporaires (307) pour la même raison que `/cookies`.
  async redirects() {
    const instagram = (source, chemin) => ({
      source,
      destination: `${chemin}?utm_source=instagram&utm_medium=social&utm_campaign=bio`,
      permanent: false,
    });
    return [
      { source: '/cookies', destination: '/confidentialite#cookies', permanent: false },
      instagram('/decouvrir', '/'),
      instagram('/essai-gratuit', '/plans'),
      instagram('/tutos', '/aide'),
    ];
  },

  // JEP-274 — `X-Robots-Tag: noindex, nofollow` sur TOUTE réponse d'un domaine
  // autre que `www` : pages, images, fichiers, API. Posé ici plutôt que dans le
  // middleware, dont le `matcher` exclut justement les assets statiques. La
  // condition `has` porte sur `Host` et exclut `www` explicitement (cf.
  // lib/indexation.mjs) : `www` ne reçoit jamais l'en-tête.
  async headers() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: MOTIF_HOTE_NON_INDEXABLE }],
        headers: [EN_TETE_NON_INDEXABLE],
      },
    ];
  },

  // Rien ici pour `/sw.js` : il est désormais servi par `app/sw.js/route.ts`,
  // qui pose lui-même `Cache-Control: no-store` et son `Content-Type` — un
  // service worker ne doit jamais être servi depuis un cache intermédiaire,
  // sans quoi le navigateur mettrait des heures à voir un remplacement
  // (interrupteur d'arrêt compris).
};

export default nextConfig;
