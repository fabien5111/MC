# Je pâtisse ! — Documentation technique

Site de partage de recettes de pâtisserie. Application web full-stack
TypeScript, hébergée chez **Infomaniak** — application et base sur Virtuozzo
Cloud (Genève), photos sur le stockage objet Swift. La pile d'authentification
et d'API est **Supabase auto-hébergée** (PostgreSQL + GoTrue + PostgREST), pas
le service managé.

## Repères pour travailler sur ce dépôt

- **Production** : `www.jepatisse.com` est le site ouvert au public (JEP-372) ;
  `dev.jepatisse.com`, servi par le même nœud Virtuozzo, reste l'**URL de test**
  (non indexée, trafic interne dans GA4 ; voir « Déploiement »). Ne pousser sur
  `main` que du code vérifié.
- **L'utilisateur travaille exclusivement en ligne, jamais en local** — pas de
  terminal sur sa machine, pas de client SSH installé. Toute action côté
  infrastructure (Virtuozzo, DNS Infomaniak, secrets GitHub…) doit donc
  préciser **« Où : »** avant la manœuvre — quel nœud (216658 applicatif,
  216680 équilibreur de `jepatisse-app`, 216115 équilibreur de
  `jepatisse-bdd`, 216075 PostgreSQL, 216114 GoTrue, 216242 PostgREST,
  217256 pgweb), et par quel canal (console Infomaniak / *Configuration
  manager* / éditeur de configuration / Web SSH du nœud). Ne jamais supposer
  qu'une commande shell est possible sans avoir nommé le nœud — ni qu'elle
  s'exécutera en root : le Web SSH du nœud 216115 tourne sous l'utilisateur
  `nginx`, sans `sudo`, et n'écrit que dans `conf.d/`.
- **Une commande destinée au Web SSH tient sur UNE seule ligne**, enchaînée
  par `&&` ou `;` — jamais un bloc de plusieurs lignes, ni une boucle, ni un
  `if` déplié. Un bloc collé dans un terminal web s'exécute ligne par ligne,
  mélange sa sortie aux invites intermédiaires, et rend le résultat
  inexploitable à la copie. Corollaire, plus important encore : **quand la
  sortie doit être recopiée ailleurs** (clé, jeton, empreinte, chaîne de
  connexion), elle doit être produite **sur une seule ligne, seule** — sans
  titre, sans repère, sans ligne voisine. Tout ce qui l'entoure finit copié
  avec elle : c'est ce qui a mutilé deux fois la clé de déploiement
  (§ « Déployer `main` automatiquement » de `DEPLOY.md`). Une valeur qu'on
  veut vérifier se demande par une **seconde** commande, pas en ajoutant une
  ligne à la première.
- **Une action posée dans un panneau ne prouve pas qu'un processus l'a
  reçue.** Après toute variable ou fichier modifié côté Virtuozzo, vérifier
  l'état **du processus**, pas celui de l'interface — `pm2 env <id>` sur la
  pile Node.js, `/proc/<pid>/environ` du vrai PID sur un nœud Docker (jamais
  `/proc/1/environ`, qui est le lanceur de la plateforme). Ce contrôle a
  tranché plusieurs pannes coûteuses le 13/09 (§ 7.17, § 7.21 du dossier de
  migration) — un panneau à jour et un processus à jour sont deux choses
  différentes.
- **Vérification** avant tout push : `npm run typecheck` (et `npm run build`
  pour les changements structurels).
- **Langue** : code commenté en français, UI en français ; les messages de
  commit sont en français.
- **Types de la base** : ne jamais éditer `lib/database.types.ts` à la main —
  le régénérer par le workflow manuel « Régénérer les types de la base »,
  qui ouvre une pull request (jamais d'écriture directe sur `main`). Il joint
  la base par un tunnel SSH à travers le nœud applicatif (216658) et le
  réseau interne — **aucun Endpoint à ouvrir** (rôle `gen_types`, privilège
  `REFERENCES` seul ; `DEPLOY.md` § « Régénérer les types de la base »).
- **Images** : déposées sur le **stockage objet Swift** par le navigateur, via
  une URL signée mintée par `/api/stockage/televersement` — les octets ne
  transitent jamais par l'application. Compression côté client via
  `lib/images.ts` / composant `ImageSlot`. (Les data-URL en base sont
  l'ancien modèle, entièrement repris par le lot B ; il n'en reste que dans
  `articles.content`, hors périmètre.)
- **Photo de profil (avatar)** : mêmes gestes que les photos de recette — coller
  (Ctrl+V ou bouton), stockage en ligne, recadrage carré (`PhotoEditorModal`).
  `ImageSlot` rond : `actionsSousCadre` pose les boutons en barre sous le cercle,
  `recadrerAvantValidation` ne remonte la photo (`onChange`) qu'une fois le
  recadrage validé — sans quoi `ProfileHeader.saveImage` déposait sur Swift la
  photo brute puis la recadrée. Annuler le recadrage abandonne la photo.
- **Ne jamais recharger une image déjà sur Swift dans un `<canvas>`** (via
  `resizeDataUrlToThumb`/`chargerImageDepuisSrc`, `lib/images.ts`) **si elle
  n'a pas changé** : `crossOrigin="anonymous"` exige un en-tête CORS sur la
  lecture, que le conteneur peut ne pas renvoyer — l'échec remonte en
  « Image illisible » sur une image qui s'affiche pourtant très bien. Bug
  réel rencontré dans `CreerForm` : les vignettes (`hero_thumb_url`/
  `hero_card_url`) étaient recalculées à **chaque** enregistrement même sans
  changement de photo, cassant la sauvegarde de toute recette déjà illustrée.
  Corrigé en ne recalculant que si `hero`/`heroOriginal` est un dépôt frais
  (`estDataUrlImage`, `lib/storage.ts`) — sinon les colonnes sont omises de
  l'update, gardant les vignettes déjà en base.
  **Cause réelle** (mesurée le 10/10/2026) : le CORS de `jp-photos` est
  correct, mais Swift ne renvoie `Access-Control-Allow-Origin` qu'à une
  requête portant `Origin`, sans `Vary: Origin`, en cache `immutable` d'un
  an — la copie mise en cache par un `<img>` ordinaire était resservie à la
  requête CORS du canvas.
  **Solution définitive (12/10/2026) : les vignettes d'une photo DÉJÀ sur
  Swift sont fabriquées par le SERVEUR**, jamais relues dans un canvas.
  `POST /api/stockage/vignettes` (`lib/vignettes-data.ts`, `sharp`) lit
  l'objet `jp-photos/recettes/…`, dépose `hero_thumb_url` (96 px) et
  `hero_card_url` (480 px) et rend leurs URL ; l'appelant les écrit en base
  sous sa session (`demanderVignettes`, `lib/storage-client.ts`). Entre le
  serveur et Swift il n'y a ni CORS ni cache de navigateur. Utilisé par la
  relecture d'import et par Admin → Photos du site, dont le message d'échec
  nomme la vraie cause (lecture, décodage, dépôt) et qui reprend aussi les
  vignettes marquées d'une chaîne vide par l'ancien rattrapage. La source est
  restreinte aux objets `recettes/` de `jp-photos` (jamais d'URL libre : SSRF).
  Reste côté navigateur : le dépôt **frais** de `CreerForm`, dont la photo est
  déjà en mémoire (aucune relecture, donc aucun CORS). `chargerImageDepuisSrc`
  garde `?cors=1` pour ce qui l'utilise encore. Une vignette qui manque
  n'est **pas** compensée par la photo pleine sur la carte : ce serait masquer
  l'échec en alourdissant la page.
- **Scripts SQL** : ne pas créer de fichier `.sql` dans `db/`. Toute
  migration ou requête SQL doit être affichée directement dans la
  conversation (bloc de code SQL), pour être copiée-collée dans **pgweb**,
  l'éditeur SQL en ligne posé le 19/09/2026 :
  `https://auth.jepatisse.com/pgweb/` (nœud 217256, rôle `pgweb_admin`,
  mode opératoire complet dans `DEPLOY.md` § « Éditeur SQL en ligne »).
  Deux conséquences à ne pas confondre : l'utilisateur a de nouveau une
  console SQL permanente, mais **Claude n'y a aucun accès** — elle est
  derrière une authentification HTTP Basic dont lui seul a les identifiants,
  et c'est lui qui exécute. Écrire le SQL en supposant qu'il sera lu et joué
  par un humain : commenté, idempotent quand c'est possible, jamais une
  suite de gestes à enchaîner à l'aveugle. Le port 5432 reste fermé ; un
  outil **extérieur** (runner GitHub Actions) passe par le nœud applicatif en
  SSH (`scripts/tunnel-bdd.mjs`), jamais par un Endpoint.
- **pgweb ne peut PAS modifier la structure d'une table** (`ALTER TABLE`,
  qu'il s'agisse d'ajouter une colonne ou une contrainte). Découvert le
  25/09/2026 (JEP-254) : `pgweb_admin` a `LOGIN BYPASSRLS` et rien de plus
  — aucun `GRANT` de privilèges (`SELECT`/`INSERT`/…) ne remplace la
  propriété de la table, qu'a exclusivement `postgres`, et `pgweb_admin` n'a
  pas non plus le droit de se rendre membre de `postgres`
  (`grant postgres to pgweb_admin` échoue avec « permission denied to grant
  role »). **Pour toute migration qui touche une table existante**, écrire le
  SQL comme d'habitude pour la partie lisible (fonctions, requêtes), mais
  préciser dans le message qu'il faudra le jouer via `psql` en tant que
  `postgres`, en Web SSH sur le nœud **216075** (PostgreSQL), pas via
  pgweb — `psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "…"`. Une
  fonction (`CREATE FUNCTION`) ou une requête de lecture/écriture de
  données, elles, passent bien par pgweb : la limite ne porte que sur le
  DDL des tables.
- **Une fonction `SECURITY DEFINER` doit appartenir à `postgres`, jamais à
  `pgweb_admin`** — elle s'exécute avec les droits de son propriétaire.
  Découvert le 01/10/2026 (JEP-249), deux pièges en chaîne : `postgres`
  n'est **pas superutilisateur** sur cette base, donc
  `alter function … owner to postgres` sur une fonction créée dans pgweb
  échoue (« must be owner of function »), et un `CREATE` de plusieurs
  milliers de caractères collé dans le Web SSH est **tronqué** par le
  terminal (la commande reste ouverte sur une invite `>`). Mode opératoire :
  1. **pgweb** — créer la fonction sous un nom de modèle
     (`<nom>_modele`), lisible sur plusieurs lignes, puis
     `revoke all … from public, anon, authenticated` sur ce modèle ;
  2. **Web SSH 216075**, une ligne courte — `postgres` la recopie sous le
     vrai nom, et en devient propriétaire :
     `psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "do \$\$ begin execute replace(pg_get_functiondef('public.<nom>_modele(<types>)'::regprocedure), '<nom>_modele', '<nom>'); end \$\$; grant execute on function public.<nom>(<types>) to authenticated;"`
     (le corps ne doit pas contenir son propre nom, sinon `replace` le
     réécrit aussi ; `\$` obligatoire, sans quoi le shell efface `$$`) ;
  3. **pgweb** — `drop function public.<nom>_modele(<types>)`, puis
     contrôler `pg_get_userbyid(proowner)` dans `pg_proc`.
  Remplacer une fonction existante appartenant déjà à `postgres` suit le même
  chemin (pgweb ne peut pas la remplacer : « must be owner »). Une fonction
  sans privilège (`SECURITY INVOKER`, calcul pur comme `mc_ingredient_key`)
  peut rester à `pgweb_admin`.
- **Aide contextuelle : un picto « ? », jamais un encadré** (JEP-391).
  Chaque emplacement (`HelpBlockSlot`, `HelpSlotClient`, `HelpPageSlot`) rend
  `HelpBlock` : picto `help_outline` seul (« ? » dans son cercle foncé, sans libellé ni fond), à toute largeur et sur tous les appareils, titre en infobulle et `aria-label` ; le clic ouvre une fenêtre (portée dans `document.body`,
  `z-[105]`) avec titre, texte et vidéo du bloc. « ? » et non « i » : le « i »
  sert à un renseignement ou un état, pas à l'aide « comment faire ». **Plus
  aucun masquage** : la croix, « Réafficher les aides » (`/reglages`), les
  statuts et boutons d'activation de `/aide` et la route `/api/aide/masquages`
  ont disparu ; `help_dismissals` reste en base, ni lue ni écrite (les anciens
  masquages sont sans effet). Contenu : Admin → Blocs d'aide ; lecture par le
  cache des référentiels, aucune requête par rendu.
  **Éléments répétés (étapes de `/creer`, de la relecture, du mode Préparer)** : le picto est posé sur **chaque** étape (plus de `=== 0`), même rendu que partout ailleurs.
- **Titres : trois classes, jamais une taille propre** (JEP-428, `tailwind.config.ts`).
  `text-titre-page` (32 px sur téléphone, 40 px dès 1 024 px, fluide entre les
  deux par `clamp()`), `text-titre-section` (28 px partout) et `text-titre-sous`
  (20 px : sous-section, titre de fenêtre) portent taille, interlignage et
  graisse. Un `<h1>`, `<h2>` ou `<h3>` ne reçoit ni `text-[Npx]`, ni
  `text-xl`, ni `font-bold` / `leading-*` : c'est ce qui rend les titres
  homogènes d'un écran à l'autre (ils faisaient 53 tailles différentes, et dix
  titres d'accueil, de profil ou de pages simples restaient à 40 px sur
  téléphone). Hors échelle, volontairement : titres de cartes de recette
  (`text-xl`), étiquettes en capitales (`label-md`), titres de fenêtre
  `headline-sm`, cartes d'aperçu de partage, carnet CAP imprimé.

- **Polices** : Playfair Display / Work Sans / Parisienne sont servies par
  `next/font/local` (`app/fonts.ts`), fichiers `.woff2` versionnés dans
  `app/fonts/` (sous-ensemble `latin` des polices variables de Google Fonts),
  auto-hébergées depuis `/_next/static` — jamais un `<link>` vers
  `fonts.googleapis.com`, qui bloquait le premier affichage (audit PageSpeed
  du 28/09/2026). **Jamais `next/font/google`** (JEP-299) : il téléchargeait
  les polices chez Google à chaque build, et Google renvoie parfois des
  adresses sans extension que Next 15.5 ne sait pas lire — build en échec sur
  le nœud (04/10) puis sur un runner GitHub (06/10). Material
  Symbols reste chargée depuis Google (police à ligatures, non gérable par
  `next/font`), mais réduite au poids (`wght@300`, seule valeur utilisée) et
  aux icônes réellement affichées par le code — sous-ensemble recalculé à
  **chaque build** par `scripts/material-symbols.mjs` (jamais une liste
  entretenue à la main : une icône ajoutée au code apparaît d'elle-même au
  prochain déploiement). La restriction d'axe seule ne réduisait quasiment
  rien (976 Kio contre 974 pour le catalogue complet) — tout le poids vient
  du nombre de glyphes, d'où l'obligation du sous-ensemble par nom
  (`icon_names=`, 34 Kio pour ~180 icônes).

---

## Stack

| Couche | Technologie | Version |
|---|---|---|
| Framework | **Next.js** (App Router, Route Handlers) | 15.x |
| Langage | **TypeScript** (mode strict) | 5.7 |
| UI | **React** (Server + Client Components) | 19 |
| Styles | **Tailwind CSS** (design tokens dans `tailwind.config.ts`) | 3.4 |
| Backend | **Supabase auto-hébergée** — PostgreSQL + GoTrue + PostgREST, RLS | PG 17.6 |
| Client Supabase | `@supabase/supabase-js` + `@supabase/ssr` (auth par cookies) | 2.x / 0.12 |
| Stockage | **Swift** (Infomaniak Public Cloud), dépôt signé TempURL | — |
| IA | **API Anthropic (Claude)** — import et ajustement de recettes | `claude-haiku-4-5` (structuration) / `claude-sonnet-5` (lecture de photos) |
| Hébergement | **Infomaniak Virtuozzo Cloud** (Genève) — pile Node.js native + `pm2`, derrière un équilibreur NGINX | Node 22.x |

## Architecture

```
app/                    Pages et routes (App Router)
├── page.tsx            Accueil
├── connexion/          Connexion / inscription (e-mail + OAuth)
├── creer/              Éditeur de recette (création + édition)
├── recette/[id]/       Fiche recette (consultation, création d'une fournée)
├── fournee/[id]/       Fiche + mode Pâtisser d'une fournée (Préparer/Pâtisser)
├── execution/[id]/     Ancienne URL d'une session — redirection vers /fournee/[id]
├── courses/[id]/       Liste de courses
├── profil/             Profil (recettes, favoris, fournées, listes)
├── recherche/          Recherche avancée (facettes + résultats)
├── idees/              Boîte à idées (liste + tri + votes)
├── idees/nouvelle/     Proposer une idée (formulaire + prévention des doublons)
├── notifications/      Toutes les notifications (filtre Membre / Administrateur)
├── projets/nouveau/    Mode projet — étape 1 d'un projet pas encore créé
│                       (choix IA / manuel ; aucune écriture)
├── projets/[id]/       Mode projet — page verticale « vue recette » (intention,
│                       structure, étapes, quantités, essais, validation)
├── importer/           Import de recette par IA (texte collé)
├── relecture/[id]/     Relecture d'un brouillon importé
├── admin/              Back-office (layout partagé + 5 sous-écrans)
├── api/
│   ├── projet/           POST — création d'un projet au passage à l'étape 2
│   │                     (recette + satellites + proposition de l'IA)
│   ├── projet/structure/ POST — format visé + composants proposés (IA)
│   ├── projet/composant/ POST — recette de base proposée pour un composant (IA)
│   ├── import-url/       POST — analyse IA d'une recette (texte) → brouillon
│   ├── transcribe-photo/ POST — lecture IA d'UNE photo de page → texte
│   ├── scale-recipe/     POST — coefficient IA d'ajustement des quantités
│   ├── recherche/compte/ GET  — compte seul des résultats (tiroir mobile)
│   ├── ingredients/      GET  — autocomplétion des ingrédients
│   ├── idees/similaires/ GET  — suggestions anti-doublons (titre en cours de saisie)
│   ├── recipes/          GET  — pagination de l'accueil
│   ├── recipes/picker/   GET  — recherche de recettes (remplacement d'un ingrédient)
│   ├── cron/notifications/ GET — outbox, rappels de fournée, récapitulatifs
│   ├── push/abonnement/  POST/DELETE — appareil abonné aux notifications (Web Push)
│   ├── push/test/        POST — notification d'essai vers ses propres appareils
│   ├── compte/mot-de-passe/ POST — alerte de sécurité après changement de mot de passe
│   ├── admin/impersonate/ POST — lien de connexion « en tant que »
│   └── impersonation/    POST — fin de session / journal d'audit
├── auth/callback/      Callback OAuth / confirmation e-mail
└── auth/impersonation/ Consommation d'un lien « en tant que »

components/             Composants React (client pour l'interactif)
lib/                    Accès données typés + logique métier pure
├── supabase/           Clients navigateur / serveur / middleware
├── database.types.ts   Types générés depuis la base Supabase
└── *.ts                recipes, profile, executions, admin, recipe-plan…
                        (ideas.ts / ideas-data.ts : logique pure vs RPC serveur)
middleware.ts           Auth : protège les routes privées (runtime Node)
instrumentation.ts      Démarrage du serveur : boucle de vidange de la file de notifications
```

### Principes

- **Server Components** pour la lecture des données (requêtes Supabase côté
  serveur, RLS appliquée via la session en cookies) ; **Client Components**
  (`'use client'`) pour l'interactivité, avec mutations Supabase côté
  navigateur puis `router.refresh()` pour resynchroniser le rendu serveur.
- **Toute écriture doit resynchroniser le serveur.** Les lectures étant
  rendues côté serveur, une écriture sans invalidation laisse les vues déjà
  rendues figées jusqu'à un rechargement complet (carnet, favoris, listes,
  compteurs…). Utiliser le hook `useMutation` (`lib/use-mutation.ts`) :
  écriture + `confirm` optionnel + alerte d'erreur + `router.refresh()`.
- **Logique métier pure** isolée dans `lib/` (ex. `recipe-plan.ts`,
  `recipe-view.ts`) : fonctions sans effet de bord, utilisables côté serveur
  comme côté client.
- **Alias d'import** `@/*` → racine du projet (`tsconfig.json`).
- **Spinner.** Pour toute action asynchrone susceptible de prendre du temps
  (écriture serveur suivie d'une navigation, traitement IA, import…), utiliser
  le spinner maison « Le Fouet » (`components/Spinner.tsx`) via l'overlay
  plein écran `components/LoadingOverlay.tsx` — jamais un indicateur local
  (icône qui tourne dans un bouton, texte « Chargement… »). Cet overlay est
  déjà déclenché automatiquement sur les navigations par lien/formulaire
  (`components/NavigationSpinner.tsx`) ; pour une action déclenchée par du
  code (mutation suivie d'un `router.push`, appel IA...), afficher
  `<LoadingOverlay visible={busy} />` explicitement le temps de l'opération
  (cf. `components/recipe/DuplicateButton.tsx`).
- **`busy` couvre aussi la resynchronisation.** `router.refresh()` ne rend pas
  de promesse : émis tel quel, il laissait `useMutation` éteindre le spinner
  dès l'écriture réseau aboutie, alors que le rendu serveur n'était pas encore
  revenu — les modifications apparaissaient une seconde plus tard, sur une
  interface redevenue active. `useMutation` l'enveloppe donc dans une
  transition (`useTransition`) et garde `busy` vrai jusqu'à ce que le nouveau
  rendu soit appliqué. Conséquence à connaître : le spinner d'une écriture
  reste affiché plus longtemps qu'avant, et d'autant plus que la page à
  re-rendre est lourde (la fiche recette planifiée, par exemple) — c'est le
  temps réel de l'opération, pas une régression.
- **Une fenêtre modale ne porte jamais sa propre resynchronisation.** Une
  transition meurt avec le composant qui la porte : si la modale se ferme
  aussitôt l'écriture faite, son `pending` disparaît, le spinner s'éteint et
  les modifications n'apparaissent qu'une seconde plus tard. Écrire avec
  `refresh: false`, puis laisser le **parent** — qui reste monté — appeler le
  `refresh()` rendu par `useMutation`, émis de façon synchrone avant la
  fermeture pour que son voile soit déjà en place au rendu qui démonte la
  modale (cf. `IngredientExpandDialog` / `PlanIngredientsEditor`
  `onExpansionDone`).
- **Suppression optimiste dans une liste.** Doubler malgré tout `useMutation`
  d'un état local initialisé depuis les props (`useState` + `useEffect` de
  resynchronisation) et filtrer l'élément supprimé au succès de la mutation :
  la liste se met à jour dès la fin de l'écriture, sans attendre le rendu
  serveur (cf. `ProfileTabs.tsx` `delRecipe` / `components/ImporterList.tsx`
  `supprimer`).

## Authentification

- Supabase Auth par **cookies** (`@supabase/ssr`), vérifiable côté serveur.
- **Deux niveaux de vérification, à ne pas confondre.** `getCurrentUser()`
  (`lib/auth.ts`) et le middleware lisent les claims du JWT, **vérifiés
  localement** (`getClaims()`, signature ES256 contre le JWKS du projet) :
  aucun aller-retour vers le serveur d'authentification. Un `getUser()` en
  coûtait onze instructions SQL côté GoTrue, à chaque rendu de page — ~65 % du
  trafic base restant une fois les référentiels mis en cache. Contrepartie
  assumée : une session révoquée reste acceptée jusqu'à l'expiration de son
  jeton (TTL réglé dans Supabase → Authentication → Sessions). Le back-office
  refuse cette fenêtre : ses trois gardes passent par `getVerifiedUser()`, qui
  interroge réellement le serveur. Un seul `getUser()` existe dans tout le
  site, dans `getAuthUser()` — ne pas en ajouter. Cf.
  `docs/note-regression-cache.md`.
- **Campagnes publicitaires (`ads`) en cache** comme un référentiel
  (`lib/ads.ts`), avec la **date du jour dans la clé** : sans elle, une
  campagne programmée n'apparaîtrait qu'à l'expiration du cache et une campagne
  terminée continuerait de s'afficher. Invalidation depuis `/admin/partenaires`
  via `revalidateReference('ads')`.
- **Un visuel par appareil** (JEP-367) : `ads.image_url` (ordinateur,
  obligatoire pour un encart illustré), `image_url_tablet` et
  `image_url_mobile` (facultatifs). Repli calculé par `adSources`
  (`lib/ads-config.ts`, testé) : téléphone → tablette → ordinateur, tablette →
  ordinateur. Rendu par `<picture>` (seuils `md` / `lg`) : une seule image
  téléchargée. Formats conseillés par emplacement dans `AD_SLOTS.variantes`.
  **Seul le visuel « ordinateur » est plafonné en hauteur** (et donc recadré),
  y compris quand un autre appareil le reprend ; un visuel dédié s'affiche
  entier — plafonné, un 750 × 400 était rogné à 260 px. Même règle pour la
  bannière d'accueil (`HomeBanner`) : cadre 2,5:1 imposé seulement là où la
  bannière « web » est affichée, hauteur naturelle pour une bannière tablette
  ou mobile propre.
  Colonnes posées par `psql` (nœud 216075) : lues en `select('*')`, écrites
  seulement si elles changent — avant la migration, tout fonctionne sauf le
  dépôt d'une variante. Admin → Partenaires : la saisie s'ouvre **sous** le
  tableau, en pleine largeur (plus de tiroir latéral).
- Fournisseurs : **e-mail/mot de passe** (avec confirmation par e-mail) et
  **OAuth Google** (callback : `/auth/callback`).
- `middleware.ts` (runtime **Node.js**) protège `/profil`, `/reglages`,
  `/choix-pseudo`, `/creer`, `/admin`, `/execution`, `/courses`, `/importer`,
  `/relecture`, `/idees/nouvelle`, `/notifications` → redirection vers `/connexion?next=…` si non
  connecté. Tolérant aux pannes : une erreur Supabase transitoire ne bloque pas
  le site, le contrôle fin restant assuré dans chaque page (`requireUser`,
  `requireAdmin`).
- **`getProfile()` est le seul accesseur du profil courant** (`lib/auth.ts`) :
  `getRole` / `isAdmin` / `isManager` en dérivent, sans requête propre. Les deux
  lectures d'origine visaient la même ligne (`select role` et `select *`) avec
  chacune son `cache()` React — elles ne se dédupliquaient donc jamais, et le
  `Header` appelait les deux sur chaque page (9 878 requêtes au relevé du
  25/08/2026). Ne pas rajouter de lecture directe de `profiles` visant
  l'utilisateur courant ; les colonnes sont énumérées (`PROFILE_COLUMNS`), la
  table portant trois colonnes d'image en data-URL. Cf.
  `docs/note-regression-cache.md`.
- Rôles applicatifs dans `profiles.role` : `admin` (accès complet) et
  `gestionnaire` (back-office restreint) — voir ci-dessous. Toute autre valeur
  (`member`, `null`…) vaut membre ordinaire.

### Pseudo (création de compte)

L'inscription demande un **pseudo**, et non plus un « nom complet ». Un seul
geste de saisie alimente **deux colonnes**, et c'est la clé du dispositif :

```
saisie « Fabien Chenu »
  → profiles.full_name = "Fabien Chenu"   (nom affiché, casse et accents gardés)
  → profiles.username  = "fabien-chenu"   (adresse du profil public /u/…)
```

- **L'unicité insensible à la casse est portée par le SLUG**, pas par le texte
  affiché : « Fabien » et « fabien » produisent tous deux `fabien`, et l'index
  unique sur `username` refuse le second sans qu'aucun code ne s'en occupe. Le
  même mécanisme attrape gratuitement « Élise » vs « Elise » et « Fabien » vs
  « Fabien! ». Ne pas ajouter de second dispositif d'unicité sur `full_name`
  côté application : la comparaison `ilike` de `pseudoDisponible` est un
  confort d'affichage (message clair avant l'envoi), la contrainte est en base.
- **Longueur 3 à 20** (`PSEUDO_MIN_LENGTH` / `PSEUDO_MAX_LENGTH`). Ce n'est pas
  la base qui a décidé, c'est la carte de recette : l'auteur y est affiché en
  `text-xs` sous un titre déjà serré (`RecipeCardLayout`), et au-delà d'une
  vingtaine de caractères le nom tronque sur mobile. 20 tient par ailleurs sous
  le plafond de 30 du slug — aucun pseudo valide ne peut donc produire un
  handle tronqué, ce qui ferait coller deux pseudos distincts sur la même URL.
- **Pas de contrainte CHECK sur `full_name`** : le trigger `handle_new_user` y
  recopie le nom du compte Google, qui peut dépasser 20 caractères. Une
  contrainte ferait échouer l'insertion dans `auth.users` — c'est-à-dire
  casser la connexion Google entière. La longueur est tenue par l'application ;
  la base ne contraint que `username`.
- **Casse** : un pseudo saisi entièrement en majuscules est ramené à une
  capitale par mot (`FABIEN` → `Fabien`). Seulement s'il compte au moins
  3 lettres — `JP` et `MC` sont des initiales, pas un cri — et seulement à la
  **sortie du champ**, jamais à la frappe : corriger « FAB » en « Fab » dès la
  troisième lettre empêcherait de taper « FABIEN ».
- **Contrôle IA** (`lib/ai/pseudo-moderation.ts`, modèle `claude-haiku-4-5`) :
  grossièreté, propos haineux, diffamation, personnalité non recommandable,
  usurpation. Un seul message côté visiteur — « Pseudo non autorisé » —, jamais
  le motif : l'expliciter, c'est apprendre à contourner. Le motif part dans les
  journaux serveur avec la version du prompt. **Best-effort** (même doctrine que
  `/api/idees/verifier-doublon`) : clé absente, panne ou réponse illisible →
  on autorise, parce que bloquer l'inscription sur une panne de l'API Anthropic
  reviendrait à fermer le site. D'où le filet **local** de `lib/pseudo.ts`
  (noms réservés + grossièretés évidentes), qui ne dépend d'aucun réseau — il
  compare **mot à mot le slug**, jamais par sous-chaîne, sinon « con » refuserait
  « Constance ».
- **Durcissement (JEP-266, prompt v2)** : **toute** vulgarité, même légère
  (« merde », « con », « cul »…), et deux motifs nouveaux, `religion`
  (divinités, figures, termes de culte, slogans) et `politique` (partis,
  idéologies, slogans, élus, militantisme, conflits internationaux compris) ;
  le motif personnalité (code `personnalite_non_recommandable` gardé pour la
  continuité des journaux) couvre aussi les personnalités politiques,
  religieuses ou clivantes. **Sur ces quatre thèmes le doute vaut refus** ;
  ailleurs il profite toujours à l'inscrit. Restent autorisés les chefs et
  personnalités non clivantes (« Pierre Hermé ») et les **prénoms**, seuls ou
  suivis d'un nom, même s'ils coïncident avec une figure (Christian, Jésus,
  Emmanuel, Marine, Mohamed) — **jamais un prénom dans `MOTS_INTERDITS`**,
  l'IA juge le contexte (« Vive Jésus » refusé, « Jésus Martin » accepté). Le
  filet local lit aussi chaque mot sans ses chiffres de déguisement
  (`m3rde` → `merde`, comparaison seulement, jamais le slug enregistré) et
  cherche les expressions de plusieurs mots comme une **suite de mots**
  (`SUITES_INTERDITES` : « sale arabe », « Le Pen »…) — une entrée à tiret
  dans `MOTS_INTERDITS` ne correspondrait jamais à rien. Pas d'effet
  rétroactif : les pseudos déjà enregistrés ne sont pas recontrôlés.
- **`lib/pseudo.ts` (pur) / `lib/pseudo-data.ts` (base + IA, serveur)** : même
  séparation que `ideas.ts` / `ideas-data.ts`, sans quoi le formulaire client
  tirerait `next/headers` et casserait le build.
- **Les contrôles client ne prouvent rien** : `supabase.auth.signUp()` est
  appelable depuis la console du navigateur. Le formulaire appelle donc
  `POST /api/pseudo/verifier` **avant** de créer le compte (unicité + IA), et
  `/choix-pseudo` passe par `POST /api/pseudo/choisir`, qui **revalide tout**
  puis écrit avec la clé service_role — le navigateur n'écrit jamais
  `full_name` / `username` lui-même sur ce chemin. Vérifier avant plutôt
  qu'après la création du compte évite de brûler une adresse e-mail (Supabase
  la refuserait ensuite) pour un pseudo qu'il suffisait de changer.

- **Changer de pseudo : `/reglages` → « Modifier le profil », un seul champ**
  (04/10/2026, sans ticket Jira). L'adresse du profil public n'est plus un champ libre : elle est
  **dérivée du pseudo** (`pseudoSlug`), affichée en lecture seule sous le champ,
  de sorte que `full_name` et `username` ne divergent plus. L'enregistrement
  passe par `POST /api/pseudo/choisir` (mêmes contrôles qu'à l'inscription :
  format, unicité, IA) — `ProfileEditor` n'écrit plus jamais `username` lui-même ;
  seules la bio et les liens partent encore en écriture directe. La route sert
  donc deux gestes : le **premier choix** (CGU + attestation d'âge exigées,
  décompte de l'inscription) et le **changement** d'un membre déjà inscrit (ni
  l'un ni l'autre).
  - **Un changement d'adresse par 60 jours** (`PSEUDO_DELAI_CHANGEMENT_JOURS`,
    `profiles.pseudo_changed_at`). La première saisie ne compte pas. Le délai
    ne porte que sur l'**adresse** (le slug) : rectifier la casse ou les accents
    d'un pseudo sans changer son slug reste libre, aucun lien ne casse. Contrôlé
    **avant** la vérification complète, pour qu'un refus ne coûte pas un appel
    IA ; un pseudo inchangé ne coûte ni vérification ni délai.
  - **L'ancienne adresse `/u/<ancien-slug>` cesse de fonctionner** (arbitrage
    du 04/10/2026 : pas d'historique des slugs). L'éditeur le dit avant l'envoi.
  - **`pseudo_changed_at` est lue à part** (`dernierChangementPseudo`,
    `lib/pseudo-data.ts`), jamais via `PROFILE_COLUMNS` : l'y ajouter avant la
    migration ferait échouer la lecture du profil sur tout le site (profil
    `null`, membres renvoyés sur `/choix-pseudo`). Colonne absente → le délai
    est simplement inactif, rien ne casse.
  - **Garde-fou en base** : le trigger `profiles_guard_pseudo` refuse à un
    membre (`authenticated` / `anon`, hors admin) toute écriture de `username`,
    `pseudo_changed_at` ou — sur un `UPDATE` — `full_name`. Sans lui, le délai
    se contournait depuis la console du navigateur (la RLS laisse un membre
    écrire sa propre ligne). Posé par `psql` en tant que `postgres` (DDL sur
    `profiles`, hors de portée de pgweb) ; la fonction, elle, peut rester à
    `pgweb_admin` (aucun privilège).
- **Attestation d'âge** (JEP-34, `lib/attestation-age.ts`) : case
  « 15 ans ou plus, ou accord du représentant légal » juste au-dessus du
  bouton, sur l'inscription par e-mail **et** sur `/choix-pseudo` (un compte
  Google n'a jamais vu la première). Tracée comme les CGU, dans les
  métadonnées du compte (`age_attestation_version`, `age_attestation_at`),
  revérifiée par `/api/pseudo/choisir`. Le texte est versionné : le modifier
  impose une nouvelle `AGE_ATTESTATION_VERSION`. Traitée exactement comme la
  case des CGU : bouton désactivé tant qu'elle n'est pas cochée (arbitrage
  produit — la spec prévoyait un message à la tentative de validation).

### `/choix-pseudo` — passage obligé

Écran de choix du pseudo, imposé à tout compte qui n'en a pas — en pratique
toute première connexion Google, où le trigger `handle_new_user` recopie le nom
du compte Google dans `full_name` : un état civil que personne n'a choisi
d'afficher à côté de ses recettes. Pré-rempli avec ce nom (nettoyé, tronqué,
dé-doublonné par `suggestionPseudoLibre`), modifiable — c'est l'objet de l'écran.

- **La marque « a un pseudo » est `profiles.username`**, pas `full_name` : le
  slug n'est écrit que par les chemins qui ont validé le pseudo, alors que
  `full_name` se remplit tout seul. Conséquence directe : **vider l'adresse du
  profil depuis `/reglages` renverrait le membre ici** — `ProfileEditor` exige
  un pseudo valide (le champ n'est plus l'adresse mais le pseudo lui-même).
- **La garde vit dans `requireUser()`** (`lib/auth.ts`), pas dans le
  middleware : toutes les pages privées y passent, `getProfile` est mémoïsé par
  requête, et la poser dans le middleware coûterait une requête base sur
  **chaque** requête HTTP du site. `/choix-pseudo` n'appelle donc pas
  `requireUser` — ce serait une boucle de redirection.
- `/auth/callback` est le seul endroit où le pseudo d'une inscription par
  e-mail peut être écrit : au moment du `signUp` il n'y a pas encore de session.
  Le pseudo validé voyage jusque-là dans les métadonnées du compte, et sa
  disponibilité est **revérifiée** — plusieurs jours peuvent séparer
  l'inscription de la confirmation de l'adresse.

### Rôles du back-office

| Rôle | Périmètre |
|---|---|
| `admin` | Tout : back-office complet, plus les privilèges d'édition disséminés dans le site (publication directe d'une recette, création de référentiels depuis l'éditeur, « connexion en tant que »). |
| `gestionnaire` | Back-office restreint : modération des recettes (`/admin/recettes`) et rédaction du blog (`/admin/blog`). Ni membres, ni référentiels, ni paramètres du site, ni impersonation. |

- `isAdmin()` garde **exactement** son ancien sens (`role === 'admin'`) : tous
  les appels existants hors `/admin` (publication directe, création de tags,
  régie publicitaire…) restent réservés à l'admin complet.
- `isManager()` / `requireManager()` = admin **ou** gestionnaire — c'est la
  garde du layout `/admin`.
- **Le layout `/admin` est volontairement ouvert aux deux rôles ; chaque écran
  réservé à l'admin complet se referme lui-même** par `requireFullAdmin()` en
  première ligne. Conséquence à connaître : **une page ajoutée sous
  `app/admin/` sans cette garde est ouverte au gestionnaire.** Le périmètre
  autorisé est déclaré au même endroit que la barre latérale, dans
  `lib/admin-access.ts` (`ADMIN_NAV`, champ `manager`).
- Le filtrage des entrées de `AdminSidebar` est un confort d'affichage, jamais
  la sécurité : celle-ci est côté serveur (gardes de page + RLS).
- Les routes `/api/admin/*` vérifient elles-mêmes `role === 'admin'` : elles
  restent fermées au gestionnaire.

### Suspension et désactivation d'un membre (JEP-272, lots 1 et 2)

Admin → Membres → fiche → bloc « Modération » (`MemberModerationPanel`) :
suspendre (motif obligatoire, date de fin facultative), désactiver, lever.
Toujours par `POST /api/admin/membres/[id]/moderation` (admin complet,
`getVerifiedUser`), jamais par le navigateur.

- **`profiles.status` fait foi** (arbitrage du 06/10/2026) : `suspended` ou
  `disabled` bloquent, jamais `allowlist.status`, qui ne sert plus qu'aux
  invitations en attente. La fiche n'écrit plus le statut d'un membre inscrit
  (ni dans `profiles`, ni dans `allowlist`) : seul le bloc « Modération » le
  change. Motif et date de fin : `suspended_until`, `suspension_reason`,
  `disabled_reason`.
- **Ces colonnes sont lues à part** (`lib/moderation-data.ts`), jamais via
  `PROFILE_COLUMNS` — même doctrine que `pseudo_changed_at`. La garde ne coûte
  rien à un compte actif : `status` est déjà dans le profil lu à chaque page,
  seul un compte marqué paie la lecture de son motif.
- **Levée automatique calculée à la lecture** (`etatModeration`,
  `lib/moderation.ts`, et son jumeau SQL `public.is_blocked_user()`, à garder
  alignés) : une suspension échue vaut « actif », aucun cron ne réécrit la
  ligne. (Le bannissement GoTrue, qui avait lui aussi une date de fin, a été
  abandonné : cf. « Quatre verrous ».)
- **Quatre verrous. Un membre bloqué SE CONNECTE, mais n'a accès qu'à
  `/compte-suspendu`** (arbitrage du 17/10/2026 : plus de bannissement GoTrue,
  qui l'empêchait de revoir son motif, de contacter l'équipe ou de gérer son
  abonnement après déconnexion ; la route de modération lève au passage tout
  bannissement hérité). **Garde du middleware** (`lib/supabase/middleware.ts`,
  `lib/moderation-garde.ts`) : toute page hors liste blanche
  (`cheminOuvertAuCompteBloque` : écran de blocage, `/contact`, `/auth`, pages
  légales, `/hors-ligne`) renvoie vers `/compte-suspendu`. Le statut est lu au
  plus **une fois par minute et par membre** (cache en mémoire du processus,
  sur `globalThis` parce que middleware et routes sont empaquetés séparément ;
  `invaliderBlocage()` après chaque action de modération = effet immédiat ; une
  suspension échue est recalculée à chaque requête, la ligne étant mise en
  cache plutôt qu'un booléen). Panne ou clé absente : non bloqué (le middleware
  reste tolérant) ; les prefetch ne sont pas redirigés. `/api/*` n'est pas
  couvert par le middleware : ses routes se gardent seules. Puis `requireUser()`
  → `/compte-suspendu` (motif, date de fin, lien vers `/contact`) ; RLS — policies `blocked_user_*`
  (`RESTRICTIVE`, `authenticated`) posées sur **toutes** les tables RLS du
  schéma `public`, motif des `impersonation_ro_*` ; garde des routes API
  (`refusSiCompteBloque`, `lib/moderation-route.ts`), parce que la clé
  service_role et les appels IA échappent à la RLS. **Toute nouvelle route qui
  agit pour un membre doit l'appeler.** Restent ouverts : `/api/contact` (le
  recours), la résiliation et le portail d'abonnement, l'alerte de mot de
  passe. **Une nouvelle table RLS n'hérite pas des policies** : rejouer le bloc
  `blocked_user_*` de la migration après l'avoir créée.
- **Sessions non supprimées** : le membre garde sa session. Contrepartie
  assumée du choix ci-dessus : sans bannissement, il pourrait appeler l'API de
  données hors du site et **lire** ce qui est lisible par tout membre
  (recettes publiées) et ses propres données ; la RLS lui refuse toute écriture
  et les routes API le refusent. `auth.sessions` n'est pas exposé par
  PostgREST : la déconnexion forcée (lot 3) passera par l'API d'administration.
- **Garde-fous** (`validerDemandeModeration`) : ni soi-même, ni un admin (un
  gestionnaire, oui). Un seul état bloquant, le plus fort l'emporte : pas de
  suspension sur un compte désactivé ; désactiver remplace une suspension.
- **Notifications coupées** pour un compte bloqué (`notifier`, récapitulatifs),
  cloche comprise, sauf les événements verrouillés (obligations légales).
- **Journal** : `member_moderation_events` (lecture admin par RLS, écriture
  service_role seule), affiché dans la fiche. Écrit tout de suite après
  le statut, pour que la trace d'une décision déjà effective ne dépende d'aucun geste suivant.
- **Fenêtre de confirmation (lot 2)** : chaque action ouvre une fenêtre
  (`MemberModerationPanel`, `FenetreConfirmation`) qui lit l'abonnement en
  cours (`GET …/moderation`, `lireAbonnementModere`, `lib/moderation-actions.ts`)
  et porte la case « Prévenir le membre par e-mail » (cochée). Gestes sur un
  abonnement **Stripe** seulement (`actionsAbonnementPossibles`) : ne rien faire
  (par défaut), mettre en pause les prélèvements (`pause_collection[behavior]=void`),
  résilier à l'échéance (`cancel_at_period_end`, après libération d'un
  échéancier) ; à la levée, reprendre une pause (proposé coché, jamais
  automatique). Un essai, un don ou un abonnement manuel est seulement
  mentionné. **Aucun remboursement automatique** (geste manuel du Dashboard).
  La route relit l'état chez Stripe avant d'agir (`validerActionAbonnement`) ;
  `subscriptions` est aligné par le webhook, jamais réécrit ici. Lecture Stripe
  impossible : aucun geste proposé, renvoi au Dashboard.
- **E-mail au membre** : trois événements **verrouillés** du catalogue
  (`compte_suspendu`, `compte_desactive`, `compte_retabli`, catégorie
  `support`), texte composé par `composerEmailModeration` (motif, date de fin,
  recours `/contact`, conséquence sur l'abonnement), envoyé par `notifier`
  (`emailPrecompose`). **Une résiliation impose l'e-mail** (`emailObligatoire`) :
  c'est la fin du contrat du membre. Le journal garde `member_notified` et
  `subscription_action` (suffixe `:echec` si Stripe a refusé), complétés après
  coup et lus à part (colonnes absentes : le journal fonctionne sans).
- **Contenu d'un compte désactivé masqué, jamais supprimé** (une suspension ne
  masque rien, arbitrage du 06/10/2026). **RLS** : policies `disabled_author_hidden`
  (`RESTRICTIVE`, `SELECT`, `anon` + `authenticated`) sur `recipes`
  (`author_id`), `comments` (`user_id`) et `ideas` (`author_id`), appuyées sur
  `public.mc_contenu_masque(uuid)` (SECURITY DEFINER, `postgres`) : vrai si
  l'auteur est `disabled` et que le lecteur n'est ni lui, ni admin, ni
  gestionnaire. Tout ce qui lit sous la session ou en `anon` en hérite
  (accueil, recherche, fiche, carnet, favoris, partages, avis, idées).
  **`profiles` n'est pas masqué par la RLS** (trop de jointures en dépendent) :
  le profil public `/u/[handle]` rend 404 (sauf à l'équipe), la recherche de
  membres (partage) et les pâtissiers de `/recherche` (`sansAuteursDesactives`,
  `lib/search.ts` — le compte seul du tiroir peut en compter un de trop) les
  écartent. **Les lectures service_role contournent la RLS** : le partage de
  carnet par lien (`getApercuCarnet`, `proprietaireDesactive`) teste le statut
  lui-même. Les crédits du mode projet gardent le nom de l'auteur en texte,
  sans lien (`getProjectCredits` ne lie qu'une recette lisible par le visiteur).
- **Notes moyennes recalculées** : `public.mc_recalculer_note(uuid)` (SECURITY
  DEFINER, `postgres`) recalcule `rating_avg` / `rating_count` en **excluant les
  avis des auteurs désactivés**. Le trigger des avis (`comments_recompute_recipe_rating`)
  l'appelle, et la route le rejoue sur les recettes notées par le membre à la
  désactivation et à sa levée (`recalculerNotesDuMembre`). Fonction absente :
  ignoré sans erreur.
- **Abonnement accessible depuis `/compte-suspendu`** : pour un abonnement
  Stripe actif (`lireAbonnementModere`, best-effort), un bloc
  (`AbonnementCompteBloque`) offre le portail Stripe (moyen de paiement,
  factures) et la résiliation à l'échéance, par `/api/abonnement/portail` et
  `/api/abonnement/resilier` — **volontairement sans `refusSiCompteBloque`** :
  les fermer empêcherait un membre bloqué d'arrêter ses prélèvements. La page est
  toujours atteignable (le membre se reconnecte, cf. « Quatre verrous »).
  **Lien de connexion au portail Stripe** (Dashboard →
  Paramètres → Facturation → Portail client, `NEXT_PUBLIC_STRIPE_PORTAIL_CONNEXION_URL`,
  `urlConnexionPortail()`) : le membre y saisit son e-mail, reçoit un code, et
  gère son moyen de paiement hors du site. Posé sur
  `/compte-suspendu`, sur le message de connexion d'un compte encore banni
  (héritage) et dans l'e-mail de suspension / désactivation (seulement si le membre a un abonnement
  Stripe). Absent : rien d'affiché. Le portail ne résilie pas (§14) : pour cela,
  le formulaire de contact.
- Lot 3 (restrictions partielles, déconnexion forcée, RGPD) : à venir.

### E-mail non confirmé (JEP-262, lots 1 et 3)

`profiles.status` ne dit rien de la confirmation d'adresse : `handle_new_user`
crée le profil dès l'inscription, un compte non confirmé apparaît donc « Actif ».
La seule vérité est `auth.users.email_confirmed_at`, que ni pgweb ni PostgREST
n'atteignent — **seule l'API d'administration GoTrue la lit** (`auth.admin.listUsers`
/ `getUserById`, clé service_role, `lib/email-confirmation-data.ts`), sans
migration. Logique pure : `lib/email-confirmation.ts`.

- **`Member.emailConfirmed`** : `true` / `false`, ou `null` = inconnu (invitation
  sans compte, GoTrue injoignable ou clé absente — lecture best-effort, la liste
  s'affiche alors sans badge ni filtre plutôt que de casser). Liste paginée par
  1 000 (`PAGES_MAX` : garde-fou). Badge « E-mail non confirmé », **distinct** du
  badge de statut, dans `MembersManager` et `MemberDetail` ; filtre « Non
  confirmés » (`emailConfirmed === false` exactement).
- **Forcer la confirmation** : `POST /api/admin/membres/[id]/confirmer-email`
  (admin complet, `getVerifiedUser`, refusée en session « en tant que » lecture
  seule), bouton « Confirmer manuellement » de la fiche, avec `dialog.confirm`.
  C'est un contournement de sécurité : aucun e-mail n'est envoyé. **Sans trace,
  pas de geste** — le journal (`member_moderation_events`, action
  `confirmation_email`) est écrit **avant** `updateUserById({ email_confirm: true })`,
  l'inverse de la modération ; si GoTrue refuse, la ligne est retirée. Un compte
  déjà confirmé est refusé (409, relu chez GoTrue). Affiché dans le journal du
  bloc « Modération ».
- **Migration préalable** : si la colonne `member_moderation_events.action` porte
  une contrainte CHECK, elle doit accepter `confirmation_email` (DDL par `psql`,
  nœud 216075). Sans elle, la route refuse le geste avec ce message.
- **Relancer le mail** (lot 2) : `POST /api/admin/membres/[id]/relancer-confirmation`
  (mêmes gardes que le forçage), bouton « Renvoyer le mail de confirmation » à côté
  de « Confirmer manuellement ». **Le mail est composé et envoyé par l'application**
  (Brevo, `lib/email.ts`, `composerEmailConfirmation`), **pas par GoTrue**. Première
  version, abandonnée : `auth.resend` — le mail partait, mais son lien repassait par
  GoTrue (`/verify`) et revenait sur `/auth/callback` avec la session dans la partie
  `#…` de l'adresse, que le callback ne lit pas : compte confirmé, mais « La connexion
  a échoué », ni session ni pseudo, et `otp_expired` au second clic. Désormais le jeton
  vient de `admin.generateLink` (`type: 'magiclink'`, comme « Connexion en tant que ») et
  le lien est `/auth/callback?token_hash=…&type=<verification_type rendu par GoTrue>`,
  échangé par `verifyOtp` : **un seul clic confirme, connecte et finalise le pseudo**,
  sans PKCE ni état local, depuis n'importe quel client mail. Plus de dépendance au SMTP
  de GoTrue (nœud 216114) ni à `GOTRUE_URI_ALLOW_LIST`. **Le lien n'est jamais rendu à
  l'admin** (il connecte celui qui le suit au compte du membre) : il ne sort que par le
  mail, à l'adresse du membre. Le lien ramène sur l'origine d'où l'admin agit (en-tête
  `Origin`, `origineValide`, à défaut `siteUrl()`) ; chaque relance annule le lien du mail
  précédent. **Une relance par membre et par 5 minutes**, comptée dans le journal
  (`member_moderation_events`, action `relance_confirmation`, lue par `relanceAutorisee`) :
  ligne écrite AVANT l'envoi (un second clic la trouve), retirée si la génération ou
  l'envoi échoue ; journal illisible = relance refusée. L'envoi ne passe pas par
  `notifier()` (geste d'admin : ni préférences ni cloche) et ne réserve pas le quota Brevo
  (300/jour), sans conséquence à la cadence d'une relance manuelle.
  **Migration préalable** : la contrainte CHECK de `action` doit accepter
  `relance_confirmation` (comme `confirmation_email`).
- **Purge des comptes jamais confirmés** (lot 4) : `GET /api/cron/purge-comptes-non-confirmes`
  (`CRON_SECRET`, `lib/purge-comptes.ts` pur et testé / `lib/purge-comptes-data.ts`),
  portée par `.github/workflows/cron-purge-comptes.yml` à 3 h UTC. **Rapport seul par
  défaut** : sans `?appliquer=1` rien n'est supprimé, la route liste les candidats (adresses
  masquées, identifiants abrégés, dans les journaux GitHub Actions). Le workflow n'ajoute
  `appliquer=1` que si la **variable de dépôt `PURGE_COMPTES_ACTIVE`** vaut `true` (même
  doctrine que `DEPLOIEMENT_ACTIF`) ; un lancement manuel exige en plus la case « appliquer ».
  Seuil `UNCONFIRMED_ACCOUNT_TTL_DAYS` (**défaut 30 jours, plancher 7**), au plus **20
  suppressions par passage**. **Candidat = jamais confirmé, plus vieux que le seuil, membre
  ordinaire (jamais admin ni gestionnaire), statut actif (jamais suspendu ou désactivé),
  AUCUNE trace d'usage** (recettes, fournées, abonnements, avis, idées, listes de courses,
  imports). **Dans le doute on garde** : date illisible, profil absent, lecture d'une table
  en échec ou GoTrue muet = aucune suppression (la passe échoue en 502, celle du lendemain
  reprend du même état). La suppression passe par `supprimerCompteMembre`
  (`lib/member-delete-data.ts`), **chemin unique** partagé avec « Supprimer » de la fiche
  membre : compte GoTrue d'abord, puis profil. Une ligne `allowlist` (invitation) reste :
  l'adresse peut se réinscrire. La seule trace d'une purge est le journal du workflow (le
  journal de modération part avec le membre). **Armer** : observer plusieurs rapports, puis
  poser `PURGE_COMPTES_ACTIVE=true` (Settings > Secrets and variables > Actions > Variables) ;
  poser `UNCONFIRMED_ACCOUNT_TTL_DAYS` sur le nœud 216658 seulement pour changer le seuil
  (lue à l'exécution : un redémarrage suffit, à vérifier par `pm2 env 0`).

### Suppression de compte et anonymisation (JEP-33)

Deux chemins, **un seul mécanisme serveur** (`anonymiserMembre`,
`lib/anonymisation-data.ts` ; logique pure `lib/anonymisation.ts`) : le membre
depuis `/reglages` → « Supprimer mon compte » (`DeleteAccountCard`,
`POST /api/compte/supprimer`, confirmation par saisie du pseudo) et l'admin
depuis la fiche → « Anonymiser » (`POST /api/admin/membres/[id]/anonymiser`,
motif obligatoire, ni soi-même ni un admin). « Supprimer définitivement »
(`/api/admin/delete-member`, purge des non-confirmés) reste à côté, inchangé.

- **Arbitrage du 28/10/2026** : le contenu part avec le compte, **recettes
  publiées comprises** (CGU § 4.2 et Confidentialité le promettaient déjà) ;
  seuls les **avis** (note + commentaire) et les **idées** restent, signés
  « Membre supprimé ». Un compte déjà `disabled` ne fait pas réapparaître ses
  avis ni ses idées masqués : ils sont supprimés.
- **Profil fantôme, un par suppression.** `profiles.id` référence `auth.users`
  en cascade, et GoTrue ne sait pas détacher une identité Google : garder le
  compte d'origine laisserait l'adresse Google en base et bloquerait sa
  réinscription. On crée donc un compte de connexion neuf (adresse aléatoire
  `@anonyme.jepatisse.com`, banni, sans identité externe) et son profil
  (`full_name` « Membre supprimé », `username` `membre-supprime-<8 hex>`,
  **`status = 'deleted'`**), on y rattache ce qui est conservé (avis, idées,
  `subscriptions`, `billing_customers`, `trials` — empreinte d'adresse
  remplacée —, `notifications_sent`, `subscription_requests`, journal de
  modération, crédits du mode projet, journal « en tant que », articles), puis
  on supprime le compte d'origine, dont la cascade emporte le reste. Un seul
  fantôme partagé buterait sur l'index unique `comments(recipe_id, user_id)`.
  Le fantôme est aussi la **trace minimale** (sa date de création, sans
  identité) ; pour un admin, la ligne `anonymisation` du journal y est
  rattachée, écrite **avant** tout geste destructeur.
- **`'deleted'` n'est ni bloquant ni masquant** (≠ `disabled`) : les avis
  comptent dans la note (`mc_recalculer_note` n'exclut que `disabled`). Profil
  public 404 pour tous, absent de la recherche de membres, pas de lien sur un
  avis (`estSlugSupprime`), badge « Supprimé » dans Admin → Membres.
- **Ordre** : fantôme → journal → **résiliation Stripe immédiate** (refus =
  fantôme défait, rien supprimé : on ne supprime pas un compte encore
  prélevé ; échéancier résilié par l'échéancier ; aucun remboursement
  automatique) → transferts (l'abonnement par défaut `DEFAULT`, gratuit, est
  supprimé au lieu d'être transféré : le fantôme a déjà le sien et
  `subscriptions_one_default` n'en admet qu'un ; un échec ici **arrête avant
  le ménage**, mais la résiliation Stripe et les transferts déjà faits ne se
  défont pas — relancer la suppression achève, en **reprenant le même profil
  anonyme** : il est repéré par `profiles.notes = 'anonymisation:<id d'origine>'`,
  posée à sa création et effacée en toute fin d'opération — un compte n'a jamais
  plus d'une ligne « Membre supprimé » ; un profil repris n'est jamais défait en
  cas d'échec, et la ligne de journal admin n'est écrite qu'une fois) → ménage (contact : demande sans ticket Jira
  supprimée, avec ticket débarrassée d'e-mail / IP hachée / contexte ; photos
  de `jp-contact` supprimées ; recettes et leurs photos de `jp-photos`, sauf
  celles qu'une autre ligne cite encore — duplicata, extraction ; tables
  `TABLES_A_VIDER` ; ligne `allowlist`) → compte GoTrue d'origine → e-mail de
  confirmation à l'ancienne adresse (`pied: 'obligatoire'`). Une table en échec
  au ménage n'arrête rien (avertissement rendu à l'admin) ; un échec de la
  suppression GoTrue se relance.
- **Notifications des autres** qui nomment le membre (repérées par
  `data->>acteurHandle`) réécrites avec « Membre supprimé » ; événements en
  file dont il est l'acteur supprimés. Limite : un récapitulatif e-mail déjà
  en file chez un autre membre garde le pseudo.
- **Toute nouvelle table qui porte une donnée personnelle doit entrer dans
  `TABLES_A_VIDER` ou `TABLES_TRANSFEREES`.**
- **Gardes** : `getVerifiedUser`, refus en session « en tant que » (tout mode),
  administrateur exclu des deux chemins (bloc masqué dans `/reglages`). Sans
  `refusSiCompteBloque` : un compte bloqué garde son droit à l'effacement (la
  route est appelable ; `/compte-suspendu` ne porte pas encore le bloc).
  Suppression Swift par TempURL `DELETE` signée côté serveur (`supprimerObjet`,
  `lib/storage-data.ts`).
- **Migration** : `profiles.status` et `member_moderation_events.action`
  doivent accepter `deleted` / `anonymisation` si une contrainte CHECK les
  borne (DDL par `psql`, nœud 216075). Sans elle, l'opération échoue **avant**
  toute suppression, avec ce message.

### Export des données d'un membre (JEP-362)

Droit d'accès et de portabilité (RGPD, art. 15 et 20) : une archive JSON de
toutes les données d'un membre. **Un seul assembleur**,
`exporterDonneesMembre` (`lib/export-donnees-data.ts`, clé service_role,
lecture seule ; logique pure et testée : `lib/export-donnees.ts`), deux portes :
l'admin depuis la fiche → bloc « Données personnelles » → « Exporter les
données » (`POST /api/admin/membres/[id]/exporter`, admin complet,
`getVerifiedUser`, refusée en session « en tant que ») et le membre depuis
`/reglages` → « Télécharger mes données » (`ExportDonneesCard`,
`POST /api/compte/exporter`). La route rend le fichier lui-même
(`Content-Disposition`), récupéré en Blob par `telechargerExport`
(`lib/export-donnees-client.ts`).

- **Journal** : chaque export pose une ligne `export_donnees` dans
  `member_moderation_events` **avant** la lecture, retirée si l'export échoue
  (sans trace, pas d'export). `admin_id` nul = export fait par le membre, affiché
  « par le membre » (`parLeMembre`). **Libre-service : un export par 24 h**
  (`exportAutorise`), compté sur ces seules lignes sans admin ; journal illisible
  = refus. **Migration préalable** : la contrainte CHECK de `action`, si elle
  existe, doit accepter `export_donnees` (DDL par `psql`, nœud 216075) — sans
  elle, les deux routes refusent l'export avec ce message.
- **Rien d'un autre membre** au-delà du nom affiché d'un pâtissier suivi ou de
  l'autre partie d'un partage (`remplacerParNom` : l'identifiant disparaît).
  Colonnes retirées par table dans `COLONNES_RETIREES` (admin du journal, des
  abonnements et des réponses de contact, auteur d'une recette source du mode
  projet, clés de chiffrement des appareils push, colonnes de recherche). Ni
  abonnés (nombre seul), ni avis reçus, ni notifications reçues (elles nomment
  d'autres membres). Les notes internes de l'équipe (`profiles.notes`,
  `contact_messages.admin_notes`) **sont** exportées : ce sont des données du
  membre (art. 15).
- **Jamais une archive incomplète** : une lecture en échec arrête l'export (502),
  seule une table absente (migration pas jouée) est ignorée. Lecture paginée par
  1 000 (PostgREST tronque sans erreur au-delà), garde-fou à 50 pages.
- **Photos hors périmètre** : adresses seulement, data-URL remplacées par
  `IMAGE_NON_EXPORTEE`.
- Sans `refusSiCompteBloque` : un compte bloqué garde son droit d'accès (la carte
  de `/reglages` lui est inatteignable, l'admin exporte pour lui).
- **Toute nouvelle table qui porte une donnée personnelle doit entrer dans
  l'export** (rubrique de `RUBRIQUES` + lecture), comme dans `TABLES_A_VIDER`.

### Connexion « en tant que » (impersonation)

- **Niveau d'accès hérité**, jamais choisi au clic : `profiles.impersonation_access`
  (`read_only` par défaut, ou `write`) de l'admin qui déclenche l'action se
  réglant depuis Admin → Membres → fiche d'un admin.
- **Lien temporaire** : `POST /api/admin/impersonate` génère un jeton
  Supabase à usage unique (clé service_role, `generateLink`), consommé par
  `/auth/impersonation` qui pose la session en cookies. L'admin doit ouvrir ce
  lien via **clic droit → fenêtre de navigation privée**, sinon la session du
  membre remplace la sienne.
- **Session active** = ligne de `impersonation_sessions` visant l'utilisateur
  courant (`started_at` non nul, `ended_at` nul, non expirée — TTL 60 min).
  C'est la table qui décide, jamais le navigateur, et la même condition est
  réutilisée en SQL par `public.is_read_only_session()` dans les policies RLS
  d'écriture — c'est là qu'est la garantie réelle.
- **La session vise une CONNEXION, pas seulement un membre** (JEP-27) :
  `/auth/impersonation` enregistre la claim `session_id` du JWT ouvert par le
  lien dans `impersonation_sessions.auth_session_id`, et la lecture
  (`sessionImpersonationConcerne`, `lib/impersonation-types.ts`) comme la RLS
  (`is_read_only_session()`) l'exigent. Sans ça, un onglet fermé sans
  « Quitter » laissait la ligne active une heure : le membre qui se connectait
  lui-même héritait du bandeau, de l'audit et, en lecture seule, du refus de
  toute écriture — sur n'importe quel appareil. Ligne sans `auth_session_id`
  (antérieure à la migration) : ancien comportement. Colonne ajoutée par
  `psql` (nœud 216075) ; lue en `select('*')`, écrite à part, échec ignoré.
  **Fermer l'onglet ne termine pas la session** (cookies persistants) :
  revenir sur le site, c'est retrouver la connexion « en tant que » elle-même,
  bandeau compris — c'est voulu. `/connexion` ne renvoie donc plus vers le site
  dans ce cas : elle affiche `ImpersonationEnCours`, qui termine la session par
  `/api/impersonation/end` (comme « Quitter ») puis rend le formulaire.
- **Cookie témoin `mc_imp`** (`IMPERSONATION_COOKIE`) : posé par
  `/auth/impersonation`, retiré par `/api/impersonation/end`, calé sur
  `expires_at`. **Indice d'aiguillage négatif, jamais source de vérité** :
  absent → on n'interroge pas la table ; présent → elle tranche avec
  exactement les mêmes prédicats qu'avant. Sa valeur est opaque (`'1'`) : rien
  à y lire, rien à falsifier. Sans lui, `impersonation_sessions` était lue à
  **chaque rendu de page pour 100 % des membres** (3 871 requêtes au relevé du
  25/08/2026) pour un cas qui ne concerne qu'une poignée de sessions
  d'administration.
  Nuance à connaître, par rapport à la doctrine antérieure (« pas de cookie
  dédié ») : le supprimer — il est `httpOnly`, donc hors de portée d'un script
  — ferait disparaître le bandeau et les gardes **client**. Ça ne débride rien
  pour autant : la RLS lit la table en SQL et refuse les écritures. On y perd
  un message clair, pas une protection.
- **Bandeau persistant** (`components/ImpersonationBanner.tsx`) monté dans le
  layout racine ; `ImpersonationProvider` expose le mode aux composants
  client.
- **Bridage lecture seule** : `useMutation` refuse toute écriture,
  `useWriteGuard()` couvre les écritures hors `useMutation`,
  `requireWritableSession()` protège `/creer`, `/importer`, `/relecture`, et
  `/api/import-url` comme `/api/transcribe-photo` renvoient 403.
- **Audit** : `impersonation_sessions` (connexions) + `impersonation_events`
  (écritures abouties ou refusées), consultables en bas d'Admin → Membres.

## Indexation par les moteurs de recherche (JEP-274)

**Seul `www.jepatisse.com` est indexable ; tout autre domaine est fermé.**
La règle est dans `lib/indexation.mjs` (`estHoteIndexable`) et **autorise www
explicitement** : un domaine oublié (aperçu de PR, `*.vercel.app`, `Host`
absent) est fermé par défaut — l'inverse désindexerait tout le site au
lancement si `www` était touché par erreur. Deux mécanismes, car `robots.txt`
interdit l'exploration mais ne retire pas une page déjà connue :
- **`X-Robots-Tag: noindex, nofollow`** posé par `headers()` de
  `next.config.mjs` (condition `has` sur `Host`, motif calculé dans
  `lib/indexation.mjs`), pas par le middleware dont le `matcher` exclut les
  assets : l'en-tête couvre pages, images, fichiers et API ;
- **`app/robots.ts`**, décidé sur `Host` : `www` autorise et cite le sitemap,
  le reste `Disallow: /`.
`app/sitemap.ts` utilise `ORIGINE_CANONIQUE`, jamais `siteUrl()` (qui suit
l'environnement).

**Recettes (JEP-246)** : plan dédié `app/recette/sitemap.ts`
(`/recette/sitemap.xml`), cité par `robots.ts` à côté du plan principal. **Une
seule règle**, `recetteIndexable` (`lib/indexation-recettes.ts`, pur et testé :
publiée, pas privée, pas un projet en cours), lue par le plan ET par le `noindex`
de la fiche, qui porte en plus une adresse canonique absolue sur `www`. Lecture au
rôle `anon` (`lib/indexation-recettes-data.ts`) : la RLS écarte d'elle-même
privé et auteur désactivé ; cache d'une heure, jamais une liste vide ou en erreur
(une panne ne vide pas le plan). **Sous `COMING_SOON`, les deux plans taisent
recettes et blog sur `www` seulement** (`sitemapEnAttente` : la page d'attente
servirait ces adresses en `noindex`) ; sur dev ils restent complets, pour
vérification. Le middleware exclut `.xml`, sans quoi la page d'attente
réécrirait `/recette/sitemap.xml` en HTML. `robots.ts` ferme les écrans privés
(`ZONES_PRIVEES`), jamais `/recette/` (le `noindex` doit rester lisible). **Après tout déploiement touchant cette logique, tester les
deux cas** : `curl -sI -H "Host: www.jepatisse.com" …` (aucun `X-Robots-Tag`)
et le même avec `dev.jepatisse.com` (en-tête présent). Si dev est déjà indexé :
demander la suppression dans Search Console (propriété `dev`, « Suppressions »).

## Recherche avancée

Écran `/recherche` : huit facettes (ingrédients à inclure / exclure, type,
difficulté, temps total, catégories, note de la recette, note de l'auteur,
allergènes à exclure), colonne persistante au-dessus de **1024 px**, **tiroir
remontant** en dessous.

- **L'URL est le seul état de l'écran** (`lib/search-params.ts`, fonctions
  pures) : rechargement, partage de lien et retour arrière restituent la même
  recherche. Les facettes réécrivent l'URL (`router.replace` débouncé, 300 ms)
  et le Server Component re-rend — **pas d'API de résultats, pas de seconde
  grille côté client**. `RecipeCard`, les pictos d'allergènes et le bandeau
  publicitaire toutes les deux lignes restent donc calculés à un seul endroit.
  Les requêtes concurrentes sont gérées par le routeur (une navigation en
  remplace une autre), sans `AbortController`.
- **Une seule requête SQL** : la RPC `search_advanced_recipes` renvoie la page
  **et** le total (compte fenêtré), en respectant la RLS (`SECURITY INVOKER`).
  Elle remplace les trois requêtes de l'ancien `searchRecipes`.
- **Filtre temps** : la fonction SQL reproduit `effectiveTimes()` (temps saisi,
  sinon somme des étapes) — sinon les résultats contrediraient le temps affiché
  sur les cartes. La butée haute du curseur (8 h) vaut « sans limite ».
- **Allergènes** : le filtre interroge **les deux sources** — la référence
  (`ingredient_refs.allergen_id`) et le texte libre (`ingredients.allergen`),
  qui est ce qui alimente les pictos des cartes. Présenté comme une aide au
  tri, jamais comme une garantie de sécurité alimentaire.
- **Note de l'auteur** : vue `author_ratings` (moyenne des notes de ses
  recettes publiées). Pas de colonne dénormalisée, donc pas de trigger à
  maintenir ni de dérive silencieuse.
- **Compteurs par facette** : volontairement absents. Un compteur juste se
  calcule « tous les filtres sauf celui-ci » ; un compteur faux est pire
  qu'absent.
- **Spinner** : le fouet plein écran couvre tout rafraîchissement des
  résultats — réglage d'une facette, validation du tiroir, « Charger plus » —
  **sauf la saisie du champ texte**, qui navigue en `silent` (d'où
  `showOverlay = pending && !silentNav.current` dans `SearchProvider`) : un
  voile qui clignote à chaque pause de frappe cache le champ qu'on est en
  train de remplir. Même doctrine que le carnet (JEP-54).
  Il est déclaré à un seul endroit (`components/search/SearchResults.tsx`) :
  plusieurs `LoadingOverlay` montés en même temps empileraient leurs voiles.
  Un délai de 120 ms avant affichage (le même que `NavigationSpinner`) évite
  le clignotement sur un rafraîchissement instantané.
- **L'état optimiste ne se laisse pas écraser par l'écho de sa propre
  navigation.** `SearchProvider` resynchronise `criteria` sur les critères du
  serveur, mais cet écho revient en retard du debounce plus du rendu : appliqué
  tel quel, il réécrivait `criteria.q` — donc le champ — avec une valeur
  périmée, et les lettres tapées entre-temps étaient perdues. Il n'est donc
  appliqué que si le changement vient d'**ailleurs** (retour arrière, lien
  partagé), repéré en comparant l'empreinte des derniers critères posés
  localement. Le drapeau retombe en fin de navigation, jamais entre deux
  lettres (un debounce armé le maintient) — sans quoi un écran resterait
  désynchronisé de son URL. Vaut pour tout ce qui est débouncé : le texte
  **et** le curseur de temps. Même correctif que `CarnetToolbar`.
- **Compatibilité** : `?category=` (liens de catégorie de l'accueil) est un
  alias de `cat`, fusionné à la lecture — aucune redirection.
- **Terme libre : 3 caractères minimum** (`MIN_QUERY_LENGTH` /
  `effectiveQuery`, `lib/search-params.ts`, même seuil dans la RPC). En deçà le
  terme est ignoré partout — requête, résumé, option « Pertinence » — et le
  champ l'annonce. Le champ garde ce qu'on tape (`criteria.q`).
- **Morceau de mot** : le plein texte (`recipes.fts`, dictionnaire `french`)
  compare des racines — « Canelés » → `canel` —, donc « cane » ne trouvait rien
  alors que « canel » tombait juste. La RPC cherche aussi le terme normalisé en
  sous-chaîne du titre (`mc_norm(title) like`), avec un bonus de pertinence pour
  qu'une telle recette ne finisse pas en bas de liste.
- **Portée : tout ce que le carnet du membre contient**, pas seulement le
  publié — ses recettes à tout statut, les recettes partagées une à une
  (`recipe_shares`) et celles d'un carnet partagé « brouillons compris »
  (`book_shares.scope = 'all'`), via `auth.uid()`. Favoris et abonnements ne
  portant que du publié, ils sont déjà couverts. Les projets en cours
  (`kind = 'project'`, `project_stage = 'wizard'`) restent exclus
  (`isProjectDraft`). Le compte de recettes d'un **pâtissier**, lui, ne compte
  que le publié.
- **Une recette de mon carnet se montre comme dans le carnet.** La RPC ne
  renvoie que le contenu d'une carte publique ; `getCarnetMarks`
  (`lib/search.ts`, sous la session du membre, RLS) relit statut, visibilité,
  partage reçu et abonnement des recettes affichées. La page choisit alors :
  `MineCard` si j'en suis l'auteur (statut, Privée/Publique, fournée, édition,
  favori, suppression), `OtherCard` si elle me vient d'un favori, d'un
  abonnement ou d'un partage (retrait du partage compris), `RecipeCard` sinon —
  une recette publique hors carnet n'a pas à porter des gestes de carnet. Les
  deux cartes vivent dans `components/carnet/CarnetCards.tsx`, **partagées**
  avec `CarnetContent` (suppression et retrait de partage :
  `supprimerRecette` / `retirerPartage`) ; `SearchCarnetCards.tsx` ne fait que
  leur donner leur propre mutation et les masquer après suppression, la grille
  restant rendue par le serveur. Modifier l'une des deux cartes, c'est modifier
  le carnet ET la recherche.

## Carnet : réglages sous 1024 px

`/carnet` : au-dessus de 1024 px, pastilles de portée et de statut en liens,
recherche et tri à droite de la ligne des statuts (affichée aussi sur les
portées sans statut, pour que la recherche garde sa place). **En dessous**
(mobile et tablette, là où la barre basse est visible), tout passe par
`components/carnet/CarnetFiltersSheet.tsx` : un rappel des réglages actifs sous
le titre, une languette au bord gauche (`.recipe-toc-tab`, `data-bp="lg"`,
point clair = au moins un réglage actif) et un panneau latéral « Filtrer mon
carnet » (`BottomSheet side="left"`) qui porte partage, recherche, tri, portée et
statut — même motif que le sommaire d'une recette (cf. « Navigation mobile »). **Brouillon local, appliqué par « Afficher les résultats »** (une
navigation, un voile) ; fermer par le voile ou Échap annule. Pas de compteur de
résultats sur la languette : les compteurs de portée et de statut ignorent la
recherche libre. **Le partage ne s'ouvre pas dans la feuille** (sa fenêtre
`fixed` serait piégée dans le repère du panneau translaté) : la ligne
ferme la feuille et déclenche le `ShareBookButton` monté hors d'elle dans
`CarnetToolbar`. Le bouton « Créer » (`CreateMenuButton`) reste en tête de page.

## Navigation mobile : panneau gauche et pastille « Actions »

Proposition D de la refonte de l'ergonomie mobile (maquettes du 15/11/2026) :
**le bord gauche sert à se repérer, le bas de l'écran à agir.** Les testeurs ne
trouvaient pas les actions d'une fiche recette : un seul bouton rond à picto
« liste » ouvrait une feuille « Aller à… » qui commençait par le sommaire, les
actions (Lancer une fournée, Éditer, Dupliquer…) n'arrivant qu'en dessous.

- **Sommaire sous 701 px** (`RecipeToc`, `mobile="drawer"` : fiche recette,
  `/creer`, relecture, page projet, fournée dans ses deux modes) : une
  **languette** collée au bord gauche (`.recipe-toc-tab`, 22 × 38 px, zone de
  toucher élargie par `::before`) ouvre un **panneau latéral** pleine hauteur
  (`BottomSheet side="left"`) avec le sommaire, la section en cours et une jauge
  d'avancement dans la page (mesurée à l'ouverture : la page est verrouillée
  ensuite). **Jamais d'ouverture au glissé** : le glissé depuis le bord gauche
  est le geste « retour » d'Android et d'iOS.
- **Bouton central de la barre basse** (étape 2, `components/BoutonCentral.tsx`) :
  la barre basse devient Accueil · Carnet · **bouton central** · En cuisine ·
  Le blog, et le **profil passe en avatar dans l'en-tête** (`AccountSheetButton
  variante="entete"`, même tiroir Compte). Le bouton central affiche
  **« Actions »** quand l'écran en déclare, **« Créer »** ailleurs (entrées
  `Entrees` de `CreateMenuButton` : recette, import, projet), **« Se
  connecter »** pour un visiteur ; son libellé est toujours écrit sous le rond.
- **Déclaration des actions** (`lib/actions-ecran.ts`, magasin de module lu par
  `useSyncExternalStore`) : `RecipeToc` y pose ses actions quand l'écran monte
  la barre basse (`mobile="drawer"` + `mobileInset="nav"`), les y redéclare à
  chaque rendu et les retire au démontage — seul le déclarant peut retirer sa
  déclaration. Sans barre basse, une pastille « Actions » (`.recipe-toc-fab
  .is-pill`) ouvre la même feuille (`FeuilleActions`). Les pages à sommaire
  passent `centre="actions"` à `MobileNav` : sans cet indice serveur, le bouton
  s'afficherait « Créer » jusqu'à l'hydratation. **Un nouvel écran à actions
  doit faire les deux** (actions à `RecipeToc`, indice à `MobileNav`).
- **Feuille « Que voulez-vous faire ? » façon maquette D** (`FeuilleActions`,
  `RecipeToc.tsx`) : une action marquée `role: 'principale'` devient un grand
  bouton plein en tête, les actions `role: 'rapide'` des tuiles en grille, le
  reste une liste en bordeaux. Écran qui ne marque rien : liste simple, comme
  avant. Les tuiles n'apparaissent jamais dans le rail du bureau. **Fiche
  recette** : « Lancer une fournée » principale, tuiles Favori · Listes (membre
  connecté) · Partager · Imprimer. **Les tuiles actionnent les boutons du titre**
  (`lib/actions-rapides.ts`, repères `data-action-rapide` sur `FavoriteButton`,
  `AddToListButton`, `ShareButton`, `PrintButton`) plutôt que d'en recoder le
  comportement ; la page remonte jusqu'au bouton (menu d'impression ancré sous
  lui), sauf pour le favori qui bascule sur place (état lu sur `aria-pressed`).
  **Renommer ou retirer l'un de ces repères rend sa tuile muette.**
- **Droit `mode_projet` lu à l'ouverture du menu « Créer »**
  (`GET /api/droits/mode-projet`), jamais dans la barre basse : ce serait un
  appel à `mc_effective_rights` sur chaque page de chaque membre. « Créer un
  projet » reste grisé le temps de la lecture ; la garde réelle reste celle de
  `/projets/nouveau` et de `POST /api/projet`.
- **Tablette (701 à 1023 px)** : rail du bureau ET bouton « Actions » proposent
  les mêmes actions — doublon assumé, sans danger.
- **Filtres du carnet sous 1024 px** : même languette (`data-bp="lg"`) et même
  panneau latéral, cf. « Carnet : réglages sous 1024 px ».
- **« En cuisine » (15/11/2026, proposition C)** : sommaire + actions par
  `RecipeToc` monté dans `CuisineContent`, avec **`bascule="lg"`** — languette et
  panneau gauche sous **1024 px** (seuil de la grille fournées | courses), rail
  au-dessus (`.recipe-toc[data-bp='lg']`, `globals.css`). Entrées à compteur :
  Mes fournées, Listes de courses, Archives (Fournées
  terminées, Listes terminées), Mes réalisations ; une section absente n'a pas
  d'entrée, et une entrée qui vise un volet replié l'ouvre (`ouvrirSection`).
  Sous « Mes fournées », deux entrées de niveau 2 (« Mon planning (par jour) », « Par fournée ») basculent la vue (`ouvrirSection`) puis défilent vers les ancres `sec-vue-jours` / `sec-vue-recettes`. Les archives sont regroupées dans une section `#sec-archives` pleine largeur
  sous la grille (elles étaient au pied de chaque colonne). Actions :
  « Nouvelle liste de courses » (principale — **liste vide nommée à la main**,
  insérée sous la session avec `user_id` passé par la page, plafond tenu par la
  base, puis ouverture de `/courses/<id>`), « Voir mes fournées en cours »
  (bascule sur « Par fournée »), « Voir mon
  planning de fournées » (bascule sur la vue « Par jour » puis défile vers
  `#sec-fournees`) et « Ouvrir « À racheter » » si la
  liste existe ; un bouton « Nouvelle liste » double l'action en tête de la
  section des courses. `MobileNav centre="actions"` sur la page. La fusion de
  deux listes reste sur les cartes (elle se choisit liste par liste).
  **Cartes de fournée** (« Par fournée » et « Fournées terminées », 15/11/2026) :
  photo de 96 px à gauche, colonne de droite alignée sur le haut de la photo (titre sur 2 lignes au plus, infobulle), date, « Coefficient ×N » (masqué à
  ×1, `coefficientTexte`, suivi du libellé d'ajustement), puis la rangée
  d'actions dessous, **toujours visible** (Préparer / Pâtisser, Refaire,
  Supprimer ; « Fournée validée » à gauche et pastille de statut à droite, après les gestes, pour une fournée close) — au survol
  seul, elle était introuvable au doigt.
- **« Mon planning (par jour) » d'En cuisine** (`PlanningDayView`, 24/11/2026, sans ticket) : liste compacte. En-tête de jour **collant** sous l'en-tête du site (date + compteur « faites / total », sans étiquette « Aujourd'hui » ni « En retard ») ; aucun ancêtre ne doit porter d'`overflow` (il couperait le `sticky`). Étapes **consécutives** d'une même fournée sous un seul rappel de la recette (`grouperConsecutifs`, `lib/planning-jour.ts`, pur et testé) — jamais un regroupement global : l'ordre de la journée (`day_order_index`) peut alterner entre fournées, l'en-tête réapparaît alors. Rappel = pastille de couleur (`couleursParRang` : 8 teintes franches lisibles par les daltoniens, attribuées par rang d'apparition dans le planning entier — les 8 premières fournées sont toujours distinctes, ce que l'ancienne couleur tirée de l'id ne garantissait pas ; affichage seul, une couleur peut changer quand une fournée plus ancienne quitte le planning ; filtres sans effet sur les couleurs), picto `construction` pour un projet en cours (`PlanningDayItem.projet`, à la place du préfixe « [Projet] »), lien vers le haut de la fournée en Préparer. Ligne d'étape : case dans 44 px, titre + temps en une ligne (`tempsEtape`), toucher la ligne = mode Pâtisser sur l'étape ; étape faite estompée, plus barrée. **Sous 1024 px**, picto « ⋯ » → feuille d'actions (`BottomSheet`, `breakpoint="lg"`) : Pâtisser, Préparer, puis **Monter / Descendre dans la journée** (droit `reordonnancement_etapes`, sinon `LockedAction`) — seul moyen de réordonner au doigt, le glisser-déposer HTML5 ne fonctionnant pas au toucher (poignée masquée sur `pointer: coarse`). **Dès 1024 px à la souris**, pictos libellés Préparer / Pâtisser à la place du « ⋯ » ; une **tablette tactile en paysage** (≥ 1024 px, `pointer: coarse`) garde le « ⋯ » et sa feuille (`BottomSheet breakpoint="aucun"`, feuille disponible à toute largeur), seule porte vers Monter / Descendre sans souris. **Filtres par fournée** (toutes largeurs, dès 2 fournées) : une pastille par fournée (couleur, avancement « terminées / total », clic = masquer / afficher ses étapes), jamais mémorisés ; le réordonnancement porte toujours sur la journée ENTIÈRE (`moveStep` désigne les étapes par identifiant, étapes masquées comprises). **Vue semaine dès 1024 px à la souris** (rendue avec la liste, basculée par CSS ; un appareil tactile garde la liste) : `nbColonnes` jours CALENDAIRES consécutifs à partir du premier jour affiché, **jours vides compris** (colonne en pointillés « Rien de prévu », même gabarit que les autres : grille toujours pleine, aucune date sautée ; `joursConsecutifs`, calendrier local, testé aux changements d'heure), journées terminées estompées à leur place ; « ‹ › » avancent d'un jour calendaire, bornés au premier et au dernier jour qui portent une étape, nombre de colonnes déduit de la largeur RÉELLE de la vue (`colonnesSemaine`, `ResizeObserver` : jamais une colonne sous 260 px, 2 à 5 colonnes) ; **la vue semaine sort du conteneur de 1 200 px de la page** (centrée sur la fenêtre, `min(1600px, 100vw − 160px)`, 80 px laissés de chaque côté pour le sommaire fixe), filtres compris — environ 4 colonnes à 1 280 px, 5 dès 1 600 px de large, cartes à liseré de couleur (**une étape terminée prend le fond de la colonne**, `bg-surface-container-lowest`, pour que les étapes à faire ressortent), glisser-déposer dans la journée. **Glisser-déposer** (souris, `dragRef` + `setData` pour Firefox, état visuel différé d'un tick : Chrome annule un glisser dont le DOM change pendant `dragstart`) : déposer sur une carte la place devant elle, déposer sur une colonne de jour (vide comprise) la place en fin de journée. **Autre jour** : `moveStepToDay` écrit `batch_steps.day_offset` seul (`decalageVersDate`, jamais après la dégustation ; `base_day_offset` intact, « rétablir » reste possible) et renumérote la journée d'arrivée (`ordreApresDepot`) ; refusé sur une fournée close. Pas de déplacement d'un jour à l'autre au toucher. **Supprimer la fournée** (27/11/2026, sans ticket) : picto `delete` en haut à droite de chaque carte de la vue semaine, et bouton « Supprimer la fournée » dans la feuille « ⋯ » de la liste (`supprimerFournee`, même écriture que `delPlan` d'En cuisine). Il n'existe pas de suppression d'étape isolée : la confirmation (focus sur « Annuler ») annonce que TOUTES les étapes de la fournée seront supprimées. **Premier jour affiché** (`premierJourAffiche`, pur et testé) : le premier jour qui porte une étape non terminée s'il est passé ou aujourd'hui ; sinon aujourd'hui (à défaut le jour planifié suivant) ; tout dans le passé : le dernier jour. Flèches « ‹ › » d'un jour (le passé reste consultable) et « Jour en cours » (retour à la règle). Date du jour lue dans le navigateur (`dateIsoLocale`). En vue « Par jour » à la souris, `CuisineContent` passe le planning en pleine largeur et les courses dessous (listes en grille de 3) ; en « Par fournée » ou au toucher, 7/12 + 5/12 comme avant.
- **Masquage par `globals.css`, pas par une classe Tailwind** (`rail:hidden`) :
  les règles de la languette et de la pastille sont déclarées après
  `@tailwind utilities`, à spécificité égale leur `display: flex` l'emporterait.
  Un `@media (min-width: …)` dédié les masque au-dessus de leur seuil.
- `BottomSheet` garde une seule mécanique (voile, verrou de défilement, piège à
  focus, Échap, `inert`) pour les deux orientations ; le panneau gauche ajoute
  un en-tête avec titre et croix (`title`, défaut `label`).

## Tutos vidéo de la page Aide (JEP-439, lot 1)

`/aide` (titre « Aide & Tutos ») a deux onglets : « Aide » (les blocs d'aide,
inchangés, `/aide?onglet=aide`) et « Tutos vidéo » (**onglet par défaut**, `/aide` ;
l'onglet vit dans l'adresse). Un ancien lien `/aide#<page>` arrive donc sur les tutos :
les liens vers un thème d'aide doivent porter `?onglet=aide`. Sections **repliées par
défaut**, vidéos **en liste** (vignette à gauche, titre à droite), une pastille de
section ouvre la section choisie. **L'onglet n'est
proposé que s'il y a au moins une vidéo visible** : tables absentes (migration
pas jouée) ou vides, la page reste celle d'avant. Logique pure et testée :
`lib/tutos.ts` ; lecture en cache des référentiels (`getTutoSectionsReference`,
`getTutosReference`, accès non typé) ; affichage `components/help/TutosSections.tsx` ;
gestion Admin → Tutos vidéo (`/admin/tutos`, admin complet, `TutosManager`).

- **On enregistre l'identifiant YouTube, jamais l'adresse saisie** (`idYoutube`).
  Titre et auteur sont copiés à l'enregistrement par `POST /api/admin/tutos/youtube`
  (oEmbed public, sans clé) ; l'adresse interrogée est **reconstruite** côté
  serveur (jamais celle du client : SSRF). Miniature déduite de l'identifiant
  (`i.ytimg.com/vi/<id>/mqdefault.jpg`), rien n'est stocké ni redéposé sur Swift.
  `tutos.title` (facultatif) prime sur `youtube_title` (`titreAffiche`).
- **Durée facultative** : seulement si `YOUTUBE_API_KEY` (YouTube Data API v3,
  lecture publique) est posée sur le nœud ; sinon la colonne reste vide, rien ne casse.
- **Lecteur au clic seulement** (`youtube-nocookie.com`, fenêtre `z-[120]`) :
  YouTube n'est contacté qu'à l'ouverture. La page Confidentialité devra le dire.
- **Vidéo vue / en cours (lot 2), membres connectés seulement** : table `tuto_vues`
  (`user_id`, `tuto_id`, `progress`, `position_seconds`, `seen`), écrite par le
  navigateur sous la session (RLS propriétaire, + `impersonation_ro_*` et
  `blocked_user_*`), lue par la page sous la session (`getVuesDuMembre`, `null` =
  visiteur ou table absente : aucun badge, aucune écriture). La progression est lue
  dans le lecteur par l'API JS de YouTube (chargée à la première ouverture du
  lecteur) : écrite toutes les 15 s en lecture, à la pause, à la fin et à la
  fermeture. **Vue dès 90 %** (`SEUIL_VUE`) ; jamais de recul sur la part la plus
  avancée (`progressionApres`, pur et testé) ; une vidéo vue repart du début, une
  vidéo en cours reprend à sa position. « Marquer comme vue / non vue » dans le
  lecteur couvre la vidéo regardée hors du site. Aucun suivi en session « en tant
  que » en lecture seule. YouTube ne donne aucun historique : seul ce qui est lu
  DANS le lecteur du site compte. Dans `TABLES_A_VIDER` et l'export
  (`tutos_video_vus`).

- **Tutos sur l'accueil (04/12/2026, sans ticket)** : visiteur = `TutosAccueil`, trois vignettes (les premiers tutos visibles, `premiersTutos`) qui mènent à `/aide` ; membre connecté = `BandeauTutosMembre`, bandeau « Bien démarrer en vidéo » (ou rappel du tuto en cours, le plus avancé, `tutoEnCours`), à la même place, sous le bloc visiteur / les sessions en cours. Le membre le masque par la croix, **après une confirmation** qui rappelle que les tutos restent dans la rubrique Aide (picto « ? » de l'en-tête) : `tutos_accueil_masque: true` dans les **métadonnées du compte** (`updateUser`, comme l'attestation d'âge), suivi d'un `refreshSession()` — la page lit l'indicateur dans le **jeton** (`getCurrentUser().user_metadata`), pas en base, donc sans migration ni requête ; sans ce rafraîchissement le bandeau reviendrait au rendu suivant. Aucune vidéo visible (tables absentes ou vides) : rien n'est affiché. Logique pure et testée : `lib/tutos-accueil.ts`.

## Profil public d'un membre (JEP-420)

`/u/[handle]` : mise en page « vitrine éditoriale » (variante A des maquettes du 03/12/2026, qui remplace la variante B du 01/12). **Le nom n'est jamais sur la bannière** : bannière haute (180 px sur téléphone, 260 dès 768 px, 360 dès 1 024 px), seule la photo (176 px, 112 sur téléphone) la chevauche (`relative z-10`, la bannière, positionnée, la masquerait). Dès 768 px, grille à deux colonnes : **photo puis « Suivre » dessous** à gauche (« Modifier le profil » en lien discret pour le propriétaire, bouton « Connecter en tant que » de l'admin), **nom, « Membre depuis… », réseaux + picto de partage** (`PartageProfilButton`) à droite, sous la bannière ; sur téléphone tout est centré, dans l'ordre photo, nom, réseaux, « Suivre » pleine largeur. **Bouton « Suivre · N abonnés »** (`FollowButton`, prop `abonnes`, compteur ajusté d'un cran à l'optimiste ; sans abonné, « Suivre » seul ; abonné : « Abonné · N abonnés », contour). **Bandeau de chiffres** : Recettes, Abonnés, Réalisations et Note moyenne (4 cases, 2 × 2 sur téléphone ; **3 cases si aucune note**), filets fins par fond + `gap-px`. **Bio** justifiée, pleine largeur plafonnée (`max-w-3xl`) : la maquette montrait une citation en italique, **abandonnée** (aucun champ ne la porte : la créer demanderait une colonne sur `profiles`), de même que « Pâtissier amateur · Reims ». **« Dernières réalisations » en mosaïque** (`GRILLE_MOSAIQUE`, `cellulePremiere`, `components/profile/GaleriePublique.tsx` ; 2 colonnes sur téléphone, 4 dès 640 px) : la première photo, la plus récente, occupe 2 colonnes et 2 lignes (`classeCellule` de `StepPhotoGallery`, classes posées sur la CELLULE, pas sur la vignette) ; même grille pour le visiteur et pour le propriétaire (`BandeProprietaire`, ajout, retrait et déplacement inchangés — le glisser-déposer marche sur la grille comme sur l'ancienne bande), lien « Voir les N réalisations → » à droite du titre. Puis onglets **Recettes / Réalisations** soulignés, en Playfair (`?onglet=realisations` ; l'onglet n'existe que s'il y a une photo, sauf pour le propriétaire).

- **Devise, ville, âge (facultatifs, 03/12/2026)** : champs de « Modifier le profil » (`ProfileEditor`). Devise (≤ 120) en citation italique : avec une bio, **deux colonnes** (devise centrée verticalement et horizontalement à gauche, bio à droite dès 768 px, empilées sur téléphone) ; sans devise, la bio occupe toute la largeur, ville puis âge sur la ligne sous le nom (« Reims · 34 ans · Membre depuis… », `ligneIdentite`). **On saisit une date de naissance, on n'affiche que l'âge** (révolu, `ageDepuis`), **seulement à partir de 18 ans** (`AGE_AFFICHAGE_MIN`) ; saisie refusée sous 15 ans (`AGE_SAISIE_MIN`, comme l'attestation d'âge). Logique pure et testée : `lib/profil-identite.ts` ; lectures best-effort `lib/profil-identite-data.ts`. `devise` et `ville` sont des colonnes de `profiles` **lues à part** (jamais dans `PROFILE_COLUMNS` ni dans le `select` de `getPublicProfile`, comme `pseudo_changed_at`) et écrites seulement si elles changent. **La date de naissance vit dans la table privée `profile_naissance`** (`user_id` clé, `naissance` date ; lecture/écriture propriétaire seul par RLS + `impersonation_ro_*` + `blocked_user_*`) : une colonne de `profiles` serait lisible de tous par PostgREST. Le profil public la lit avec la clé service_role et ne transmet que l'âge. Dans `TABLES_A_VIDER` et dans l'export (rubrique `date_de_naissance`). Pas de modération IA de la devise (best-effort à envisager). Migration par `psql` (nœud 216075) avant le déploiement ; absente, rien ne casse.
- **Filtres des recettes** (`PublicRecipeFilters`, `lib/profil-params.ts` pur et testé) : recherche (3 caractères
  minimum, sans accents : `withNormColumn` sur `title_norm`), difficulté, **note minimale** (3, 4, 4,5 ; une
  recette sans avis disparaît dès qu'un seuil est choisi), tri (récentes, mieux notées, alphabétique). **L'URL est le
  seul état** (`parseProfilParams` / `profilParamsToQuery`, aucun défaut écrit). Barre de réglages dès 1 024 px ; en
  dessous, languette + panneau gauche de `BottomSheet`, **brouillon local appliqué par « Afficher les résultats »**,
  comme le carnet. Saisie du texte en silence (debounce 400 ms, sans voile). **Les pastilles de catégories (tags) ne sont plus affichées** (01/12/2026 : une trentaine de tags noyaient la barre) ;
  `?cat=` reste lu et appliqué par `getPublicProfileRecipes`, mais plus aucun écran ne le pose. Difficultés listées : celles
  des recettes publiées du membre seulement. **Pas de filtre de statut ni de temps total** : un profil ne montre que du
  publié, et le temps total demande la logique SQL d'`effectiveTimes`.
- **Galerie = deux sources, une grille** (`lib/galerie-profil.ts`, pur et testé ; lectures `lib/galerie-profil-data.ts`) :
  1. **photos de fournée que le membre choisit de montrer** — `batch_photos.publiee` (booléen, **faux par défaut** : tout
     reste privé tant que le membre ne l'a pas décidé). Seul le résultat de la fournée (sans étape) est proposé ;
  2. **portfolio** — table `portfolio_photos` (photos sans fournée, **24 au plus pour toutes les formules**,
     `PORTFOLIO_MAX`, plafond tenu par trigger en base). Mêmes objets Swift `realisations/` que les photos de fournée.
  Le propriétaire gère tout dans l'onglet (`GalerieProprietaire` : ajout, légende, suppression, bascule « Visible sur mon
  profil » par photo) **et, pour les 8 dernières, directement dans la bande « Dernières réalisations »** (`BandeProprietaire` : tuile d'ajout au bout, corbeille sur une photo du portfolio, « Ne plus montrer » sur une photo de fournée — bascule `publiee` seule, jamais une suppression ; gestes communs dans `useGestionGalerie`, état remis à niveau quand les props changent ; le propriétaire charge sa gestion sur les deux onglets). **La tuile d'ajout est celle des photos de recette** (`TuileAjoutPortfolio` : `ImageSlot` vide, dépôt, glisser-déposer, Ctrl+V, « Coller », nuage « Depuis… » sous un `StockageEnLigneProvider` posé par la page pour le propriétaire seulement) ; **l'entrée « Mes réalisations » du nuage** (`SourceFournees.mode = 'realisations'`, `photosDeMesRealisations`) liste mes photos de fournée pas encore montrées, et **choisir revient à les rendre visibles** (`publiee = true`, `montrer` de `useGestionGalerie`), jamais à les copier dans le portfolio — elles ne comptent donc pas dans les 24. **Ordre de la galerie** (`ordre_profil`, entier facultatif sur `portfolio_photos` ET `batch_photos`, posé par `psql` avec la vue `galerie_fournees_publiques` qui l'expose en dernière colonne) : une photo jamais rangée (`null`) passe en tête, la plus récente d'abord ; celles que le membre a placées suivent par rang (`fusionnerGalerie`). Le propriétaire déplace les photos de la bande par **glisser-déposer** (`usePhotoDragReorder` : centre = échange, bords = insertion, comme les photos d'étape) et, au doigt, par les flèches `BoutonsOrdrePhoto` ; chaque déplacement renumérote la liste VISIBLE entière (`changementsOrdre` : seules les lignes qui changent sont écrites, état local d'abord, retour arrière si l'écriture échoue). Montrer à nouveau une photo de fournée remet son rang à `null` (retour en tête). **Colonne absente : rien ne casse**, les lectures retombent sans elle et le déplacement est masqué (`ordreDisponible`). Le déplacement n'est offert que dans la bande, pas dans l'onglet Réalisations (qui liste le portfolio et les fournées à part) ; le visiteur voit `GaleriePublique`. **Date de la fournée toujours affichée** sous une photo de fournée (« Fournée du 3 novembre 2026 ») ; **titre de la recette
  + lien vers sa fiche seulement si le LECTEUR peut la lire** (publique, partagée avec lui directement ou par un carnet
  partagé, ou la sienne). La RLS de `batches` étant réservée au propriétaire, un visiteur passe par la vue
  `galerie_fournees_publiques` (propriétaire `postgres`, donc hors RLS) qui n'expose que la photo, `recipe_id` et
  `planned_date` des photos `publiee`, sans titre ; `titresLisibles` relit ensuite `recipes` **sans aucun filtre, sous la
  session du visiteur** : c'est la RLS des recettes qui décide, une recette privée ne rend rien (ni titre, ni lien, ni
  message). L'identifiant d'une recette privée est donc visible dans la vue, jamais son contenu. Vue absente : repli sur
  `batch_photos`, photo et légende seules. Photos du portfolio : légende seule, sans date. **Jamais de lien vers une fournée** (privée).
- **Migration à jouer AVANT le déploiement** (DDL par `psql`, nœud 216075) : colonne `publiee`, table `portfolio_photos`
  et leurs policies (lecture publique, motif `blocked_user_*` / `impersonation_ro_*`). Avant elle, rien ne casse :
  `getGaleriePublique` ignore les tables absentes, `getGalerieProprietaire` retombe sans `publiee` et masque le choix des
  photos de fournée.
- **`reconcilier_stockage.py` lit `portfolio_photos`** (table obligatoire : sans elle le script s'arrête avant toute
  suppression). RGPD : `portfolio_photos` dans `TABLES_A_VIDER`, suppression des objets Swift à l'anonymisation, rubrique
  `portfolio` de l'export. **Retirer une photo du profil ne rend pas secrète une adresse déjà communiquée** (dit dans
  `/confidentialite`).

## Recherche textuelle sans accents

**Toute zone de recherche du site ignore la casse ET les accents** (JEP-254) :
« creme » trouve « Crème brûlée ». Une seule règle, `normSearch` / `matchesSearch`
(`lib/text-search.ts`, alias de `normLoose`), pour tous les filtres en mémoire
(carnet, blog, back-office). Côté base, `ilike` étant sensible aux accents, les
recherches par titre ou par nom passent par des **colonnes générées**
`recipes.title_norm` et `profiles.full_name_norm` (fonction immuable
`public.mc_norm_imm`), interrogées avec le terme déjà normalisé via
`withNormColumn` — qui retombe sur la colonne brute si la colonne normalisée
n'existe pas encore. Ne pas réintroduire de `toLowerCase().includes` ni
d'`ilike('title', …)` : c'est ce qui rendait « eclair » introuvable.
La recherche avancée (`mc_norm`) et l'autocomplétion des ingrédients
(`suggest_ingredients`) l'étaient déjà.

## Temps d'attente en heures (JEP-20)

**L'attente se saisit en minutes OU en heures**, la base garde des minutes
entières (`wait_time`, `attente_min` — aucune migration). Un seul composant,
`components/DureeInput.tsx` (nombre + sélecteur « min / h » + raccourci
« Une nuit (12 h) »), sur les quatre écrans de saisie : étape et temps de la
recette dans `/creer`, sous-préparation de la relecture d'import, étape d'une
préparation du mode projet (`StepEditorCard`) et « Repos » de
`OrganisationEditor`. Le parent ne voit que des minutes (texte) : ses états et
ses conversions à l'enregistrement sont inchangés. Conversion pure et testée
dans `lib/duree.ts` : une durée enregistrée s'ouvre en heures dès 1 h si elle
tombe sur la demi-heure (720 → 12 h, 90 → 1,5 h), en minutes sinon ; changer
d'unité garde le nombre tapé (on corrige « 12 min » en « 12 h »). **Relecture d'import** (22/11/2026, sans ticket) : l'IA rendant des minutes brutes, une attente de **plus de 90 min** s'y ouvre en heures même hors de la demi-heure (`uniteImport`, prop `heuresDes90` de `DureeInput` : 260 → « 4,33 h »), avec la valeur exacte dessous (« soit 4 h 20 », `heuresMinutesTexte`, affichée dès qu'une durée en heures ne tombe pas sur la demi-heure) ; aller-retour sans perte. `/creer` et le mode projet gardent la règle de la demi-heure : l'auteur y choisit son unité. **Préparation
et cuisson restent en minutes** (arbitrage du 19/10/2026). Le raccourci « une
nuit » ne touche pas au jour de l'étape (`day_offset`) : deux notions
distinctes.

## Noms d'ingrédients : singulier, pluriel, « oeuf » (JEP-249)

**Le texte saisi reste affiché tel quel ; c'est la comparaison qui confond
les variantes.** `ingredientKey` (`lib/ingredient-name.ts`, pur) ramène
« Jaunes d'oeufs », « jaune d’œuf », « JAUNE D'OEUF » à la même clé (casse,
accents, ligatures œ/æ, apostrophes, mots vides, pluriel en -s et en -ux mot
par mot). C'est la **seule** règle pour rapprocher deux noms d'ingrédients :
`resolveIngredientRefId` (rattachement au référentiel — libellé exact
préféré, clé en repli), `mergeIngredients` (liste totale), le récapitulatif
de projet, les fusions de fournée (`mergeIngredientRows`, `expandableGroup` /
`expandedGroup`) et l'ajout à une liste de courses existante.
**Éditeurs (`/creer`, relecture d'import) : même règle pour le cadre rouge
et les allergènes** (`lib/ingredient-ref-lookup.ts`, 15/11/2026) — libellé exact,
puis clé en repli. Comparés au seul libellé exact, « Œuf » restait rouge et sans
allergène face à « Œufs » ; l'ajouter au référentiel créait un doublon
qu'Éléments inconnus proposait aussitôt de refusionner.
**Le cadre rouge n'est montré qu'à l'admin** (ou en session « en tant que »,
`highlightUnknownRefs`), dans `/creer` comme dans la relecture d'import
(22/11/2026) : un membre ne peut rien ajouter au référentiel, le rouge lui
ferait croire à une erreur de saisie. Le rouge d'une unité manquante, lui,
reste visible de tous.

**Courses : fusion automatique avec conversion, comme la fiche recette.** Tout
article qui entre dans une liste — ajout depuis une recette ou une fournée
(`ShoppingWidget`), saisie à la main (`ShoppingItems.addItem`), fusion de deux
listes (`CuisineContent.mergeShoppingLists`) — passe par `findMergeTarget`
(`lib/shopping-merge.ts`) : il rejoint la ligne du MÊME ingrédient (clé
`ingredientKey`) de même unité, à défaut une ligne dont l'unité est reliée par
la table de conversions (`convertQty`) ; la quantité entrante est alors convertie
dans l'unité de la ligne existante, qui la garde (« Jaune d'œuf 200 g » + « 5
unité(s) » = 300 g). Sans correspondance — autre ingrédient, ligne non rattachée
au référentiel (`ref_id`), conversion inconnue, quantité non numérique, **commentaire
différent** — c'est une nouvelle ligne : on n'additionne jamais sans conversion
connue, et le commentaire fait partie de l'identité d'une ligne (« Jaune d'œuf —
température ambiante » est voulue à part ; la réunir en absorbant son commentaire
en effacerait la distinction). Comparaison insensible à la casse et aux espaces,
un commentaire absent valant « vide » — comme le récapitulatif d'une fiche recette,
qui regroupe par ingrédient ET commentaire. Seul le picto de fusion manuelle, geste
explicite, tranche entre des commentaires différents : sans rien à arbitrer (aucun,
ou le même) pas de choix ; un seul commentaire, le garder ou l'effacer ; deux, le
sien, celui de l'autre ligne, les deux réunis par « ; » (choix par défaut, rien ne
se perd sans l'avoir demandé) ou aucun (`commentChoices` / `mergedComment`). Le même
calcul sert au **picto de fusion manuelle** (`mergeCandidates` / `mergeResult` /
`mergePreview`), qui montre « 5 unité(s) + 100 g (≈ 5 unité(s)) = 10 unité(s) »
avant validation, et pour les lignes déjà en doublon avant ce correctif.
`ShoppingWidget` et la fusion de listes tiennent un `pool` (lignes en base +
lignes à créer) : un article rattaché y entre pour que le suivant puisse le
rejoindre, et une ligne modifiée n'est jamais relue périmée. **Reste hors
périmètre** : la liste totale d'une fournée (`mergeIngredientRows`) ne convertit
pas les unités — sa structure (quantités ajustées / d'origine / textes) est plus
délicate à toucher. Ne pas réintroduire de `name.toLowerCase()` comme clé de fusion.
**Saisie à la main** (`ShoppingItems.addItem`) : l'unité est **obligatoire** à
l'ajout — sans elle, ni conversion ni fusion (ni, demain, coût). Seul l'ajout
l'exige : la modification d'une ligne (`EditItemRow`) reste libre, pour ne pas
bloquer la correction d'une ligne ancienne sans unité. Au clic sur « Ajouter »
sans unité, la liste déroulante des unités est cerclée de rouge (en plus de
l'alerte, qui reste le garde-fou) jusqu'au choix d'une unité. La liste « Fusionner
avec » affiche le commentaire de chaque ligne (tronqué à 40 caractères), seul
élément qui distingue deux lignes du même ingrédient.

**Listes totales : une ligne par commentaire, un total par ingrédient.** Fiche
recette (« Liste complète des ingrédients »), fournée (« Liste totale ») et
éditeur / relecture d'import (récapitulatif) suivent la même règle : un même
ingrédient reste sur une ligne par commentaire (« Jaune d'œuf » / « Jaune
d'œuf — température ambiante »), suivie d'une ligne « Total — X » dès qu'il en
a plusieurs. Le total passe par `groupWithTotal` / `subtotalOf`
(`lib/ingredients-recap.ts`), qui convertit les unités reliées par la table de
conversions et n'invente jamais un total sans conversion connue. Côté fiche,
`mergeIngredientLines` (= `mergeIngredients` avec `byComment`) alimente
l'affichage et les courses ; `mergeIngredients` seul garde un total par
ingrédient pour l'ajustement par quantité disponible et le JSON-LD. Côté
fournée, `mergeIngredientRows` ne concatène plus les commentaires (liste totale
ET courses). **Une seule présentation** pour les quatre écrans :
`components/IngredientTotalList.tsx` (rendu pur, sans état — utilisable côté
serveur comme côté client). Un ingrédient seul tient sur une ligne (quantité,
nom, allergènes, commentaire, renvois d'étape), **sans total** ; un ingrédient à
plusieurs lignes s'ouvre sur son **total en gras**, suivi du détail en retrait
(une ligne par commentaire : quantité, commentaire en italique, renvois
d'étape). Chaque écran ne branche que ce qui lui est propre : `links` (étapes de
la fiche, boutons « aller à l'étape » de l'éditeur) et `action` (colonne de
gauche — picto de remplacement de la fournée, absent ailleurs ; la colonne
n'existe que si un écran en porte). Le picto de remplacement reste sur chaque
ligne de détail (il couvre toutes les occurrences nom + unité), jamais sur le
total, qui peut mêler des unités ; le total n'est jamais ajouté au panier (il
n'existe qu'à l'affichage). Ne pas recoder une quatrième variante de cette
liste. La fournée renvoie elle aussi vers les étapes (`MergedBatchRow.stepIds`,
ancre `#etape-<id>` du déroulé Préparer).

- **Accord du nom à l'affichage (JEP-282).** Le nom saisi reste en base tel
  quel ; seul l'affichage s'accorde avec la quantité (`libelleIngredient`,
  `lib/ingredient-name.ts`, pur et testé). Le pluriel d'un nom composé n'étant
  pas mécanique (« jaunes d'œufs », « gousses de vanille », « noix de coco »),
  il vient d'un libellé saisi au référentiel — `ingredient_refs.name_plural`,
  champ « Pluriel » d'Admin → Listes → Ingrédients — jamais d'une heuristique.
  N'agit que si la ligne a un `ref_id`, que l'unité est de comptage
  (« unité(s) » ou aucune — jamais « 40 g de jaunes d'œufs »), que la quantité
  est un nombre et que le nom de l'auteur a la même `ingredientKey` que la
  référence (un libellé enrichi reste intact). Singulier de 0 à 1,99, pluriel
  dès 2 ; majuscule initiale de l'auteur conservée. **Branchement** : table
  `ref_id → {singulier, pluriel}` lue une fois au layout
  (`getIngredientNomsAccordables`, cache des référentiels) et mise en contexte
  (`IngredientNomsProvider`) ; les écrans rendent `<NomIngredient>` — fiche
  recette (étapes, liste totale), fournée (Préparer, Pâtisser, liste totale),
  courses, récapitulatif du mode projet. Dans une liste totale, le nom suit la
  quantité du total. Les éditeurs (`/creer`, relecture) montrent le texte de
  l'auteur. La lecture du référentiel est en `select('*')` : la colonne étant
  ajoutée à la main (DDL par `psql`), la nommer ferait échouer tout le
  référentiel avant la migration.
- **Approximation symétrique** : « cassis » devient « cassi », « noix » reste
  « noix » — sans conséquence, les deux côtés passent par la même fonction.
  Seuls les mots de plus de 3 lettres perdent leur pluriel (« jus », « riz »).
- **Jamais stockée** : la règle peut s'affiner sans migration. Son jumeau SQL
  `public.mc_ingredient_key` (rattrapage des `ref_id`) doit rester aligné.
- **« oeuf » → « œuf » à l'écriture** (`fixOeufLigature`) sur tous les chemins
  qui écrivent un nom d'ingrédient : `CreerForm`, relecture d'import, courses,
  composants de projet — **et à la frappe** dans les champs nom d'ingrédient
  (`saisieIngredient`, `lib/saisie-ingredient.ts`, JEP-282), sans quoi la
  suggestion « Œuf » du `<datalist>` natif (filtré en sous-chaîne simple) ne
  s'affichait jamais pour « oeuf ». **Liste fermée de mots** (`MOTS_LIGATURE`,
  `lib/text.ts` : œuf, bœuf, cœur, œillet, œillette, singulier et pluriel),
  jamais tout « oe » — « moelleux », « coefficient », « Noël » s'écrivent sans
  ligature. Un mot à ajouter s'y range, avec son test (`lib/text.test.ts`).
- **Un ingrédient, une seule entrée au référentiel** — préalable aux coûts et
  aux stocks, qui se rattacheront à `ingredient_refs.id`, jamais au texte.
  Admin → Éléments inconnus liste les **doublons du référentiel** (même clé)
  et les fusionne par la RPC `admin_merge_ingredient_refs` (SECURITY
  DEFINER, propriétaire `postgres`) : toutes les clés étrangères vers
  `ingredient_refs` sont réécrites (découvertes dans `pg_constraint`, pas
  énumérées — une table ajoutée plus tard est couverte d'office), les
  conversions en double écartées, les attributs vides de l'entrée gardée
  complétés, puis les autres supprimées. Jamais automatique : la clé est une
  approximation, un admin tranche. Le même écran masque des « inconnus » les
  noms dont la clé correspond déjà à une référence (la RPC
  `admin_unknown_ingredients` compare encore les libellés exacts) ; la RPC
  `admin_volume_ingredients_missing_density`, elle, rapproche par `ref_id`
  puis par `mc_ingredient_key`, et la masse volumique de repli de
  `estimateWeightGrams` par `ingredientKey`.

## Arrondi des quantités calculées (JEP-389)

**Chaque unité dit à partir de quelle valeur une quantité calculée s'arrondit à
l'unité** : colonne `units.round_from` (numérique, nulle par défaut), éditée dans
Admin → Listes → Unités de mesure (« Arrondir à l'unité à partir de »). Seuil
**inclus** : avec 10, 10,4 → 10 et 9,87 reste 9,87. Sous le seuil, ou unité sans
seuil, deux décimales comme avant. Logique pure et testée : `lib/arrondi-unite.ts`
(`seuilsArrondi`, `arrondirQuantite`).

- **Ne vise que ce que le site CALCULE** — matérialisation et ajustement d'une
  fournée (`scaleQty`, `scaleFromBase`, `materializeBatch`), coefficient d'une
  ligne édité dans le mode Préparer, « Ajuster les ingrédients de cette étape »
  (`arrondiQuantite`, `lib/batch-lecons.ts`), coefficients du mode projet
  (`scaledQuantityText`). **Jamais une quantité saisie par l'auteur**, ni un
  coefficient ; **à coefficient 1 rien n'est arrondi** (la recette reste telle
  quelle).
- **Acheminement** : `getUnits()` est lue au layout (cache des référentiels) et
  mise en contexte (`SeuilsArrondiProvider`, paires sérialisables reconstruites en
  `Map`) ; les composants lisent `useSeuilsArrondi()` et passent la table aux
  fonctions pures (paramètre facultatif `seuils`). Unité du texte libre rapprochée
  par nom ou abréviation, sans casse ni accents.
- **Avant la migration, rien ne casse** : `getUnits` lit en `select('*')` (jamais
  la colonne nommée) et, table de seuils vide, `arrondiQuantite` garde son ancienne
  règle (gramme dès 20 g). La colonne est posée par `psql` (nœud 216075) — absente
  des types générés, d'où `Unit & { round_from?: number | null }`.
- **Seuils initiaux** : g, ml, cl et unité(s) à 10 (jeu de valeurs joué dans pgweb) ;
  kg, l et les autres unités sans seuil.

## Fournées (batches)

Une **fournée** (table `batches`, + `batch_steps`, `batch_substeps`,
`batch_ingredients`, `batch_utensils`) est une **copie matérialisée** de la
recette au moment de sa création, pas un diff appliqué sur la recette
vivante — mono-recette : une fournée, une recette adaptée, un jour. L'ancien
modèle (`planning.overrides` référençant les `id` de `ingredients` /
`recipe_steps` de la recette) se corrompait silencieusement dès que l'auteur
ré-enregistrait sa recette (`CreerForm` fait un `delete` + `insert` complet à
chaque sauvegarde, ce qui change tous les `id`). Le modèle matérialisé
corrige ça en rendant la fournée indépendante de la recette de base dès sa
création.

**Fusion plan + session (migration « Fournées »)** : l'ancien modèle portait
deux objets successifs — un `planning` (intention) et une `executions`
(réalisation, plusieurs sessions possibles par plan, chaque ligne figée à son
démarrage). Ils sont fusionnés en un seul : une fournée **est** sa propre
réalisation, `batch_steps.done` est la seule case à cocher d'une étape, que
ce soit avant le jour J (« déjà fait en amont ») ou pendant (mode Pâtisser de
l'écran `/fournee/[id]`, cf. `components/batch/BatchView.tsx`). Conséquences
directes :
- **Aucune session à démarrer** : passer en mode Pâtisser ne matérialise
  plus rien (l'ancien `insertMaterializedExecution` a disparu) — la fournée
  porte déjà tout ce qu'il faut cocher depuis sa création. `BatchView` se
  contente de poser `batches.date_debut` à la première entrée en mode
  Pâtisser.
- **Aucune session figée à proposer de supprimer** : modifier un ingrédient
  ou déplacer une étape se reflète instantanément partout, il n'y a plus de
  copie séparée à désynchroniser. Les anciens avertissements (« une session
  en cours ne reflète pas cette modification ») ont disparu de
  `BatchStepIngredients` et `BatchStepDonePanel`.
- **Une fournée est toujours supprimable d'un geste** : l'ancienne
  contrainte `executions.planning_id ON DELETE RESTRICT` (qui forçait à
  archiver plutôt que supprimer un plan déjà cuisiné) n'a plus lieu d'être —
  desserrée en `ON DELETE SET NULL` sur `executions_legacy` à la migration.
  `CuisineContent` n'a donc plus qu'une seule action de sortie du planning
  actif (« Supprimer la fournée »), plus de distinction archiver/supprimer.
- **Perte assumée** : plus de trace immuable du jour J (corriger une fournée
  après coup réécrit ce qui a été réellement fait) ni d'historique
  multi-sessions sur un même objet — remplacés par la chaîne de fournées
  successives via « Refaire cette fournée » (`batches.source_plan_id`, posé
  à la duplication dans `CuisineContent.refaireBatch`).

- **Une fournée close est verrouillée dans les DEUX modes, et se rouvre
  explicitement.** `readOnly` (`batch.status !== 'planifiee'`, `?lecture=1`
  ou impersonation lecture seule) doit atteindre **tout** ce qui écrit : le
  mode Pâtisser le respectait depuis toujours, mais `BatchStepDonePanel` ne
  recevait pas la prop — le mode Préparer restait donc modifiable sur une
  fournée terminée (cases, jour de l'étape, notes, sous-étapes). L'interface
  mentait sur l'état de la fournée ; ce n'était pas un trou de sécurité
  (`useMutation` bride toujours l'impersonation), mais bien une écriture
  d'historique par effet de bord. Corollaire posé en même temps :
  **« Reprendre cette fournée » vaut désormais pour `terminee` autant que
  pour `abandonnee`** — la doctrine antérieure (« seul l'abandon est
  réversible ») n'était tenable que tant que Préparer offrait cette
  échappatoire non voulue. Deux conséquences à connaître :
  - le bouton est volontairement **indépendant de `lecture`** — « Fournées
    terminées » (`/en-cuisine`) n'ouvre qu'en `?lecture=1`, s'y adosser le
    rendrait invisible depuis son unique point d'entrée (même raisonnement
    que la carte d'avis) ;
  - reprendre efface `date_fin`, donc la durée totale du résumé : d'où une
    confirmation explicite sur une fournée `terminee`, absente pour un
    abandon.
  **Le verrou doit s'énoncer là où il se fait sentir** : un bandeau en tête
  des deux modes dit pourquoi tout est grisé et porte **seul** le bouton de reprise (l'ancien lien de l'en-tête, en double, a été retiré le 05/11/2026).
  Le lien de l'en-tête ne suffisait pas — il sort du champ dès qu'on a déroulé
  la page, et une case grisée sans explication ni porte de sortie se lit
  comme une panne, pas comme un état.
  **Lever `?lecture=1` passe par `router.replace`, jamais par `refresh`** :
  le paramètre vit dans l'URL, donc dans les `searchParams` du rendu serveur
  — un `refresh` rejouerait la page avec `lecture=1` et la re-verrouillerait
  aussitôt, et un `history.replaceState` réécrirait la barre d'adresse sans
  rien renvoyer au serveur. C'est la seule resynchronisation de cet écran qui
  ne soit pas un `router.refresh()`.
- **Les ingrédients d'une étape s'éditent DANS le bloc « Ingrédients de
  l'étape » du mode Préparer** (JEP-368), plus dans une section « Ingrédients
  ajustés » à part, qui montrait les mêmes lignes en double.
  `BatchStepIngredients` (`components/recipe/BatchIngredientsEditor.tsx`, un
  composant **par étape**) porte colonnes Coef. / Quantité ajustée / Quantité
  d'origine, modifier, remplacer par une recette, supprimer / rétablir, ajout,
  et la case « déjà pris en compte » d'une étape réalisée (dans la cellule du
  nom). `BatchView` le monte et le passe à `BatchStepDonePanel`
  (`ingredientsEditor`) **seulement sur une fournée non close** : fournée close,
  le bloc reste la liste simple en consultation (`readOnly`). Les lignes
  retirées y sont donc visibles, barrées, avec leur picto « rétablir » — le
  déroulé les masquait, le geste n'aurait plus eu de porte. Mode Pâtisser
  inchangé ; colonnes et gestes `no-print`.
  **Case « Afficher le total des ingrédients »** (06/11/2026) sous l'ajout d'un
  ingrédient : une ligne « Total de l'étape » (masse ajustée / d'origine, sur les
  mêmes colonnes) par `totalEtape` (`lib/total-etape.ts`, pur et testé), avec
  `estimateWeightGrams` — lait en ml pesé par sa masse volumique
  (`ingredientDensities`, passé par `BatchView`). Lignes retirées ou remplacées
  par une recette écartées ; une ligne sans conversion est **nommée** (« Hors
  total… »), jamais passée sous silence. Un seul réglage pour toutes les étapes,
  mémorisé dans le navigateur (`useTotalEtape`, `localStorage`, rien en base).
  Mode Préparer seulement.
- **Un ingrédient ajouté à la main se saisit comme dans `/creer`** (JEP-368,
  `AddedIngredientForm` de `BatchIngredientsEditor`) : nom proposé depuis le
  référentiel (datalist), quantité, unité, commentaire et allergènes (3 au plus,
  pré-remplis au choix d'un ingrédient du référentiel). À l'ajout comme à la
  modification d'un ajout, le nom passe par `fixOeufLigature` et la ligne est
  rattachée (`ref_id`, `resolveIngredientRefId`) — sans quoi ni conversion ni
  fusion des courses ne s'appliquaient.
  **Trois copies de la même ligne, à garder alignées** : `CreerForm`,
  `StepEditorCard` (mode projet) et ce formulaire. Dès `xl`, champs alignés par
  le haut (`items-start`) et de même hauteur (42 px : `h-[42px]` sur les listes
  déroulantes, `block` sur le `<textarea>` du commentaire, qui sinon laisse un
  vide sous lui comme tout élément en ligne, et `autoGrow` qui ajoute la
  bordure à `scrollHeight`) ; allergènes en colonne fixe (`w-56`) dont la liste
  déroulante la remplit (`xl:w-full` sur elle ET sur son conteneur — plus
  étroite, elle doublait l'espace avant le commentaire : 31 px au lieu de 16),
  commentaire plus large que le nom (`flex-[3]` contre `flex-[2]`).
- **Le détail d'un ajustement par IA est conservé sur la fournée**
  (`batches.adjust_ai`, jsonb, `lib/batch-ai.ts`) : demande, coefficient
  **proposé**, explication, propositions de quantité produite, complément —
  sans quoi ils n'existaient qu'à l'écran de lancement. Affichage seul : les
  quantités ne lisent que `factor`. `BatchView` affiche « Coefficient appliqué
  ×N » **juste sous le libellé « Quantité produite »**, en gras et en gros, pour
  toute fournée ajustée (avec le coefficient proposé par l'IA s'il a été
  retouché). Avec un détail IA, le bloc montre ensuite **les propositions à la
  place du libellé « IA : … »**, introduites par « Permet de faire : » (une
  seule) ou « Permet de faire, au choix : » (liste), puis le complément, la
  demande et l'explication : toujours affichées dès 1024 px et à l'impression,
  dans un volet **ouvert par défaut** en dessous (bouton + classes `hidden` /
  `lg:flex`, jamais un `<details>`, dont l'état fermé masquerait aussi le
  contenu sur grand écran). Écrit par `BatchWidget` **après** la création (et à la modification
  d'un ajustement : réécrit, ou effacé si le nouveau mode n'est plus l'IA),
  recopié par « Refaire », **toujours à part et échec ignoré** : colonne posée
  à la main (DDL par `psql`, nœud 216075), absente des types générés, lue par
  le `select('*')` de `BATCH_FULL_SELECT` — sans elle la fournée se crée quand
  même, sans détail. Les fournées antérieures n'ont que le coefficient.
- **Panneau « Lancer une fournée » (JEP-436, 29/11/2026, `BatchWidget`)** : le type d'ajustement se choisit dans une **liste déroulante native** (`selecteurType`, plus de boutons radio en ligne, qui passaient à la ligne sur téléphone) ; l'option IA reste listée sans le droit (« non inclus dans votre formule » → lien `/plans`, `iaNonInclus`) et est désactivée crédits épuisés. **Replié par défaut** : le rendement d'origine (une ligne, le complément d'informations dessous), le résumé « Calcul ×coef → résultat » (`compute(true)`, appel silencieux, sans alerte, recalculé à chaque rendu) et l'explication de l'IA (le coefficient proposé reste visible). Commentaire derrière « + Ajouter un commentaire ». Une seule colonne à toute largeur : pas de colonne latérale (illisible avec beaucoup de formats). **Deux boutons de même largeur, toujours affichés** : « Lancer et préparer » (`?mode=preparer`) et « Lancer et pâtisser » (`?mode=patisser`) — **plus de confirmation à la création** ; elle ne reste qu'en modification quand l'ajustement change (quantités retouchées réinitialisées). Les retours de fournées n'y sont plus.
- **Dessert à plusieurs couches : un coefficient par préparation** (20/12/2026, sans ticket). Un seul coefficient (rapport des volumes) ne vaut que pour un agrandissement homothétique : l'enveloppe de mousse garde ≈ 1 cm, l'insert est ce qui reste au centre, le fond suit la surface au sol. Cas réel : entremets Ø 20 × 6 passé en 2 bûches, ×1,38 partout, insert de ganache court d'environ 60 %. Pour une recette en moule ou en dimensions dont au moins deux étapes portent des ingrédients (`aPlusieursPreparations`, `lib/ajustement-couches.ts`), le mode IA envoie les étapes (clé = `order_index`, mode, ingrédients, texte du montage ; en modification, celles de la fournée en quantités d'origine) ; l'invite ajoute `REGLES_COUCHES` (`lib/ai/scale-recipe.ts`, rôles fond / insert / remplissage / fonçage / accompagnement) et l'IA rend `coefficients_etapes` — vide si forme, hauteur (±15 %) et taille (×0,8 à ×1,25) restent proches. **Modèle `AJUSTEMENT_COUCHES_MODEL` (Sonnet, réflexion interne coupée : il raisonne par écrit dans le champ `calcul`, sans quoi il réfléchissait plus de 50 s et l'appel expirait — 21/12/2026), 2 crédits** ; **remplissage (mousse) : origine = masse produite ÷ masse volumique, jamais « volume du cercle moins les couches »** (un entremets n'est pas forcément rempli jusqu'en haut : la mousse sortait à ×1,25 au lieu d'environ ×1,7 à ×2 — 2 bûches, 21/12/2026), masse volumique incertaine = la plus HAUTE de la fourchette, qui donne la plus grande quantité (mousse légère 0,6–0,7, mousse au mascarpone ou bavaroise 0,85–0,95, type inconnu 0,85–0,95 ; l'IA avait retenu 0,7 et sorti ×1,64 — 21/12/2026) ; **l'IA rend la FOURCHETTE de masse volumique, le code retient la valeur haute** (`fourchetteMasseVolumique` : 0,9 choisi par l'IA donnait 477 g pour 500 g utilisés sur une bûche, 02/01/2027), et **le coefficient du remplissage est calculé par le code, jamais pris de l'IA** (`recalculerCouches`, `lib/ajustement-couches.ts`, testé) : l'IA rend `volume_moule_cible_cm3`, les volumes d'origine et cible de chaque fond / insert / fonçage, la masse et la masse volumique du remplissage ; le code soustrait CHAQUE couche du volume du moule et écrit la soustraction en entier dans la raison (deux appels identiques avaient donné ×1,64 puis ×3,39, une couche oubliée chaque fois). Fond, insert et fonçage prennent volume cible ÷ origine ; accompagnement et données manquantes gardent le coefficient de l'IA ; mode projet (`REGLES_ASSEMBLAGE`) non concerné (`COUT_AJUSTEMENT_COUCHES`, provisoire, à recaler sur `ai_usage`) ; la route recompte les étapes et ne garde que les clés envoyées. Le tableau « Coefficient par préparation », retouchable, n'apparaît que si un coefficient s'écarte de plus de 5 % du global (`coefficientsSignificatifs`) ; le coefficient global reste celui du rendement et des étapes non listées. `materializeBatch` / `rescaleBatchIngredients` passent par `coefEtape` (« aucun » reste à ×1). Coefficients appliqués et proposés conservés dans `batches.adjust_ai.etapes` (aucune migration), relus par « Modifier l'ajustement », affichés dans le volet IA de la fournée. **Limites** : les retours de fournée (écart, « à coefficient 1 ») lisent `batches.factor`, pas le coefficient propre d'une étape ; le mode projet a son propre volet (lot 2, ci-dessous).
- **Perte de réalisation (%) d'une fournée** (20/12/2026, recettes en moule seulement, facultative, 0 % par défaut) : multiplie tous les coefficients (global, moule, par préparation) ; portée par le libellé (`… · perte 10 %`, `libelleAvecPerte` / `lirePerte`, `lib/batch-ai.ts`), sans colonne. Pas pour les recettes en unités : le coefficient y sert aussi à afficher la quantité produite.
- **Le coefficient se saisit toujours à la main** (27/11/2026, `BatchWidget`) : option « Coefficient saisi » dans les modes « unités » et « moule » (les recettes en dimensions libres avaient déjà leur champ), ouverte à toutes les formules, **sans droit ni crédit IA**. Libellé `Coefficient : ×N` (`adjust_label`), reconnu à la reprise en édition ; événement GA `ajuster_recette` avec `mode: 'coefficient'`. État propre (`coefSaisi`), jamais mêlé à `aiCoef`.
- **L'ajustement d'une fournée se modifie après coup** (« Modifier
  l'ajustement », bloc « Quantité produite » du mode Préparer, fournée non
  close) : le panneau de lancement (`BatchWidget`) rouvert en édition, avec une
  recette **reconstituée depuis la fournée** (`recetteDeLaFournee`,
  `ingredientsDeBase` sur `base_quantity` — jamais relue sur la recette de
  base). Le mode d'origine est repris depuis `adjust_label` (ingrédient de
  référence, demande IA, coefficient manuel ; le moule repart vierge). Un
  nouvel ajustement recalcule toutes les lignes issues de la recette
  (`rescaleBatchIngredients`), y compris celles d'étapes déjà cochées : un
  avertissement le dit, sans refuser. Le libellé par ingrédient s'écrit
  « Ajustement X : 350 g » ; l'ancien « Base X : … » est traduit à la lecture
  (`libelleAjustement`, `lib/batch-ai.ts`), sans migration.
- **`batches.user_note` et `batches.notes` ne sont pas la même chose** :
  la première est la note personnelle de la fournée (éditée en Préparer par
  `BatchNotes`), la seconde le commentaire saisi au lancement dans
  `BatchWidget`. Le mode Pâtisser n'affichait que `notes`, sous le libellé
  « Ma note » — la note personnelle, justement celle qu'on écrit pour ajuster
  la recette, y était donc structurellement invisible. Les deux sont
  désormais rendues, sous deux libellés distincts.
- **Le constat du jour J (« Ce qui s'est passé sur cette étape » + « Quantité obtenue ») reste visible étape repliée** (mode Pâtisser, `StepCookCard`) : hors du volet, comme la note personnelle — on le saisit et on le relit étape par étape, y compris sur une étape terminée.
- **Une note personnelle n'est jamais repliée avec l'étape.** Une étape
  entièrement traitée se replie (`collapsible`, cf. `stepFullyDone`), mais son
  bloc « Ma note » reste hors du volet : c'est le seul contenu de l'étape qui
  serve encore **après** coup, pour ajuster la recette au vu de ce qui s'est
  passé. Vaut dans les deux modes — `StepCookCard` rend `user_note` hors de
  son propre volet, pour la même raison.
- **Le mode Pâtisser AFFICHE ce que « déjà réalisé » exclut, il ne l'escamote
  pas.** `StepCookCard` filtrait ses ingrédients par `batchIngredientExcluded`
  (et ses sous-étapes par `batchSubstepExcluded`) **avant** de rendre : une
  étape cochée s'affichait donc littéralement vide, et la déplier ne révélait
  rien. Or c'est justement ce contenu qu'on relit après coup pour ajuster la
  recette. Les lignes exclues sont désormais rendues barrées et verrouillées,
  comme en mode Préparer — la même règle que « une étape n'est jamais retirée
  du déroulé », appliquée un cran plus bas. Ne disparaissent que les lignes
  qui ne font plus partie de la fournée : retirées à la main, éclatées en
  sous-recette, ou portées par une étape entièrement remplacée. Corollaire :
  les automatismes (auto-coche de l'étape quand tout est coché) travaillent
  sur les listes `active*`, jamais sur les listes affichées — sinon une étape
  dont tout est exclu ne se cocherait plus jamais.
- **Le repli du mode Pâtisser porte sur l'ÉTAPE, pas sur le jour** : les
  jalons sont dépliés par défaut (on suit `collapsedJalons`, les jours que
  l'utilisateur a refermés — jamais l'inverse), les étapes repliées. Replier
  les deux niveaux ne laissait plus rien voir du déroulé ; n'en replier aucun
  noyait l'étape en cours sous les ingrédients de toute la journée. L'en-tête
  d'une étape repliée annonce ce qu'elle contient (« 6 ingrédients ·
  3 sous-étapes »), sans quoi elle se lirait comme une étape vide.
  **Un `<details>` piloté par React a besoin de son `onToggle`** : sans lui,
  le clic n'est connu que du navigateur, et le premier re-rendu (une case
  cochée suffit) rétablit l'état calculé — le jour se refermait sous le doigt.
  **Tout l'en-tête d'une étape déplie**, pas seulement le chevron (cible de la
  taille d'une icône, difficile à viser au doigt) : d'où un `role="button"` et
  non un `<label>`, qui renverrait vers la case à cocher tout clic sur le
  titre, et un `stopPropagation` sur la case — sans lui, cocher une étape la
  replierait au passage.
- **Le titre de la fournée renvoie à la recette d'origine** (`/recette/<id>`, `BatchView`), seulement si la recette existe encore et reste lisible (`baseRecipe` non nul) : supprimée ou devenue illisible, le titre reste un simple texte, jamais un lien mort. Un projet en cours y est redirigé vers sa page projet par la fiche elle-même.
- **Cocher une étape depuis son en-tête la replie** (mode Pâtisser, `StepCookCard`) : elle est terminée. Seul ce geste replie — l'auto-coche déclenchée par le dernier ingrédient ou la dernière sous-étape ne referme rien sous le doigt ; la case se décoche sans rouvrir.
  **L'auto-coche ne fait pas défiler la page** (`toggleStep(…, defiler = false)`, 18/11/2026) : cocher la dernière sous-étape ou le dernier ingrédient coche l'étape mais laisse le membre où il est, pour saisir ses notes ; seule la case de l'en-tête emmène vers l'étape suivante. **Décocher une ligne d'une étape cochée rouvre l'étape** (`rouvrirEtape`, `done` faux ; les autres lignes affichées cochées par la seule exclusion sont d'abord passées à `done`, pour que SEULE la ligne cliquée se décoche) : sous-étapes et ingrédients « sortis » par `done` restent décochables (plus d'aller-retour par l'en-tête) ; une ligne retirée à la main ou une étape remplacée par une recette restent verrouillées. Une étape « déjà réalisée avant la fournée » passe par la même confirmation chiffrée qu'à la décoche de son en-tête.
- **Le sommaire de la fournée vise SES ancres, pas celles de la fiche.**
  `RecipeToc` vise par défaut `sec-etape-N` (`stepAnchorId`), qui n'existent que
  sur la fiche recette et dans les éditeurs : dans la fournée, les entrées
  d'étape du rail ne menaient nulle part. Le prop facultatif `anchorFor` nomme
  l'ancre de chaque entrée — `etape-<id>` en Préparer, `sec-jalon-<n>` en
  Pâtisser (où une entrée est un jour, pas une étape). Le suivi de la section
  courante (`useToc`) utilise les mêmes identifiants.
- **Une note saisie se signale en vert** (`border-green-700 bg-green-50`) sur
  les trois champs du mode Pâtisser — ingrédient, sous-étape, étape. Ces
  champs sont vides sur l'immense majorité des lignes : sans marqueur, celui
  qui porte une remarque se confond avec les autres dès qu'on remonte la
  liste. Même couleur que le reste de la fournée pour « de vous » (cf. le
  bandeau de légende du mode Préparer). Les deux premiers étant des champs
  **non contrôlés** (`defaultValue` + `onBlur`), le vert n'y apparaît qu'à la
  validation de la saisie — il signale une note *enregistrée*, pas en cours de
  frappe ; le troisième, contrôlé, verdit à la frappe.
- **Proposer un avis suit ce que `BatchReview` sait offrir**, pas la seule
  appartenance de l'avis à la fournée : un avis `pending` ou `approved` y rend
  un récapitulatif en lecture seule, il n'y a rien à saisir. `reviewEligible`
  ne retient donc que l'absence d'avis et un avis `rejected` de cette fournée.
  Se voyait en reprenant puis reclôturant une fournée déjà notée : on
  proposait de noter une recette qui l'était déjà.
- L'historique de l'ancien modèle (`executions`, `execution_steps`,
  `execution_substeps`, `execution_ingredients`, `execution_utensils`) a été
  renommé `*_legacy` et conservé en base, sans être ni lu ni écrit par
  l'application — une suppression réelle est une migration séparée, à ne
  lancer qu'une fois cette bascule éprouvée.

- **`batches.recipe_id`** est en `ON DELETE SET NULL` (`recipe_title`
  dénormalisé prend le relais pour l'affichage si la recette est supprimée).
  `batch_ingredients.batch_step_id` est une vraie clé étrangère vers
  `batch_steps` — contrairement à l'ancien appariement par `order_index`
  entre `ingredient_groups` et `recipe_steps` (aucune FK), ce qui permet
  d'insérer les étapes d'une sous-recette sans désynchroniser le lien étape ↔
  ingrédients. `order_index` est `numeric` (pas `integer`) pour pouvoir
  intercaler une insertion sans renuméroter toute la suite.
- **Contenu texte de la recette copié, jamais ses images.** `batches` porte
  sa propre copie de `description`, `tips` (`recipe_description`,
  `recipe_tips`), `serving_advice` (`recipe_serving_advice`), rendement
  (`measure_type`, `yield_qty`, `yield_unit`, `yield_desc`, `yield_notes`),
  provenance (`recipe_source`, `recipe_source_url`, `recipe_video_url`),
  difficulté (`difficulty_name`, `difficulty_level`) et moule
  (`mold_type_name`, `mold_forme`, `mold_dims`, `tags_text`) — posée une fois
  pour toutes à la création (`BatchWidget`), jamais resynchronisée après. Une
  fournée reste ainsi complète et lisible même si la recette de base est
  ensuite dépubliée ou supprimée. **Les photos ne sont jamais copiées**
  (data-URL en base, trop lourdes à dupliquer par fournée et par « Refaire ») :
  l'image d'en-tête et les photos d'étape sont relues en direct sur la
  recette de base (via `batch_steps.source_step_id`), avec dégradation propre
  (absence, pas d'erreur) si elle n'est plus accessible. Un bandeau sur
  `/fournee/[id]` signale si la recette de base a été modifiée depuis la
  création de la fournée (comparaison `recipes.updated_at` /
  `batches.created_at`, calculée à la lecture, sans colonne dédiée).
- **Étape « déjà faite / réalisée »** (`batch_steps.done`,
  `batch_ingredients.excluded_when_done`, `batch_substeps.excluded_when_done`) :
  l'utilisateur signale qu'il a réalisé une étape en amont (« la pâte sucrée
  est déjà au congélateur ») ou la coche pendant qu'il cuisine — c'est la
  même case. `done` sort les ingrédients et sous-étapes de l'étape des
  courses et de la mise en place. `batch_ingredients.excluded_when_done` /
  `batch_substeps.excluded_when_done` (par défaut `true` chacune) permettent
  une exception ligne par ligne : un ingrédient ou une sous-étape de l'étape
  restent dans le parcours malgré `done` si l'utilisateur l'a explicitement
  décoché (ex. l'œuf de dorure d'une pâte déjà façonnée mais pas encore
  badigeonnée ni cuite, ou la puce « Porter à ébullition » d'une étape dont
  le mélange initial est déjà fait) — un ingrédient ou une sous-étape
  conservés gardent aussi leur étape affichée normalement. **Une étape n'est
  jamais retirée du déroulé** : une fois entièrement traitée (`done`, sans
  aucun ingrédient/sous-étape gardé), elle reste affichée, simplement barrée
  (`stepFullyDone`) — pour que la progression reste visible et qu'une case
  cochée par erreur se corrige sans faire disparaître l'étape. **Ne jamais
  implémenter ça en basculant `batch_ingredients.removed`** : ça écraserait
  les suppressions faites à la main ligne par ligne, et décocher l'étape les
  rétablirait silencieusement — c'est la même corruption que l'ancien modèle
  `overrides` (`batch_substeps` n'a pas cette colonne : rien à y écraser).
  Les filtres concernés sont centralisés dans `lib/recipe-plan.ts`
  (`batchIngredientExcluded`, `batchSubstepExcluded`, `stepFullyDone`,
  `remainingStepTimes`) : tout l'aval (courses, mise en place, temps affiché,
  tempo de cuisson) en découle.
- **Deux cases, deux sens** (10/11/2026) : `batch_steps.fait_en_amont`
  (booléen, défaut `false`, colonne posée par `psql`, nœud 216075, lue par
  `select('*')`) distingue « déjà réalisée **avant** la fournée » (la pâte est
  au congélateur : l'étape n'appartient pas à cette fournée) de `done` (faite
  **pendant** la fournée). En mode Préparer : case **« Déjà réalisée avant la
  fournée »** (à droite du titre) = `fait_en_amont` + `done` ; case de
  **progression** à gauche du titre = `done` seul, même geste que la case du
  mode Pâtisser. Conséquence sur les listes : `fait_en_amont` sort les
  ingrédients de la **liste totale** (`mergeAllBatchIngredients`, sauf ceux
  décochés `excluded_when_done = false`) ET des courses (via `done`) ; `done`
  seul ne les sort que des courses. Une étape `fait_en_amont` est toujours
  `done` : sa case de progression est verrouillée, et la décocher depuis le
  mode Pâtisser rend aussi `fait_en_amont` à `false`. « Refaire » ne copie ni
  l'un ni l'autre. Les fournées antérieures (étapes déjà cochées, sans la
  colonne) gardent leurs ingrédients dans la liste totale. Le bloc d'aide
  `fournee.deja_realise` (Admin → Blocs d'aide) est à relire pour ce nouveau
  sens.
  **Remplacement par une recette + « avant la fournée »** (10/11/2026) : une
  sous-recette est fabriquée en une fois pour toutes les occurrences de
  l'ingrédient remplacé ; quand l'une de ces occurrences se trouve dans une étape
  `fait_en_amont`, on n'en fabrique plus la part. `planifierRecalculAmont`
  (`lib/batch-expansion-recalcul.ts`, pur et testé) calcule le besoin avant et
  après (occurrences non « en amont », sauf lignes décochées `excluded_when_done =
  false`) et multiplie les lignes **des étapes insérées** par « après / avant »
  (arrondi `units.round_from`) ; coche et décoche, mode Préparer
  (`BatchStepDonePanel`, prop `planAmont`) comme décoche depuis le mode Pâtisser
  (`toggleStep`), après une **confirmation chiffrée** (« Vous voulez indiquer que cette
  étape a déjà été réalisée avant la fournée. En cochant la case, il y aura un impact sur le
  « Praliné » à fabriquer : 300 g ⇒ 100 g. » ; à la décoche, « Vous voulez indiquer que cette
  étape doit être réalisée dans cette fournée. En décochant la case… »). Pas de colonne : on part des quantités actuelles (un
  coefficient retouché à la main reste proportionnel) — un arrondi d'unité peut
  décaler d'un gramme après plusieurs coches. Cas limites : toutes les
  utilisations en amont (**plus rien à fabriquer**) ou retour depuis cet état
  (rapport indéfini) → rien n'est réécrit, un avertissement le dit ; annuler le
  remplacement reste le geste. La ligne rouge de la liste totale n'affiche que
  la quantité encore à fabriquer.
- **Deux notes par étape**, distinctes : `batch_steps.user_note` porte
  l'intention (écrite en amont, éditable depuis le mode Préparer,
  `BatchStepDonePanel`) ; `batch_steps.commentaire` porte le constat du jour
  J (saisi en mode Pâtisser, `BatchView`). Ne jamais les fusionner en un seul
  champ : l'une prépare, l'autre relate.
- **Remplacer un ingrédient par une recette** (`batch_ingredients.expanded_into_recipe_id`,
  `batch_steps.source_ingredient_id`) : « j'ai du praliné dans ma recette,
  mais je le fais moi-même ». Les étapes de la sous-recette sont **copiées**
  dans la fournée (comme le reste : la sous-recette peut évoluer ou
  disparaître ensuite sans rien changer), à la position et au jour choisis
  étape par étape dans `IngredientExpandDialog`. La ligne d'ingrédient n'est
  ni supprimée ni modifiée, seulement **marquée** : `batchIngredientExcluded`
  la sort des courses et de la mise en place (on ne l'achète plus, on la
  fabrique), et elle reste affichée barrée avec le renvoi vers la recette —
  annuler le remplacement la rétablit intacte. Deux choix structurants :
  - Les ingrédients insérés portent **`added = true`**. Même sens que pour un
    ingrédient ajouté à la main (« absent de la recette de base »), même
    couleur verte, et surtout même conséquence : `rescaleBatchIngredients` ne
    touche jamais une ligne `added`. Sans ça, un changement d'ajustement
    global de la fournée recalculerait `quantité = base × facteur` et
    **écraserait le coefficient propre à la sous-recette** — exactement la
    corruption silencieuse que le modèle matérialisé a corrigée.
  - Le jour proposé pour une étape insérée est
    `jour de l'étape consommatrice + day_offset de l'étape dans sa recette`
    (`suggestedExpansionDay`) : le `day_offset` d'une recette compte à rebours
    depuis **sa propre** dégustation, ici le moment où la préparation doit être
    prête. Une nuit de repos recule donc l'étape d'un jour, toute seule. Ce jour
    proposé est figé dans `base_day_offset`, ce qui permet de le rétablir depuis
    la fiche comme pour n'importe quelle étape déplacée.
    **La liste des jours inclut toujours le jour proposé** (`joursProposes`,
    `lib/recipe-plan.ts`, testé, partagé par `IngredientExpandDialog` et
    `StepExpandDialog`) : bornée aux jours déjà utilisés par la fournée, elle
    omettait une étape à commencer plus tôt (blancs à clarifier 4 jours avant
    les coques, J-5 dans une fournée qui s'arrête à J-1), et le sélecteur
    retombait sur le jour de la dégustation (02/12/2026).
  L'intercalation utilise `computeInsertOrderIndexes` : `batch_steps.order_index`
  étant `numeric`, on calcule des valeurs intermédiaires plutôt que de
  renuméroter la fournée (ce qui invaliderait les positions retenues
  ailleurs). Un ingrédient déjà remplacé ne propose plus le picto : il faut
  d'abord annuler.
- **Le picto de remplacement est aussi sur la « Liste totale des
  ingrédients »** (JEP-254), pas seulement dans le bloc « Ingrédients de
  l'étape » (groupé par étape) : sans lui, remplacer un ingrédient depuis la
  vue d'ensemble obligeait à aller chercher la même ligne dans son étape. Même fenêtre (`IngredientExpandDialog`), même
  droit (`droits.remplacementIngredient`, avec `LockedAction` en repli),
  masqué sur une fournée fermée (`readOnly`) comme le reste des actions de
  cette vue.
  **Sur le TOTAL, pas sur chaque ligne** (11/11/2026) : un ingrédient à plusieurs
  lignes (commentaires ou unités différents) porte son picto sur sa ligne de
  total (`IngredientTotalGroup.totalAction`), puisque le remplacement vaut pour
  toute la recette ; ses lignes de détail n'en ont plus. Un ingrédient seul garde
  le picto de sa ligne. Le clic réunit les occurrences de TOUTES les unités du
  groupe ; `IngredientExpandDialog` (props `conversions` / `units`) convertit les
  quantités dans l'unité de l'occurrence-repère (`convertQty`) pour proposer la
  somme — **une seule conversion inconnue et aucune quantité n'est proposée**, à
  saisir à la main. L'annulation passe par `expandedGroupAnyUnit` (toutes unités)
  pour rétablir ensemble les lignes d'unités différentes.
  **Les ingrédients remplacés y sont rappelés en bas de liste** (10/11/2026),
  barrés en rouge avec « fabriqué à partir de … » et un picto `undo` qui
  annule le remplacement — un groupe `expandedGroup` par entrée, quantités
  additionnées. Annulation partagée avec le bloc de l'étape
  (`annulationRemplacement`, `lib/batch-annulation-remplacement.ts`).
  Le bloc d'aide `fournee.remplacement` est aussi posé à côté du titre.
  **La recherche de la recette de remplacement s'ouvre pré-remplie du nom de
  l'ingrédient** (10/11/2026, `IngredientExpandDialog`, nom tel que saisi dans la
  recette de l'occurrence-repère) : modifiable, sans accents ni casse.
- **Le remplacement couvre TOUTES les occurrences du même ingrédient**
  (JEP-254) : le praliné d'une ganache ET d'un croustillant, remplacé en un
  seul geste — la liste totale fusionne déjà les lignes identiques (nom +
  unité) entre étapes, et un remplacement qui n'en couvrirait qu'une
  laisserait les autres en doublon dans les courses. Les étapes de la
  sous-recette ne s'insèrent qu'**une fois**, mais `expanded_into_recipe_id`
  marque **chaque** occurrence, qui sort donc des courses et de la mise en
  place tout en restant visible dans SA propre étape (avec sa quantité),
  barrée et créditée « Fabriqué à partir de X » comme n'importe quelle ligne
  remplacée. `expandableGroup(batch, name, unit)` (`lib/recipe-plan.ts`)
  retrouve toutes les occurrences éligibles par nom + unité, depuis la
  « Liste totale » comme depuis le bloc de l'étape — un clic sur
  N'IMPORTE LAQUELLE ouvre la fenêtre pour le groupe entier. La quantité par
  défaut proposée à `IngredientExpandDialog` est la **somme** des
  occurrences ; les étapes insérées portent le `source_ingredient_id` de
  l'occurrence dont l'étape est la plus tôt dans la fournée (jour, puis
  position), qui sert aussi de repère par défaut pour la position
  d'insertion. **Annuler** (`cancelExpansion`) reconstitue le même groupe via
  `expandedGroup(batch, row)` (même recette de remplacement + même nom +
  unité) et rétablit tout d'un coup, jamais une occurrence isolée — sinon les
  autres resteraient marquées « fabriquées » alors que les étapes qui les
  produisent auraient disparu. **Limite connue, acceptée** : le groupe se
  reconstitue par nom + unité + recette, sans colonne dédiée — un AUTRE
  ingrédient de même nom + unité remplacé par la même recette (coïncidence
  très rare) serait à tort inclus dans l'annulation groupée.
- **« Refaire cette fournée »** (`CuisineContent.refaireBatch`) duplique
  toutes les lignes `batch_*` d'une fournée vers une nouvelle, avec une
  nouvelle `planned_date` (`batches.source_plan_id` trace la filiation) —
  état d'avancement (`done`, `mep_done`, quantités réelles, commentaires)
  remis à zéro, tout le reste (ajustements, ingrédients ajoutés/retirés,
  étapes déplacées, remplacements par une sous-recette, notes) repris tel
  quel. Ça ne requête jamais la recette de base — la fournée copiée est déjà
  autonome, et ça fonctionne même si cette recette a disparu depuis. **Fenêtre dédiée** (05/11/2026, plus de `dialog.prompt`) : message « reprise à l'identique », vrai champ date (calendrier, **préremplie avec la date du jour du navigateur** — `aujourdhuiLocal`, jamais `toISOString`, qui donne la date UTC —, `min` = aujourd'hui, bouton grisé sans date) et zone « Commentaire » comme dans « Lancer une fournée », préremplie avec les notes de la fournée d'origine et modifiable (écrite dans `batches.notes` de la nouvelle fournée).
  **Portes d'entrée et marque « Fournée validée »** (05/11/2026, libellé du 06/11/2026 ; ex- « à refaire en l'état ») : la fenêtre et la duplication vivent dans `useRefaireFournee` (`components/batch/RefaireFournee.tsx`), partagé par En cuisine (`CuisineContent`) et la fiche recette (`MesFourneesTerminees` : bouton « Refaire » sur chaque fournée terminée, bloc déplié d'office si l'une est marquée). **`batches.refaisable`** (booléen, défaut `false`, colonne posée par `psql`, nœud 216075) : case « Fournée validée : tout s'est bien passé » dans le résumé d'une fournée close (`SummaryPanel`, modifiable comme le commentaire global) et case de l'écran de fin de fournée (cf. « Fin de fournée »). Pastille verte « Fournée validée » dans la fiche recette et dans « Fournées terminées » (En cuisine). **Lue à part** (`idsRefaisables`, `lib/profile.ts`) : colonne absente (migration pas jouée) → rien n'est marqué, la case est masquée, rien ne casse. « Refaire » ne recopie pas la marque. **L'écran de fin de fournée dit si d'autres fournées de la recette sont déjà validées** (`autresFourneesValidees`, `phraseDejaValidee`, 06/11/2026 : « La fournée du 03/11 est déjà validée… ») pour que le membre sache s'il veut valider celle-ci aussi ; lecture best-effort, colonne absente ou échec = question d'origine, sans la phrase. **Valider ouvre le tri des retours** (06/11/2026, `components/batch/ValidationFournee.tsx`) : déplié dans l'écran de fin de fournée, ou, à la case du résumé (`SummaryPanel`), une fenêtre liste les retours de CETTE fournée puis ceux hérités des précédentes, chacun avec son épingle (`ChoixRemarque`, sans confirmation à chaque clic — `PorteeEdition silencieux`). Ce qui reste épinglé est rappelé dans les « Refaire » suivants ; rien de nouveau n'est stocké (`remarques_gardees`). La fournée créée s'ouvre en **mode Préparer** (`?mode=preparer`), quelle que soit la porte d'entrée.
- **RLS à deux couches**, motif repris de `shopping_lists` : une policy
  `<table>_proprietaire` (`FOR ALL`, rôle `public`, basée sur `owns_plan()`)
  + trois policies `impersonation_ro_*` (`RESTRICTIVE`, rôle `authenticated`)
  qui bloquent toute écriture en session « en tant que » lecture seule, quel
  que soit le propriétaire. `owns_execution()` ne sert plus qu'aux policies
  des tables `*_legacy`.

## « La dernière fois » : leçons des fournées précédentes (JEP-381)

Remet sous les yeux, au moment où ça sert, ce que le membre a constaté lors de
ses fournées précédentes d'une recette. Plan gratuit, sans IA. Logique pure :
`lib/batch-lecons.ts` (testée) ; lecture : `lib/batch-lecons-data.ts`
(`getRemarques`) ; écriture : `lib/batch-lecons-client.ts` ; affichage :
`components/batch/DerniereFois.tsx`.

- **Une remarque** = un constat identifiable (`nature` + id de la ligne qui la
  porte) : commentaire d'étape, de sous-étape, d'ingrédient (et écart « 180 g
  utilisés au lieu de 200 g »), commentaire global. **Rien n'est copié
  dans la fournée suivante : tout est LU.**
- **Fournée de référence** (sous la session, RLS) : la fournée source
  (`source_plan_id`, « Refaire ») si elle est lisible, sinon la plus récente
  fournée `terminee` du membre sur la même recette, hors la fournée courante.
- **Fournée repartant de la recette : toutes les fournées terminées** (arbitrage du 05/11/2026). Hors « Refaire », `getRemarques` lit les `FOURNEES_LUES_MAX` (10) fournées `terminee` les plus récentes de la recette (abandonnées exclues) : la plus récente est la référence, les autres `anciennes` ; leurs remarques s'affichent toutes, **épinglées par défaut** (`toutesEpinglees`, `LeconsProvider`), sauf celles qu'on a désépinglées. Vaut pour la fournée, la fiche recette, `/creer` et le mode projet. **Le bouton d'ajustement d'une « Quantité obtenue » n'est proposé qu'à l'AUTEUR de la recette** (arbitrage du 06/11/2026 : il corrige sa recette d'après ses retours), et **seulement sur l'écart le plus récent de l'étape** (`estEcartLePlusRecent`, `PropositionEcart`) : les écarts plus anciens restent affichés, sans bouton, sinon une étape proposerait des coefficients contradictoires. **Recette d'un autre : retours = pense-bêtes**, écart affiché sans bouton, quantités à corriger à la main dans la fournée ; si l'auteur a modifié la recette depuis la fournée de référence (`recipes.updated_at` > `batches.created_at`, `recetteModifieeDepuis`, `getRemarques`), un avertissement le dit en tête du bloc « Retours de mes fournées », en distinguant les deux gestes (07/11/2026) : lancer depuis la recette suit la nouvelle version, refaire la fournée garde l'ancienne et ses remarques restent valables. **Jamais dans une fournée refaite** (`refaite` de `lireFournees`) : elle reprend la version de sa fournée d'origine, pas la recette actuelle. Plan Pro, à venir (lot 2) : enregistrer une fournée comme recette privée non publiable, dont le membre devient l'auteur. **Une fournée refaite (« Refaire ») lit la chaîne** (06/11/2026) : la fournée d'origine est la référence, et ses ancêtres via `source_plan_id` (jusqu'à `FOURNEES_LUES_MAX`, arrêt à la première fournée supprimée ou illisible) sont ses `anciennes`, toutes épinglées par défaut (`toutesEpinglees`) — avant, la chaîne s'arrêtait à la fournée source : refaite puis terminée sans commentaire, elle ne rappelait plus rien au 2ᵉ « Refaire ». C'est à la validation de la fournée qu'on désépingle ce qui ne sert plus.
- **Règle d'affichage unique** (`remarquesAffichees`, arbitrage du 31/10/2026) :
  les remarques de la fournée de référence **en entier par défaut**, SAUF celles
  que le membre a **écartées**, PLUS celles qu'il a **gardées** dans des
  fournées plus anciennes. Même règle pour l'auteur et les autres ; seul le
  libellé de l'infobulle change (pour l'auteur : « décochez quand c'est corrigé
  dans votre recette »).
- **Un seul picto, l'épingle** (`ChoixRemarque`, arbitrage du 01/11/2026), posé
  **devant** « Mon commentaire : » (et devant les autres libellés du résumé).
  Elle dit « cette remarque réapparaîtra-t-elle ? » : **épinglée d'office** pour
  les remarques de la fournée de référence et de la plus récente fournée
  terminée (`plusRecenteId`), **non épinglée** pour les plus anciennes. Un clic
  bascule l'état effectif (`epinglee` / `basculer`, `LeconsProvider`) ; la
  ligne de `remarques_gardees` n'est écrite que si le choix s'écarte du défaut
  (`gardee` = épinglée contre le défaut, `ecartee` = décochée contre le défaut),
  supprimée sinon — la table et la règle d'affichage ne changent pas.
  **Désépingler demande confirmation** (« ne s'affichera plus lors de vos prochaines
  fournées ») et la remarque **reste affichée, picto éteint, jusqu'au prochain
  rechargement** (`decisionsOuverture` : la liste est celle de l'ouverture de la page,
  plus les remarques épinglées depuis) ; la réépingler est possible d'ici là.
  **Dans un écran d'édition** (`/creer`, fenêtre « Modifier cette préparation » du mode
  projet), la confirmation porte une case « Ne plus afficher ce message pour les
  modifications en cours » (`dialog.confirm`, option `caseACocher`, retenue seulement si
  la confirmation est acceptée) : `PorteeEdition` (`DerniereFois.tsx`, état React, rien
  de stocké) coupe alors la question tant que l'écran reste monté. Rouvrir l'écran la
  rétablit — `key` = la préparation ouverte (`ProjectV2`) ou la recette éditée
  (`CreerForm`). Ailleurs (fiche, fournée, page projet), la question reste systématique.
- **Table `remarques_gardees`** (une ligne par choix, `unique (user_id, nature,
  ligne_id)`, statut `gardee` / `ecartee`), et non une colonne sur les tables
  `batch_*` : une fournée se supprime d'un geste, en cascade, et ce que le
  membre a demandé de garder ne doit pas partir avec elle. `batch_id` en `on
  delete set null` ; la ligne porte une **copie** du texte (`texte`, `libelle`,
  `ecart`, titre d'étape), qui ne sert que si la fournée d'origine a disparu —
  sinon le texte vivant est relu (`rafraichir`), un commentaire corrigé s'y
  reflète, et un commentaire effacé fait disparaître la remarque. Écriture par
  le navigateur sous RLS (propriétaire seul, + `impersonation_ro_*` et
  `blocked_user_*`), optimiste dans `LeconsProvider` (aucune resynchronisation
  serveur). **Table absente** (migration pas jouée) : remarques affichées comme
  avant, pictos masqués (`choixDisponibles`). Absente des types générés : accès
  non typé. **RGPD** : dans `TABLES_A_VIDER` et dans l'export (rubrique
  `remarques_de_fournees`).
- **Appariement aux étapes courantes** (`leconsPrecedentes`) — les id d'étape
  changent à chaque enregistrement de `/creer` : par fournée d'origine, même
  `source_step_id`, sinon même titre normalisé (`normSearch`, dans l'ordre du
  déroulé), sinon bloc « Autres remarques ». Une remarque n'est jamais perdue en
  silence. Ingrédients : `ingredientKey` + unité. Remarques de plusieurs
  fournées sous une même étape : la plus récente d'abord, la date rappelée pour
  les anciennes.
- **Où** (`LeconsProvider` + contexte) : **plus dans le panneau « Lancer une
  fournée »** (retirés par JEP-436 : ils n'entrent dans aucun calcul et sont
  déjà sur la fiche, juste au-dessus) ; en tête de la fournée, dans les deux modes, **le même bloc « Retours de mes
  fournées »** (`RetoursAuteur`, `ancrePrefixe`, avec un lien « Aller à l'étape » vers
  l'ancre `#etape-<id>` de la page au lieu de « Modifier cette étape » : les étapes
  d'une fournée ne sont pas celles de la recette) ; **sous la date de chaque étape** (intitulé « Retours de mes fournées »), en
  Préparer (`BatchStepDonePanel`, prop `derniereFois`) et en Pâtisser (sous
  l'en-tête de la carte, visible étape repliée) ; **pour tout membre connecté**, bloc
  « Retours de mes fournées » sur la fiche recette (`RetoursAuteur`, étape par
  étape ; les retours sont lus par membre, chacun voit les siens ; le lien « Modifier cette étape » vers `/creer` reste réservé à l'auteur) ; **dans l'éditeur
  `/creer`** d'une recette déjà enregistrée, pour son auteur : le même bloc en tête
  (`ancrePrefixe="sec-etape-"` : lien « Aller à l'étape »), et les remarques **sous la
  ligne qu'elles concernent** — sous le titre de l'étape (`RetoursEtape`), sous chaque sous-étape (`RetoursSousEtape`, appariée
  par son texte normalisé dans l'étape retrouvée, `remarquesDeSousEtape`) et sous
  chaque ingrédient (`RetoursIngredient`) avec le coefficient de la fournée et la
  quantité à coefficient 1 (« ×1,5 : 180 g utilisés (120 g à coefficient 1) »,
  `libelleCoefficient`, `FourneeReference.facteur` = `batches.factor`). Lecture
  seule, épingles comprises ; `StepState.srcId` (id d'étape en base à l'ouverture)
  sert de `source_step_id`, les étapes ajoutées dans l'éditeur ne s'apparient que
  par titre. Une sous-étape ou un ingrédient retouché **pendant l'édition** garde son retour sous lui (JEP-435) : `CreerForm` retient ce que chaque étape enregistrée contenait à l'ouverture (`origineRetours`) et cherche le retour avec le texte / nom + unité d'ORIGINE de la ligne (`lignesOrigine`, `apparier`) — comme la fenêtre « Modifier cette préparation » du mode projet. Une ligne ajoutée n'a pas de retour. Une ligne déjà retouchée à l'ouverture (recette modifiée depuis la fournée) ne s'apparie pas : sa remarque reste dans le bloc. L'épingle est aussi dans le **résumé** d'une fournée close (`SummaryPanel`,
  `ChoixRemarque`) : on y trie à chaud ce que la fournée suivante affichera, et
  on y rétablit une remarque écartée. `no-print` partout.
- **En fournée, les retours se posent sous la ligne qu'ils concernent** (Préparer et Pâtisser, tout membre, auteur ou non) : `RetoursSousEtape` sous chaque sous-étape, `RetoursIngredient` sous chaque ingrédient (`BatchStepDonePanel`, `BatchIngredientsEditor`, `StepCookCard`), comme dans `/creer` ; le bloc sous la date de l'étape (`DerniereFoisEtape`) ne garde que le commentaire de l'étape. Une remarque qui ne s'apparie à aucune ligne affichée reste dans le bloc de tête (`RetoursAuteur`).
- **Fiche recette : les retours sous la ligne qu'ils concernent** (04/11/2026) : `RecipeStep` reçoit `retoursEtape` (`RetoursEtape`), `retoursSousEtape` et `retoursIngredient`, comme en fournée, dans `/creer` et en mode projet — pour tout membre connecté (retours lus par membre). Le `LeconsProvider` enveloppe donc tout le contenu de la fiche (et plus seulement le panneau de fournée), sans quoi les étapes, rendues plus bas, ne le voyaient pas. Pas de bouton d'ajustement sur la fiche (il modifie le formulaire de `/creer`). Le bloc de tête « Retours de mes fournées » liste toujours tout (comme côté projet) : une remarque apparaît donc aussi sous sa ligne.
- **Sommaire de la fiche recette : entrée « Haut de la recette »** (`sec-haut`, posée sur le `<main>` de `app/recette/[id]/page.tsx`), comme « Haut de la fournée » dans `BatchView` ; même entrée dans l'éditeur `/creer` (`CREER_SECTIONS`, ancre posée sur le `<main>` de `app/creer/page.tsx`).
- **Mode projet : les retours des fournées d'essai** (`/projets/[id]`, `ProjectV2`). Un essai étant une fournée du projet (`batches.recipe_id` = le projet), `getRemarques` s'applique tel quel : la page le lit (best-effort) et `ProjectV2` monte un `LeconsProvider` (`auteur`). Bloc « Retours de mes fournées » en tête du bloc « Étapes » (`RetoursAuteur`, lien « Aller à l'étape » vers `#etape-<id>`), puis retours sous l'étape, la sous-étape et l'ingrédient qu'ils concernent — `RecipeStep` gagne trois emplacements facultatifs (`retoursEtape`, `retoursIngredient`, `retoursSousEtape`), vides sur la fiche recette. Appariement par `source_step_id` puis par titre : une préparation re-résolue recrée ses étapes, la remarque retombe alors dans le bloc de tête. Un essai se lance à ×1 : aucun libellé de coefficient.
- **Fenêtre « Modifier cette préparation » : les retours sous la ligne qu'ils concernent** (`ComponentResolver` → `StepEditorCardAvecRetours`, `StepEditorCard` props `retoursEtape` / `retoursIngredient` / `retoursSousEtape`), pour corriger en les ayant sous les yeux : commentaire et quantité obtenue sous le titre de l'étape, retours de sous-étape (texte normalisé) et d'ingrédient (`RetoursIngredientNom` : `ingredientKey` + unité — les lignes du brouillon n'ont pas d'id). L'étape est retrouvée par `ComponentStepDraft.etape_id` (posé par `readComponentDraft`, **jamais écrit**), sinon par son titre (`useEtapeRetours`). **Rattachés au texte d'ORIGINE, pas au texte courant** (`apparier`, `lib/batch-lecons.ts`, testé) : la carte garde ce que l'étape contenait à son ouverture et rattache chaque ligne courante à son original (lignes identiques d'abord, puis le reste dans l'ordre) — sinon le retour disparaissait à la première lettre tapée, au moment même où on corrige la ligne ; `key` de la carte = id d'étape enregistrée. Une ligne ajoutée dans la fenêtre n'a pas de retour. Lecture seule, épingle comprise ; **pas de bouton d'ajustement ici** (une quantité retouchée dans la fenêtre sort la ligne du recalcul : l'écart passe par « Préparer l'ajustement de la préparation »). Rien hors de la page projet (pas de `LeconsProvider`).
- **Bloc « Essais » : le bloc complet des retours de l'essai remplace le champ de note** (`ProjectTrials`, prop `retoursEssais`, `RetoursEssai` dans `DerniereFois.tsx`, lecture `getRemarquesEssais`, `lib/batch-lecons-data.ts`). Le bloc de chaque essai est **replié par défaut**. **Comparer** : sous le tableau des quantités, un second tableau « Retours » met côte à côte le commentaire global et, par étape (appariée par titre), le commentaire d’étape suivi de la quantité en trop / manquante ; jamais les commentaires de sous-étapes ni d’ingrédients (`retoursComparés`, `ProjectTrials`). Chaque essai montre, en lecture seule, ce que sa fournée a constaté — commentaire global, étapes, sous-étapes, ingrédients — sans épingle ni date (tout vient du même essai) ; la note n'y est plus éditable : on ouvre la fournée par le titre de l'essai (pas de lien en double sous le bloc) — une fournée close est verrouillée, seule « Reprendre cette fournée » la rouvre. La case « Comparer » se pose à côté du titre. Sans la prop (appelant antérieur), le champ de note d'origine reste. Fournis par la page projet et par la fiche d'un projet validé (propriétaire).
- **Nombre de retours dans l'en-tête de chaque volet « Étapes »** du mode projet (`NombreRetours`, `DerniereFois.tsx`) : « Étapes · 1 · relues · 2 retours de fournée », en bordeaux, somme des remarques appariées aux étapes de la préparation (`lecons.parEtape`) ; absent à zéro, et les remarques non appariées à une étape (bloc de tête) n'y sont pas comptées. **Seules les remarques épinglées comptent** (une remarque désépinglée reste affichée, picto éteint, jusqu'au rechargement). **Un retour de sous-étape ou d'ingrédient dont la ligne a été retouchée ou supprimée depuis la fournée n'est plus compté** (prop `lignes`) : il ne se pose sous aucune ligne ; le bloc « Retours de mes fournées » de tête, lui, le liste toujours (côté projet). **Mais une ligne SUPPRIMÉE n'est plus rappelée nulle part** (`leconsPrecedentes`, 03/11/2026 ; fournée, fiche recette et page projet) : quand l'étape courante fournit le texte de ses sous-étapes (`EtapeCourante.sousEtapes`, fournée) le retour d'une sous-étape absente est écarté, et un retour d'ingrédient dont le nom ne figure plus dans l'étape l'est aussi (une unité changée le garde) (dès que les ingrédients courants sont fournis). Le compte du volet « Étapes » n'a donc plus que le reste à écarter côté projet.
- **Coefficient de la fournée à côté de la date** : « fournée du 31/10 (coef ×1,5) » (`coefFournee`, `lib/batch-lecons.ts` ; `Remarque.facteur` est posé sur toutes les natures par `remarquesDeFournee`). Absent d'une remarque gardée relue depuis `remarques_gardees` seule (la table ne porte pas le coefficient) : la date s'affiche alors sans parenthèses.
- **Ajuster depuis Préparer, sur une fournée en cours seulement** (04/11/2026) : la date et le coefficient sont rappelés sur **toute** remarque (`RemarqueLigne`), fournée de référence comprise, et la remarque d'étape qui porte un écart de « Quantité obtenue » offre « Ajuster les ingrédients de cette étape (×N) » (`DerniereFoisEtape`, prop `ajustement` ; `ajustementDeEtape`, `PreparerView`). Il multiplie, après confirmation, les quantités des lignes de la **fournée** (`batch_ingredients.quantity`, `arrondiQuantite`) — jamais la recette d'origine, donc valable pour une recette dont on n'est pas l'auteur. Lignes retirées, remplacées par une recette ou ajoutées à la main écartées ; un coefficient déjà retouché à la main sur les autres est remplacé (la confirmation le dit). Absent sur une fournée close (`readOnly`) et en mode Pâtisser. **Placement** : en Préparer, le retour qui porte une « Quantité obtenue » n'est pas sous la date mais **tout en haut du bloc « Ingrédients de l'étape »**, au-dessus des quantités (`RetoursEcartEtape`, prop `retoursEcart` de `BatchStepDonePanel`) ; sous la date ne restent que les commentaires sans écart (`DerniereFoisEtape`, `sansEcart`). Quand l'éditeur d'ingrédients est monté, le bloc se pose **sous le picto d'aide**, juste au-dessus du tableau (05/11/2026) ; fournée close, il reste en tête du bloc. Mode Pâtisser inchangé.
- **Habillage des retours (01/11/2026)** : texte en bordeaux (`text-primary`), italique conservé, graisse normale, libellés « Retours de mes fournées : » en gras (« Mon commentaire » en normal ; le commentaire global n'a pas de préfixe à côté de l'épingle, il est sous le titre en gras « Commentaire global » du bloc de tête et de chaque essai), liseré gauche bordeaux atténué (`border-primary/50`) ; liseré gauche bordeaux atténué. Un seul fichier : `DerniereFois.tsx`.
- **Quantité obtenue d'une étape** (`batch_steps.ecart_produit_g`, grammes signés : > 0 en trop, < 0 manquante) : champ « Quantité obtenue » sous « Mon commentaire » en mode Pâtisser (`EcartProduitChamp`, `BatchView` ; un nombre + « en trop / manquants », écrit à la sortie du champ, verrouillé sur une fournée close comme le commentaire). C'est un nombre et non une phrase pour que l'ajustement puisse s'en servir. La remarque d'étape le porte (`ecartProduit`, `ecart` = « 50 g en trop », masse réalisée `masseFournee` = quantités réelles, sinon prévues, hors lignes retirées), affiché partout où passent les retours et dans le résumé. **Coefficient** (`coefficientEcart`, `lib/batch-lecons.ts`, pur et testé) : masse visée = (masse de la fournée − écart) / coefficient de la fournée, comparée à la masse ACTUELLE des ingrédients de l'étape — juste même si les quantités ont été retouchées depuis (le bouton annonce alors « tiennent déjà compte de cet écart »). **Masse en fournée = par le référentiel** (05/11/2026) : l'écart porte sur le TOTAL de l'étape ; compter les seules lignes en g laissait un lait en ml hors de la masse (180 g au lieu de 555 g) et donnait ×2,11 au lieu de ×1,36, appliqué ensuite à toutes les lignes. La remarque transmet donc ses lignes (`Remarque.lignesMasse`, `ref_id` compris) et l'écran les convertit avec `estimateWeightGrams` (conversions propres à l'ingrédient, masse volumique, jamais « 1 ml = 1 g ») par `AjustementEcart.estimerMasse` — des DEUX côtés, de la même façon. **Une ligne sans conversion ni masse volumique** (`nonConvertis`) retire le bouton : le coefficient est seulement indiqué, avec les noms à renseigner dans le référentiel. **/creer et mode projet : même estimateur** (06/11/2026) — les pages passent `getIngredientDensities()` (`ingredientDensities`) à `CreerForm` et `ProjectV2`, qui fournissent `lignesMasse` (`ref_id` résolu par `resolveIngredientRefId` dans `/creer`, celui de la ligne en mode projet) et `estimerMasse`. Sans cela, la masse de la fournée ne comptait que les lignes en g (180 g) face à une recette dont le lait en ml était lui aussi ignoré (120 g) : ×0,44 au lieu d'environ ×0,82. Le repli sur les seules lignes en g (`masseGrammes`) ne subsiste que si un écran ne fournit pas d'estimateur. **Recette** (`/creer`, `RetoursEtape` prop `ajustement`) : « Ajuster les ingrédients de cette étape (×0,84) » multiplie, après confirmation, les quantités chiffrées de l'étape dans le formulaire (`arrondiQuantite` : au gramme dès 20 g) — rien n'est écrit avant « Enregistrer ». ****Fournée déjà à un coefficient** (05/11/2026) : `coefficientEcart` reçoit `facteurCourant` (`AjustementEcart.facteurCourant`, `batch.factor` en Préparer) et multiplie la cible par lui — sans quoi, dans une fournée refaite à ×1,5, la cible ramenée à ×1 était comparée à une masse à ×1,5 (697,5 g, 100 g en trop → ×0,57 au lieu de ×0,857). Défaut 1 : `/creer` et mode projet inchangés. **Position de la page conservée** après « Ajuster les ingrédients de cette étape » (`scrollAvantAjuster`, restaurée à la fin de la resynchronisation). **Mode projet** (03/11/2026, simplifié) : « Modifier les quantités avec ce coefficient (×0,89) » demande confirmation puis **multiplie TOUTES les quantités chiffrées de la préparation** par ce coefficient, lignes retouchées à la main comprises (`scaleAllLines`, `lib/projects-write.ts`) : le coefficient a été calculé sur les quantités ACTUELLES, il s'applique donc à elles. Une ligne sans quantité d'origine en reçoit une (actuelle ÷ facteur d'avant) et suit désormais les ajustements globaux ; le facteur de la préparation devient facteur × coefficient. Plus de préremplissage du volet « Ajustement des quantités » (la prop `suggestion` de `QuantitiesStep` n'est plus alimentée). Seulement si l'étape porte tous les ingrédients de la préparation (un seul coefficient par préparation), sinon le coefficient est seulement indiqué. Colonne posée par `psql` (nœud 216075), lue par `select('*')` : avant la migration, le champ n'est pas proposé. Une remarque gardée d'une fournée plus ancienne n'affiche que le libellé (pas de bouton). « Refaire » ne recopie pas l'écart. La justification « Fournée d’essai : … » écrite dans `scale_reason` n’est plus affichée dès que plus aucun retour épinglé avec un écart ne subsiste pour les étapes de la préparation (`raisonVisible`, `QuantitiesStep`, prop `etapeIds`) ; la colonne n’est pas réécrite.
- **Conseils & astuces d’une étape dépliés par défaut en mode Préparer** (`BatchView`), comme sur la fiche recette (`RecipeStep`).
- **Le « Commentaire global » du résumé est modifiable sur une fournée close** : le résumé n'existe que sur une fournée close (donc verrouillée), et le champ était `disabled` par `readOnly` — le bilan ne pouvait être écrit nulle part. `SummaryPanel` porte désormais son propre enregistrement différé (800 ms) et ne se bloque que sous impersonation lecture seule, (le champ porte lui-même son enregistrement).
- **Résumé de la fournée** (`SummaryPanel`) : affiché en Pâtisser ET en
  Préparer (au-dessus de la photo) sur une fournée close. Plus de durée,
  d'étapes réalisées ni de jalons ; commentaires d'étape sur deux lignes
  (titre, « Mon commentaire : … ») ; ceux des sous-étapes dans un volet déplié par défaut.
  Sur une fournée close, les blocs « Ma note » vides sont omis.
- **Bilan de la fournée à la clôture** (arbitrage du 04/11/2026, remplace « À retenir pour la prochaine fois ») : champ facultatif de l'**écran de fin de fournée** (cf. « Fin de fournée » ci-dessous), **écrit dans `batches.commentaire_global`** — le même champ que le « Commentaire global » du résumé, qui reste modifiable ensuite. Prérempli si un commentaire existe déjà (fournée reprise). Événement GA `saisir_bilan`. L'ancienne colonne `batches.lecon` reste en base, **ni lue ni écrite** (plus de nature de remarque `lecon`, plus de ligne « À retenir » dans le résumé, le tableau « Comparer » des essais ni l'export des retours) ; les épingles `lecon` déjà posées dans `remarques_gardees` sont orphelines, sans effet. « Refaire » ne recopie pas le bilan.

## Fin de fournée (18/11/2026)

Cocher la dernière case ne ferme plus rien : la fournée n'est close qu'au bouton
final de l'**écran de fin de fournée** (`components/batch/EcranFinFournee.tsx`).
Avant, la dernière case ouvrait aussitôt « Terminer la fournée ? » puis le bilan,
la validation et l'avis — sans laisser le temps de noter la dernière étape.

- **Barre « Fournée prête à être clôturée »** (masquée sous 1024 px en mode Pâtisser, où le bouton de la dernière étape la remplace — cf. « Mode Pâtisser « une étape à la fois » ») (`BatchView`, `pretACloturer` : fournée
  en cours, non verrouillée, toutes les étapes cochées) : posée en bas, au-dessus de la
  barre de navigation mobile (`--mobile-nav-h`, `z-[46]`), dans les deux modes. Elle
  n'ouvre rien d'elle-même ; son bouton « Clôturer » ouvre l'écran. Décocher une étape
  la fait disparaître. Géométrie non vérifiée visuellement (superposition possible avec
  la pastille « Actions » sous 701 px : à ajuster à l'aperçu).
- **Mêmes portes d'entrée** : le rail « Marquer comme terminé » (plus de confirmation
  séparée, une étape non cochée est signalée dans l'écran) et la vue « Par jour »
  (`PlanningDayView` : barre équivalente, qui mène à `/fournee/<id>?mode=patisser&cloture=1` ;
  le paramètre est retiré de l'adresse à l'ouverture). `cloturer` (`BatchView`) est le seul
  écrivain : statut `terminee` + `date_fin`, puis bilan, `refaisable` ou `trial_verdict`.
  Fermer l'écran (« Pas maintenant », croix, Échap) n'écrit rien.
- **« Ce que vous avez noté »** (`RecapNotes`, dans l'écran, entre le bilan et la validation) :
  par étape, son **commentaire** et sa **quantité obtenue** (`EcartProduitChamp`, extrait de
  `BatchView`), les **commentaires de sous-étapes avec le texte de la sous-étape rappelé**, et les
  écarts / commentaires d'ingrédients (lecture seule). Commentaires d'étape et de sous-étape
  **modifiables**, écrits à la sortie du champ par les mêmes colonnes que le mode Pâtisser
  (`ecrireEtapeFin`, `ecrireSousEtapeFin`). Chaque remarque porte son **épingle** (`ChoixRemarque`,
  `PorteeEdition silencieux`) : désépingler = ne plus la rappeler aux prochaines fournées. Les étapes
  notées à l'ouverture sont dépliées (ensemble figé : effacer une note ne fait pas disparaître sa
  carte), les autres sont dans un volet « Ajouter une note sur une autre étape » ; de même, les
  sous-étapes non notées sont dans « Noter une sous-étape ».
- **Fournée d'une recette** : bilan, case « Fournée validée » (rappelle les autres
  fournées déjà validées, `phraseAutresValidees`) qui déplie le tri des retours
  (`TriRetours`, extrait de `ValidationFournee`, même épingles `ChoixRemarque`), puis
  « Terminer la fournée » ou « Terminer et donner mon avis ». **L'avis reste déposé
  après la clôture** (la route `/api/fournee/[id]/avis` exige une fournée `terminee`) :
  le second bouton amène sur la carte `#sec-avis`. **Essai de projet** : bilan, verdict,
  « Terminer et retourner au projet » / « rester ici ».
- Les anciennes fenêtres (`useDemanderBilan`, `useDemanderRefaisable`, `useClotureEssai`)
  ont disparu ; `ValidationFournee` ne sert plus que la case « Fournée validée » du
  résumé d'une fournée close.

## Mode Pâtisser « une étape à la fois » (téléphone, tablette et bureau, 24/11/2026)

Sous **1024 px**, le mode Pâtisser n'affiche plus le déroulé mais **une étape à
la fois** (`components/batch/PatisserFocus.tsx`, logique pure et testée :
`lib/patisser-focus.ts`). Le déroulé (`PatisserBody` / `StepCookCard`) reste
celui de l'**impression** seule (`hidden print:flex`) ; la vue une étape sert
téléphone, tablette et ordinateur (`print:hidden`). Maquettes : artefact « Pâtisser sur
mobile » (piste A retenue).

- **Mêmes règles de coche, un seul code** : `gestesEtape`
  (`components/batch/gestes-etape.ts`) porte auto-coche, réouverture d'une étape
  en décochant une ligne, verrouillage — partagé avec `StepCookCard`. Ne pas
  recoder ces règles dans l'une des deux vues.
- **Jauge** : un segment par étape, groupés par jour ; **vert = terminée**
  (`etapeTerminee` : même sens que la case du titre), **marron = il reste
  quelque chose à faire** ; l'étape affichée est entourée, un segment y mène.
- **Boutons du bas = navigation seule** (« ← Précédente » / « Suivante → »),
  barre fixe posée sur la barre basse du site **à sa hauteur MESURÉE** (`navH`,
  `.mobile-nav-bar` + `ResizeObserver`) : `--mobile-nav-h` (72 px) n'est qu'une
  estimation, que les polices agrandies ou l'encoche dépassent — la barre passait
  alors en partie dessous (retour du 24/11/2026). Une étape se termine par la case de son
  titre ou par l'auto-coche. **Dernière étape** : « Clôturer la fournée » ouvre
  l'écran de fin (vert si tout est terminé) ; fournée close : « Voir le
  résumé ». La barre « Fournée prête à être clôturée » est donc masquée sous
  1024 px en mode Pâtisser (`max-lg:hidden`).
- **Changer d'étape remonte en haut de la page** (JEP-425, à toute largeur, `window.scrollTo`), jamais à l'ouverture (le lien `#etape-<id>` garde sa position). **Sous 1024 px, glisser du doigt sur l'étape** : vers la gauche = suivante, vers la droite = précédente ; geste franchement horizontal seulement (≥ 60 px, deux fois plus large que haut), ignoré dans un champ de saisie, une sélection de texte, un élément `[data-sans-glisse]` et hors de la carte dans le DOM (diaporama des photos, feuilles et confirmations sont portés dans `document.body` mais remontent leurs évènements par l'arbre React : d'où le test `contains`).
- **Étape affichée** posée une fois à l'ouverture (`etapeInitiale` : `#etape-<id>`,
  sinon la première à faire) puis seulement par le membre — terminer une étape
  ne change jamais d'étape sous le doigt. Le sommaire (jours) affiche la
  première étape à faire du jour (`etapeDuJalon`).
- **En tête, ce qui sert à réaliser l'étape** : « Ma note » **et** les retours
  de mes fournées dans un seul bloc, **réduit à sa première ligne**
  (`components/ReplieUneLigne.tsx`, « … Tout afficher », bouton seulement si le
  contenu dépasse) ; même repli pour « Conseils & astuces ». Exception assumée à « une note n'est jamais repliée » : elle
  reste visible, sa première ligne en tête d'étape. Retours de sous-étape et
  d'ingrédient : même repli sous leur ligne. Puis les photos (`PhotosEtapeVignettes`) :
  photos d'étape de la **recette de base** (relues en direct) en **vignettes**, un clic
  ouvre le diaporama de `StepPhotoGallery` (qui gagne le glissement du doigt) ; puis
  les miennes, d'emblée dans l'éditeur habituel (`PhotosEtape`, JEP-431).
- **Commentaires de ligne conservés** : picto note sur chaque ingrédient
  (quantité utilisée, note, « À racheter ») et chaque sous-étape ; une note
  enregistrée s'affiche en vert sous la ligne (même doctrine que le déroulé).
- **« Fin d'étape »** en bas : commentaire de l'étape et quantité obtenue.
  Pendant l'étape : cadre en pointillés réduit à son titre, une phrase et le lien
  « Remplir maintenant » (déplié aussi dès qu'un constat existe) ; **vert** et
  déplié une fois l'étape terminée.
- **Ajouter une photo** : tuile d'ajout de `PhotosEtape` (JEP-431, pastilles « Coller » /
  « Depuis… ») ; sur appareil tactile un appui propose « Prendre une photo » /
  « Choisir dans la galerie », sur ordinateur elle ouvre les fichiers.
  « Prendre une photo » (menu Actions) vise l'étape affichée
  (`data-etape-courante`, `etapeAffichee`).
- **Étape qui vient d'être terminée → défilement vers « Fin d'étape »**
  (case du titre OU auto-coche par le dernier geste : **exception voulue** à « l'auto-coche
  ne fait pas défiler », le constat est la suite logique ; jamais à l'ouverture d'une étape
  déjà terminée). Aucune pastille de rappel sur « Suivante » / « Clôturer » (retirée le 24/11/2026).
- **Version bureau (lot 3, ≥ 1024 px)** : la même vue (`PatisserFocus`) est la **seule** vue de
  l'ordinateur, en deux zones — liste verticale des étapes à gauche (groupées par jour, rond
  vert = terminée, marron = reste à faire, étape affichée cernée, collée sous l'en-tête) et
  étape à droite en **une seule colonne, pleine largeur** : note, photos, conseils,
  ingrédients, gestes, puis « Fin d'étape », puis Précédente / Suivante / Clôturer (posés sous
  l'étape, plus fixes). Une colonne à droite pour « Fin d'étape » (essayée le 24/11/2026)
  rétrécissait les textes et laissait un vide avant les boutons : abandonnée. Pas de
  défilement automatique vers « Fin d'étape » sur bureau. **Le déroulé complet
  (`PatisserBody`) ne sert plus qu'à l'impression** (`hidden print:flex`) : le lien « Voir
  tout le déroulé » a été retiré (25/11/2026). Mêmes règles de coche (`gestesEtape`).
  Géométrie non vérifiée visuellement.

## Sous-étapes : flèches au doigt (01/12/2026, sans ticket)

Le glisser-déposer HTML5 ne fonctionnant pas au toucher, **sur appareil tactile** (`useTactile`, `pointer: coarse`) la poignée `drag_indicator` d'une sous-étape est remplacée par deux flèches empilées « Monter / Descendre » (`components/FlechesSousEtape.tsx`, grisées en bout de liste), qui appellent la même fonction de déplacement que le glisser-déposer. À la souris, la poignée reste. Quatre écrans : `/creer` (`CreerForm`), relecture d'import (`RelectureEditor`), « Modifier cette préparation » du mode projet (`StepEditorCard`) et mode Préparer d'une fournée (`BatchStepDonePanel`, masqué sur une fournée close comme la poignée). Un nouvel écran à sous-étapes réordonnables doit faire de même.

## Ajuster les quantités d'une étape, sans fournée (JEP-435)

Dans `/creer`, l'auteur corrige les quantités d'une étape en disant ce qu'il a
obtenu, ce qu'il vise ou un coefficient — sans lancer de fournée. Logique pure et
testée : `lib/ajustement-etape.ts` ; écran : `components/recipe/AjusteurQuantitesEtape.tsx`
(panneau déplié dans la carte dès 768 px, `BottomSheet` en dessous), posé juste
au-dessus de la liste « INGRÉDIENTS » de chaque étape.

- **Trois saisies** : « Quantité obtenue » (en trop / manquants, en g), « Poids visé »,
  « Coefficient ». Écart et poids passent par la **masse de l'étape par le référentiel**
  (`estimateWeightGrams`, comme en fournée, lait en ml compris) ; une ligne sans
  conversion rend le calcul non fiable et **désactive « Appliquer »** (le mode
  coefficient reste libre). Coefficient arrondi à 3 décimales, quantités par
  `arrondiQuantite` (seuils `units.round_from`) ; une quantité non chiffrée reste telle quelle.
- **Rien n'est écrit avant « Enregistrer »** : « Appliquer » réécrit les quantités du
  formulaire (`appliquerAjustement`, `CreerForm`). « Annuler l'ajustement » rétablit les
  lignes encore à la valeur appliquée — une ligne retouchée à la main depuis n'est pas écrasée.
- **Portée** : « Cette étape » (défaut) ou « Toute la recette » (le coefficient calculé sur
  l'étape est appliqué à toutes les étapes). Le choix n'apparaît que s'il y a plus d'une étape.
- **Retour de fournée** : le bouton « Ajuster les ingrédients de cette étape (×N) » de
  `RetoursEtape` n'applique plus rien (plus de confirmation) : il **ouvre ce panneau** sur
  « Quantité obtenue », prérempli avec l'écart qui redonne exactement le coefficient du bouton
  (l'écart d'une fournée à ×1,56 est exprimé pour SA quantité ; la note du panneau dit les deux).
  Quand un tel bouton est proposé (`useEcartProposeEtape`, `DerniereFois.tsx`, même calcul que
  `PropositionEcart` via `evaluerProposition`), le bouton « Ajuster les quantités » se masque :
  une seule porte. Le mode projet et la fournée gardent le comportement de `PropositionEcart`.
- **Hors périmètre** : mode projet (`StepEditorCard`, qui a son propre coefficient par
  préparation) et relecture d'import. Pas de quantité d'origine en italique : la base ne
  porte pas `base_quantity` pour une recette ordinaire.

## Photos de réalisation d'une fournée (JEP-382)

Journal photo **privé** par fournée, puis galeries « Mes réalisations ». Logique
pure : `lib/batch-photos.ts` (testée) ; lecture : `lib/batch-photos-data.ts` ;
écriture : `lib/batch-photos-client.ts` ; affichage : `components/batch/PhotosFournee.tsx`
(fournisseur + bloc + photos d'étape + passerelle vers l'avis) et
`components/batch/MesRealisations.tsx`.

- **Table `batch_photos`** (`batch_id` en cascade, `batch_step_id` en `set null`,
  `user_id` dénormalisé, `url` / `thumb_url`, `legende` ≤ 200, `order_index`).
  Au plus **8 photos par étape et 4 « de la fournée »** (JEP-422, 27/11/2026 ; sans étape, ajoutées en fin de fournée, en 2 lignes de 2 tuiles paysage 16:9 — le plafond de 4 est tenu par l'interface seulement, le trigger de la base admet 8) — `BATCH_PHOTOS_MAX` / `FOURNEE_PHOTOS_MAX` / `maxPhotos(stepId)`, `placesRestantes(photos, stepId)`, trigger `batch_photos_plafond` en base par couple (fournée, étape), qui remplace l'ancien plafond de 8 par fournée (à poser par `psql`, nœud 216075, AVANT le déploiement : sinon la base refuse la 9ᵉ photo de la fournée, toutes étapes confondues). Déplacer une photo vers une étape pleine est refusé. **Photos d'étape réservées à l'auteur de la recette** (`photosEtapesPermises`, prop `photosEtapes` de `PhotosFourneeProvider` : elles lui servent ensuite à illustrer ses étapes, cf. « Mes fournées » du nuage) ; projet en cours compris (le membre en est l'auteur). Recette d'un autre, supprimée ou illisible : ni bouton « Photo » ni grille sous les étapes, sélecteur d'étape masqué, « Prendre une photo » du menu Actions dépose dans la fournée ; une photo d'étape plus ancienne se gère sous son étape. **Le bloc « Photos de cette fournée » et « Mes réalisations » ne montrent QUE les photos sans étape** (JEP-426 : le résultat de la fournée, jamais les photos de travail ; filtre `batch_step_id` nul dans `PhotosFourneeBloc` et `getRealisations`). Garde côté application seulement (RLS du propriétaire inchangée). Le bouton « Depuis… » (stockage en ligne) est aussi sous chaque étape et dans la vue « une étape à la fois », ordinateur compris. **Bloc « Photos de cette fournée »** (JEP-422) : tuiles `ImageSlot` paysage 16:9 (comme « Mes réalisations ») — corbeille et crayon (recadrage, zoom, rotation, `remplacer`) en superposition —, 2 colonnes (4 photos = 2 lignes) ; **plus de légende ni de choix d'étape sous les photos** ; lecture seule : galerie `StepPhotoGallery`. L'écran de fin de fournée passe à `max-w-4xl`. RLS :
  `batch_photos_proprietaire` (`owns_plan`) + `impersonation_ro_*` + `blocked_user_*`.
  Écrite par le navigateur sous la session (état optimiste du fournisseur, sans
  resynchronisation serveur). **Table absente** (migration pas jouée) : ni bloc, ni
  bouton, ni galerie, rien ne casse. Absente des types générés : accès non typé.
- **Stockage : `jp-photos/realisations/`** (usage `realisation`), conteneur PUBLIC —
  arbitrage du 07/11/2026 : l'URL est un UUID non devinable, pas un secret, et la
  page Confidentialité le dit. « Privé » veut dire : montré au seul propriétaire
  (RLS), jamais listé ailleurs. Vignette (480 px) calculée **dans le navigateur au
  dépôt**, depuis la photo fraîche en mémoire (aucune relecture, aucun CORS).
  Supprimer une photo n'efface pas l'objet : la réconciliation du stockage
  (`reconcilier_stockage.py`, qui lit `batch_photos` — table **obligatoire**, son
  absence arrête le script avant toute suppression) reprend les orphelins.
- **Ajout = la tuile des photos de recette** (JEP-431, `TuileAjoutPhoto`) : un
  `ImageSlot` vide pointillé (dépôt, glisser-déposer, Ctrl+V, plusieurs fichiers) avec
  en pastilles « Coller » et « Depuis… », partout où l'on ajoute (bloc « Photos de cette
  fournée » en 16:9, sous chaque étape en carré, y compris dans la vue « une étape à la
  fois » où mes photos sont d'emblée dans l'éditeur `PhotosEtape` — plus de « Gérer mes
  photos » / « Terminé » ; seules les photos de la recette de base restent en vignettes
  cliquables). Plus de rangée de boutons séparés (`BoutonsPhoto` supprimé) ; le message
  « N photos maximum atteintes » remplace la tuile quand le plafond est atteint. Sur
  appareil tactile, un appui sur la tuile déplie « Prendre une photo » / « Choisir dans
  la galerie » (interception en capture, DOM seulement : pastilles et fenêtre « Depuis… »
  portée non concernées). La fenêtre « Depuis… » propose en tête **« Cet appareil »**
  (fichier du disque, ouvert à toutes les formules, photos et PDF, pas le texte). Ancien
  mode, pour mémoire : un seul bouton « Ajouter des photos » (plusieurs fichiers ; sur
  téléphone, le sélecteur du système propose appareil photo ou photothèque) dans le
  bloc « Photos de cette fournée » (dans l'écran de fin de
  fournée, 24/11/2026 — plus sous le déroulé ; en bas du résumé, mis en avant, sur une fournée close),
  bouton « Photo » sur chaque étape (Préparer, et Pâtisser hors du volet replié) :
  **sur appareil tactile seulement** (`useTactile`, `pointer: coarse`), un clic
  déplie le choix « Prendre une photo » (`capture`) / « Choisir dans la galerie »
  (plusieurs fichiers) ; sur ordinateur, `capture` n'a aucun effet : le bouton ouvre
  directement les fichiers. Un bouton « Coller » (`BoutonColler`, visible seulement si une image est copiée) suit le bouton « Photo » de l'étape (21/11/2026, sans ticket), comme dans le bloc général. En Pâtisser, photos + bouton sont en tête d'étape (**étape dépliée seulement**) ET en
  **fin de bloc** (après « Quantité obtenue »), seul endroit quand l'étape est repliée. **Les photos d'étape sont des
  `ImageSlot` carrés comme dans les recettes** (`PhotosEtape`) : recadrage, zoom,
  rotation (crayon) et suppression ; l'image recadrée, en mémoire, est redéposée avec
  sa vignette (`remplacerPhotoFournee`, ancien objet repris par la réconciliation).
  Un emplacement vide en fin de grille (et chaque emplacement rempli, `onFilesAdded`) accepte **plusieurs fichiers à la fois** : chacun devient une photo de l'étape.
  **Réordonner** (19/11/2026) : glisser-déposer (souris, `usePhotoDragReorder`) ET, **sur appareil tactile seulement** (`pointer: coarse`), flèches « avant / après » (`BoutonsOrdrePhoto`, pour le doigt ; masquées à la souris, comme dans `/creer`) sur les photos d'une étape de fournée, de la relecture d'un import (`stepPhotoReorder`, clés `étape:emplacement`, échange dans une même étape) et de la fenêtre « Modifier cette préparation » du mode projet (`StepEditorCard`, 21/11/2026) (`echanger` du fournisseur, `ordresApresEchange` pur et testé : échange des `order_index` de deux photos de la MÊME étape, renumérotation si des ordres sont en double, état local d'abord puis écriture, retour arrière avec alerte en cas d'échec) **et** sur celles d'une étape du mode projet (échange dans le brouillon, enregistré par l'écriture automatique). Pas dans le bloc général « Photos de cette fournée » (galerie en lecture). `/creer` garde le glisser-déposer seul. La relecture d'un import répartit aussi une sélection de plusieurs photos sur les emplacements libres de l'étape (`addPhotosToStep`, surplus signalé), comme `/creer` ; `StepEditorCard` accepte plusieurs fichiers depuis un emplacement rempli.
  Pas d'ouverture automatique du recadrage à l'ajout. Le format carré ne se force
  pas à la prise de vue (appli photo du système) : il se cadre après coup.
- **Photos de mes fournées pour illustrer une étape de recette** (18/11/2026) :
  entrée « Mes fournées » de la **fenêtre du nuage « Depuis… »** (19/11/2026 ; ex-bouton à part « Depuis mes fournées »), `components/recipe/PhotosDeMesFournees.tsx` (`SourceFourneesProvider` posé autour de la grille de photos d'une étape, `FenetrePhotosFournees`, `photosDesFournees` de `lib/batch-photos-client.ts`), sur les photos d'étape de
  `/creer` (recette enregistrée) et de la vue des étapes du mode projet. **Ouverte à toutes les formules** : ce sont les photos du membre, pas un service tiers ; sans le droit `stockage_en_ligne`, le nuage s'ouvre quand même, avec « Mes fournées » active et les stockages en ligne grisés (cadenas, renvoi vers `/plans`). Le nuage n'offre l'entrée que sous ce fournisseur : avatar, photo d'en-tête, import n'en ont pas. Liste les
  photos de MES fournées de la recette (RLS), celles de l'étape correspondante
  d'abord (`batch_steps.source_step_id`, à défaut même titre normalisé : les id
  d'étape changent à chaque enregistrement de l'éditeur) ; case pour voir aussi les
  autres étapes. La photo est rattachée **par son adresse** (`realisations/`, aucune
  copie) ; la réconciliation la garde tant que `step_photos` la cite. Non proposé
  dans la fenêtre « Modifier cette préparation » (`StepEditorCard`).
  **Permis sur une fournée close** (indépendant de `readOnly` / `?lecture=1`, comme
  l'avis) ; seule l'impersonation lecture seule bloque. Légende et étape modifiables
  sous chaque vignette, corbeille + confirmation. « Refaire » ne copie pas les
  photos. Événement GA `ajouter_photo_realisation` après le dépôt réussi.
- **Passerelle vers l'avis** (`BatchReview`, JEP-422 : le lien « Choisir parmi les photos de cette fournée » a disparu, remplacé par le nuage « Depuis… » → « Mes fournées » des emplacements de photo de l'avis, `SourceFourneesProvider` avec `batchId` : seules les photos de CETTE fournée sont proposées) : la photo garde son adresse `realisations/` ; `validateReview` ne
  l'admet que si l'appelant l'a vérifiée (`realisationsAutorisees`) et la route
  d'avis la relit dans `batch_photos` du MÊME membre, sur la racine de NOTRE
  stockage (`batch_photos.url` est écrite par le navigateur : un hôte externe y
  serait sinon admis). Modération comme toute photo d'avis.
- **Galeries** : fiche recette, « Mes réalisations de cette recette » (photos de
  MES fournées de cette recette, par fournée, replié) ; `/en-cuisine`, bloc
  « Mes réalisations » en bas de page (grille chronologique, 120 au plus). Un clic
  sur la photo l'ouvre en grand (diaporama de `StepPhotoGallery`), le nom de la
  recette mène à la fournée, la corbeille supprime la photo après confirmation
  (liste en état local, comme le bloc de la fournée).
- **RGPD** : `batch_photos` dans `TABLES_A_VIDER` ; à la suppression du compte, les
  objets Swift sont effacés **sauf** ceux qu'un avis conservé reprend
  (`photosRealisationASupprimer`). Export : rubrique `photos_de_realisation`.

## Télécharger ses photos (19/12/2026, sans ticket)

Bouton « Télécharger » (picto `download`) dans le diaporama de `StepPhotoGallery`
(prop `telechargeable`, `nomTelechargement`) et sur la photo d'en-tête de la fiche
recette (`BoutonTelechargerPhoto`). **Mes photos seulement** (arbitrage du
19/12/2026) : activé pour l'auteur sur les photos d'étape et l'en-tête de sa recette
(fiche, et photos de la recette de base en fournée — `photosEtapesPermises`), pour
le propriétaire sur ses photos de fournée, « Mes réalisations », la galerie de son
profil (bande et portfolio) et son avis. Jamais sur la galerie publique, les avis des
autres ni le back-office.

- **Route `GET /api/stockage/telecharger?url=&nom=`** : rend la photo en
  `Content-Disposition: attachment`. Un `<a download>` vers Swift (autre origine) est
  ignoré par les navigateurs, et relire l'image dans le navigateur ramènerait le piège
  CORS + cache (cf. « Repères »). Source restreinte aux objets `recettes/` et
  `realisations/` de `jp-photos` (`cleTelechargeable`) : jamais `jp-contact`, jamais
  une adresse libre (SSRF).
- **La route revérifie la propriété** (`photoAppartientA`, `lib/telechargement-data.ts`,
  clé service_role, chaque lecture refiltrée sur le membre) : `batch_photos` ou
  `portfolio_photos` du membre, en-tête (`hero_*`) ou `step_photos` d'une de SES
  recettes, `comments.photo_urls` de SES avis. La RLS ne suffit pas (elle laisse lire
  les recettes publiées des autres). Lecture en échec = refus. Une nouvelle table qui
  porte une photo du membre doit y entrer pour être téléchargeable.
- Lecture seule : permise en session « en tant que » et sans `refusSiCompteBloque`
  (droit d'accès, comme l'export). Le navigateur lit la route en Blob
  (`telechargerPhoto`, `lib/telechargement-client.ts`) pour afficher un refus au lieu
  de télécharger un fichier d'erreur. Nom de fichier : légende, sinon titre de la
  recette (+ rang), nettoyé (`nomFichierTelechargement`, pur et testé). Une data-URL
  pas encore déposée n'a pas de bouton. `LoadingOverlay` accepte une `couche` pour
  passer au-dessus du diaporama (`z-[110]`).

## Stockages en ligne (JEP-408)

Bouton **« Depuis… »** (`components/stockage/DepuisStockage.tsx`) : choisir une
photo, un PDF ou un texte dans **Google Drive, Google Photos, Dropbox, OneDrive,
OneNote ou Notion**. Droit **`stockage_en_ligne`** (binaire, plans Plus et Pro,
essai Pro compris). Logique pure et testée : `lib/stockage-en-ligne.ts` ;
configuration et droit côté serveur : `lib/stockage-en-ligne-data.ts` ;
adaptateurs du navigateur : `components/stockage/sources/`.

- **État des sources (14/11/2026)** : **Google Drive, Google Photos et Dropbox sont
  validés** sur l'aperçu de la PR et activés par leurs variables. **OneDrive, OneNote
  et Notion sont écrits mais NON TESTÉS et NON ACTIVÉS** : arbitrage du 14/11/2026, la
  création des applications chez Microsoft (inscription Entra, annuaire) a achoppé et
  Notion a été laissé de côté. Ils restent dormants — sans `MICROSOFT_CLIENT_ID` ni
  `NOTION_CLIENT_ID` / `NOTION_CLIENT_SECRET`, `configStockage` ne les expose pas et
  rien ne les affiche. **Avant de les activer** : créer l'application, tester de bout
  en bout sur l'aperçu, puis les remettre dans la page Confidentialité (§ 6, « Stockages
  en ligne ») — elle ne cite aujourd'hui que les trois sources validées.
  Limite connue : le sélecteur de Google Drive n'affiche pas les miniatures des
  fichiers (cadre de Google, sans lien avec le site) ; Google Photos et Dropbox ont
  leurs propres vignettes.
- **Le fichier suit le chemin d'un fichier local.** L'adaptateur rend des `File`
  (ou un texte) au composant appelant, qui les traite exactement comme un fichier
  de l'appareil : compression (`lib/images.ts`) puis dépôt signé Swift pour une
  photo, `choisirPdf` / `ajouterPhotos` / champ texte pour l'import. **Rien n'est
  redéposé ni stocké autrement.**
- **Aucun jeton conservé** : ni en base, ni dans le stockage du navigateur. Il
  vit dans l'état de la fenêtre le temps du choix. Portées minimales :
  `drive.file` (Drive n'ouvre que les fichiers choisis), `photospicker.mediaitems.readonly`
  (seule API Google Photos encore ouverte depuis 2025), `Files.Read` / `Notes.Read`
  (Microsoft) ; Notion : le membre coche lui-même les pages partagées à la connexion.
- **Où** : `ImageSlot` (pastille en haut à gauche — d'où photo d'en-tête, étapes de
  `/creer`, relecture, mode projet, avis), photos de réalisation d'une fournée
  (`BoutonsPhoto`), et les trois onglets de `/importer` (texte : Google Docs,
  OneNote, Notion ; PDF : Drive, Dropbox, OneDrive — un document **Word** de
  OneDrive est converti en PDF par Graph ; photos : Drive, Google Photos, Dropbox,
  OneDrive). **Le bouton n'existe que sous un `StockageEnLigneProvider`**, monté
  par les pages concernées (`/creer`, `/relecture/[id]`, `/fournee/[id]`,
  `/projets/[id]`, `/importer`) avec `stockageEnLigne(droits)` : sans fournisseur
  (back-office, avatar, contact), rien n'apparaît. Sans le droit : `LockedAction`.
  Une source dont les clés manquent n'est pas proposée ; aucune source configurée :
  pas de bouton.
- **Trois mécaniques** : sélecteur officiel par-dessus la page (Google Drive
  Picker, Dropbox Chooser — la fenêtre du site s'efface pendant ce temps) ;
  Google Photos en deux clics (connexion + session, puis « Ouvrir Google Photos »
  dans un onglet : ouvert après deux appels réseau, il serait bloqué) ;
  **explorateur maison** dans la fenêtre pour OneDrive, OneNote et Notion
  (`NavigateurElements`). OneDrive n'utilise pas le sélecteur v8 : son adresse
  diffère entre compte personnel et professionnel et n'est connue qu'après la
  connexion ; Graph rend la même chose aux deux, et le même explorateur sert OneNote.
- **Fenêtres de connexion (Microsoft, Notion)** : ouvertes VIDES dans le geste du
  clic (`ouvrirFenetreVide`), adresse posée ensuite — ouvertes après un `await`,
  elles seraient bloquées. Retour sur **`/stockage/retour`**, qui rend `code` +
  `state` par un `BroadcastChannel` (et non `window.opener`, que l'en-tête COOP du
  fournisseur peut couper). `state` vérifié par la page d'origine. Microsoft :
  code + PKCE échangé par le navigateur (application « monopage », sans secret).
  Les scripts des sélecteurs sont chargés **à l'ouverture de la fenêtre « Depuis… »**,
  pour que le clic ouvre la fenêtre du fournisseur sans attente.
- **Les fenêtres « Depuis… » et « Mes fournées » sont en `z-[120]`** (JEP-426) :
  l'écran de fin de fournée est en `z-[110]` et le bouton nuage y est monté. En
  `z-[105]`, la fenêtre s'ouvrait DERRIÈRE lui — le clic semblait ne rien faire.
  Toute fenêtre ouvrable depuis un écran modal doit se placer au-dessus de lui.
- **Passages par le serveur, et eux seuls** (`/api/stockage/en-ligne/*`, garde
  `membreStockage` : connecté, `refusSiCompteBloque`, refus en lecture seule, droit
  revérifié) :
  - **Google Photos** (`google-photos`) : le navigateur télécharge d'abord seul ;
    s'il en est empêché (CORS), la route relaie, **restreinte aux hôtes
    `lhN.googleusercontent.com`** (`hotePhotosAutorise`, nom d'hôte exact, https,
    sans port), sans suivre de redirection, réponse plafonnée (30 Mo, images
    seules). Jamais une adresse libre : SSRF.
  - **Notion** (`notion/jeton`, `notion/pages`, `notion/page`, `lib/notion-data.ts`) :
    l'API Notion ne répond pas aux navigateurs et l'échange du code exige le
    secret. Le jeton fait l'aller-retour dans `Authorization`, jamais journalisé ni
    gardé. Identifiant de page contrôlé (UUID). Texte rendu par `notionBlocsEnTexte`
    (titres, listes, cases, citations, tableaux ; sous-pages non déroulées).
- **Coller une image (Ctrl+V) et bouton « Coller »** : dans l'emplacement `ImageSlot`
  survolé ou qui a le focus, et sur l'onglet Photo de l'import (`lib/presse-papiers.ts`).
  **Ouvert à tous les plans** (ce n'est pas un stockage en ligne), ignoré quand on
  colle dans un champ de saisie. `ImageSlot` est désormais focalisable (Entrée /
  Espace ouvre le sélecteur de l'appareil). Ctrl+V ne se devine pas : un bouton
  **« Coller »** (`components/BoutonColler.tsx`, picto `content_paste`) le rend
  visible — pastille à côté du nuage sur les emplacements de photo (pas sur les
  ronds : avatar), bouton dans les photos de fournée et l'onglet Photo de l'import.
  **Règle d'affichage** (`lib/presse-papiers-client.ts`, état unique par page lu par
  `useSyncExternalStore`, relu au retour de focus et au survol d'un emplacement) :
  le navigateur ne laisse lire le presse-papiers qu'avec la permission
  `clipboard-read`, qu'il demande à la première lecture. **Tant qu'elle n'est pas
  accordée, le bouton reste visible** (impossible de savoir si une image est
  copiée) ; un clic lit le presse-papiers et déclenche la demande. **Une fois
  accordée**, il n'apparaît que si une image est copiée. **Refusée, ou lecture
  impossible** (page non sécurisée…) : pas de bouton, Ctrl+V reste là. Firefox et
  Safari ne connaissent pas cette permission : état « inconnu », bouton toujours
  visible.
- **Google Photos : photos triées par date de prise de vue** (19/11/2026, `trierParDate`, `lib/stockage-en-ligne.ts`, testé) : le sélecteur ne rend pas l'ordre des clics (aucun rang dans l'API), la date `createTime` est le seul repère prévisible. Une seule date manquante ou illisible : l'ordre de Google est gardé. L'ordre exact se règle ensuite par glisser-déposer / flèches.
- **Google Photos : l'attente se réveille au retour sur l'onglet** (`attendreOuReveil`, `google.ts`) : pendant le choix chez Google, l'onglet du site est en arrière-plan et le navigateur y retarde les minuteries ; sans réveil sur `visibilitychange` / `focus`, la fenêtre d'attente restait affichée jusqu'à une minute après la validation.
- **Mêmes contrôles qu'un fichier local** : formats (`TYPES_IMAGE`, HEIC refusé —
  Google Photos est demandé en JPEG borné, jamais l'original), 30 Mo par fichier,
  nombre de photos (`max` = places restantes), pages de l'import.
- **Clés lues à l'exécution, pas au build** (`configStockage`) : identifiants
  publics transmis au navigateur par le rendu — un redémarrage du nœud suffit.
  Domaines à déclarer chez chaque fournisseur (origines JavaScript Google, domaines
  Dropbox, adresses de retour Microsoft et Notion : `https://<domaine>/stockage/retour`),
  pour `dev`, `www` et l'aperçu de PR. Pas de CSP sur le site : rien à ouvrir.
- **Crédits IA inchangés** : un import depuis le cloud coûte ce que coûte l'import
  local équivalent.
- **Non vérifiable sans les clés** : le comportement réel de chaque fournisseur
  (CORS de Google Photos, conversion Word → PDF de OneDrive, écran de consentement
  Google) se teste sur l'aperçu une fois les applications déclarées.

## Avis sur une recette (note + commentaire)

Une fournée **terminée** (`batches.status = 'terminee'`) propose de noter et
commenter la recette d'origine — réutilise la table `comments` déjà en place
(modération admin déjà câblée avant même cette fonctionnalité) plutôt que
d'en créer une nouvelle.

- **Un seul avis par recette et par membre** (index unique
  `comments(recipe_id, user_id)`), jamais un avis par fournée : une même
  recette cuisinée plusieurs fois n'accumule pas les avis du même membre.
  Conséquence directe sur l'affichage : le bouton « Donner votre avis »
  apparaît sur **toute** fournée terminée de cette recette tant qu'aucun avis
  n'existe (`BatchReview`), et disparaît des autres dès qu'un avis est
  déposé, quel que soit son statut. `comments.batch_id` trace la fournée
  d'origine — seule elle rouvre le formulaire en cas de refus.
- **La carte d'avis est au-dessus des onglets Préparer/Pâtisser**, et son
  affichage (`canReview`) ne dépend **ni de `readOnly` ni de `lecture`** :
  une fournée terminée est toujours en lecture seule pour ses étapes, et
  « Fournées terminées » (`/en-cuisine`) l'ouvre justement en `?lecture=1` —
  s'adosser à l'un ou l'autre rendait la carte invisible depuis son point
  d'entrée principal. Donner son avis n'est pas modifier la fournée. Seule
  l'impersonation lecture seule reste bloquante côté client ; la propriété
  de la fournée et la session sont revérifiées par la route serveur.
- **« Ne plus afficher » est porté par la fournée** (`batches.review_dismissed`),
  jamais par la recette : masquer la carte sur une fournée n'empêche pas une
  AUTRE fournée terminée de la même recette de la proposer — sinon un membre
  qui masque une fois se fermerait définitivement la porte de l'avis sur
  cette recette. La mutation vit dans `BatchView` et non dans `BatchReview`
  (masquage optimiste + `router.refresh()`) : la carte se démonte aussitôt, et
  une transition déclarée en son sein mourrait avec elle — même motif que les
  fenêtres modales.
- **Commentaire obligatoire sous 3/5** (`lib/reviews.ts`
  `reviewCommentRequired`) : une note basse sans explication n'aide ni
  l'auteur ni les futurs lecteurs. Validé côté client ET dans la route
  serveur (`POST /api/fournee/[id]/avis`) — jamais uniquement côté client,
  même doctrine que la vérification de pseudo.
- **Écriture par la route, jamais directement par le membre** : `comments`
  n'a pas de policy RLS d'écriture pour un membre ordinaire — seule la route
  serveur écrit, avec la clé service_role (`lib/reviews-data.ts`
  `submitOrUpdateReview`), après avoir vérifié la propriété de la fournée, son
  statut `terminee`, et l'absence d'un avis concurrent pour cette recette.
  Même doctrine que `enregistrerPseudo` : le navigateur ne pose jamais lui-
  même `status`, `ai_score` ou `batch_id`.
- **Score IA indicatif, jamais bloquant** (`lib/ai/comment-moderation.ts`,
  modèle `COMMENT_MODERATION_MODEL`) : 0 à 100, probabilité que le texte soit
  injurieux ou inapproprié — affiché à l'admin (Admin → Avis) pour
  prioriser sa file, jamais utilisé pour publier ou refuser automatiquement :
  **tout** avis commenté passe devant un modérateur humain. Best-effort,
  comme la modération des pseudos : clé absente, panne ou réponse illisible →
  score neutre (50), l'avis part quand même en modération.
- **Modération humaine à deux issues** (`/admin/commentaires`,
  `CommentsManager`) : Approuver (`status = 'approved'`, publié) ou Refuser
  avec motif (`status = 'rejected'`, `rejection_reason`) — motif saisi par
  `dialog.prompt`, même geste que « Rejeter avec motif » sur les recettes
  (`RecipesManager`). Spam et Supprimer restent disponibles pour l'abus
  manifeste, sans motif à donner. **Écran dédié, trois files** (à valider /
  refusés / publiés) comme `RecipesManager`, et non une section du tableau
  de bord : la modération y vivait sous une simple ancre `/admin#comments`,
  qui ne menait à aucun écran depuis la barre latérale et laissait un refus
  prononcé introuvable ensuite. Réservé à l'admin complet
  (`requireFullAdmin()` en tête de page, cf. « Rôles du back-office »).
- **Le motif de refus atterrit sur la fournée d'origine**, pas seulement sur
  la ligne `comments` : le trigger SQL `comments_sync_batch_review` recopie
  `status`/`rejection_reason` vers `batches.review_status` /
  `review_rejection_reason` à chaque changement (et réinitialise à `none` si
  la ligne est supprimée). C'est ce qui permet à `BatchReview` de rouvrir un
  formulaire pré-rempli avec le motif, sans requête supplémentaire ni lien
  entre écrans à maintenir à la main.
- **Note moyenne recalculée, jamais accumulée à la main** : le trigger SQL
  `comments_recompute_recipe_rating` réécrit `recipes.rating_avg` /
  `rating_count` depuis les commentaires `approved` à chaque changement —
  même doctrine que `author_ratings` (pas de dérive silencieuse possible).
  Ces deux colonnes existaient déjà et étaient déjà affichées sous le titre
  de la fiche recette ; c'est l'absence d'écriture dans `comments` qui les
  laissait à zéro jusqu'ici.
- **Clôture d'une fournée d'essai d'un projet en cours** (JEP-403) : l'écran de fin de fournée (cf. « Fin de fournée ») propose le **verdict de l'essai** (À revoir / Correct / Validé → `batches.trial_verdict`, celui du bloc « Essais ») à la place de « Fournée validée » et de l'avis, puis « Terminer et retourner au projet » ou « Terminer et rester ici ». **Carte « En cuisine »** (`VignetteFournee`, `CuisineContent`) : picto `construction` sans photo, pastille « Essai » sur la photo du projet (`recipes(kind, project_stage)` lus par `getBatches` / `getActiveBatches`).
- **Pas d'avis sur une fournée d'essai d'un projet en cours** : quand la recette d'origine est un projet `wizard` (`isProjectDraft`), ni la carte d'avis, ni la question à la clôture (`BatchView` `essaiProjet`, `PlanningDayView`) ne sont proposées, et `submitOrUpdateReview` refuse l'écriture (`recetteEstProjetEnCours`, `lib/reviews-data.ts`) — la route reste appelable, la règle n'est donc pas qu'un masquage. Calculé à la lecture, sans colonne : une fois le projet validé (`ready`), une fournée lancée depuis la fiche redevient ordinaire et propose l'avis. Lecture en échec : on propose comme avant.
- **Affichage** : note + nombre d'avis sous le titre (`app/recette/[id]`,
  déjà en place), avis publiés en bas de fiche (`RecipeComments`, section
  `#sec-commentaires`, uniquement les `approved` — filtré par la RLS, pas
  par le composant).

## Mode projet (socle)

Troisième mode de création, à côté de la saisie manuelle et de l'import IA :
composer un dessert à partir de plusieurs recettes de base (pâte sucrée,
crème d'amande, insert…), les dimensionner, les mettre au point sur des
fournées d'essai, puis figer le tout en une recette du carnet. **Seul le
socle de données est en place** — le parcours guidé, les quantités, les
essais et la validation arrivent par lots successifs.

- **Lancement : une seule question, l'intention (30/11/2026, sans ticket).**
  `/projets/nouveau` ne propose plus de choisir entre « IA » et « manuel » :
  un champ d'intention (5 caractères au moins), « Créer le projet », aucun
  appel IA ni crédit débité à ce stade. **L'IA se sollicite ensuite, depuis le
  bloc « Structure »** de `/projets/[id]` : bouton « Proposer avec l'IA » (puis
  « Redemander une proposition »), coût et solde affichés, verrou / grisé comme
  avant (`proposerIA`, `ProjectV2`). Il n'est plus dans le bloc Intention.
  **Un format déjà saisi n'est jamais réécrit** : l'écran l'envoie à
  `/api/projet/structure` (`formatConnu`, bornée à `FORMAT_CONNU_MAX`), l'invite
  le donne comme contrainte et seules les préparations « À résoudre » sont
  remplacées ; sans format, la proposition le pose comme avant. Bloc d'aide
  `projet.structure` à relire (Admin → Blocs d'aide).
- **Le projet n'est créé qu'au passage à l'étape 2** (JEP-254). Le bouton
  « Créer un projet » du menu « Créer » du carnet (`CreateMenuButton` : menu
  déroulant dès 768 px, feuille remontante en dessous) est un simple lien vers `/projets/nouveau`, qui
  n'écrit rien : on y choisit entre l'aide de l'IA (intention → proposition
  de format et de composants) et la construction manuelle. `POST /api/projet`
  crée alors la recette-projet **avec** l'intention et la proposition
  revalidée (titre, format, composants) — ouvrir le mode projet puis renoncer
  ne laisse plus de projet vide dans le carnet. Aucune donnée ne voyage d'une
  page à l'autre par le navigateur : la page projet se relit depuis la base.
- **Un projet est une recette dès sa création**, pas une entité séparée
  convertie à la fin : sans ça, le moteur de fournée devrait gérer deux types
  de source, et la validation impliquerait une migration d'identifiants qui
  casserait le lien avec les fournées déjà réalisées. La validation n'est
  donc qu'un changement d'état, sans copie ni changement d'`id`.
- **Deux axes indépendants sur `recipes`, à ne jamais confondre** :
  `status` (modération : `draft` → `pending` → `published`/`rejected`, qui
  existe depuis toujours) et `kind` + `project_stage` (mode projet). Une
  recette peut être un projet finalisé et non publié. En particulier,
  `status = 'draft'` — le brouillon affiché dans le carnet sous
  « Brouillons » — n'a rien à voir avec `project_stage = 'wizard'`.
- **`isProjectDraft()` (`lib/projects.ts`) est le seul prédicat
  d'étanchéité.** Un projet **en cours** (`wizard`) ne doit apparaître nulle
  part où l'on liste des recettes, hors de la portée « Projets » du carnet ;
  un projet **validé ou dissous** est une recette ordinaire, que rien ne doit
  distinguer. C'est ce qui réduit la surface du filtrage à quatre points —
  partout ailleurs, le filtre `status = 'published'` déjà en place
  (recherche, accueil, profils publics, abonnements, taxonomies, compteurs
  admin) suffit, un projet en cours étant un brouillon :
  - `lib/carnet.ts` — portée « Projets » ET « Tout » (JEP-403 : « Tout »
    redevient tout, `counts.all` et `statusCountsTout` les comptent), exclus
    de toutes les autres portées. La sélection « Tout mon carnet » du carnet
    CAP (`/carnet/cap`) les écarte elle-même ;
  - `/api/recipes/picker` — un chantier n'est pas une sous-recette : ses
    composants peuvent être non résolus et ses quantités ne sont que des
    points de départ ;
  - `lib/shares-data.ts` — un partage de carnet « brouillons compris » ne
    doit pas emporter les projets en cours de son propriétaire ;
  - `/recette/[id]` et `/creer` — redirigés vers la page projet (`/projets/[id]`).
- **`lib/projects.ts` (pur) / `lib/projects-data.ts` (base, server-only)** :
  même séparation que `ideas.ts` / `ideas-data.ts`, sans quoi le formulaire
  client tirerait `next/headers` et casserait le build.
- **Dimensions d'un moule : l'unité suit chaque dimension** (04/11/2026) : « 6 × Ø 8 cm × 2 cm », jamais « Ø 8 × 2 cm ». Même règle aux quatre générateurs de `recipes.yield_desc` (`composeMoldDesc` de `CreerForm` et `RelectureEditor`, `formatYieldDesc` et `dimsTexte` de `lib/projects.ts`) et à l'étiquette « Moule : … » de `BatchWidget`. Le texte étant **enregistré**, les recettes existantes gardent l'ancien format jusqu'au prochain enregistrement ou au rattrapage SQL (pgweb, `yield_desc` seulement).
- **Le format vit sur `recipes`, jamais dans une table satellite** :
  `measure_type`, `mold_type_id`, `mold_dims`, `servings`, `yield_*`. Tout
  format en moule (rond, cadre, bûche = `demi-cylindre`, empreintes) se
  réalise en N exemplaires, portés par `yield_qty` ; le format affiché est
  **déduit** (`deduceProjectFormat`), et la forme du calcul retombe sur celle
  du format quand aucun moule du référentiel n'est choisi
  (`projectTargetForme`). C'est
  de là que `BatchWidget` tire les coefficients surface/volume que
  `scalingCoef` applique ; un format rangé ailleurs couperait le mode projet
  de toute la machinerie d'ajustement, qu'on veut réutiliser telle quelle.
  `recipe_projects` ne porte donc que ce qui n'a pas de foyer : l'intention
  en texte libre et l'étape courante du dialogue.
- **Un composant est une copie, jamais une référence vivante** (même doctrine
  que les fournées) : ses étapes et ses ingrédients sont écrits dans les
  `recipe_steps` / `ingredient_groups` / `ingredients` **du projet**, et
  `recipe_steps.component_id` dit à quel composant chaque étape appartient —
  le niveau de regroupement qui manquait au modèle, où une étape est appariée
  à un seul groupe d'ingrédients par son `order_index`. Pas de `snapshot`
  jsonb : le moteur de fournée (`materializeBatch`) lit les tables
  relationnelles, une copie en jsonb lui serait invisible et imposerait un
  second moteur — exactement ce que « un projet est une recette » évite.
- **Dissolution assumée dans `/creer`.** `CreerForm` supprime puis réinsère
  toutes les étapes à chaque enregistrement : tous les `component_id`
  disparaissent. Plutôt que d'interdire l'éditeur à une recette de projet (ce
  qui la priverait des photos, ustensiles, tags et moules — alors qu'elle
  doit s'utiliser exactement comme une recette saisie à la main), on
  l'annonce : bandeau à l'ouverture, confirmation à l'enregistrement, puis
  `project_stage = 'dissolved'`. **La vue par composants est perdue, les
  composants ne le sont pas** : §9 est un engagement vis-à-vis d'auteurs
  tiers, il ne doit pas suffire d'ouvrir puis d'enregistrer une recette pour
  la blanchir de ses emprunts. Un projet **en cours**, lui, n'entre pas dans
  `/creer` du tout : il y perdrait sa structure avant même d'exister.
- **RLS en deux temps** : `recipe_projects` (intention, avancement) est
  strictement privée — policy `_proprietaire` sur `owns_recipe()` + les trois
  `impersonation_ro_*` du motif des tables `batch_*`. `recipe_project_components`
  ajoute une **lecture publique quand la recette est publiée** : sans elle,
  le crédit « pâte sucrée de X » serait invisible aux visiteurs de la fiche.
  Filtré par la RLS, jamais par le composant — même doctrine que
  `RecipeComments`.
- **La page projet enregistre à chaque geste**, jamais à la fin
  (`/projets/[id]`, `ProjectV2`) : la liste des composants n'est **jamais**
  tenue en état local — elle vient du rendu serveur, chaque modification écrit
  puis resynchronise (`useMutation`). Un miroir local aurait divergé de la base
  au premier échec d'écriture, sur un objet qui se construit en plusieurs
  sessions et parfois sur plusieurs appareils.
- **Trois chemins de résolution, un seul écrivain.** Copie d'une recette
  existante, proposition de l'IA, saisie à la main : les trois produisent la
  même forme intermédiaire (`ComponentStepDraft`, `lib/projects.ts`) que
  `writeComponentContent` (`lib/projects-write.ts`) est seul à écrire. Sans ce
  pivot, chaque source réinventerait son insertion, avec trois occasions de
  rompre l'appariement étape ↔ groupe d'ingrédients. **`readComponentDraft`**
  (`lib/projects-write.ts`) est le lecteur symétrique : il relit le contenu
  déjà enregistré d'un composant dans cette même forme (`ComponentStepDraft[]`)
  — c'est ce qui permet à « Consulter » (JEP-254, étape 4) de rouvrir la
  fenêtre de résolution directement en édition, préremplie, pour une source
  « Proposée par l'IA » ou « Saisie à la main » : ces deux-là n'ont pas de
  `source_recipe_id`, donc pas de recette séparée à ouvrir dans un nouvel
  onglet (contrairement à « Mon carnet » / « Favoris » / « Suivis », où
  « Changer » rouvre la recherche comme avant). **« Réinitialiser »** (même
  écran) est le pendant destructeur : `enregistrer` refusant d'écrire un
  composant sans étape, vider le brouillon puis « Enregistrer » ne menait
  nulle part — il n'existait donc aucun moyen de repartir de zéro sur un
  composant déjà enregistré. Efface son contenu (`clearComponentContent`) et
  le repasse `resolved: false`, **sans fermer la fenêtre** : contrairement à
  `onDone`, la resynchronisation demandée au parent (`onReset`) ne démonte
  pas la modale, pour enchaîner aussitôt sur une recherche, une proposition
  de l'IA ou une saisie à la main — fermer (croix) reste la sortie normale
  vers la liste des composants, qui affiche alors « À résoudre ».
- **Proposition de l'IA : une étape par sous-préparation, pas par geste**
  (JEP-254). `buildComponentContenu` demandait jusqu'ici 1 à 6 étapes sans
  autre consigne, et l'IA en produisait une par geste technique (hydrater la
  gélatine, fondre le praliné, chauffer la crème…) pour une seule ganache
  montée — un découpage qui n'a de sens nulle part ailleurs sur le site,
  où une préparation homogène est UNE étape avec ses gestes en sous-étapes.
  Le schéma JSON gagne donc un champ `sous_etapes` par étape (repris par
  `normaliseComponentRecipe`, qui l'assigne au champ `ComponentStepDraft.
  sous_etapes` déjà porté par le pivot et déjà écrit par
  `writeComponentContent` — rien à changer côté écriture) ; la consigne passe
  à « une étape par sous-préparation distincte, ses gestes dans
  `sous_etapes` ; 1 à 4 étapes ». `ComponentResolver` gagne un champ
  d'édition dédié (une ligne par sous-étape) entre la description et les
  ingrédients de chaque étape, sinon une proposition de l'IA relue et
  corrigée avant enregistrement perdrait silencieusement ses sous-étapes
  — le seul endroit qui les affichait avant (la fiche recette) ne s'ouvre
  qu'après coup. `draftToText` (relecture pour une nouvelle proposition,
  point 8) les inclut aussi, sans quoi une correction demandée à l'IA
  repartirait d'un texte amputé de ses gestes.
- **Contexte libre AVANT la première proposition** (JEP-254) : cliquer sur
  « Demander une proposition à l'IA » ouvre désormais une étape de saisie
  (« Précisions pour l'IA », facultative — sans gélatine, au chocolat noir
  plutôt qu'au lait…) plutôt que de lancer l'appel directement avec le seul
  nom du composant. Distinct de `consignes` (point 8, ci-dessus) : l'un
  précède la première proposition, l'autre corrige une proposition déjà vue
  — les deux coexistent sans se remplacer. `buildComponentContenu` gagne un
  paramètre `contexteLibre`, ajouté au prompt comme les autres lignes de
  contexte (rôle, dessert, format) ; `POST /api/projet/composant` le lit et
  le transmet, sans y toucher.
- **Un composant occupe un bloc contigu d'`order_index`** (`k × 100`), ce qui
  évite de renuméroter tout le projet à chaque rattachement. Seuls un
  déplacement ou une suppression redistribuent les blocs
  (`resequenceProjectSteps`). **Supprimer un composant passe obligatoirement
  par `clearComponentContent`** : les groupes d'ingrédients ne portent pas de
  `component_id` (ils s'apparient par `order_index`), donc supprimer les étapes
  seules laisserait des groupes orphelins qui se rattacheraient à l'étape d'un
  AUTRE composant à la première redistribution — les ingrédients d'une
  préparation réapparaîtraient sous une autre.
- **L'ordre des sources est imposé** (§5) : carnet → favoris → pâtissiers
  suivis → IA. Les trois portées sont donc interrogées **séparément** via
  `/api/recipes/picker` plutôt que fusionnées : c'est la portée qui a répondu
  qui décide du `source_kind`, donc du crédit d'auteur. La pertinence est
  obtenue en pré-remplissant la recherche avec le nom du composant.
- **Mode d'ajustement d'un composant choisi dès l'étape 3**
  (`recipe_project_components.scaling_mode` : `simple` = volume, `foncage` =
  surface, `aucun`). La colonne n'est que la **mémoire** du choix tant que le
  composant n'a pas de recette : c'est le `scaling_mode` des groupes
  d'ingrédients que lit tout le calcul. Il est donc reporté sur les groupes
  existants (`setComponentScalingMode`) et prime sur celui de la source à
  chaque copie ; vide, celui de la recette d'origine est gardé.
- **Les quantités ne sont pas recalculées ici, elles réutilisent la
  machinerie des fournées** (étape 5) : rapport des volumes ou des surfaces
  entre le moule de la recette source et le format visé (`moldMetrics`), puis
  application ligne par ligne selon le `scaling_mode` du groupe
  (`scalingCoef`) — une pâte à foncer suit la surface, un appareil suit le
  volume. Le `scaling_mode` de la recette source est donc **copié** avec le
  composant : le perdre ferait recalculer de travers tout ce qui n'est pas
  proportionnel au volume. Quand la géométrie ne tranche pas (pas de moule sur
  la source, composant proposé par l'IA ou saisi à la main), l'écran bascule
  sur `/api/scale-recipe`, la route d'ajustement en texte libre déjà en place,
  qui rend le coefficient **et** son explication en une phrase (§6.4). Cet
  ajustement individuel reçoit aussi le rôle du composant et la liste des
  autres préparations de l'assemblage (JEP-254) : sans eux, l'IA ne peut que
  comparer des moules, ce qui ne veut rien dire pour un insert ou une
  garniture, dont la quantité dépend de sa place dans le montage, pas d'un
  rapport géométrique avec sa recette source.
- **« Proposer le plan de montage » a été retiré** (JEP-254, essayé puis
  abandonné) : un seul appel IA proposait une quantité visée par composant
  d'après le format du dessert et le rôle de chacun, écrite dans
  `recipe_project_components.target_quantity` / `target_unit`. Trop
  approximatif à l'usage (une dimension déduite du contexte — même diamètre
  qu'une autre couche, couverture totale d'une surface — se faisait
  régulièrement écraser par des règles génériques par rôle, produisant des
  quantités trop faibles) : l'ajustement individuel par IA (`proposerIA`,
  ci-dessus) couvre mieux ce besoin, composant par composant. Les colonnes
  `target_quantity` / `target_unit` restent en base, inutilisées, comme
  avant leur introduction — une suppression réelle est une migration
  séparée, hors périmètre.
- **Perte en cuisine, par composant** (JEP-254) : ce qui reste sur le fouet,
  dans les bols, sur les cuillères réduit ce qui arrive réellement dans le
  dessert. Corrigée en **produisant un peu plus**, jamais en changeant la
  quantité visée : un pourcentage par composant (défaut 10 %, réglage de
  session, aucune colonne dédiée) vient gonfler le coefficient — et les
  coefficients surface/volume associés (`ScaleProposal.moldCoefs`), sinon une
  préparation qui fonce un moule n'en tiendrait pas compte. S'applique aux
  deux sources de proposition (format, IA) et **se recalcule en direct** : changer le pourcentage réécrit le coefficient à chaque frappe, depuis une base fixe mémorisée avant perte (`basesSansPerte`, jamais depuis le coefficient affiché, qui dériverait) : la dernière proposition, ou — **un coefficient saisi à la main devient la nouvelle base et remet la perte à 0 %** (c'est la décision de l'utilisateur), ou, page rechargée, le coefficient déjà appliqué. Le champ n'est donc jamais grisé.
- **Quantité d'origine affichée en italique** (JEP-254) : à côté du champ
  éditable de chaque ligne d'ingrédient, la quantité d'avant ajustement
  (`ingredients.base_quantity`) reste visible en italique tant qu'un
  coefficient l'a réellement changée — repère de contrôle après un
  ajustement (format, IA, ou coefficient saisi à la main), sans repasser par
  la recette source. Masquée quand elle vaut la quantité actuelle (facteur
  ×1, ou avant tout ajustement) pour ne pas doubler l'affichage pour rien.
- **`ingredients.base_quantity` porte la valeur d'origine**, et c'est elle —
  jamais la quantité affichée — que multiplie tout ajustement : sans ça,
  changer deux fois le coefficient multiplierait deux fois. Exactement le rôle
  de `batch_ingredients.base_quantity` côté fournée. Une ligne **modifiée à la
  main** voit sa `base_quantity` effacée : elle sort définitivement du recalcul
  global, comme une ligne `added` d'une fournée que `rescaleBatchIngredients`
  ne touche jamais. La colonne reste vide pour toutes les recettes ordinaires —
  seul le mode projet l'écrit.
- **Le récapitulatif consolide avec `mergeIngredients`**, la fonction de la
  fiche recette, et non une seconde implémentation : elle sait fusionner deux
  lignes du même ingrédient exprimées dans des unités différentes via la table
  de conversions, ce qui compte d'autant plus que les composants viennent de
  recettes différentes.
- **Un essai est une fournée du projet**, jamais un objet de plus (§7). Les
  fournées portent déjà les quantités réellement utilisées
  (`batch_ingredients.real_quantity`), les notes du jour J
  (`batches.commentaire_global`), l'avancement et la filiation d'un essai au
  suivant (`batches.source_plan_id`) : une table d'essais aurait dupliqué tout
  cela et créé une seconde source de vérité sur « combien j'ai vraiment mis ».
  Seul le verdict manquait — `batches.trial_verdict` (`to_review` / `ok` /
  `validated`). La fournée d'essai est créée avec le **même moteur** que celle
  d'une recette ordinaire (`lib/batch-write.ts`, extrait de `BatchWidget` pour
  être partagé), avec un facteur de **1** : les quantités du projet sont déjà
  celles du format visé, un second coefficient les fausserait.
- **Pas de « Reprendre ces quantités »** (retiré le 01/11/2026) : le bouton qui recopiait les quantités réellement utilisées d'un essai dans le projet (appariement par `batch_steps.source_step_id` → groupe d'ingrédients → nom, et `base_quantity` réécrite) a été ôté de `ProjectTrials`, et sa fonction `promoteTrialQuantities` supprimée : les quantités du projet se corrigent à la main avant de relancer une fournée. Il reste, par essai, le verdict, les retours et « Comparer » (tableau des quantités réelles de deux essais).
- **Une fournée d'essai porte « [Projet] » devant son nom** (JEP-403, `titreAvecProjet` / `PREFIXE_PROJET`, `lib/projects.ts`) : planning « Par jour » (`groupPlanningStepsByDate`), cartes « En cuisine » (en cours et terminées), en-tête de la fournée (`BatchView`, d'après `essaiProjet`). **Affichage seul** : `batches.recipe_title` n'est jamais modifié. Même prédicat que le reste de l'essai (`isProjectDraft`) : une fois le projet validé, la fournée redevient ordinaire et perd son préfixe.
- **Validation** (§8) : `projectValidationBlockers()` (`lib/projects.ts`)
  liste ce qui bloque — format non renseigné, composant non résolu — recalculé
  côté client à l'affichage ET reposé côté serveur avant l'écriture (un projet
  reste modifiable depuis plusieurs onglets). Aucun essai n'est requis. La
  validation écrit une **section d'assemblage final** (`writeAssemblyStep`,
  `lib/projects-write.ts`) — une étape ordinaire sans `component_id`,
  positionnée après tous les blocs de composants, listant leur ordre — puis
  bascule `project_stage` à `ready`. **`status` ne bouge pas** : la validation
  rend le projet utilisable comme une recette, elle ne la publie pas. Idempo-
  tente : revalider après un retour en brouillon remplace l'assemblage
  précédent (repéré par `component_id is null`) plutôt que d'en empiler un
  second.
- **Fournées envoyées dans la recette à la validation** (JEP-430). Un essai porte la marque **`batches.essai_projet`** (booléen, défaut `false`, posé par `psql`, nœud 216075, lu par `select('*')`, jamais nommé) : posée au lancement (`ProjectTrials`) et recopiée par « Refaire ». « Valider le projet » ouvre `ChoixFourneesValidation` (cases pré-cochées : essais jugés « Validée », `selectionInitialeEssais`) ; `validateProject(…, fourneesRetenues)` lève la marque des fournées choisies, qui deviennent des fournées classiques. **Les essais ne sont plus sur la fiche recette** : ni bloc `ProjectTrials`, ni « Mes fournées terminées » (`getRecipeCompletedBatches`), ni retours (`getRemarques`, option `essais`, vraie sur la page projet et sur une fournée d'essai), ni « Mes réalisations de cette recette ». Ils restent sur **la page du projet validé** (`/projets/[id]`, `ProjetValidePage` : résumé + essais, lecture seule), atteinte par « Voir le projet et ses essais » (`ProjectMarking`) ; En cuisine garde leur pastille « Essai ». **Le projet validé reste dans la portée « Projets »** du carnet (`isProjectValidated` : `ready` ou `dissolved`), étiqueté « Projet validé », tout en restant une recette de « Mes recettes ». Règle unique : `estFourneeEssai` (`lib/projects.ts`, testée) — colonne absente, une fournée d'un projet en cours vaut essai et toute autre fournée vaut fournée ordinaire (ancien comportement).
- **Réversibilité : « Rouvrir le projet »** (§8.5, 11/12/2026, sans ticket ;
  `components/projets/RouvrirProjet.tsx`, logique pure `etatReouverture` /
  `messageReouverture` dans `lib/projects.ts`, testée ; écriture `rouvrirProjet`,
  `lib/projects-write.ts`). Un seul geste, quatre portes, propriétaire seul :
  action du rail et de la feuille « Actions » de la fiche (`RecetteToc`, props
  `kind` / `projectStage`), bandeau du projet sur la fiche (`ProjectMarking`),
  bouton de la page du projet validé, picto `construction` sur la carte du
  carnet (`MineCard`). **Projet `ready` en brouillon ou refusé** : confirmation
  large (focus sur « Annuler ») qui dit ce qui se passe, puis `ready → wizard`
  (filtres `kind`, `project_stage = 'ready'` et statut posés sur l'écriture
  même) et ouverture de `/projets/<id>`. Les fournées envoyées dans la recette
  à la validation **redeviennent des essais** : la validation pose
  `batches.essai_leve_a_validation` (booléen, défaut `false`, posé par `psql`,
  nœud 216075) avec `essai_projet = false`, la réouverture remet `essai_projet`
  et efface la marque — seules ces fournées-là ; celles lancées depuis la fiche
  après la validation restent ordinaires. Colonne absente : la validation lève
  sans marque, la réouverture ne restaure rien et la confirmation n'en parle pas.
  La section d'assemblage reste, la prochaine validation la remplace.
  **Recette publiée ou en modération** : le même bouton devient « Dupliquer
  pour retravailler » — `duplicate_recipe`, puis la copie (privée, brouillon)
  repasse en `wizard` et s'ouvre en page projet ; la recette d'origine ne
  bouge pas (pour la rouvrir elle-même, la repasser d'abord en brouillon).
  **Projet dissous** : aucun bouton, le bandeau dit pourquoi.
- **Marquage sur la fiche** (§8.4, `ProjectMarking`) : discret, affiché pour
  `ready` **et** `dissolved` — les crédits d'auteur (§9) survivent à la
  dissolution, seule la vue par composants (liée aux étapes) s'y perd. La
  liste des crédits (`getProjectCredits`) est protégée par la policy RLS
  « propriétaire ou recette publiée » posée au socle : rien à refiltrer côté
  application. Un lien vers une recette source supprimée ou dépubliée reste
  affiché en texte (le nom de l'auteur ne disparaît jamais), `sourceRecipeId`
  devenant `null` par la FK `ON DELETE SET NULL`.
- **Essais après validation** (§7.5) : plus sur la fiche recette depuis JEP-430 — sur la page du projet validé (`/projets/[id]`), `ProjectTrials` avec `canLaunch={false}` (lancer une fournée passe par le geste normal de la fiche, `BatchWidget`).
- **`duplicate_recipe` recopie les composants** et la correspondance ancien →
  nouveau composant sur les étapes : un duplicata est une vraie variante du
  projet. Sans ça, dupliquer puis publier effaçait les crédits.

## Mode projet — page « vue recette »

**Seule présentation du mode projet depuis le 15/10/2026** : `/projets/[id]`
(`components/projets/v2/ProjectV2.tsx`), pour tous les membres qui ont le droit
`mode_projet`. Elle a d'abord été une version d'essai réservée aux admins
(`/projets/[id]/v2`), à côté d'un parcours guidé en onglets (`ProjectWizard`)
désormais **supprimé** ; le dossier `v2/` garde son nom par commodité. Le projet s'y lit comme la recette
qu'il deviendra — une seule colonne, les blocs de la recette dans l'ordre de
l'éditeur, entre lesquels s'intercalent les blocs « Atelier projet »
(intention, structure, quantités, validation) sur un fond plus clair.

- **Bascule sans migration** : l'ancien parcours lisait et écrivait les mêmes
  colonnes. `/projets/[id]/v2` n'est plus qu'une redirection vers
  `/projets/[id]` (liens déjà distribués). `/projets/nouveau` mène toujours à
  `/projets/<id>` (plus de `?ia=1`, que seul l'ancien parcours lisait).
- **Droit `mode_projet` perdu** (rétrogradation) : la page rend
  `ProjectReadOnly`, lecture seule, jamais un renvoi vers la fiche recette.
- **Redemander une proposition de l'IA** : dès que le projet a un format ou des préparations, le bouton du bloc « Intention » devient « Redemander une proposition (IA) » (secondaire) et demande confirmation (nombre de préparations remplacées et conservées). La nouvelle proposition remplace le format et les préparations **« À résoudre »** ; celles qui ont déjà leur recette sont conservées (travail réel), puis les blocs d'étapes sont redistribués (`resequenceProjectSteps`) avant l'insertion des nouvelles.
- **Ordre : Intention → Format → Structure → Le dessert** (JEP-403 : le format remonte juste sous l'intention, les quantités de chaque préparation en dépendent). « Structure » s'ouvre dès qu'une intention OU un format est renseigné (`projectV2BlockStates`, paramètre `intent`).
- **Nombre de parts facultatif pour un format en moule** (JEP-403) : vide, il est estimé par `estimerParts` (`lib/projects.ts`, testé — environ 40 cm² par part pour un rond ou un cadre, une tranche de 3 cm pour une bûche, une part par empreinte, × nombre d'exemplaires), proposé en filigrane du champ et **enregistré dans `servings`** (donc affiché ensuite comme une saisie). Seul le format libre l'exige. Même estimation à la création du projet quand l'IA ne donne pas de parts (`/api/projet`).
- **Rôle d'une préparation : facultatif, il ne sert qu'à l'IA** (proposition de recette et ajustement des quantités) — dit en infobulle et sous la liste (`ROLE_AIDE`). Rôle `Assemblage` (`ROLE_ASSEMBLAGE`, hors `COMPONENT_ROLES` pour que l'IA ne le propose pas) : « Ajouter une étape d'assemblage » (`addAssemblage`, `useProjectComponents`) crée une préparation **sans recette ni ingrédient**, résolue d'emblée (une étape à son nom), et ouvre son édition. Ni « Choisir une autre recette », ni « Retirer la recette », ni volet « Ajustement des quantités », ni case « Quantités vérifiées » (`sansIngredient` de `projectTodo`). Un projet qui en porte une ne reçoit plus la section d'assemblage automatique à la validation (`writeAssemblyStep`).
- **Recherche d'une recette de base : mot à mot** (JEP-403, `motsRecherche`, `lib/recherche-mots.ts`, testé) : la saisie est découpée en mots significatifs (mots vides ignorés, radical sans s/x final), chacun doit figurer dans `title_norm` (un `ilike` par mot, ET) — « tarte chocolat » trouve « Tarte au chocolat ». Vaut pour `/api/recipes/picker`, donc aussi pour le remplacement d'un ingrédient.
- **Intention repliée : le texte saisi reste visible** (15/11/2026, sans ticket) : `ProjectV2Block` accepte une prop `resume`, affichée seulement quand le volet est replié (`group-open:hidden`, pur CSS) avec un picto `edit` qui ouvre le `<details>` (`d.open = true`, la valeur `open` côté React ne change pas, rien ne se referme au re-rendu). **Le rappel vit DANS le `<summary>`** (JEP-403) : un `<details>` fermé n'affiche que son `<summary>`, placé en frère il restait invisible ; un bouton dans un `<summary>` ne le fait pas basculer, d'où l'ouverture à la main. **Le picto précède le texte**, qui a la taille du picto (20 px, `leading-7`). Seul le bloc « Votre intention » la fournit (`project.intent`, 4 lignes au plus, texte entier en infobulle) ; c'est le texte **enregistré**, pas une saisie en cours.
- **Blocs verrouillés : un lien vers ce qui les débloque** (15/11/2026, sans ticket) : « Étapes », « Liste complète des ingrédients », « Ustensiles, difficulté et temps » et « Conseils et source » portent, sous « Disponible dès qu’une préparation a sa recette. », un lien « Choisir une recette → » (`lienVerrou` de `ProjectV2Block`) qui défile (`allerA`) jusqu'à la carte (`prep-<id>-recette`, posée sur le `<li>` de `ProjectStructureList`, nom de la préparation en haut) de la première préparation « À résoudre », à défaut jusqu'à `bloc-structure`. Il défile seulement : choisir la recette reste un clic du membre. Aucun lien tant que « Structure » est lui-même verrouillé ; « Structure » et « Validation » gardent leur simple phrase.
- **Ajustement des quantités dans chaque préparation** : plus de bloc « Ajustement des quantités » en v2. Le bloc « Étapes » ouvre sur `DessertVise` (rappel du dessert visé), puis chaque préparation résolue porte un volet replié « Ajustement des quantités · ×coef » qui rend `QuantitiesStep` avec `componentId` (une seule carte, sans intro ni nom ; le calcul connaît toujours les autres préparations). Un seul coefficient par préparation, comme en base (`recipe_project_components.scale_factor`) — jamais par étape.
- **Le coefficient d'une préparation ignore « aucun »** (10/11/2026, `coefPreparation`, `lib/projects.ts`) : dans un projet, le coefficient est un choix explicite du pâtissier pour adapter la recette de base à SON dessert ; il s'applique donc à toutes les lignes, quel que soit le mode d'ajustement copié de la recette source. Auparavant `scalingCoef` rendait ×1 pour « aucun » : le coefficient s'enregistrait dans l'en-tête sans changer aucune quantité. Le mode ne sert plus qu'à départager surface et volume d'une proposition d'après le format, et garde son sens pour les fournées futures de la recette validée (`scalingCoef` inchangé). **Mode affiché et modifiable en tête du bloc « Ingrédients de l'étape »** (JEP-432 : il était sous le titre, parmi les gestes ; `selecteurAjustement`, `ProjectV2`, prop `ajustement` de `RecipeStep`) : même libellé et mêmes choix que l'éditeur de recette (« Ajustement des quantités de cette étape », `SCALING_OPTIONS`), écrit sur le groupe d'ingrédients de l'étape (`ingredient_groups.scaling_mode`) ; pas de sélecteur pour une étape sans ingrédient, et plus de rappel dans le volet « Ajustement des quantités » (il prêtait à confusion). Une ligne sans quantité d'origine prend sa quantité affichée comme base (`baseDeLigne`) au lieu d'être ignorée. L'IA ne reçoit plus « ne doit pas être ajustée » pour « aucun ».
- **Recherche d'une recette de base : cinq portées cochables, les mêmes qu'au remplacement d'un ingrédient** (`PICKER_SCOPES`, `lib/projects.ts`) : Mes recettes (non brouillons), Mes brouillons, Mes favoris, Mes abonnements, Toutes les recettes. Défauts : remplacement d'ingrédient = recettes + brouillons + favoris ; mode projet = les cinq cases cochées à l'ouverture, « toutes » comprise (JEP-359). Le mode projet interroge **une portée à la fois**, dans l'ordre carnet → brouillons → favoris → abonnements → toutes : la première qui trouve la recette décide du crédit (`PICKER_SCOPE_KIND` : recettes et brouillons = `own`, « toutes » = `community`, libellé « Communauté »). `source_kind = 'community'` suppose qu'aucun CHECK de la base ne l'interdise.
- **Aperçu d'une recette avant de la choisir** (`ComponentResolver`, mode `apercu`) : l'œil (`visibility`) de chaque résultat ouvre, dans la même fenêtre, ce que la copie écrirait (`planComponentCopy`, rendu par `RecipeStep`, sans photos — la copie ne les lit pas), sous un bandeau `sticky bottom-0` (jamais `fixed` : le conteneur défilant a un `backdrop-blur`, qui devient le repère du `fixed` et le fait défiler avec le contenu) « Annuler » (retour à la liste, recherche et cases conservées — la croix de l'en-tête fait la même chose pendant un aperçu, `fermerApercu`) / « Sélectionner » (même geste que « Ajouter », mêmes crédits). Remplace l'ancien lien vers un nouvel onglet. Le remplacement d'un ingrédient (`IngredientExpandDialog`) garde son lien d'origine.
- **Recherche d'une recette : indicateur local, étiquettes statut + note** (`ComponentResolver` et `IngredientExpandDialog`). Pendant une recherche, la zone des résultats s'atténue sous le fouet (`components/SearchResultsBusy.tsx`, délai 120 ms) — jamais le plein écran, qui cacherait le champ en cours de frappe ; c'est la seule exception au « jamais d'indicateur local » du spinner. Chaque ligne porte la pastille de statut (Brouillon / Publiée / En attente / Refusée / Privée) et la note `4.5/5 (12)`, absente sans avis (`components/recipe/PickerStatusBadge.tsx`, partagé par les deux fenêtres).
- **Filtre par tags dans la recherche d'une recette de base** (`ComponentResolver`, `components/projets/TagFilter.tsx`) : pastilles retirables + « + Ajouter un tag » (recherche sans accents), sans création de tag. **Aucun tag n'est présélectionné** (JEP-359 : « Recette de base » l'était, ce qui masquait la plupart des recettes) ; la recherche s'ouvre sans filtre. `/api/recipes/picker` accepte `tags=<ids numériques>` (5 au plus) : la recette doit les porter **tous**, filtré en SQL par un embed `recipe_tags!inner` aliasé par tag (`t0`, `t1`…) — jamais par une liste d'identifiants de recettes (414). Sans le paramètre, la route se comporte comme avant : le remplacement d'un ingrédient n'est pas concerné. Liste vide avec un tag actif : le message invite à le retirer.
- **Enregistrement AUTOMATIQUE du projet** (JEP-403, `ProjectV2`, `components/projets/v2/sections.ts`) : **plus aucun bouton « Enregistrer » de section** (intention, nom et description, format, photo, catégories, ustensiles / difficulté / temps, conseils, photos d'étape). Un projet étant une recette dès sa création, « brouillon » n'est pas un statut à poser : c'est ce qui est **déjà écrit en base**. **Chaque éditeur déclare au registre** (`useRegisterSection`) s'il a une modification en attente (`dirty`), l'empreinte de sa saisie (`signature`) et sa fonction d'enregistrement `save({ silencieux })` (qui renvoie `true` si l'écriture a réussi). Le registre (`useSectionRegistry({ auto })`) écrit **2 s après la DERNIÈRE modification** (la frappe repousse l'échéance), **en silence** : `mutate(…, { silent: true })` (`lib/use-mutation.ts`) ne lève ni voile (`busy` reste faux : un champ en cours de frappe garde son focus, ce qu'un `disabled={busy}` lui aurait retiré), ni alerte modale, ni resynchronisation. Les écritures passent par **une file** (jamais deux en parallèle) ; en mode silencieux un échec n'arrête pas les autres sections. **Pas de boucle sur un échec** : l'enregistrement n'est replanifié que quand la signature CHANGE, ou au clic sur « Réessayer » (qui, lui, affiche le message d'erreur). Il part aussi dès que l'onglet passe à l'arrière-plan (`visibilitychange`) et au démontage de la page. **Référence de « modifié » = une empreinte tenue localement** (posée à l'ouverture, puis à chaque écriture réussie : `intentEnregistree`, `identiteEnregistree`, `formatEnregistre`, `base` de chaque éditeur), **jamais les props** : le rendu serveur n'est resynchronisé qu'après coup. **Resynchronisation différée** (`resynchroQuandLibre`, `refreshSilencieux`, hors `busy`) : après des écritures silencieuses réussies, le rendu serveur est relu **seulement quand aucun champ de saisie n'a le focus ET qu'aucune section n'attend d'être écrite** — certains éditeurs sont remontés quand leurs données changent (clés), ce qui effacerait une saisie non enregistrée. **Format incomplet** (nombre de parts manquant…) : en automatique ce n'est pas une erreur, la section reste « en attente » sans message ; au geste explicite le message s'affiche. L'avertissement « quantités à recalculer » après un changement de format n'est plus une fenêtre en mode automatique : le point apparaît dans « Reste à faire ». **Sous « connexion en tant que » en lecture seule, l'automatique est coupé.** Photos de l'étape et photo d'en-tête : les photos déposées **remplacent les data-URL** du brouillon local une fois écrites (rien n'est redéposé deux fois), et `PhotosEtapeProjet` n'est plus remonté à chaque changement d'URL (clé = identifiant d'étape). Le rail (« Quitter » / « Enregistrer maintenant » / « Valider ») reste : `saveAll` rappelle les `save` existants un à un et **s'arrête à la première qui échoue** au geste explicite ; « Quitter » écrit d'abord ce qui attendait, et ne demande quoi faire qu'en cas d'échec. Le rail porte, de haut en bas, « Quitter » (sans question si tout est écrit, sinon fenêtre « quitter sans enregistrer » / « enregistrer et quitter »), « Enregistrer le brouillon » (grisé s'il n'y a rien à écrire), « Valider le projet » (**enregistre d'abord** ce qui est en attente, puis valide : la validation lit la base, pas les champs), Une pastille en tête de page dit « Tout est enregistré » ou liste les sections modifiées. **Format : l'état « modifié » compare à l'empreinte du dernier enregistrement** (`formatEnregistre`), jamais aux props — le format affiché est déduit de la base (`deduceProjectFormat`) et pourrait différer de la saisie, d'où une modification fantôme permanente. **Limite connue** : un `beforeunload` protège la fermeture / le rechargement de l'onglet, mais les clics sur les liens de l'en-tête ne sont pas interceptables en App Router — seul « Quitter » protège la navigation interne. Ajouter un éditeur de section impose de l'enregistrer au registre, sinon il échappe au rail.
- **Le rail se pose sous l'en-tête du site, il n'est pas centré** (`.recipe-toc`, `app/globals.css`) : `top` et `max-height` tiennent compte de `--site-header-h` (72 px par défaut, à ajuster si l'en-tête change de hauteur). Centré dans la fenêtre, un rail haut (beaucoup de préparations + « Reste à faire » + pied d'actions) passait son sommet sous l'en-tête `z-50` : « Intention » devenait invisible et inatteignable, la liste défilant à l'intérieur sans jamais le ramener. Vaut pour `/creer` et la relecture, qui partagent ce rail.
- **Ustensiles triés, difficulté en maryses** (`OrganisationEditor`) : la liste des ustensiles s'affiche et s'enregistre **par ordre alphabétique** (`trierUstensiles`, sans accents ni casse — lignes vides en fin de liste, tri appliqué à la sortie du champ pour ne pas faire sauter la ligne en cours de saisie ; la référence « modifié » est triée elle aussi). La difficulté se choisit en cinq `MaryseIcon` comme dans `/creer` (niveau le plus proche au référentiel, second clic sur le niveau atteint = effacer).
- **Changer le format ne recalcule jamais les quantités — il le signale.** Un recalcul automatique écraserait les lignes modifiées à la main, les coefficients fixés par l'IA et les modes d'ajustement par étape. Chaque « Appliquer » d'un ajustement pose donc sur sa préparation l'**empreinte du format** pour lequel il a été calculé (`recipe_project_components.scale_format_key`, `projectFormatKey`, `lib/projects.ts` : type, moule, dimensions, nombre, parts). `quantitiesStale` compare au format enregistré : différent = « à recalculer » (volet « Ajustement des quantités » et encadré de `QuantitiesStep`, liste dans « Essais et validation », confirmation à « Valider »). **Sans empreinte** (ajustement antérieur à la colonne, ou migration pas jouée) on ne marque rien — se taire plutôt qu'alerter à tort — mais le message qui suit l'enregistrement du format (`signalerQuantites`) compte quand même les préparations dont le coefficient diffère de ×1. L'empreinte s'écrit **à part** de l'ajustement, en ignorant l'échec : colonne absente, l'ajustement réussit quand même, et la lecture (`select('*')`) ne casse pas. Cas à connaître : sans ce garde-fou, la recette validée annonce « pour le format X » alors que ses quantités sont celles d'un autre — une fournée dans un autre moule se calcule alors à partir du format déclaré et se trompe sans le dire. **Un coefficient réappliqué sans refaire « Proposer » perd la distinction surface / volume** (`moldCoefs` n'est pas stocké) : toujours enchaîner « Proposer » puis « Appliquer ».
- **« Proposer d'après le format » refuse de comparer du poids à des parts** (`scaleIncompatibility`, `uniteMasseVolume`, `lib/projects.ts`) : une recette dont le rendement est en g / kg / ml / l, face à un format en parts ou en moule, donnait un rapport absurde (630 g → 8 parts = ×0,01), écrit ensuite dans les quantités. Aucun coefficient n'est proposé, le champ n'est pas rempli, et l'alerte explique et renvoie vers « Ajuster avec l'IA » ou la saisie. Le bouton ne peut pas être grisé d'avance : la recette source n'est lue qu'au clic. **Seules les unités connues de masse ou de volume sont refusées** ; une unité vide ou inattendue garde le rapport direct, faute de pouvoir trancher. Moule contre moule inchangé.
- **Crédits d'« Ajuster avec l'IA » restants, à côté du bouton** (`QuantitiesStep`, prop `quotaAjustementIA`) : « Il vous reste 90 crédits IA ce mois-ci » (JEP-405 : une dotation commune à l'import, à l'ajustement et au mode projet — plus de compteur par fonction), lu par les deux pages du mode projet (`checkQuota(…, CLE_CREDITS_IA)`, affichage seulement, seulement si le droit existe). Le bouton annonce son coût (« · 1 crédit IA ») et se grise quand le solde ne le couvre pas (même infobulle que `BatchWidget`) ; la garde réelle reste `reserverCredits` dans `/api/scale-recipe`. La page ne relit le quota qu'à son rendu : le décompte monte localement après chaque ajustement réussi (`iaConsommes`, remis à zéro quand le serveur rend un `usage` à jour). Lecture absente ou en échec : rien d'affiché, bouton actif. Mise en page : rangée 1 = les deux boutons + ce texte ; rangée 2 dessous = PERTE (%) et COEFFICIENT (libellés `w-24`, champs `w-24`, donc alignés) + « Appliquer ».
- **Ajustement d'une préparation dans un dessert monté** (lot 2, 20/12/2026, `ProjectQuantities`) : dès que le projet a une autre préparation à ingrédients (`autresPreparations`), « Ajuster avec l'IA » envoie aussi `assemblage` à `/api/scale-recipe` (masses actuelles des autres préparations, texte des étapes d'assemblage — préparations au rôle `Assemblage` ou étapes sans composant —, intention du projet) ; l'invite ajoute `REGLES_ASSEMBLAGE`, qui partage la géométrie des rôles avec les fournées (`ROLES_GEOMETRIE` : fond, insert, remplissage, fonçage, accompagnement ; un décor poché suit la surface × la hauteur réelle, une épaisseur donnée est un minimum, jamais de taux de vide inventé). Même modèle et même coût qu'un dessert à couches (Sonnet, 2 crédits), affichés sur le bouton. « Proposer d'après le format » ajoute un avertissement à sa justification quand la préparation (hors fonçage) n'est pas seule dans le dessert : le rapport des moules suppose qu'elle le remplit seule. Le chef IA suit les mêmes règles (invite v3, ci-dessous).
- **Écarts d'essai rappelés dans le volet d'ajustement** (`EcartsPreparation`, `DerniereFois.tsx`, prop `ecarts` de `QuantitiesStep`) : au-dessus de la justification, un encadré « Retours de mes fournées d'essai » liste, par étape de la préparation, la « Quantité obtenue » du dernier essai (épinglée seulement, auteur seulement) avec le coefficient qu'elle appelle. Le bouton « Reprendre ce coefficient » **n'applique rien** : il reporte dans le champ COEFFICIENT la valeur cumulée (coefficient de la préparation × coefficient de l'écart, `saisirCoefficient`, perte remise à 0 %) ; le membre relit, ajuste, puis clique lui-même sur « Appliquer » (choix des lignes manuelles compris). Masse non convertible : coefficient seulement indiqué, sans bouton.
- **Dessert visé et commentaires dans le volet d'ajustement** : `QuantitiesStep` rappelle, sur une ligne en tête du volet d'UNE préparation (`componentId` fourni), le dessert visé (nom, format, parts) — les coefficients en dépendent et la carte complète (`DessertVise`) est loin au-dessus. Les lignes d'ingrédients affichent leur commentaire (`ProjectLine.comment`, lu dans `ingredients.comment`) en italique après le nom : c'est ce qui distingue deux lignes du même ingrédient.
- **Volet d'ajustement : justification au ras du coefficient, rendement d'origine en lignes.** Le cadre qui explique le calcul (`prop?.reason || c.scaleReason`) est posé juste au-dessus de la rangée PERTE / COEFFICIENT / « Appliquer » qu'il commente, non plus en tête du volet. Le rendement de la recette d'origine (`sourceYield`) est découpé par `lignesRendement` (`lib/projects.ts`) : une phrase par ligne, « Perte de réalisation » à part ; affichage seul, la valeur stockée n'est pas touchée.
- **Lignes du volet d'ajustement : origine, coefficient, « manuel »** (JEP-403, `QuantitiesStep`). En-têtes « Origine » (calé à droite) et « Ce dessert » (centré sur le champ seul) ; chiffres des champs calés à droite (`tabular-nums`). **Origine toujours affichée**, plus pâle quand elle égale la quantité actuelle (×1) : la base enregistrée, sinon la quantité elle-même tant que la ligne n'a pas été retouchée. **Pastille de coefficient par ligne, calculée à l'affichage** (quantité ÷ origine), jamais stockée. **Pastille « manuel »** (rose du site, `secondary-container`, champ à liseré `secondary`) sur une ligne retouchée à la main.
  **Une ligne retouchée GARDE sa base** (`setLineQuantity`, `lib/projects-write.ts`) : c'est le drapeau **`ingredients.quantity_manual`** (booléen, défaut `false`, posé par `psql` sur le nœud 216075 — lu par `select('*')`, `ProjectLine.quantityManual`), non plus une base vide, qui sort la ligne du recalcul — l'origine reste donc affichable sur une ligne manuelle. Une préparation jamais ajustée (×1) dont une ligne sans base est retouchée enregistre la quantité d'avant comme origine. **Colonne absente** : repli sur l'ancien mécanisme (base effacée), rien ne casse. `lignesManuelles` (`lib/projects.ts`, pur et testé) dit quelles lignes sont manuelles : le drapeau, ou l'ancien marquage (base vide dans une préparation ajustée dont `manually_adjusted` est posé — ces lignes ont **perdu leur origine**, la quantité actuelle leur sert de base).
  **« Appliquer » demande quoi faire des lignes manuelles** (`ChoixLignesManuelles`, fenêtre portée dans `document.body`) : chacune est listée avec une case, **cochée par défaut**, « quantité actuelle → quantité avec le nouveau coefficient ». Cochée, la ligne repasse au calcul (origine × coefficient, drapeau levé) ; décochée, elle garde quantité, base et drapeau (`applyComponentScale`, paramètre `ignorer`), et `manually_adjusted` reste posé. « Annuler » n'écrit rien. Pas de retour au calcul d'un clic hors de cette fenêtre.

- **Totaux sous « Origine » et « Ce dessert »** (JEP-403, `QuantitiesStep`) : case « Afficher le total des ingrédients » sous la liste des lignes, **même réglage** que le mode Préparer et la vue des étapes (`useTotalEtape`, navigateur, rien en base). Cochée, une ligne « Total » (masse en g, `formatMasse`) s'ajoute sous chaque colonne, par le référentiel quand l'écran fournit `estimerMasse` (un lait en ml compte) ; une ligne sans conversion est **nommée** (« Hors total »), et une ligne manuelle d'origine inconnue est nommée aussi (non comptée dans le total d'origine). `origineDe` est la règle unique de la colonne « Origine », partagée par les lignes et le total.
- **Volet d'ajustement : « Recette d'origine » en tête, complément replié** (JEP-403, `QuantitiesStep`) : la première ligne est la provenance (« Communauté · Titre », lien vers la recette, plus d'œil), puis la **première ligne seule** du rendement d'origine avec un chevron « Voir plus » qui déplie le reste (`lignesRendement`) et « Poids des ingrédients de la recette d'origine » (suivi de « → N g pour ce dessert » si l'ajustement l'a changé). Replié par défaut, état non mémorisé. Le « ×coef » de l'en-tête de carte a disparu pour une préparation (déjà dans le titre du volet) ; il reste sur la carte autonome (`componentId` absent). « Ajusté à la main » reste affiché sous le titre quand c'est le cas.
- **Planning « Par jour » : le titre d'une étape ouvre la fournée en mode Pâtisser, positionnée sur l'étape** (`PlanningDayView`, `/fournee/<id>?mode=patisser#etape-<id>`, ancre lue par `PatisserBody`) ; les deux pictos à droite restent, Préparer (`checklist`) et Pâtisser (`skillet`).
- **Planning : la même frise que la fiche recette** (`components/recipe/PlanningTimeline.tsx`, rendu pur partagé avec `app/recette/[id]`) : une colonne par jour, ronds numérotés reliés par un trait, titres d'étape en gras ; la v2 la montre dès qu'il y a plus d'un jour, avec la note « Le jour de chaque étape se règle dans « Modifier cette préparation » ». Ne pas recoder une seconde présentation.
- **« Reste à faire » : ce que la base constate, ce que seul le membre confirme** (`projectTodo`, `lib/projects.ts` ; panneau `components/projets/v2/ProjectTodo.tsx`, sous l'en-tête). Jauge « n / total », « prochain geste » et liste regroupée par préparation, chaque ligne menant au bloc concerné. Deux sortes de points : ceux **constatés** (intention, nom, format, préparations ajoutées, recette choisie, quantités à recalculer après un changement de format) se cochent d'eux-mêmes ; ceux que **seul le membre peut confirmer** — « étapes relues » et « quantités vérifiées », par préparation — sont des cases. **La case range une empreinte du contenu vérifié** (`recipe_project_components.checked_steps_key` / `checked_quantities_key`, `empreinteEtapes` / `empreinteQuantites`), jamais un simple booléen ni une date : la vérification vaut tant que l'empreinte courante est la même, et passe à « à refaire » dès que les étapes (texte, temps, jour, astuces) ou les quantités (lignes, coefficient) changent — **sans qu'aucun chemin d'écriture ait à décocher quoi que ce soit**, donc sans oubli possible. Une case de quantités ne se coche pas tant que les quantités sont calculées pour un autre format. Sans les deux colonnes (migration pas jouée, `checksAvailable` faux), les cases sont masquées et le reste fonctionne ; la lecture passe par `select('*')`, comme `scale_format_key`. Migration par `psql` sur le nœud 216075 (DDL sur une table existante, hors de portée de pgweb).
  **Le panneau est monté deux fois** : en haut de page (porteur de l'ancre `reste-a-faire`, cible du sommaire) et juste avant « Essais et validation » (sans `id`, pas de second lien au sommaire). Mêmes `todo`, même `basculerVerif` : un seul calcul, donc synchronisés d'office ; seul l'état ouvert / replié est propre à chaque exemplaire.
  **Volets « quantités » et « étapes » : ouverts tant que non vérifiés, repliés s'ils le sont — fixé au chargement seulement** (`ouvertAuChargement`, `ProjectV2`) : l'état « vérifié » est lu une fois au premier rendu (chargement ou réouverture de la page) puis gardé dans un `useRef` ; comme la valeur de `open` ne change plus d'un rendu à l'autre, React ne referme pas un volet ouvert ou fermé à la main. **Cocher la case replie son volet** (JEP-403, `basculerVerif` : `open = false` posé sur le DOM après l'écriture, jamais par la prop ; si la case cochée est celle du pied du volet, la page revient sur son en-tête). **Filet après rendu** : un effet de `ProjectV2` referme aussi le volet dès qu'un point passe à « fait » (état précédent → `fait`), sur l'élément présent après la resynchronisation — le geste immédiat de `basculerVerif` portait sur un nœud que le rendu pouvait remplacer (« étapes relues » coché depuis le panneau du haut laissait le volet ouvert). Décocher ne rouvre rien. Le bandeau « Ajustement des quantités » affiche « · Vérifié » quand la case l'est.
  **« Étapes relues » après une modification** (JEP-403) : si les étapes étaient relues et que « Modifier cette préparation » change leur contenu, `ComponentResolver` (prop `etapesRelues`) relit l'empreinte en base (`cleEtapesComposant`, `lib/projects-write.ts`) et demande s'il faut les garder relues ; oui = `checked_steps_key` réécrite. Les étapes de chaque préparation sont dans un `<details>` porteur de l'ancre `prep-<id>-etapes` (le lien du « Reste à faire » l'ouvre, `allerA`) ; sans étape, l'ancre reste sur le bloc de la préparation. Sans les colonnes de vérification : étapes ouvertes, quantités repliées.
  **Les cases se posent aussi au bas du contenu qu'elles valident** (`components/projets/v2/VerifCase.tsx`) : « Quantités vérifiées » sous la note du volet « Ajustement des quantités » (`QuantitiesStep`, prop `pied`), « Étapes relues » sous les étapes de la préparation — même point, même empreinte que dans le panneau : cocher ici ou là revient au même. Dans le panneau, « quantités » vient avant « étapes ». Le sommaire de gauche porte une entrée « Reste à faire (n/total) » en tête (ancre `reste-a-faire`). **Chaque point mène à l'ancre de SA préparation** (`prep-<id>-recette` dans « Structure », `prep-<id>-etapes` et `prep-<id>-quantites` dans « Étapes ») — jamais à l'ancre du bloc, qui ramenait toujours à la première préparation ; un volet replié qui porte l'ancre (« Ajustement des quantités ») est ouvert au clic.
- **État « à refaire » = case vide, libellé en rouge** (`VerifCase`, `ProjectTodo`, JEP-403) : plus de picto `history`, la case reste cochable (revalide). **Le panneau du haut n'est pas affiché à la création** : tant qu'aucune préparation n'a sa recette (`states.etapes.unlocked` faux), ni le panneau ni l'entrée « Reste à faire » du sommaire ; l'exemplaire du bas (avant « Essais et validation ») reste.
- **Icônes du sommaire du projet** (`BLOCS`, champ `icon`) : Intention = `target`, Essais et validation = `science`, Structure garde `construction` (le picto « Atelier projet »). Le champ s'appelle `icon` et non `icone` : `scripts/material-symbols.mjs` ne lit que `icon:` pour ajouter un nom à la police.
- **Rechargement : retour sur la préparation lue, pas sur les mêmes pixels** (20/12/2026, `usePositionAuRechargement`) : au rechargement, un volet « Étapes » relu se replie et un conseil traité disparaît, la page raccourcit et le navigateur la restaurait sur la préparation suivante. À `pagehide`, le repère le plus PROCHE de la ligne de lecture est gardé dans `sessionStorage` : élément qui la contient (son haut) ou qui finit juste au-dessus (son bas), parmi les ancres (`etape-<id>`, volets `prep-<id>-…`, blocs) et l'en-tête de chaque préparation du bloc « Étapes » (`data-position`) — un repère lointain (haut du bloc « Étapes ») laissait les volets repliés entre lui et la ligne décaler le retour d'une préparation entière ; un volet retrouve l'état ouvert ou fermé qu'il avait ; au retour, seulement si la navigation est un rechargement, ses volets sont rouverts et la page s'y replace (`history.scrollRestoration = 'manual'`) ; la position est **tenue pendant 4 s** (replacée à chaque changement de taille de la page et à chaque image chargée, `ResizeObserver` + `load` en capture), car photos et volets qui se replient au-dessus déplacent la page après le premier rendu, et le premier geste du membre (molette, doigt, touche, clic) rend la main. Une arrivée par un lien n'est pas touchée.
- **Le sommaire ouvre le volet « Étapes » avant de défiler** (`onNavigateToStep` de `RecipeToc`, branché dans `ProjectV2`) : les étapes d'une préparation vivent dans un `<details>` qui se replie dès qu'elles sont relues ; sans le rouvrir d'abord, la cible n'avait aucune position et le défilement se calait sur la préparation suivante. Le volet reste ouvert ensuite.
- **Volets repliés au chargement quand le travail est fait** (`repliesInitiaux`, `ProjectV2`, mêmes règles que `ouvertAuChargement` : calculé UNE fois au premier rendu, gardé dans un `useRef`, jamais recalculé — la valeur de `open` ne bouge plus, donc rien ne se referme sous le doigt) : **« Reste à faire »** (les deux exemplaires) se replie sur sa seule ligne de jauge quand tous les points sont faits ; **« Votre intention »** quand elle est écrite ; **« Structure »** quand le projet a des préparations et que toutes ont leur recette choisie. Un bloc repliable (`ProjectV2Block`, prop `replie`, seulement s'il est ouvert au sens `unlocked`) garde son titre en en-tête de `<details>` ; `allerA` (« Reste à faire ») rouvre le bloc ou la préparation qui porte l'ancre. **« Reste à faire » se replie aussi en direct** : au moment où le dernier point passe à « fait » (transition détectée dans `ProjectTodo`, volet piloté par `open` + `onToggle`), jamais à chaque rendu — le membre qui le rouvre garde la main. Intention et Structure ne se replient qu'au chargement. **« Liste complète des ingrédients » et « Ustensiles, difficulté et temps » sont toujours repliés au chargement** (consultation : on les ouvre à la demande ; l'éditeur d'ustensiles reste monté, donc le registre d'enregistrement fonctionne replié). **Le sommaire de gauche rouvre un bloc replié avant de défiler** (`onNavigateToSection` de `RecipeToc`, appelé pour toute entrée qui n'est pas une étape) ; sans lui, un clic sur « Ingrédients » ne montrait que le titre.
- **Temps de chaque étape, modifiables sous la somme** (JEP-427, `TempsDesEtapes`, `RecipeDetailEditors.tsx`, prop `tempsEtapes` d'`OrganisationEditor`) : une ligne par étape groupées par préparation puis « Assemblage » ; préparation et cuisson en minutes, repos par `DureeInput` (min ou h), total et sous-totaux recalculés à la frappe ; le titre mène à l'étape (`allerA`). Section `temps_etapes` du registre (enregistrement automatique), qui n'écrit que les étapes modifiées (`recipe_steps.prep_time` / `cook_time` / `wait_time`) ; remonté quand la base change (clé = id + temps). **Figé pendant que « Modifier cette préparation » est ouverte** (`tempsVerrouilles`) : les deux éditeurs s'écraseraient. Changer un temps fait passer « Étapes relues » à « à refaire » (l'empreinte des étapes porte les temps).
- **Temps : la somme des étapes affichée, la correction à la main reste possible** (`OrganisationEditor`, `stepTimeSums`, `lib/recipe-view.ts`). Une ligne « Somme des temps des étapes » (préparation, cuisson, repos, total) en lecture seule, comme dans `/creer` ; les champs saisis portent cette somme en placeholder. **Vide = suit les étapes, saisi = la valeur prime** — jamais de pré-remplissage, qui figerait le total au premier enregistrement. Une valeur différente de la somme porte « corrigé à la main · revenir à N min » (un clic vide le champ). Même règle que `effectiveTimes` sur la fiche.
- **Lancer un essai avec des points ouverts : avertir, ne jamais bloquer** (`ProjectTrials`, prop `pointsRestants`, `pointsRestants(todo)` dans `lib/projects.ts`). À CHAQUE lancement d'une fournée d'essai, s'il reste des points du « Reste à faire » (constatés ou à cocher), une confirmation les liste (6 au plus, puis « et N autre(s) ») avant de lancer — « Lancer quand même » / annuler. Pas de bouton grisé : l'essai sert précisément à vérifier ce qui n'est pas validé. La confirmation n'est **jamais mémorisée** pour la session (un oubli ne doit pas passer au deuxième essai). Elle remplace, sans la doubler, l'ancienne alerte « composants non résolus » (ces préparations figurent déjà parmi les points, leur conséquence est ajoutée au texte) ; la fiche recette passe sans `pointsRestants` et garde l'alerte d'origine. Ne concerne ni la fournée d'une recette validée (`BatchWidget`), ni « Valider le projet ». **La fenêtre est large et le focus d'ouverture est sur « Annuler »** : options facultatives de `useDialog().confirm` (`largeur: 'large'` → `max-w-xl` au lieu de `max-w-sm`, `focus: 'annuler'` → Entrée annule). Par défaut rien ne change pour les autres confirmations du site (étroites, focus sur la confirmation) ; ne les activer que pour une action qu'un Entrée distrait ne doit pas lancer, ou un message à lignes longues.
- **Clic sur le voile d'une fenêtre = croix** (JEP-403, `useVoile`, `lib/use-voile.ts`) : le clic doit commencer ET finir sur le voile (une sélection de texte relâchée au-dehors ne ferme rien) et est ignoré pendant le voile de chargement. Branché sur `ComponentResolver` (aperçu : retour à la liste ; édition : même chemin que « Annuler », confirmation si le brouillon a changé), `IngredientExpandDialog`, `StepExpandDialog` et `ExtractStepsDialog` (même logique, écrite à la main). Les confirmations destructrices (`components/Dialog.tsx`) ne se ferment **pas** au clic extérieur : elles gardent une sortie explicite.
- **« Retirer la recette »** (`retirerRecette`, `useProjectComponents`) : à côté de « Modifier cette préparation » (blocs Structure et Étapes), confirme puis `resetComponent` (`lib/projects-write.ts`) — contenu effacé, source oubliée, préparation « À résoudre » ; même geste que « Réinitialiser » de la fenêtre de résolution. **Corbeille rouge dans l'en-tête de chaque préparation du bloc « Étapes »** (`removeComponent`, même geste et même confirmation que la corbeille du bloc « Structure ») : elle supprime la préparation elle-même (étapes, ingrédients, crédits), là où « Retirer la recette » la laisse « À résoudre ».
- **Ustensiles d'une préparation copiée** : la copie d'une recette existante (`ComponentResolver.attacher`) lit ses `recipe_utensils` et `attachComponentUtensils` (`lib/projects-write.ts`) les mémorise sur la préparation (`recipe_project_components.utensils`, jsonb — la source ne les rattache à aucune étape, ils ne sont donc jamais portés par une étape), puis ajoute à la liste globale `recipe_utensils` ceux qui manquent (`utensilsToAdd`, `lib/projects.ts` : même `ref_id` ou même nom normalisé par `ingredientKey`). **Rien n'est jamais retiré** de la liste globale (retirer ou remplacer une préparation laisse ses ustensiles, à nettoyer dans le bloc « Ustensiles »). Colonne absente (migration pas jouée) : la liste globale est complétée quand même. L'éditeur « Ustensiles » de la v2 est remonté (`key`) quand la liste en base change et garde le `ref_id` des lignes inchangées.
- **`recipe_projects.wizard_step` n'est plus ni écrit ni lu** (colonne de l'ancien
  parcours en onglets, morte comme `followers_count`). L'état d'un bloc (ouvert / grisé avec
  ce qui le débloque) se déduit de la base par `projectV2BlockStates`
  (`lib/projects.ts`), jamais de cette colonne.
- **Un bloc pas encore atteint reste visible, grisé** — arbitrage produit : on
  voit d'emblée toute la recette à venir.
- **Format et rendement replié avec un rappel** (JEP-403, `replies.format`, `resumeFormat`) : replié au chargement dès que le format ET le nombre de parts sont enregistrés (mêmes règles que l'intention : calculé une fois). La phrase « Cercle ou moule rond · Cercle à tarte — Ø 22 cm × 2 cm · 6 parts » vit dans le `<summary>` ; c'est le format **enregistré**, pas la saisie en cours.
- **Format** — `ProjectFormatFields` (champs) et `buildProjectFormatUpdate`
  (contrôle + colonnes à écrire). Le bloc « Format » ne réécrit pas le titre
  (il se modifie dans « Le dessert »). La description se saisit pour tous les
  formats.
- **Tout le parcours tient sur la page** (lots 1 à 5) : intention et
  proposition de l'IA (`/api/projet/structure` — le format proposé est
  enregistré s'il est complet, les préparations seulement si le projet n'en a
  aucune), dessert (photo, nom, description, type, catégories), format,
  structure et résolution, étapes par préparation avec leur ajustement de
  quantités (`QuantitiesStep`, une carte par préparation), liste complète des ingrédients,
  ustensiles / difficulté / temps, conseils et source, essais
  (`ProjectTrials`) et validation (`validateProject`, `lib/projects-write.ts`).
- **Une icône déclarée dans une table se range sous un champ `icon:`** (`ICONE` de `VerifCase` / `ProjectTodo`) : `scripts/material-symbols.mjs` ne recense que les noms écrits dans l'élément `.material-symbols-outlined` ou sous `icon:`. Sous `nom:`, `history` (état « à refaire ») manquait à la police et s'affichait en toutes lettres, « HISTORY », à la place de la case ; `check_circle` et `radio_button_unchecked` n'étaient sauvées que par un autre fichier.
- **Retour sur l'étape modifiée** (JEP-403) : le picto « modifier » d'une étape (ou « Modifier cette préparation », rang 0) retient la préparation et le RANG de l'étape (`retourEtape`, `ProjectV2`) ; les étapes étant réécrites (nouveaux id), la page attend que la signature des id change après `refresh()` pour défiler vers l'étape de même rang (volets rouverts). Fermer ou « Annuler » oublie le retour. **Bouton « Annuler »** dans le pied de la fenêtre d'édition (`annulerEdition`, confirmation si le brouillon a changé).
- **Sur chaque étape d'une préparation (vue des étapes, JEP-403)** : note **« Points à vérifier »** (`PointsAVerifier`, colonne `recipe_steps.points_a_verifier`, `text` sans contrainte, 2 000 caractères tenus par le code (`NOTE_VERIF_MAX`, 500 jusqu'au 19/12/2026), posée par `psql` — lue par `recipe_steps(*)`, et à part dans `readComponentDraft`, réécrite à part par `writeComponentContent` pour survivre à « Modifier cette préparation » ; colonne absente : rien d'affiché). Projet seulement, jamais sur la fiche ; **le cadre s'intitule « À vérifier sur cette étape » et réunit la note (« Ma note ») et, dessous, le retour d'étape de ses fournées d'essai** (`RetoursEtape` passé en `retours` à `PointsAVerifier` : commentaire, quantité obtenue, épingle, bouton « Modifier les quantités avec ce coefficient ») — deux sources distinctes, seul l'habillage est commun (le cadre s'affiche dès que l'étape a des retours, même sans note ; effacer la note ne touche pas aux retours, qui ne comptent jamais dans « Reste à faire » ; sans la colonne `points_a_verifier`, le retour reste affiché seul comme avant ; retours de sous-étape et d'ingrédient inchangés sous leur ligne) ; chaque note est un point « à faire » du « Reste à faire » (ancre `etape-<id>`) jusqu'à ce qu'on l'efface. Pas recopiée par `duplicate_recipe`. **Rappelée dans les fournées d'essai** (Préparer ET Pâtisser, `PointsAVerifierFournee`, `BatchView`) : lue **en direct** par `source_step_id` (`getPointsAVerifier`, `app/fournee/[id]/page.tsx`, lecture à part et best-effort, seulement si la recette est un projet en cours — même doctrine que les photos d'étape, aucune colonne en plus), en lecture seule, hors du volet replié ; en Préparer **dans le bloc « Ma note »** de l'étape (`BatchStepDonePanel`, prop `pointsAVerifier`, sous le texte de la note), en Pâtisser dans son encadré propre sous l'en-tête, **empilé avec « Ma note », les retours et les photos dans un seul conteneur à `gap-3`** (`StepCookCard`) : posés séparément avec leurs marges, ces blocs se collaient à l'en-tête et se chevauchaient. Effacer la note dans le projet la retire de la fournée (= vérifiée) ; une préparation réécrite par « Modifier cette préparation » change les id d'étape, le lien se perd pour les fournées déjà lancées. **Photos de l'étape** éditables sur place et **enregistrées automatiquement**, **plusieurs à la fois, 8 au plus comme dans `/creer`** (`PHOTOS_ETAPE_MAX`, `MAX_PHOTOS` de `StepEditorCard`) (`onFilesAdded` d'`ImageSlot` : sélection multiple, glisser-déposer, Google Photos / Drive / Dropbox — répartis sur les emplacements libres, surplus signalé, comme dans `/creer` ; vaut aussi pour `StepEditorCard`) (`PhotosEtapeProjet`, brouillon local : un dépôt passe par plusieurs changements successifs — photo, original, recadrage — que le délai de l'enregistrement automatique regroupe en une écriture ; elle réécrit `step_photos` de l'étape). **Case « Afficher le total des ingrédients »** sous les ingrédients (`piedTotal`, `totalEtape`, même réglage `useTotalEtape` que le mode Préparer). `RecipeStep` gagne pour cela trois emplacements facultatifs : `note`, `piedIngredients`, `photosEdition` (absents, la fiche recette est inchangée).
- **Ajustement d'après un poids visé** (JEP-403, `proposerPoids`, `QuantitiesStep`) : coefficient = poids visé ÷ masse de la recette d'origine (quantités de base, `estimerMasse`), perte ajoutée comme aux autres propositions ; ingrédients sans conversion nommés dans la justification.
- **Temps en heures** (JEP-403, `OrganisationEditor`) : « 962 min (16h02) » sur la ligne de somme et dans « revenir à », « soit 16h02 » sous un temps saisi ≥ 60 min.
- **Picto « modifier » sur chaque étape d'une préparation** (`RecipeStep`, prop facultative `action` ; `etape()` de `ProjectV2`) : il appelle `ouvrirComposant(c, true)`, le même panneau que « Modifier cette préparation » — qui édite **toute la préparation**, pas l'étape cliquée, d'où l'infobulle qui le dit. Valable pour une préparation copiée comme pour une préparation IA ou saisie. Pas de picto sur l'étape d'assemblage (aucune préparation). Sans la prop, la fiche recette rend l'étape comme avant.
- **Le crayon « modifier » reste à portée de lecture** (JEP-403, `ProjectV2`, `RecipeStep`). **Bandeau collant** : l'en-tête du volet « Étapes » de chaque préparation (le `<summary>` de `prep-<id>-etapes`) est `sticky` sous l'en-tête du site (`top: var(--site-header-h, 72px)`, `z-30`, sous l'en-tête `z-50`), avec le **nom de la préparation** et un crayon ; il ne colle que tant que le volet est ouvert et que la préparation est à l'écran (son parent est le `<details>`). Aucun ancêtre ne doit porter d'`overflow` (un `overflow` coupe le `sticky`) ; les ancres d'étape décalent leur défilement de `scroll-mt-40` (en-tête + bandeau). Le bouton du `<summary>` fait `preventDefault` + `stopPropagation` : sans cela il replierait le volet. **Crayon par ligne** (`RecipeStep`, prop `crayon(zone)`) : sur chaque sous-étape (ou la description), les conseils et les ingrédients ; absent, la fiche recette est inchangée. Tous passent par `modifierPreparation(c, rang)` : le **rang** de l'étape retient l'étape où l'on était (bandeau : `rangEnVue`, la dernière étape dont le haut est passé sous le bandeau). Il sert deux fois : `ComponentResolver` (prop `rangInitial`, ignoré à 0) **ouvre l'éditeur défilé jusqu'à la carte de cette étape** (`projet-etape-<rang>`), puis, à l'enregistrement, la page revient sur la même étape (`retourEtape`). **Puis sur la ligne cliquée** (JEP-424) : `ligneInitiale` (`sous-<k>`, `description`, `ing-0` pour le crayon des ingrédients, `conseil`) vise le repère `data-cible` du champ dans `StepEditorCard`, qui reçoit le focus, curseur en fin de texte (volets rouverts). Repère introuvable (étape passée en description, par exemple) : la carte seule. **Axe commun, en DÉBUT de ligne** (19/11/2026, remplace l'axe de droite) : tous les crayons (32 px) précèdent le texte qu'ils modifient — bandeau collant, titre d'étape (`action` de `RecipeStep`, à gauche du titre), en-têtes « Ingrédients de l'étape » et « Conseils » (crayon, puis libellé, chevron à droite), sous-étapes (crayon, tiret, texte). Ils sont tous calés sur le bord gauche du contenu, là où commencent les quantités (`ml-1` sur les lignes sans cadre et sur le bandeau, dont le padding passe à `md:px-6` comme celui des étapes ; `pl-1` au lieu de `p-4` dans les en-têtes de volet, pour que le crayon sorte de la marge du cadre). Géométrie non vérifiée visuellement : à ajuster à l'aperçu si l'alignement dérive.
- **Étapes : la présentation de la fiche recette, pas une variante.** Le bloc « Étapes » rend chaque étape par `components/recipe/RecipeStep.tsx`, le même composant que `app/recette/[id]` (titre numéroté, pastilles de temps, ingrédients de l'étape, photos, sous-étapes, conseils) ; ne pas recoder une seconde présentation. L'édition d'une préparation (`ComponentResolver`) utilise `StepEditorCard`, calquée sur l'éditeur `/creer`.
- **Texte des étapes en 16 px** (`text-body-md`) : sous-étapes et description, dans `RecipeStep` (fiche recette, mode projet v2) dans les sous-étapes de `BatchStepDonePanel` (fournée, Préparer) et, en mode Pâtisser, dans `StepCookCard` (ingrédients, sous-étapes, description, « Ma note », conseils — 14 px auparavant ; les étiquettes de 11-12 px et le « prévu » restent petits). `font-body-lg` n'est qu'une famille de police, sans effet sur la taille.
- **Composants : un seul code pour les deux versions** —
  `useProjectComponents` (ajout, renommage, rôle, ajustement, suppression,
  réordonnancement, ouverture de la résolution) et `ProjectStructureList`.
  « Modifier cette préparation » (v2) rouvre `ComponentResolver` en édition
  **quelle que soit la source**, avec `initialSource` : le crédit d'une copie
  est conservé à l'enregistrement (§9), au lieu d'être effacé.
- **Le brouillon d'un composant transporte tout ce qu'une étape porte** :
  jour, temps, température, astuce (`StepEditorCard`, calquée sur l’éditeur `/creer`), allergènes en texte libre,
  photos d'étape (`ComponentStepDraft.photos`, déposées sur Swift par
  `ComponentResolver` avant l'écriture — `projects-write` ne téléverse rien,
  il sert aussi côté serveur). `readComponentDraft` relit désormais aussi le
  `scaling_mode` du groupe et la `base_quantity` de chaque ligne : avant,
  modifier une préparation effaçait son mode d'ajustement et faisait de la
  quantité ajustée la nouvelle référence. Une quantité retouchée dans la
  fenêtre efface la base (la ligne sort du recalcul, comme à l'étape
  « Quantités »).
- **L'édition d'une préparation reproduit la carte d'étape de `/creer`** (`StepEditorCard`, JEP-254) : poignée de déplacement, « insérer avant », replier / déplier (+ « Tout replier / Tout déplier »), suppression seulement s'il reste plus d'une étape, sélecteur « Ajustement des quantités de cette étape » (mode du groupe d'ingrédients), colonnes INGRÉDIENTS / UNITÉ / ALLERGÈNES, allergènes en pastilles du référentiel (max 3, fenêtre portée dans `document.body` : le conteneur flouté piégerait un `fixed`) pré-remplis au choix d'un ingrédient du référentiel (`referenceAllergenes`, repli : texte libre), Tab sur la dernière ligne pour en ouvrir une, sous-étapes réordonnables, description sur 8 lignes. **Deux copies à garder alignées** : une évolution de la carte de `CreerForm` se reporte ici. La fenêtre passe à 1 200 px en mode édition (960 px ailleurs) et la ligne d'ingrédient bascule sur une seule ligne à `min-[1232px]` (largeur d'écran à laquelle la fenêtre atteint 1 200 px) au lieu de `xl` : pas de plugin `@container` installé, d'où ce seuil en largeur d'écran. En grand écran, colonnes alignées sur l'en-tête : nom (reste), quantité, unité, allergènes (largeur fixe `w-56`), commentaire (**champ d'une seule ligne**, `<input>` et non la zone extensible de `/creer`, 12 rem au moins), corbeille. Le panneau « Ce qu'il faut corriger dans la proposition » (IA) est **en haut** de l'éditeur, au-dessus de la première étape. Absents volontairement : lien vidéo, glisser-déposer de photos entre emplacements, repères d'ingrédient inconnu et ajout au référentiel (réservés à l'admin de `/creer`). Le mode d'ajustement de la préparation (étape 3) est appliqué aux étapes à la création du brouillon (copie, IA, saisie) ; à l'enregistrement, celui de l'étape prime, celui de la préparation sert de repli.
- **Équivalent en grammes sous la quantité, dans « Modifier cette préparation »** (11/11/2026, sans ticket) : `poidsEquivalentTexte` (`lib/ingredient-conversions.ts`, pur et testé) affiche « ≈ 104 g » sous le champ quantité d'une ligne en unité de comptage (`StepEditorCard`, prop `poidsEquivalent`, branchée par `ComponentResolver` avec `conversions` / `unitRefs` de `ProjectV2`). Uniquement par la table de conversions de l'ingrédient — rien sans référence, sans conversion ou pour une ligne déjà en g / kg. Positionné hors flux (pas d'effet sur l'alignement des colonnes). La vue des étapes, la fiche recette, la fournée (liste totale, mode Pâtisser, Préparer), les courses et le récapitulatif affichent le même équivalent (`ingredientConversionText`) **sous** la quantité, en `block` (plus entre parenthèses, en ligne), pour homogénéiser les unités partout.
- **Titres du bas de page = ceux de la fiche recette** (JEP-429) : « Conseils et astuces de la recette » (conseils + source, lien, vidéo) et « Conseils de dégustation et de conservation » (bloc `degustation`, ajouté à `PROJECT_V2_BLOCKS`). Une instance de `ConseilsEditor` par bloc (`partie`), chacune avec sa section au registre et n'écrivant QUE ses colonnes — sinon l'une réécrirait l'autre avec sa valeur d'ouverture.
- **Éléments de recette écrits section par section**
  (`components/projets/v2/RecipeDetailEditors.tsx`), mêmes colonnes et tables
  que `CreerForm`, jamais par son enregistrement global (qui effacerait les
  `component_id`). Photo d'en-tête : vignettes recalculées seulement pour un
  dépôt frais. **Catégories** : même principe que `/creer` (pastilles pleines
  retirables, « + Ajouter un tag » avec recherche sans accents, création d'un
  tag à la volée **réservée aux admins** — `peutCreerTag`, lu par la page,
  comme dans `/creer` : un membre choisit parmi les tags existants), mais la liaison `recipe_tags` ne s'écrit qu'au bouton
  « Enregistrer ». **Pas de « type de recette »** : `recipes.type_id` n'est
  saisi dans aucun écran du site (78 recettes sur 78 sans type au relevé du
  06/10/2026) ; son filtre de recherche et son affichage sur les cartes
  restent donc vides. En donner un à toutes les recettes suppose de l'ajouter
  d'abord à `/creer` et à la relecture d'import.

- **Relecture par le « chef IA »** (19/12/2026, sans ticket ; l'invite lui fait tenir le rôle d'un meilleur ouvrier de France, **l'écran dit « chef IA » partout** — titre, rail, formules, crédits, notes ; `components/projets/v2/RevueMof.tsx`, logique pure et testée `lib/projet-revue.ts`, invite `lib/ai/projet-revue.ts`, lecture `lib/projet-revue-data.ts`, route `POST /api/projet/revue`). Section en tête du bloc « Essais et validation » (ancre `revue-mof`, action du rail « Faire relire par le chef IA »). Même démarche que la revue MOF des compétences `recette-jira` / `nouveau-composant` : le chef **propose** des ajustements numérotés (correction / suggestion / à vérifier, avant → après, raison), des contrôles et un verdict ; **rien n'est réécrit dans la recette**. Les ajustements cochés (corrections et « à vérifier » d'office, pas les suggestions) deviennent des **« Conseils du chef IA »** (19/12/2026, `components/projets/v2/ConseilsChef.tsx`), plus des lignes de la note.
  - **Rangés sur le projet** (`recipe_projects.conseils_chef`, jsonb posé par `psql`, nœud 216075, lu par `select('*')`) : changement, raison complète, étape, préparation, toque. **Une nouvelle relecture ne les touche pas** (elle remplace `derniere_revue`, pas cette colonne) ; un même ajustement n'est jamais retenu deux fois (`id` = date de la relecture + numéro, `fusionnerConseils`).
  - **Affichés sous l'étape comme un retour de fournée** (dans le cadre « À vérifier sur cette étape », au-dessus des retours ; sous le titre pour une étape d'assemblage), **la toque remplace l'épingle** (`chef_hat`) : **pleine = à prendre en compte**, comptée dans « Reste à faire » (un point par étape, `projectTodo` `conseils` / `conseilsAssemblage` / `conseilsSansEtape`) et rappelée dans les fournées d'essai (Préparer et Pâtisser, lecture seule, avec la note : `PointsAVerifierFournee`, `PointsFournee`) ; **vide = traité**, reste affiché estompé jusqu'au rechargement (`conseilsVus`) et se reprend d'un clic. Écriture optimiste et silencieuse à chaque clic (`ecrireConseils`, `ProjectV2`), retour arrière si elle échoue.
  - **Rattachement** (`rattacherConseils`, pur et testé) : par l'id d'étape, sinon par nom de préparation + titre d'étape (« Modifier cette préparation » change les id) ; sinon bloc « Conseils retenus dont l'étape n'existe plus » en tête de la section de relecture, jamais perdu.
  - **Sans la colonne** (migration pas jouée), ancien comportement : une ligne « Chef IA n° X — champ : avant → après (détail dans la relecture) » ajoutée à la note `recipe_steps.points_a_verifier` (`texteAjustement`, `ajouterAuPoint`, plafond `NOTE_VERIF_MAX`). Les lignes déjà écrites dans les notes restent telles quelles (à effacer à la main).
  - **Un seul appel sur le projet ENTIER** (arbitrage du 19/12/2026 : une revue par préparation ne verrait ni l'équilibre ni l'assemblage, et coûterait plus). Modèle `PROJET_REVUE_MODEL` (défaut `claude-opus-5`), droit `mode_projet_ia_mensuel`, **90 crédits** (`COUT_PROJET_REVUE`, recalé le 19/12/2026 sur trois relectures complètes : 69, 82 et 83 crédits à la règle du p90 ; à remesurer sur `ai_usage`, `feature = 'projet_revue'`, après une dizaine de relectures), rendus si l'appel échoue. Le projet est relu par la route sous la session (RLS) : le navigateur n'envoie que l'identifiant. Chaque étape porte un repère (`P2E1`, `A1` pour l'assemblage) que le chef recopie ; repère inconnu → première étape de la préparation citée, sinon ajustement « à reporter vous-même ». Projet en cours (`wizard`) seulement, au moins une préparation résolue.
  - **Lancement : confirmation large, focus sur « Annuler »** (durée de 2 à 3 minutes, coût, page à garder ouverte), puis **voile plein écran, site flouté et assombri, carte de progression opaque au centre** (`RevueMof`, 20/12/2026 : le bandeau flottant du 19/12 laissait la page au premier plan et la progression se lisait mal) — grand fouet, phase en titre, nombre d'ajustements rédigés, barre épaisse, pourcentage et temps écoulé, « Gardez cette page ouverte ». Exception assumée au spinner muet : 2 à 3 minutes d'attente. Barre estimée (`progressionRevue`, pure et testée) : pendant la réflexion l'API n'envoie aucun texte, la barre suit donc le temps écoulé (≈ 60 % à 90 s, jamais 70 %), puis repart à la rédaction avec le nombre d'ajustements écrits ; elle ne recule jamais et n'atteint 100 % qu'à la réponse. Le libellé donne la phase et le temps écoulé.
  - **Invite v3 (20/12/2026) : jamais de réduction sur hypothèse.** La v2 avait encore inventé une hauteur de pochage (2 cm) et un taux de vide (0,55) pour proposer de réduire une ganache qui avait manqué (sa consigne parlait de « vides entre les motifs »). Désormais : une épaisseur ou une hauteur écrite par l'auteur est un minimum, aucun taux de vide ne sert à réduire, perte de poche ≈ 15 %, et aucune réduction d'une couche, d'un insert ou d'un décor sans constat d'essai ou dimensions écrites (sinon : question dans « humain ») — manquer ruine le dessert, un surplus se jette. Géométrie des rôles partagée avec l'ajustement des quantités (`ROLES_GEOMETRIE`, `lib/ai/scale-recipe.ts`).
  - **Invite v2 : essais et géométrie** (même jour, après une ganache pochée jugée « 2,5 fois en excès » sur un pochage supposé de 1 cm, alors que l'essai en avait manqué). Le texte envoyé contient le **moule en clair** (`mouleEnTexte` : forme, dimensions nommées, nombre d'exemplaires, ou « dimensions non renseignées ») et les **3 fournées d'essai les plus récentes qui portent un constat** (`lireEssais`, best-effort, `select('*')` : bilan, verdict, commentaires d'étape et de sous-étape, « quantité obtenue » `ecart_produit_g`, quantités réelles différentes des prévues, rattachés au repère actuel de l'étape par `source_step_id` puis par titre). Règles : **un constat d'essai l'emporte sur tout calcul** ; une dimension absente du projet n'est jamais inventée pour conclure (ajustement `a_verifier`, hypothèse écrite, question dans « humain ») ; un décor poché n'est pas une couche plate (relief, vides, perte en poche).
  - **Réponse diffusée en continu (NDJSON)** : un appel Opus dépasse souvent les 60 s de l'équilibreur. La route envoie un battement toutes les 10 s et la progression (`avance`), puis `fin` ou `erreur` ; `X-Accel-Buffering: no` et `Cache-Control: no-transform` empêchent NGINX et la compression de retenir le flux (`proxy_read_timeout` ne compte que le silence entre deux lectures). **Vérifié sur l'aperçu le 19/12/2026** : une relecture de 134 s a traversé l'équilibreur. Première relecture réelle coupée à 8 000 jetons (Opus réfléchit par défaut, la réflexion compte dans le plafond) : plafond porté à 32 000, `output_config.effort` à `medium` (paramètre `effort` de `callClaude`), délai à 280 s, et une réponse arrêtée sur `max_tokens` le dit au membre au lieu d'un échec générique.
  - **Dernière revue gardée** (`recipe_projects.derniere_revue`, jsonb posé par `psql`, nœud 216075 ; lue par `select('*')` dans `getProjectFull`, écrite sous la session par la route, `retenus` complété au report) : relue gratuitement au chargement ; une nouvelle relecture la remplace après confirmation. Colonne absente : la revue s'affiche pour la visite en cours, « non gardée ». Navigateur fermé pendant la relecture : la route va au bout et la garde.
  - Avertissement sous la revue (IA, vérifier en fournée d'essai, l'auteur reste responsable). Migration préalable : ligne `projet_revue` dans `ai_features`, contrainte CHECK de `ai_credit_movements.action` (et `mc_debiter_credits` si elle borne les actions), colonnes `derniere_revue` et `conseils_chef`.

## Étape préparable à l'avance (JEP-19)

Case « Peut être préparée à l'avance » sur chaque étape (`recipe_steps.can_prepare_ahead`,
booléen, défaut `false`) : une **possibilité** donnée par l'auteur (« la pâte
sucrée se garde au frais »), à ne pas confondre avec `day_offset`, qui est le
jour **prévu**. Arbitrages du 19/10/2026 : une simple case, un picto
(`event_upcoming`) + une infobulle (`title`) pour tout affichage, **recette
seulement** — la fournée n'en copie rien (on y déplace déjà le jour de chaque
étape).

- **Précisions facultatives** (`recipe_steps.advance_note`, 200 caractères,
  `noteAvance` / `ADVANCE_NOTE_MAX`, `lib/recipe-view.ts`) : un champ texte sous
  la case (« 3 jours au frais, filmée au contact »), affiché sur la fiche sous
  l'étape (`RecipeStep`) **seulement si la case est cochée**. Écrite seulement
  si la case l'est (décocher la perd). Jamais sur la carte recette : un texte
  par étape alourdirait toutes les grilles, l'infobulle y reste générique.
  Même chemin de copie que la case — dont `duplicate_recipe`. Colonne ajoutée
  par `psql` (nœud 216075) : `readComponentDraft` la nomme dans son `select`,
  elle doit donc exister avant le déploiement.
- **Saisie** : `/creer`, relecture d'import (clé `avance` du brouillon), mode
  projet (`StepEditorCard`, `ComponentStepDraft.can_prepare_ahead`). Copiée par
  `planComponentCopy` / `readComponentDraft` / `writeComponentContent`, par
  l'extraction d'étapes (`planExtraction`) et par la RPC `duplicate_recipe`
  (colonnes d'étape listées une à une : toute nouvelle colonne de
  `recipe_steps` doit y être ajoutée, sinon « Dupliquer » la perd ; elle
  oubliait aussi `video_url`, rattrapé dans le même correctif). Écrite **seulement si cochée** : les
  étapes étant supprimées puis réinsérées, le défaut de la colonne suffit.
- **Affichage** : picto sur la carte recette dès qu'une étape est cochée
  (`peutSePreparerAvance`, `lib/recipe-view.ts`) et sur l'étape de la fiche
  (`RecipeStep`). **Temps de la carte : préparation, total entre parenthèses
  quand il diffère** (« 20 min (1h40) », `tempsCarte`), infobulle explicite,
  puis le picto. Un seul composant pour les trois cartes
  (`components/recipe/RecipeCardTime.tsx` : `RecipeCardLayout`, `MineCard`,
  `OtherCard`) — les cartes du carnet affichaient leur temps à part, et le
  picto leur avait d'abord manqué. `CARD_SELECT` lit la colonne ; la RPC
  `search_advanced_recipes`, qui compose son propre JSON, est complétée par une
  lecture de plus (`marquerPreparationAvance`, `lib/search.ts`, marque
  `prepare_ahead` sur la carte).
- **La colonne doit exister avant le déploiement** : `CARD_SELECT` la nomme,
  toutes les grilles du site échoueraient sans elle. DDL sur une table
  existante → `psql` en tant que `postgres` sur le nœud 216075.

## Ustensiles d'une étape (10/11/2026)

Chaque étape peut porter ses ustensiles (`recipe_steps.utensils`, jsonb :
`[{ name, ref_id, comment }]`), saisis **sous la description** dans `/creer`
(`CreerForm`) et dans l'ajout manuel d'un composant du mode projet
(`StepEditorCard`, `ComponentStepDraft.utensils`) — mêmes lignes « nom +
commentaire » que la liste globale, suggestions du référentiel (`dl-utensils` /
`utensilNames`). Logique pure et testée : `nettoyerUstensilsEtape`
(`lib/projects.ts`, nom nettoyé, lignes vides et doublons écartés).

- **Alimente la liste globale, ne s'y substitue pas** : à l'enregistrement, les
  ustensiles d'étape absents de `recipe_utensils` (même nom normalisé,
  `utensilsToAdd`) y sont ajoutés à la suite ; rien n'en est jamais retiré.
  `CreerForm` (mêmes lignes que la liste globale, qui se met à jour à l'écran) et
  `writeComponentContent` → `ajouterUstensilsGlobaux` (`lib/projects-write.ts`,
  partagé avec `attachComponentUtensils`).
- **Le lien avec la liste globale est dit à l'écran** (JEP-419) : une phrase en italique sous « USTENSILES DE L'ÉTAPE », dans `CreerForm` et `StepEditorCard` — deux copies à garder alignées.
- **Consultation inchangée** : la fiche recette n'affiche que la liste globale ;
  `RecipeStep` ne lit pas la colonne.
- **Avant la migration, rien ne casse** : la colonne n'est écrite que si l'étape a
  des ustensiles. Exception : `readComponentDraft` la nomme dans son `select`, elle
  doit donc exister avant le déploiement. DDL par `psql` (nœud 216075).
- `duplicate_recipe` doit recopier la colonne (comme `can_prepare_ahead`).
  **Hors périmètre** : fournée, relecture d'import, extraction d'étapes, copie d'une
  recette source en mode projet.

## Extraire des étapes en recette (JEP-258)

Sur la fiche recette, l'action du rail « Extraire des étapes en recette »
(`RecetteToc` → `components/recipe/ExtractStepsDialog.tsx`) transforme une ou
plusieurs étapes cochées en une **nouvelle recette**, brouillon privé du membre
qui extrait, puis ouvre l'éditeur (`/creer?id=…`, comme « Dupliquer »).
Arbitrages du 19/10/2026 : fiche recette seulement (ni éditeur, ni projet, ni
fournée), plusieurs étapes possibles, **copie seule** (la recette d'origine
n'est ni modifiée ni reliée à la copie), auteur d'origine crédité (sauf sa
propre recette), rendement
déduit du poids des ingrédients et modifiable avant la création.

- **Droit `extraction_etapes`, plan Pro** (`DROIT_EXTRACTION`,
  `lib/extraction-etapes.ts`). Une clé absente de la grille vaut refus : tant
  que la ligne n'est pas posée en base, l'action est verrouillée pour tous.
  Sans le droit, l'action reste visible (picto `block`) et propose `/plans`.
  Membre connecté seulement, sur toute recette qu'il peut lire — la sienne
  comme celle d'un autre.
- **Seule la route écrit** (`POST /api/recette/extraire`) : droit, compte
  bloqué, session en lecture seule, puis **relecture de la recette sous la
  session** (`getRecipeFull`, RLS) — le navigateur n'envoie que des
  identifiants d'étapes, un nom et un poids, jamais le contenu. Écritures sous
  la session (RLS, plafond `recettes_max`) ; échec en cours de copie → la
  recette créée est supprimée (cascade). Un projet en cours n'est pas
  extractible (`isProjectDraft`).
- **Contenu copié** (`planExtraction`, pur et testé) : étapes dans l'ordre de
  la recette (jamais celui des cases), sous-étapes, temps, température,
  conseils, vidéo, ingrédients de chaque étape (appariement étape ↔ groupe par
  `order_index`, `scaling_mode` du groupe gardé, `fixOeufLigature`) et photos
  — **par URL**, rien n'est redéposé sur Swift. Pas de `base_quantity` (mode
  projet seulement), ni ustensiles, tags, difficulté ou photo d'en-tête : ils
  ne sont pas portés par une étape. **Jours recalés** : la dernière étape
  retenue devient le jour J, les écarts entre étapes sont gardés (un
  `day_offset` compte depuis la dégustation de SA recette).
- **Crédit dans le champ « Source »** (`creditExtraction`) : « Extrait de
  « Titre », de Pseudo », `source_url` = `/recette/<id>` (relatif, valable sur
  tous les domaines). **Aucun crédit — ni texte ni lien — quand on extrait sa
  propre recette** (arbitrage du 19/10/2026).
- **Le voile ne ferme la fenêtre que si le clic y a commencé** (`pointerdown`
  ET `click` sur le voile) : une sélection de texte commencée dans le champ du
  nom et relâchée au-dehors produit un `click` sur le voile, qui fermait la
  fenêtre en pleine saisie.
  **Limite assumée** : contrairement aux crédits du mode projet, ce champ reste
  modifiable par l'auteur de la copie dans `/creer` — pas de colonne dédiée.
- **Rendement** : poids estimé des ingrédients des étapes cochées
  (`poidsExtraction` = `estimateWeightGrams`, jamais de densité générique, les
  lignes non pesables listées), proposé en « Par nombre d'unités / poids », en
  grammes (`rendementExtraction`). Modifiable dans la fenêtre ; vide = rien
  n'est posé. C'est le poids **avant** perte de réalisation, la fenêtre le dit.

## Carnet CAP (JEP-6)

Impression au format du **carnet de recettes autorisé à l'examen du CAP
Pâtissier** (EP1 / EP2) : ingrédients et quantités **seuls**. Les consignes
nationales retirent au candidat, pour toute l'épreuve, un carnet qui porte une
technique, un procédé, une température ou « une autre précision » — et une
même quantité ne doit y figurer qu'une fois.

- **Trois entrées** : la fiche d'une recette (`/recette/[id]/cap`) et celle
  d'une fournée (`/fournee/[id]/cap`, quantités **ajustées** sur une seule
  colonne), toutes deux gratuites, ouvertes par le menu du bouton Imprimer
  (`PrintButton`, prop `capHref`) ; et le carnet complet (`/carnet/cap`),
  réservé au droit **`carnet_cap`** (plan Pro), atteint par la rubrique
  « Carnet CAP » du carnet.
- **Rubrique « Carnet CAP » du carnet** (portée `cap`, `lib/carnet-params.ts`,
  à côté de « Projets » ; plus de bouton dans l'en-tête). **Accessible aux seuls
  membres qui ont `carnet_cap`** : sans le droit, la pastille reste affichée mais
  verrouillée (`LockedAction`, picto `block`, bulle « Le carnet CAP n'est pas
  inclus dans votre formule. » + lien vers `/plans`, sans compteur, sur la ligne
  de pastilles et dans la feuille mobile), `?scope=cap` retombe sur « Tout » et
  rien n'est lu (`app/carnet/page.tsx`). Elle liste **la liste CAP
  du membre, remplie à la main** (JEP-376) par le bouton « CAP » de la fiche
  recette (fenêtre « Ajouter à une liste ») — plus aucune déduction par tag, qui ramenait toutes
  les recettes taguées de la communauté (`getItemsCap`, `lib/carnet-cap-data.ts`,
  relue sous la session : une recette devenue illisible est masquée par la RLS
  et comptée « plus accessible », sa ligne de liste restant en base). Une recette que le carnet
  contient déjà garde son élément (marques et gestes habituels), les autres sont
  des cartes « d'un autre » sans marque ; un projet en cours n'y entre jamais
  (`itemsCap`, pur et testé). **La barre de statut est affichée sur TOUTES les
  portées** (homogénéité, JEP-6) : Favoris, Abonnements, Projets et Carnet CAP
  comptent et filtrent leurs propres recettes (`compteursStatut`, `statutDe`,
  `lib/carnet.ts` : une recette d'un autre sans statut connu vaut « publiée »),
  alors que « Tout », « Mes recettes » et « Partagées » gardent leur règle
  d'origine (« Tout » laisse passer les recettes des autres quel que soit le
  statut). Dans la rubrique CAP, le bandeau « imports en attente »
  (`ImportsEnAttente`) se place **au-dessus** du bandeau d'information, qui
  occupe toute la largeur. Un bandeau
  précise la règle, et « Imprimer (n) » ouvre la sélection `/carnet/cap?liste=cap`
  (recherche de la rubrique reprise par `?q=`, tout coché d'office). Cette page
  propose aussi « Tout mon carnet » : la sélection de tout le carnet reste
  possible. Coût : une lecture de plus à chaque ouverture du carnet, pour les
  seuls membres Pro (compteur de la pastille).
- **Liste blanche, jamais un masquage** (`lib/carnet-cap.ts`, pur et testé) :
  ne sortent que titre, rendement (`rendementCap` — jamais `yield_notes`),
  nom des préparations, et nom / quantité / unité. Commentaire d'ingrédient,
  allergènes, étapes, temps, températures, photos n'atteignent jamais la page.
  C'est pourquoi la fiche CAP est une **page dédiée** et non une feuille de
  style d'impression de la fiche : un bloc ajouté plus tard à la fiche ne peut
  pas fuir sur la feuille d'examen par oubli d'un `no-print`.
- **Une préparation = un groupe d'ingrédients** (donc une étape), nommée comme
  l'étape ; pour un projet, les groupes d'un même composant sont réunis sous le
  nom du composant. Préparations sans ingrédient écartées. Dans une
  préparation, le même ingrédient (`ingredientKey`) dans la même unité est
  additionné (20 g + 60 g de sucre = 80 g) ; deux unités restent deux lignes.
  « unité(s) » / « pièce » s'effacent (« Œufs 3 »).
- **Fournée** : lignes retirées, remplacées par une sous-recette ou portées par
  une étape entièrement remplacée écartées ; une étape « déjà faite » garde
  ses ingrédients (le carnet décrit la recette, pas l'avancement).
- **Noms de préparation modifiables dans l'aperçu, jamais enregistrés**
  (`CapCarnet`) : le titre d'une étape est souvent un geste (« Monter les
  blancs »). `nomPreparationSuspect` signale verbe de technique, température
  ou durée — repère, jamais blocage. Une préparation seule n'imprime pas son
  nom.
- **Catégories** (carnet de plusieurs recettes seulement) : la catégorie d'une
  recette est le nom de son tag **`[CAP] Xxx` privé de la marque**
  (`[CAP] Crèmes` → « Crèmes », `categorieCap`, `lib/carnet-cap.ts`) ; s'il y
  en a plusieurs, le premier par ordre alphabétique, pour un résultat stable ;
  un tag exactement `[CAP]` range la recette sans catégorie. L'ancien tag
  « Recette CAP » n'est plus lu. Le sommaire liste chaque catégorie (bandeau gris) avec
  ses recettes ; à l'impression, chaque catégorie s'ouvre sur un **bandeau
  gris** et **saute une page** (`grouperParCategorie`) ; les recettes sans
  tag de catégorie vont en dernier sous « Sans catégorie ». Aucune catégorie nulle
  part : présentation inchangée, sans bandeau. Le fond gris porte
  `print-color-adjust: exact`, sans quoi les navigateurs l'impriment blanc.
  Une fiche de recette seule ou de fournée n'a pas de catégorie.
- **Deux colonnes** (case décochée par défaut, `CapCarnet`) : deux fiches côte à côte
  (`columns-2`, chaque fiche d'un seul tenant, préparations sur une seule colonne
  dans la fiche) pour gagner de la place ; le bandeau de catégorie reste pleine
  largeur. Incompatible avec « Une recette par page » (case grisée).
- **Poids total** par préparation (case cochée par défaut), seulement si
  toutes ses lignes sont des masses chiffrées (`poidsTotalCap`) — un total
  faux est pire qu'absent.
- Aucun auteur, logo ni adresse du site sur la feuille : le carnet doit être
  « personnel ». Le jury reste seul juge ; l'écran le dit (seule phrase
  affichée : l'explication de la règle vit dans le bloc d'aide du titre).

## Liste de courses « À racheter » (JEP-379)

Liste de courses système, une par membre (`shopping_lists.kind = 'a_racheter'`,
index unique partiel), droit **`liste_a_racheter`** (plans Plus et Pro).
Logique pure : `lib/a-racheter.ts` (testé) ; écriture : `lib/a-racheter-data.ts`.

- **Alimentée depuis le mode Pâtisser** : un picto `add_shopping_cart` par ligne
  d'ingrédient (`components/batch/ARacheterButton.tsx`, hors du `<label>` de la
  ligne, actif même sur une fournée close — il n'écrit rien dans la fournée).
  Sans le droit : `LockedAction`. Un clic = `POST /api/courses/a-racheter`
  (`membreEcrivain`, droit, référentiel revérifié) : **nom seul, sans quantité
  ni unité** (arbitrage du 28/10/2026 : on rachète un paquet, pas les 40 g de
  la recette). Déjà présent (même `ingredientKey` ou même `ref_id`) → rien
  n'est écrit, un message le dit ; présent mais barré → remis à racheter.
  Pas de voile : le picto devient une coche quelques secondes.
- **La liste ne naît que par la route** (clé service_role) : le trigger
  `shopping_lists_guard_a_racheter` refuse à un membre de créer, renommer,
  changer le `kind` ou supprimer la liste système. Les articles, eux, se
  cochent et se suppriment depuis le navigateur comme ailleurs (RLS).
- **Créer la liste depuis l'écran des courses** (15/11/2026, sans ticket) : pour un
  membre qui a le droit (`droits.aRacheter`, lu par `/en-cuisine`) et dont la liste
  est absente **ou vide** (donc masquée), `CuisineContent` affiche en tête une carte
  en pointillés « À racheter » avec « Créer la liste » (ou « Ouvrir » si elle existe
  déjà, vide), doublée d'une entrée de la feuille « Actions ». Le clic appelle
  `PUT /api/courses/a-racheter` (mêmes gardes que l'ajout, idempotent, 503 avant la
  migration) puis ouvre `/courses/<id>`, où l'on saisit les articles à la main. Sans
  le droit : rien n'est affiché.
- **Aide des listes de courses** : picto « ? » à droite du titre « Listes de courses » de `/en-cuisine` (bloc `courses.listes`, page `courses`, lu par `getVisibleHelpBlocks` dans la page) ; invisible tant que son texte n'est pas saisi dans Admin → Blocs d'aide.
- **Écran des courses** (`CuisineContent`, `rangerListes`) : en tête, masquée
  tant qu'elle est vide, **jamais archivée** (tout barré, elle reste), ni
  supprimable ni fusionnable, absente des destinations « Ajouter à une liste »
  (fiche recette, fournée). Page de la liste (`ShoppingItems`, `aRacheter`) :
  non barrés en tête (`trierARacheter`), cocher barre sans retirer, bouton
  « Supprimer les articles barrés », saisie à la main sans unité obligatoire
  et sans doublon.
- **Avant la migration, rien ne casse** : `kind` est lue par `select('*')`
  (jamais nommée), aucune liste n'est alors la liste système ; la route répond
  503. Colonne, index et triggers par `psql` (nœud 216075) ; ligne de grille
  `features` / `plan_features` par pgweb. **Plafond `listes_courses_max`** :
  la création ne peut pas être refusée (`mc_enforce_stock` laisse passer
  quand `auth.uid()` est nul, cas de la route en service_role) ; le décompte
  (`mc_usage`, branche `listes_courses_max`) exclut
  `kind = 'a_racheter'` — la liste système ne prend la place d'aucune liste
  de courses.

## Listes de recettes (JEP-376)

Modèle « playlist » : le membre range lui-même une recette dans une liste.
Spec complète : commentaire du ticket JEP-376. Trois sortes de listes
(`lib/recipe-lists.ts`, pur et testé) :
- **« Favoris »** : liste **virtuelle** adossée à `favorites`, table inchangée
  (cœur, notification nominative à l'auteur, portée « Favoris » du carnet).
  Aucune ligne dans `recipe_lists`.
- **« CAP »** : liste système, une par membre (index unique partiel `owner_id`
  where `kind = 'cap'`), créée au premier ajout, droit `carnet_cap` (Pro). Elle
  alimente la rubrique « Carnet CAP » et son impression ; le tag `[CAP] Xxx` ne
  sert plus qu'à la **catégorie** d'impression (`categorieCap`). Ni renommable,
  ni déplaçable, ni supprimable.
- **Listes personnelles** (`kind = 'perso'`) : droit **`listes_recettes`**
  (plan Plus, plafond de la grille, `getLimit`), portée « Mes listes » du carnet
  (`?scope=listes&liste=<id>`, première liste par défaut). Un clic sur la
  pastille ouvre une **liste déroulante** (`components/listes/ListesMenu.tsx`,
  aussi montée sous 1024 px quand la portée est active) : « Nouvelle liste »
  en tête, puis une ligne par liste « Nom (n) » avec les pictos renommer et
  supprimer calés à droite. Pas de bloc de gestion au-dessus de la grille
  (arbitrage du 26/10/2026). L'API sait encore déplacer une liste
  (`PATCH … { sens }`), sans bouton à l'écran.
- **Ordre et noms** (26/10/2026) : CAP en tête, puis les listes perso par
  ordre alphabétique (`trierListes` : sans casse ni accents, nombres dans
  l'ordre naturel ; la position ne départage que deux noms égaux). **Pas de
  doublon** : `nomListePris` refuse un nom déjà porté par une autre liste du
  membre (même comparaison que la recherche, `normSearch`) ainsi que
  « Favoris » et « CAP » ; contrôlé par les routes de création et de renommage
  (409), et signalé sous le champ de la fenêtre avant l'envoi.

- **Tables `recipe_lists` / `recipe_list_items`** (DDL par `psql`, nœud 216075) :
  **lecture seule pour le propriétaire (RLS), aucune policy d'écriture**. La RLS
  ne connaît pas les formules : seules les routes `/api/listes/*` écrivent (clé
  service_role), après `membreEcrivain` (`lib/recipe-lists-route.ts` : connecté,
  `refusSiCompteBloque`, refus en lecture seule) et le droit de la liste
  (`droitDeListe`). Chaque écriture refiltre sur `owner_id` (la clé service_role
  ignore la RLS). Routes : `GET/POST /api/listes` (état pour la fenêtre,
  création avec plafond), `PATCH/DELETE /api/listes/[id]` (renommer / déplacer /
  supprimer), `POST /api/listes/contenu` (ranger / retirer ; `liste: 'cap'`
  désigne la liste CAP).
- **Ajouter exige le droit et une recette lisible par la session** (RLS, jamais
  un projet en cours) ; **retirer et supprimer une liste perso restent toujours
  permis** : après une rétrogradation, rien n'est perdu, tout se consulte et se
  vide, rien ne s'ajoute ni ne se crée ni ne se renomme. La portée « Mes listes »
  reste ouverte tant que le membre a des listes, verrouillée sinon.
- **Fenêtre « Ajouter à une liste »** (`components/listes/AddToListButton.tsx`) :
  sur la fiche recette seulement (bouton « Listes », à droite du cœur) —
  **jamais sur les cartes** (arbitrage du 26/10/2026). Elle lit son état à
  l'ouverture (`GET /api/listes?recette=`). Une case
  par liste (Favoris, CAP grisée sans le droit, listes perso) et « Nouvelle
  liste », qui y range aussitôt la recette. Favoris écrit `favorites` par le
  navigateur, comme le cœur. Écritures en `refresh: false`, resynchronisation
  par le bouton à la fermeture (modale). `FavoriteButton` se resynchronise sur
  `initialFav` (`useEffect`) pour refléter un favori changé dans la fenêtre.
- Les recettes illisibles (dépubliées, privées, auteur désactivé) restent en
  liste, masquées par la RLS et comptées « plus accessibles »
  (`getItemsDeListe`, `lib/carnet-cap-data.ts`). Plafond technique
  `LISTE_MAX_RECETTES` (300) par liste. Ajouter à une liste ne notifie personne.
- Tables absentes de `lib/database.types.ts` jusqu'à la régénération : accès non
  typé (`lib/recipe-lists-data.ts`).

## Boîte à idées

Module communautaire : `/idees` (liste triable, publique) et `/idees/nouvelle`
(formulaire de création, protégée par `middleware.ts` et
`requireWritableSession()` — même garde que `/creer`, `/importer`,
`/relecture`).

- **`ideas`** (titre 5-60 caractères, description ≤ 1000, statut) +
  **`idea_votes`** (clé primaire composite `(idea_id, user_id)`, qui porte à
  elle seule la contrainte « un vote par membre et par idée » — pas de colonne
  `id` ni d'index supplémentaire). Nommée `idea_votes` et non `votes` : la
  base doit encore accueillir les likes sur les recettes et les profils
  annoncés au produit, un `votes` générique deviendrait vite fourre-tout.
- **Pas de compteur dénormalisé** (même doctrine que `author_ratings`) : le
  nombre de votes est recompté à la volée par les RPC ci-dessous.
- **Statuts** : `new` (défaut), `reviewing`, `in_progress`, `done`,
  `declined` (avec `admin_note` publique), `merged` (fusionnée dans une
  autre idée via `merged_into_id`, RPC `merge_ideas`). Une idée `merged`
  n'apparaît jamais dans `list_ideas` ni dans `suggest_similar_ideas`.
- **Seul un admin modifie `status` / `admin_note` / `merged_into_id`** : la
  RLS ne sachant pas distinguer les colonnes changées dans une même ligne
  (`USING`/`WITH CHECK` ne voient jamais l'ancienne ET la nouvelle valeur
  dans la même expression), la règle est portée par un trigger
  (`ideas_guard_admin_fields`), pas par une policy.
- **`/admin/idees`** (modération, `IdeasManager`) : statut, note admin
  publique, suppression, fusion manuelle d'un doublon. Réservé à l'admin
  complet — `requireFullAdmin()` en tête de page, comme `/admin/membres` ou
  `/admin/moules` (cf. « Rôles du back-office » ci-dessus) : un gestionnaire
  n'a pas à modérer la boîte à idées.
- **RPC `merge_ideas(source_id, target_id)`** : transfère les votes de
  l'idée absorbée vers la cible (`on conflict do nothing`, pas de doublon de
  vote) puis marque la source `merged`. `SECURITY DEFINER` — transférer un
  vote au nom d'un AUTRE utilisateur que l'appelant exige de contourner la
  RLS de `idea_votes` (`user_id = auth.uid()`), même nécessité que le trigger
  `ideas_auto_vote_author` ; la fonction vérifie `is_admin_user()`
  elle-même, pas seulement l'écran qui l'appelle.
- **Détection de doublons par IA** (Claude, `lib/ai/idea-duplicates.ts`),
  en complément du trigramme/FTS ci-dessous qui ne repère qu'une proximité
  lexicale : deux idées peuvent décrire le même besoin sans un seul mot
  commun (« minuteur qui se lance tout seul » ↔ « chronomètre automatique »).
  Deux usages, un seul jeu de prompts/parsing :
  - à la création (`POST /api/idees/verifier-doublon`) : déclenchée à la
    validation du formulaire, pas à la frappe (coût et latence d'un appel
    IA par lettre tapée) — compare l'idée saisie à tout le fonds ouvert, y
    compris les idées `declined` (savoir qu'une idée proche a déjà été
    refusée, et pourquoi via `admin_note`, évite de la reproposer à
    l'identique). Best-effort : clé API absente ou appel en échec →
    `{ matches: [] }`, ne bloque jamais la publication ;
  - côté admin (`POST /api/admin/idees/detecter-doublons`,
    `IdeaDuplicateScanner`) : balaie les idées encore ouvertes deux par
    deux, propose des paires à fusionner en un clic (RPC `merge_ideas`).
  **RPC `ideas_summaries(idea_ids)`** : ré-hydrate les id renvoyés par l'IA
  en objets affichables (titre, statut, votes, « ai-je voté ») avec les
  mêmes composants que le reste du module (`StatusBadge`, `VoteButton`),
  même motif que `list_ideas` / `suggest_similar_ideas`.
- **Quota anti-spam** (trigger `ideas_check_quota`, 5 idées / 24 h / membre) :
  table publique en écriture ouverte à tout membre authentifié, sans lui un
  compte compromis la noierait en quelques secondes.
- **L'auteur vote automatiquement** pour sa propre idée à la création
  (trigger `ideas_auto_vote_author`), sinon elle naît à 0 vote.
- **RPC `list_ideas`** (motif `search_advanced_recipes`) : page + total +
  décompte des votes + « ai-je voté » en une seule requête, `SECURITY
  INVOKER`. **RPC `suggest_similar_ideas`** : prévention des doublons pendant
  la frappe du titre — le plein texte seul échoue sur un mot partiel
  (« chrono » ne matche pas « chronomètre », quasi toujours le cas en cours
  de saisie), d'où un repli trigramme (`pg_trgm`, extension installée hors du
  schéma `public` sur ce projet — d'où `set search_path = public, extensions`
  sur cette fonction). Renvoie aussi `has_voted` par suggestion, pour que son
  bouton de vote direct ne tente pas un second vote (violation de contrainte
  d'unicité sinon).
- **`lib/ideas.ts` (pur) / `lib/ideas-data.ts` (RPC, server-only)** : les
  constantes et types sont utilisés à la fois par la page serveur et par le
  formulaire client (`IdeaForm`) ; regrouper le data-fetching (qui importe
  `next/headers` via `lib/supabase/server`) dans le même fichier faisait
  échouer le build du bundle client. Motif déjà en place pour la recherche
  (`search-params.ts` pur / `search.ts` RPC).
- **Vote optimiste sans resynchronisation bloquante** (`VoteButton`, motif
  `FavoriteHeart`) : état local + rollback en cas d'échec, pas de spinner
  plein écran — c'est une action trop fréquente pour ça. En tri « plus
  votées », la liste ne se réordonne donc pas sous le doigt au moment du
  clic ; elle prend le nouvel ordre à la prochaine navigation.
- **Pas de mécanisme de facettes façon `/recherche`** : le tri (`?tri=`) et
  la pagination (`?n=`) vivent dans l'URL, mais via de simples liens
  (`<Link>`), sans le `SearchProvider` (debounce, panneau mobile) construit
  pour la recherche avancée — un tri à deux valeurs ne le justifie pas.

## Notifications (JEP-278, 279, 280)

**Un seul moteur, `notifier()`** (`lib/notifier.ts`, serveur, client service_role).
Aucun module n'appelle plus lui-même `createNotification` +
`sendEmailBestEffort` : cron d'abonnements, webhook Stripe, résiliation,
contact et tous les événements de la communauté passent par lui. Il lit le
catalogue, les préférences du membre, écrit la cloche (avec anti-rafale), puis
envoie l'e-mail tout de suite ou le met en file de récapitulatif.

- **Le catalogue est la seule source de vérité** (`lib/notification-events.ts`,
  pur) : catégories, événements, canaux par défaut, verrouillage, « récap
  seulement », gabarits, liens. La grille de `/reglages`
  (`NotificationPreferencesCard`) le lit : un événement ajouté au catalogue
  apparaît dans les préférences sans toucher à l'écran. `decisionCanaux` est le
  calcul unique de « où va cet événement ». La clé d'un événement est stockée
  (`notifications.event`, `notification_outbox.event`) : ne jamais la renommer.
- **Événements nés d'une écriture du navigateur** (favori, abonné, validation
  d'une recette ou d'un avis, statut d'une idée, partage, composant de projet) :
  des **triggers SQL** posent une ligne dans `notification_outbox` via
  `mc_notif_emit` (SECURITY DEFINER, propriétaire `postgres`, refuse tout appel
  hors trigger par `pg_trigger_depth()`). `GET /api/cron/notifications` vide
  l'outbox toutes les 15 min (`cron-notifications.yml`). Le navigateur ne fournit
  jamais lui-même une notification : rien à falsifier, et une session « en tant
  que » en lecture seule n'écrit rien, donc ne notifie rien. **Les événements
  nés d'une écriture serveur** (cron, Stripe, contact) appellent `notifier()`
  directement ; un appelant serveur qui agit pour une session doit tester
  `isReadOnlySession()` lui-même.
- **Cloche et page `/notifications`** : la cloche montre les 5 dernières
  (`NOTIFICATIONS_CLOCHE`) et un lien « Voir toutes » ; son badge compte **toutes**
  les non lues (`countUnreadNotifications`), pas seulement les 5 affichées. La
  page (20 par lot, `?n=`) filtre par `?portee=` (`toutes` / `membre` / `admin`),
  **réservé aux admin et gestionnaires** (`lirePortee`) : une notification est
  « d'administration » si sa catégorie est `backOffice` dans le catalogue
  (`CATEGORIES_ADMIN`, déduite, jamais listée à la main) ; une ligne sans
  catégorie concerne le membre (`filtreMembre`, `is.null` indispensable : NULL
  n'est dans aucun `not.in`). **Gras = non consultée** : ouvrir la cloche ou la
  page marque les affichées lues (`read_at`, aucune colonne en plus) mais le gras
  est tenu en état local pendant la visite, jamais déduit de `read_at` — sinon il
  s'éteindrait dès la resynchronisation. **Cloche → page** : la cloche a déjà marqué ses
  entrées lues quand la page s'ouvre, qui ne peut donc plus les reconnaître ; elle en laisse
  la liste dans le `sessionStorage` (par membre, `memoriserNouvelles`), que la page lit une
  fois (`recupererNouvelles`) — best-effort, sans stockage la page n'a que ses propres non
  lues. Logique pure : `lib/notifications-view.ts`.
- **Jamais d'auto-notification** : `acteurId === userId` écarte l'événement.
  Les écritures service_role (`auth.uid()` nul) ne notifient pas un partage : le
  déverrouillage par lien de carnet crée une ligne `book_shares` au nom du
  propriétaire, ce n'est pas un partage voulu par lui.
- **Verrouillé par événement, pas par catégorie** : confirmation de souscription
  et de résiliation (obligation légale, CGV art. 7), réponses du support,
  alerte de changement de mot de passe partent quelles que soient les
  préférences. Le reste de « Abonnement » (J-3, J-1, échec de paiement) respecte
  l'e-mail décoché ; la cloche d'abonnement et de support est toujours affichée.
- **L'unité réglable est la RUBRIQUE (sous-catégorie), pas la catégorie**
  (`RUBRIQUES`, `lib/notification-events.ts`) : 5 sous-catégories dans « Mes
  recettes » (publication ou refus, avis reçus, favoris, projets qui s'en
  inspirent, mise en avant), 3 dans « Communauté », 3 dans « Fournées », 3 dans
  « Boîte à idées », 2 dans « Abonnement » (échéances, crédits IA — JEP-405) ; les
  autres catégories ne sont pas découpées (rubrique unique, de même clé que la
  catégorie). Chaque événement du catalogue porte sa
  `rubrique`. La clé de rubrique (`mes_recettes.favoris`) est stockée telle
  quelle dans `notification_preferences.category` — **aucune colonne ni
  migration pour ajouter une rubrique**. **Héritage** : une ligne au niveau de la
  CATÉGORIE (avant le découpage, ou la reprise de `notify_email = false`) vaut
  pour toutes ses rubriques tant qu'aucune n'est réglée individuellement, pour
  qu'un e-mail refusé ne devienne jamais un e-mail reçu à cause du découpage.
  Les rubriques « récap seulement » (favoris, projets, abonnés, pâtissiers
  suivis, idées soutenues) démarrent sans e-mail, rythme hebdomadaire.
- **« Aucun » n'est pas un réglage** : c'est décocher les deux canaux. Les
  préférences sont des lignes éparses (`notification_preferences`) : seules les
  divergences avec le défaut du catalogue y sont écrites. `profiles.notify_email`
  n'est plus lue (colonne morte, comme `followers_count`) ; la migration l'a
  convertie en « e-mail décoché » sur toutes les catégories désactivables.
- **Récap seulement** : favoris, nouveaux abonnés, recettes d'un pâtissier suivi,
  composant de projet, idée réalisée, files de modération — jamais d'e-mail
  unitaire, un rythme « immédiat » est ramené au quotidien. La cloche reste
  immédiate. **Une entrée de cloche par événement** (arbitrage du 03/10) :
  chaque favori, chaque nouvel abonné et chaque recette d'un pâtissier suivi a
  la sienne, avec le pseudo et un lien, comme sur un réseau social — le seul
  regroupement qui reste est celui des files de modération (« 3 recettes
  attendent votre validation »), où une liste d'admins ne veut pas trente
  lignes. Le mécanisme d'anti-rafale (`groupeParCle` + `gabaritGroupe`, clé
  `group_key`) reste dans le moteur pour un futur événement qui en aurait besoin.
  Seul l'e-mail de récapitulatif rassemble les événements, une ligne chacun.
- **Files de modération : le récapitulatif dit l'état À L'ENVOI** (JEP-386).
  Une ligne de `email_digest_queue` est figée à l'événement et ne garde aucune
  référence à la recette ou à l'avis : renvoyée telle quelle, elle annonçait
  une recette dont l'auteur avait été anonymisé depuis, ou un avis déjà validé.
  Les lignes `moderation_recette` / `moderation_avis` ne sont donc plus qu'un
  **déclencheur** : `envoyerRecapitulatifs` relit les files (`status =
  'pending'`, une lecture par passe) et `lignesModerationActuelles`
  (`lib/notification-moderation-recap.ts`, pur et testé) écrit le compte réel
  et jusqu'à 5 titres. File vidée entre-temps : rien ; plus rien d'autre à
  dire : pas d'e-mail. Le gestionnaire ne reçoit que les recettes (l'écran
  des avis est réservé à l'admin), un rôle retiré ne reçoit rien. Lecture en
  échec : section omise, jamais les lignes figées. **La cloche suit la même
  règle, à la lecture** (`lib/notifications-data.ts`, `entreesFilesActuelles`) :
  une file est une liste d'actions, pas un historique — file vide ou fermée au
  rôle : aucune entrée (liste, page `/notifications` et pastille comprises) ;
  sinon UNE entrée, la plus récente, au texte recomposé. Son état lu / non lu
  est celui de sa propre ligne (c'est elle que l'ouverture marque lue). Seule
  l'équipe paie la lecture des files, une fois par requête. Contrairement au
  mail, **lecture en échec : entrées laissées telles quelles** (une alerte
  passagèrement fausse vaut mieux qu'une alerte perdue). Les push déjà
  envoyés ne se retirent pas (la modération n'en émet pas par défaut).
- **Les favoris sont nominatifs pour l'auteur de la recette** (arbitrage
  JEP-280) : ils restent absents du profil public, mais l'auteur voit le
  pseudo. Écrit dans `/confidentialite` ; changer cette règle impose d'y
  revenir.
- **Quota Brevo : 300 e-mails par jour** (`email_quota`, réservation atomique
  par la RPC `email_quota_reserver`, jour compté en `Europe/Zurich`). Les e-mails
  verrouillés peuvent puiser dans les 40 derniers ; au-delà du plafond souple,
  un e-mail immédiat bascule dans le prochain récapitulatif au lieu d'être
  perdu. Un récapitulatif qui dépasse le quota reste en file pour la passe
  suivante.
- **La passe quotidienne se rattrape** (04/10/2026) : GitHub retarde ou saute
  des tâches planifiées — le jour du lancement, trois passes `outbox` seulement
  avaient tourné en douze heures et le créneau de 05:30 UTC jamais. Toute passe
  `outbox` postérieure à 05:30 UTC joue donc aussi la quotidienne du jour
  (`quotidienARattraper`), **une seule fois** : le jour de Zurich est réservé
  atomiquement dans `site_settings` (`notifications_quotidien_du`,
  `reserverQuotidien`) ; la réservation est rendue si la passe échoue. Un
  `?passe=quotidien` explicite rejoue toujours (rappels et récapitulatifs sont
  dédoublonnés). Aucune migration.
- **Rappels de fournée** (`lib/notification-rappels-data.ts`, passe `quotidien`
  de 05:30 UTC) : étape à commencer le jour J − n, veille, invitation à donner
  son avis le lendemain d'une fournée terminée sans avis, recette mise en avant
  le jour où sa plage commence. **Les dates se calculent en `Europe/Zurich`**
  (`lib/notification-rappels.ts`) ; l'heure d'envoi, elle, suit l'UTC du cron
  (7 h 30 l'été, 6 h 30 l'hiver). Chaque rappel porte une clé de dédoublonnage
  (`notification_dedupe`) : relancer le cron n'en renvoie aucun deux fois,
  cloche coupée ou non.
- **Un e-mail déjà composé part à l'identique** (`emailPrecompose`) : les textes
  d'abonnement, de Stripe et de résiliation existaient avant le moteur. Le flux
  de contact garde son envoi propre (réservation `deploy_email_status`) et ne
  passe par le moteur que pour la cloche (`sansEmail`).
- **Tous les e-mails facultatifs** portent un pied de page vers
  `/reglages#notifications` (le bloc s'ouvre à l'arrivée) et l'en-tête
  `List-Unsubscribe`. Pas de désinscription en un clic sans connexion.
- **Tables du moteur absentes de `lib/database.types.ts`** jusqu'à la
  régénération : accès non typé, comme `notifications` avant elles.
- **Vidange de la file : une boucle interne, pas seulement GitHub**
  (17/10/2026). La tâche planifiée GitHub, censée passer toutes les 15 min, a
  tourné **8 fois en 22 heures** (trous de 2 à 4 h) : favoris, avis et abonnés
  arrivaient avec des heures de retard, sur la cloche comme sur le téléphone.
  `instrumentation.ts` lance donc, au démarrage du processus, une boucle
  (`lib/outbox-boucle.ts`) qui appelle `viderOutbox` **chaque minute** — un seul
  SELECT quand la file est vide. La tâche GitHub reste en place comme filet de
  sécurité.
  - **Opt-in : `OUTBOX_BOUCLE=true`**, posée sur le **seul nœud applicatif de
    production**. L'aperçu de PR tourne avec de vrais secrets et la même base :
    une boucle active là-bas viderait la file **en concurrence** avec la
    production, et la sérialisation ci-dessous ne vaut que dans un processus —
    chaque événement serait notifié deux fois.
  - **Une vidange à la fois par processus** (`enFile`, `lib/en-file.ts`, file
    tenue sur `globalThis` parce que instrumentation et routes sont empaquetées
    séparément) : la boucle et `GET /api/cron/notifications` ne lisent jamais les
    mêmes lignes en même temps. Cela repose sur `instances: 1` (déjà exigé par
    les caches) : passer à plusieurs instances impose d'abord de réserver chaque
    ligne de la file en base, comme `reserverQuotidien`.
  - Un tour lent n'empile pas les suivants, un échec n'arrête pas la boucle (même
    message d'erreur journalisé une seule fois). Absente de `next build`.
  - **Elle joue aussi la passe quotidienne** (rappels de fournée,
    récapitulatifs), dès 05:30 UTC et une fois par jour de Zurich, **jamais entre 22 h / 23 h et
    minuit UTC** (Zurich y est déjà au lendemain : la passe partait à 0 h 02
    heure suisse jusqu'au 24/10/2026, `quotidienARattraper`)
    (`rattraperQuotidienne`, `lib/notification-quotidien-data.ts`, code partagé
    avec la route cron). Le jour est réservé en base (`reserverQuotidien`) :
    aucun doublon avec la tâche GitHub, qui reste le filet de sécurité. Mémoire
    du processus : le jour joué n'est plus revérifié, une réservation refusée ou
    une passe échouée ne sont retentées que 10 minutes plus tard — sans cela,
    chaque minute de la journée coûterait deux requêtes. L'heure d'envoi devient
    ~05:31 UTC (7 h 31 l'été) au lieu de celle du créneau GitHub.
  - **Vérifier le démarrage** (Web SSH du nœud 216658) :
    `pm2 logs 0 --lines 200 --nostream | grep boucle` doit montrer
    « notifications/boucle : démarrée ».
- **Troisième canal : « Sur le téléphone » (Web Push standard, 05/10/2026).**
  Pas de Firebase ni d'application native : le serveur signe (clés VAPID,
  bibliothèque `web-push`) et dépose chez le service de push du navigateur, qui
  relaie jusqu'à l'appareil, charge chiffrée de bout en bout. Deux réglages
  indépendants : la case « Sur le téléphone » de la grille dit **quoi** part
  (`notification_preferences.push`, rubrique par rubrique), le bloc
  `PushDeviceSection` en tête du même écran dit **où** (`push_subscriptions`, une
  ligne par navigateur). Sans appareil activé, rien ne part, quoi que dise la
  grille.
  - **`pushEffectif` (`lib/notification-events.ts`) décide, `decisionCanaux` n'est
    pas touchée** : actif par défaut pour les rubriques « immédiates », jamais
    pour le récapitulatif ni la modération ; une valeur `null` vaut le défaut de
    la rubrique, **jamais** une ligne de catégorie (toutes antérieures au canal).
    **Aucun verrou** : un événement verrouillé (légal, support) respecte la case
    — l'obligation porte sur l'e-mail. D'où une lecture des préférences même
    pour un événement verrouillé dans `notifier()`.
  - **Liste blanche des services de push (`lib/push.ts`), impérative** :
    l'adresse d'abonnement vient du navigateur, et le serveur y envoie des
    requêtes — sans contrôle, c'est une SSRF vers le réseau interne. Vérifiée à
    l'enregistrement ET à l'envoi. Une nouvelle famille de navigateurs dont le
    service n'y figure pas échoue à l'activation (« abonnement non reconnu ») :
    c'est la liste à compléter, jamais le contrôle à desserrer.
  - **Une seule porte d'écriture** : `POST/DELETE /api/push/abonnement` (clé
    service_role, refusée en lecture seule). `push_subscriptions` n'a qu'une
    policy de lecture `user_id = auth.uid()`. Un même navigateur suit le membre
    **connecté** (upsert par `endpoint`) ; au plus `APPAREILS_PUSH_MAX` appareils
    par membre ; un 404/410 du service supprime l'appareil.
  - **iOS : seulement l'application installée sur l'écran d'accueil** (iOS ≥
    16.4) — dans Safari, `PushManager` n'existe pas. Le bloc l'explique au lieu de
    dire « non pris en charge ». Tout push doit afficher une notification (le
    service worker le garantit) : Safari retire l'autorisation sinon.
  - **Délais** : les événements nés d'une écriture navigateur passent par
    l'outbox, vidée toutes les 15 min — leur push arrive avec ce retard. **Le push
    ne sert pas de minuteur** : ni ponctuel, ni garanti.
  - **Avant la migration, rien ne casse** : les lectures de préférences
    retombent sans `push` si la colonne manque, la grille n'écrit `push` que
    quand la case change, `/reglages` masque le canal tant que les clés VAPID
    sont absentes. **Changer les clés VAPID coupe tous les appareils** (chacun
    devra réactiver).
  - `POST /api/push/test` envoie une notification d'essai aux seuls appareils
    du membre (20 s entre deux essais) : le moyen de vérifier un téléphone de
    bout en bout. **Le bouton se montre dès que le compte a un appareil**, y
    compris sur un navigateur qui n'est pas abonné (« Envoyer un essai à mes
    appareils ») : c'est ainsi qu'on teste un téléphone depuis un autre écran —
    il n'existait auparavant que sur un navigateur déjà activé, ce qui rendait
    impossible un essai « téléphone fermé » depuis l'ordinateur. **L'essai et les
    vraies notifications partent en priorité haute** (`urgence: 'high'`, en-tête
    `Urgency`, passée par `notifier()`) pour traverser l'économie d'énergie du
    téléphone. Jusqu'au 24/10/2026, seules les notifications d'essai l'avaient :
    l'essai arrivait, les favoris et rappels restaient bloqués sur un Android en
    veille. Le coût en batterie est négligeable à quelques push par jour ;
    `normal` reste le défaut d'`envoyerPush`, pour un éventuel envoi de masse.

## E-mails : gabarit unique, expéditeur, signature (JEP-277, 377, 378, 375, 276)

- **Un seul gabarit** (`habillerEmail`, `lib/email-gabarit.ts`, pur) : en-tête
  de marque, corps, signature « L'équipe de Je pâtisse ! », photo de signature,
  pied. Appliqué par `sendEmail` (`lib/email.ts`) à **tout** envoi : un
  composeur ne produit que le CORPS (`html` facultatif, sinon le texte est mis
  en paragraphes) et **ne signe jamais lui-même** (la signature serait doublée ;
  `sansSignature` rattrape les anciennes formes). `pied` est obligatoire à
  chaque envoi : `preferences` (facultatif, lien vers `/reglages#notifications`),
  `obligatoire` (légal, sécurité, support — `notifier` le déduit de
  `verrouille`), `interne` (adressé à l'équipe).
- **Expéditeur affiché « Je pâtisse ! »** (`expediteur`, `EMAIL_SENDER_NAME`
  pour le changer) : Gmail affichait la partie locale de l'adresse, « noreply ».
  Les e-mails de GoTrue ont leur propre nom (`GOTRUE_SMTP_SENDER_NAME`, nœud 216114).
- **Photo de signature** : Admin → Photos du site → « Signature des e-mails »
  (`EmailSignaturePhotoManager`), **1600 × 320 px** imposés (recadrage 5:1 à
  l'ouverture, une image d'un autre format n'est pas enregistrée), JPEG
  (Outlook n'affiche pas le WebP), `site_settings.email_signature_photo`. Lue
  par `signatureEmail` avec un cache de 5 minutes par processus. Absente :
  rien d'affiché. **Lien facultatif** (`site_settings.email_signature_link`,
  même écran) : un clic sur la photo ouvre cette adresse ; `https://` seulement
  (`lienSignatureValide`), revérifié à l'envoi. Vide : photo non cliquable.
- **Signature : réseaux sociaux et tutos** (03/12/2026, sans ticket) : sous « L'équipe de Je pâtisse ! », un encart « Bien démarrer en vidéo » (lien `/aide`) puis les réseaux en **ronds** (`habillerEmail`, options `tutos` / `reseaux`). Lus par `signatureEmail` (cache 5 min) : `social_links` via `liensAffichables` (mêmes règles que l'en-tête, Admin → Réseaux sociaux) et au moins une ligne `tutos.visible` — sans tuto visible, pas d'encart (l'onglet n'existerait pas sur `/aide`), et chaque lecture en échec retire seulement son bloc. **Les ronds sont des PNG** servis par le site (`public/email/<réseau>.png`, 64 px affichés à 32) : Gmail et Outlook n'affichent pas le SVG ; `scripts/icones-email.mjs` les régénère depuis `lib/social-icons.ts` si un glyphe ou la couleur change. Le mail de confirmation d'inscription cite aussi les tutos dans son corps (`blocTutos`, `lib/gotrue-modeles.ts`), même condition. Le texte du bouton (`boutonEmail`) est centré.
- **Test e-mail du back-office : un type d'e-mail existant, sur données fictives** (Admin → Test e-mail, admin complet, JEP-441 / JEP-442). Liste déroulante « Type d'e-mail » (« Saisie libre » par défaut : le formulaire d'origine reste intact), regroupée par famille (compte et sécurité, abonnement, notifications, récapitulatifs, contact). Le catalogue est `lib/email-tests.ts` (pur et testé) : **mêmes composeurs que la production**, alimentés par une fausse recette, un faux pseudo et de fausses adresses — on relit ainsi un e-mail que rien ne déclenche (aucun rappel de fournée, aucun abonnement à résilier). Chaque événement du catalogue des notifications est repris d'office ; **le test `lib/email-tests.test.ts` échoue si un événement ajouté n'a pas son e-mail de test** (les messages précomposés — abonnement, compte, contact — sont listés à la main). Le contenu est composé par `/api/admin/send-test-email` (`GET ?type=` : aperçu habillé, sans envoi ; `POST { email, type }` : envoi) — le navigateur ne reçoit que libellés et familles. **Rien n'est écrit** : ni `notifier()`, ni cloche, ni file ; objet préfixé « [TEST] » (`PREFIXE_TEST`) ; l'envoi passe par `sendEmail`, donc avec la vraie signature (réseaux, tutos). Destinataire pré-rempli avec l'adresse de l'admin connecté, conservé après l'envoi d'un type (on le reteste souvent). Un nouveau composeur d'e-mail précomposé doit ajouter son entrée à `lib/email-tests.ts`.
- **Passe quotidienne = un seul e-mail par membre** (JEP-375) : les rappels
  (étapes du jour, veille, invitation à l'avis, mise en avant) passent par
  `notifier` avec `regrouperEmail` — leur e-mail rejoint la file du
  récapitulatif quotidien, envoyée juste après par la même passe. Le
  récapitulatif est découpé **en sections par rubrique** (`sectionsRecap`),
  rappels de fournée en tête. Cloche et téléphone restent un par rappel. Les
  e-mails immédiats (hors passe quotidienne) ne sont pas regroupés (arbitrage
  du 23/10/2026).
- **Rappel de la veille** : il dit « commence demain » seulement si aucune
  étape n'est encore tombée (`fourneeDejaCommencee`), sinon « Jour J demain ».
  (L'envoi de 00:02 heure suisse est corrigé dans `quotidienARattraper`, cf.
  « Notifications ».)
- **Échec d'un e-mail d'abonnement tracé et retenté** (cron d'abonnements) :
  `notifications_sent.email_status` (`sent` / `failed` / `skipped` / `pending`),
  `email_error`, `email_attempts`. Un `failed` est repris au passage suivant
  (3 essais au plus), **e-mail seul** (`notifier` avec `sansCloche`) : la cloche
  n'est jamais doublée. Colonnes posées par `psql` (nœud 216075) ; absentes,
  l'ancien comportement reste (échec perdu), rien ne casse.
- **Échec de prélèvement** : l'e-mail porte les liens vers Mon forfait, le
  portail Stripe (si `NEXT_PUBLIC_STRIPE_PORTAIL_CONNEXION_URL`) et `/plans`
  (`emailEchecPaiement`, `lib/billing.ts`).
- **Modèles GoTrue en français** (JEP-276) : confirmation d'inscription, mot de
  passe oublié, changement d'adresse, servis par `app/api/gotrue-modeles/*`
  (`lib/gotrue-modeles.ts`), même gabarit, liens en `token_hash`. L'inscription
  transmet `{{ .RedirectTo }}` en `suite`, dont `/auth/callback` extrait le
  `next` (`nextDepuisSuite`) — sans quoi un lien de partage de carnet (JEP-21)
  serait perdu à la confirmation. Variables du nœud 216114 : `DEPLOY.md`
  § « Modèles d'e-mails GoTrue ».

## Contact et suivi Jira

Formulaire de contact public (`/contact`), notification de l'administrateur,
création automatique d'un ticket Jira pour les signalements de bug, suivi de
son avancement, et e-mail au demandeur quand la correction est **réellement
en ligne**. Décisions de conception détaillées, écarts assumés vis-à-vis de
la spécification d'origine, et points restés non vérifiés faute d'accès à un
projet Supabase/Jira réel : **`docs/contact-jira.md`**.

- **Supabase est la source de vérité, Jira reçoit un ticket pseudonymisé**
  (référence + UUID du membre, jamais son e-mail, son nom, son IP ni son
  user-agent brut) — `corpsTicketJira` (`lib/contact.ts`) est le seul
  constructeur de description de ticket, testé sur cet invariant. Un
  signalement `donnees-personnelles` ne crée **jamais** de ticket, garanti à
  la fois par le code et par une contrainte SQL
  (`contact_messages_jira_bug_only`).
- **Quatre modules serveur, une seule logique pure.** `lib/contact.ts` (pur :
  validation, mappage des statuts Jira, décision de synchronisation,
  compositions d'e-mails — importable par le formulaire, un Client
  Component) ; `lib/contact-data.ts` (flux public, `/api/contact`) ;
  `lib/contact-admin-data.ts` (back-office : lectures via le client de
  session — RLS, écritures via `createAdminClient()`, **aucune policy
  d'écriture n'existe sur ces tables, pour personne, admin compris**) ;
  `lib/contact-sync-data.ts` (webhook + réconciliation Jira, **sans aucune
  session** : tout, lectures comprises, passe par la clé service_role).
- **`decisionSynchroJira`** (`lib/contact.ts`) est le point de calcul UNIQUE
  du webhook Jira, de la réconciliation quotidienne et du bouton
  « Resynchroniser maintenant » : idempotence (le statut Jira n'a pas
  changé) → mappage (`Terminé` → `a_deployer`, `Déployé` → `termine`) →
  protection d'une clôture prononcée à la main par un administrateur, dans
  cet ordre. Statuts Jira reconnus par **id en priorité**, le nom en repli —
  l'id survit à un renommage dans Jira, contrairement au nom seul.
- **L'e-mail de déploiement part immédiatement**, pas après un délai (ce
  qu'aurait exigé un cron Vercel au quart d'heure, incompatible avec le plan
  Hobby) : `deploy_notify` (interrupteur par demande, à couper *avant* le
  passage en « déployé ») est donc le seul moyen de l'empêcher — une fois
  parti, aucun retour en arrière. Réservation par `UPDATE ... WHERE
  deploy_email_status = 'pending'` avant l'envoi réel (doctrine « réserver
  plutôt que constater », cf. `lib/quota-route.ts`) : protège contre une
  course entre le webhook et la réconciliation. Un échec passe en `failed`,
  **jamais** de retour à `pending` — un envoi manqué se rattrape par la
  réponse manuelle de l'administrateur, jamais par un nouvel essai
  automatique. Un membre connecté reçoit aussi une notification in-app,
  indépendante du canal e-mail (elle ne dépend que de `user_id`, pas d'une
  adresse ni du succès de l'envoi).
- **E-mails par SMTP Brevo** (`lib/email.ts`, déjà en production pour les
  notifications d'abonnement) — pas de second fournisseur. **AWS SES a été
  retiré** à la migration Infomaniak (docs/migration-infomaniak.md § 7.9 bis) :
  le compte restait en bac à sable sans perspective de sortie, ce qui
  n'atteignait aucun destinataire non vérifié. Les variables portent un nom
  neutre (`SMTP_*`, `EMAIL_SENDER`) plutôt que celui d'un fournisseur.
- **Aucune liste de suppression locale des bounces/complaints.** SES en
  portait une (`email_suppressions`, alimentée par un webhook SNS) : Brevo
  tient la sienne côté serveur et refuse de lui-même les adresses ayant
  rebondi — la protection de réputation ne disparaît pas, elle change de
  main. Ce qui disparaît, c'est la visibilité locale sur ces adresses. La
  table `email_suppressions` reste en base, non lue et non écrite par
  l'application — même doctrine que `profiles.followers_count` (« les
  supprimer est une migration séparée, hors périmètre »). Un webhook Brevo
  pour la réalimenter est un chantier possible, non entamé.
- **Back-office** : `/admin/contact`, réservé à l'admin complet
  (`requireFullAdmin()`), fenêtre des 200 demandes les plus récentes plutôt
  qu'une pagination serveur complète, filtres statut/type en cases à cocher
  (multi-sélection, dans l'URL, tout coché par défaut — un paramètre absent
  vaut « tout coché », une valeur vide vaut « rien coché »), tri/recherche/
  anomalies côté client. Toute mutation (statut, réponse, notes, suppression)
  vit dans la fiche détail (`/admin/contact/[reference]`, adressée par la
  référence humaine) — jamais dans la liste.
- **Photos jointes** (`contact_message_photos`, jusqu'à 3 par demande,
  compressées côté client comme le reste du site) : visibles uniquement dans
  la fiche détail admin — **jamais transmises à Jira**, qui ne reçoit qu'une
  ligne de texte et l'URL directe vers la fiche admin quand une photo est
  jointe (`ContexteTicket.photoAdminUrl`). Une photo est un contenu libre du
  visiteur, rien ne garantit son absence de donnée personnelle : l'envoyer
  romprait l'invariant de pseudonymisation ci-dessus. Cf.
  `docs/contact-jira.md` §15.
- **Suivi côté membre** : section « Mes demandes de contact » dans
  `/reglages` (`lib/contact-member-data.ts`), avec une fiche par demande
  (`/reglages/mes-demandes/[reference]`) montrant le message, les réponses
  reçues et l'avancement du statut — jamais le contexte technique ni le
  détail Jira. Repose sur quatre policies RLS `*_membre_lecture` (`user_id =
  auth.uid()`), en plus des `*_admin_lecture` déjà en place. Le lien apparaît
  sur l'écran de confirmation du formulaire uniquement pour un visiteur
  connecté. Cf. `docs/contact-jira.md` §16.
- **Réponse du demandeur depuis son suivi** : le membre peut ajouter un
  message à sa demande depuis cette même fiche — `contact_replies.author_kind`
  (`'admin' | 'member'`) distingue qui a écrit, dans le même fil que les
  réponses admin. **Aucun effet automatique sur le statut** (contrairement à
  une réponse admin, qui fait passer `recu` → `en_cours`) : réouvrir une
  demande `termine`/`a_deployer` toucherait `closed_at` (purge) et
  l'idempotence de l'e-mail de déploiement — l'administrateur, prévenu par
  e-mail (best-effort, sans colonne de suivi dédiée), change le statut à la
  main s'il y a lieu. Changer un statut ou répondre EN TANT QU'administrateur
  restent des gestes exclusifs à `lib/contact-admin-data.ts` : cette écriture
  reste, comme toutes les autres du module, exclusivement via
  `createAdminClient()` — aucune policy d'écriture n'est ajoutée. Cf.
  `docs/contact-jira.md` §17.
- **Photos sur une réponse, commentaire Jira à chaque échange** : une
  réponse, admin ou membre, peut porter une photo (`contact_reply_photos`,
  widget partagé `PhotoUploader.tsx`). Une photo admin n'est **jamais**
  incluse dans l'e-mail envoyé au demandeur (une data-URL n'est pas fiable
  une fois embarquée) — seulement mentionnée avec un lien vers son suivi
  (`/reglages/mes-demandes/[reference]`), et uniquement si le demandeur est
  un membre **connecté** : un visiteur n'a nulle part où la consulter par
  e-mail, elle reste alors visible seulement dans le panneau admin et le
  commentaire Jira. Chaque réponse, admin ou membre, ajoute aussi un
  commentaire pseudonymisé sur le ticket Jira existant
  (`commenterReponseJira`, `lib/contact-data.ts`, point d'entrée unique pour
  les deux écrans) — jamais si la demande n'est pas un bug ou n'a pas encore
  de ticket. Échec tracé (`contact_replies.jira_comment_status` /
  `jira_comment_error`, bouton « Renvoyer le commentaire » côté admin),
  contrairement à la notification e-mail du point précédent : un commentaire
  manqué désynchronise silencieusement le ticket de la vraie conversation.
  Cf. `docs/contact-jira.md` §18-19.
- **Anti-spam sans traceur tiers** : honeypot, délai minimum de 3 s porté
  par un jeton **signé côté serveur** (`CONTACT_FORM_SECRET` — un horodatage
  lu du navigateur ne protégerait rien), limitation de débit comptée en base
  (pas en mémoire de process, cette route écrivant avec la clé
  service_role).
- **Tâche planifiée** : `GET /api/cron/contact-jira` (réconciliation
  quotidienne, filet de sécurité — Jira ne réessaie jamais un webhook
  échoué), portée par `.github/workflows/cron-contact-jira.yml` à 2 h 30
  UTC, après le cron d'abonnements.

## CGV et souscription

`/cgv` (texte, `app/cgv/page.tsx`) et `lib/cgv.ts` (`CGV_VERSION`). Détail :
`docs/abonnements.md` §16.

- **Pas de renonciation au droit de rétractation** : la fenêtre de
  souscription (`CheckoutWaiverDialog`) demande l'acceptation des CGV et
  l'**accès immédiat** au service, deux cases distinctes. Le membre garde ses
  14 jours, remboursé au prorata (geste manuel, Dashboard Stripe).
- **Revérifié côté serveur** (`checkout`, `changer` en montée) avec la version
  en vigueur, tracé en métadonnée Stripe (`cgv_version`, `cgv_accepted_at`).
  **Modifier le fond du texte impose une nouvelle `CGV_VERSION`.**
- **Confirmations écrites de souscription et de résiliation envoyées quelle
  que soit la préférence de notification** : ce sont des obligations légales
  (support durable, résiliation en trois clics), pas des notifications.

## Page des formules sur téléphone (06/12/2026, sans ticket)

`/plans` (`PlansPage`) garde son **tableau dès 768 px**, inchangé ; **en dessous**
(`md:hidden`) elle rend `PlansMobile` (`components/plans/PlansMobile.tsx`), car le
tableau exigeait 720 px de large et défilait de côté. Deux affichages d'une même
grille, sélecteur « Les formules / Comparer 2 formules » (masqué avec moins de
trois formules) :

- **Les formules** (défaut) : une carte par formule en défilement horizontal à
  accrochage (`snap-x`, `snap-always`, flèches, points, touches ← →). Départ sur la
  formule payante du membre, à défaut la première payante. Un **bandeau collé**
  (nom, tarif, accroche) reste sous l'en-tête du site (`--site-header-h`) quand on
  descend, calé sur la largeur de la carte affichée. Il est posé AVANT le
  défilement horizontal : un `overflow` sur un ancêtre couperait le `sticky`. Les
  boutons sont calés en bas d'un bloc de hauteur fixe (`min-h-[5.75rem]`) pour que
  « Votre plan actuel » (un bouton) tombe à la hauteur de « S'abonner ».
- **Comparer 2 formules** : tableau à deux colonnes au choix (le lien « Comparer
  avec une autre formule » d'une carte préremplit sa formule et sa voisine),
  en-tête collé (nom + tarif ; « / mois » toujours sur sa propre ligne, sans quoi un
  prix qui passe à la ligne décale les boutons), boutons en première ligne du corps.
- **Une seule source** : `BoutonPlan` (règles essai / plan actuel / rétrogradation,
  prop `compact` pour les libellés courts), `lignesDeFonction` (`lignes.ts`, coûts IA
  de `lib/credits-ia.ts`) et `ValeurDroit` sont partagés avec le tableau. Un affichage
  de plus ne doit jamais recoder ces règles. La bascule mensuel/annuel reste gérée
  par `hasYearlyOption` (masquée sans tarif annuel).
- **Bord collant = bas réel de l'en-tête** (`--plans-top`, mesuré par `caler`, suivi image par image pendant l'animation de la bande « Suivre ») : `--site-header-h` fixe laissait un vide en descendant et le bandeau était recouvert en remontant (retour du 06/12/2026). Même repli que `.has-social-strip` ; le logo de l'en-tête reste à 1,7 rem sous 400 px (le picto « ? » le recouvrait).
- **Non vérifié sur un vrai téléphone** : géométrie contrôlée par captures à 360 px
  (banc d'essai hors dépôt) ; le geste tactile et le `sticky` sous l'en-tête réel du
  site sont à essayer sur l'aperçu de PR.

## Réglages du compte

`/reglages` (l'atelier — ce qu'on règle pour soi, distinct de la vitrine
`/u/[handle]`) est découpé en **sept rubriques**, chacune sa route, avec un
**menu latéral** (03/12/2026, sans ticket ; maquettes A + recherche C).
Déclaration unique : `lib/reglages-rubriques.ts` (`RUBRIQUES`, `REGLAGES_INDEX`,
pur et testé).

| Rubrique | Route | Blocs |
|---|---|---|
| Profil | `/reglages/profil` | `ProfileHeader` + formulaire de profil en ligne |
| Connexion et sécurité | `/reglages/securite` | e-mail, mot de passe |
| Forfait et crédits IA | `/reglages/forfait` | `UsageCard`, historique des crédits |
| Notifications | `/reglages/notifications` | grille cloche / e-mail / téléphone |
| Partages et abonnements | `/reglages/partages` | suivis, partages de carnet, de recettes |
| Mes demandes | `/reglages/demandes` | demandes de contact (fiche : `/reglages/mes-demandes/[reference]`) |
| Mes données | `/reglages/donnees` | export, suppression du compte |

- **Le layout (`app/reglages/layout.tsx`) ne lit rien** : en-tête, menu
  (`ReglagesShell`, `MenuReglages`) et pied de page y sont posés une fois ;
  chaque page garde son `requireUser` et ne lit **que ses propres données**
  (la page unique en lisait onze). Le profil applicatif partagé par Profil et
  Mes données vient de `chargerProfilReglages` (`lib/reglages-data.ts`).
- **Dès 1 024 px** : menu latéral collant à gauche. **En dessous** : `/reglages`
  est la liste des rubriques (titre + description), chaque rubrique ouverte
  porte un lien « ‹ Réglages ». La liste est masquée sur grand écran et
  `AllerALaRubrique` renvoie alors vers Profil (le serveur ne connaît pas la
  largeur : un bref passage à vide est possible).
- **Anciennes adresses** : un fragment n'atteint pas le serveur, donc
  `/reglages#notifications` (e-mails déjà envoyés) est redirigé dans le
  navigateur (`adresseDepuisAncienneAncre`) ; `?abonnement=confirme` est
  redirigé par le serveur vers `/reglages/forfait`. Les liens émis par le code
  (pied des e-mails `CHEMIN_PREFERENCES`, retour Stripe, notifications d'abonnement
  et de mot de passe) pointent directement vers la rubrique. Le gabarit GoTrue
  de changement d'adresse vise toujours `/reglages` (modèle externe).
- **Le formulaire de profil est affiché dans la page** (`ProfileHeader`, prop `editeurEnLigne`, 03/12/2026) : pseudo, devise, ville, date de naissance, bio et liens sous l'en-tête, sans le bouton « Modifier le profil » ni la fenêtre (qui reste l'éditeur partout où la prop est absente). La bio et les icônes de liens de l'en-tête, redondantes, sont masquées ; le formulaire reste ouvert après l'enregistrement (« Profil enregistré. », pas d'« Annuler »). Masqué en lecture seule (« en tant que »). Mêmes règles qu'avant (`/api/pseudo/choisir`, délai de 60 jours).
- **Recherche « Chercher un réglage »** (2 lettres minimum, casse et accents
  ignorés, `chercherReglages`) : un résultat mène à la rubrique ET au bloc
  (`#ancre`, `SettingsCard id`). **Tout bloc ajouté doit entrer dans
  `REGLAGES_INDEX`** ; le test vérifie que chaque ancre existe dans
  `components/profile`. Mots-clés (`mots`) pour les termes absents du libellé.
- **`SettingsCard` est désormais ouvert par défaut** (la rubrique est déjà un
  choix), toujours repliable ; il suit `hashchange` pour amener au bloc.
- Pas de badge de compte dans le menu : cela coûterait une lecture par page.

Chaque rubrique rend les blocs suivants, un par relation révocable côté
propriétaire pour les partages :

- **`FollowingCard`** (« Mes abonnements ») : pâtissiers suivis
  (`lib/follows.ts` `getFollowing`), retrait via `follows` delete.
- **`BookSharesCard`** (« Partages de mon carnet ») : mêmes lignes que la
  liste interne de `ShareBookButton`, ici pour consultation/révocation sans
  ouvrir la fenêtre de partage.
- **`RecipeSharesCard`** (« Partages de mes recettes ») : **uniquement**
  `recipe_shares` (partages recette par recette), jamais les partages de
  carnet — les deux granularités restent des cartes séparées, cf. « Partage
  du carnet » (`lib/shares.ts`). Un membre peut donc avoir accès à une
  recette via son carnet sans apparaître ici ; la carte le rappelle en clair
  plutôt que de laisser croire à une liste exhaustive des accès.
- **Compteurs recalculés, jamais dénormalisés** (même doctrine que
  `author_ratings`) : `profiles.followers_count` / `following_count` ne sont
  écrites nulle part (cf. `lib/follows.ts`) et ne doivent **pas** être lues —
  `ProfileHeader` reçoit `followCounts` déjà calculé par le serveur
  (`getFollowCounts`). Ces deux colonnes restent en base, mortes ; les
  supprimer est une migration séparée, hors périmètre de cet écran.
- **Note moyenne d'un profil public** (`getPublicProfileStats`) : `null`
  (donc masquée) tant que `author_ratings.rated_recipes` est à 0 — sans ça,
  un auteur sans aucune note affiche une moyenne de 0/5, indiscernable d'une
  vraie mauvaise moyenne.

## Réseaux sociaux de l'en-tête (JEP-15)

Raccourcis vers Instagram, TikTok, YouTube, Pinterest et Facebook, gérés depuis
**Admin → Réseaux sociaux** (`/admin/reseaux`, admin complet — `requireFullAdmin`).

- **Table `social_links`** (`network` clé primaire, `url`, `is_visible`,
  `position`, `updated_at`) : cinq lignes posées par la migration, **jamais
  créées ni supprimées par l'application** (l'écran ne fait que des `update`).
  Lecture publique, écriture admin (RLS) ; DDL par `psql` sur le nœud 216075.
  **La table doit exister avant le déploiement** — sinon la lecture échoue et
  l'en-tête n'affiche simplement rien (jamais d'erreur).
- **Règle d'affichage unique** : `liensAffichables` (`lib/social-links.ts`, pur
  et testé) — adresse non vide ET `is_visible`, ordre fixe, sans trou. Liste
  vide : ni ronds, ni filet, ni bande mobile.
- **Lecture en cache** : `getSocialLinks` (`lib/data/reference.ts`, étiquette
  `reference:social_links`), invalidée à l'enregistrement par
  `revalidateReference('social_links')` AVANT `router.refresh()`.
- **Validation** (`erreurUrlReseau`) : `https://` obligatoire, nom d'hôte égal au
  domaine ou sous-domaine (jamais une sous-chaîne : `instagram.com.evil.fr`
  refusé). Espaces de bord retirés à l'enregistrement.
- **Pied de page** (`SocialRondsFooter`, `components/Footer.tsx`) : bloc
  « Suivre Je pâtisse ! » sous le texte de présentation, mêmes ronds (36 px) sur
  tous les écrans. `Footer` est un composant serveur asynchrone : il relit
  `getSocialLinks`, déjà en cache et déjà lu par l'en-tête de la page — aucune
  requête de plus. Ne jamais l'importer depuis un Client Component.
- **Deux présentations, une liste** (`components/SocialLinks.tsx`) : ronds entre
  la cloche et l'avatar dès 768 px (30 px bureau / 28 px tablette), bande
  « Suivre » bordeaux sous 768 px. **La bande reste toujours visible** (décision du 06/12/2026) : elle se repliait
  au défilement vers le bas ; la règle CSS de repli est retirée, l'attribut
  `data-bande` de `<html>` (posé par le composant) n'a plus d'effet.
- **Glyphes** : tracés de simple-icons (CC0) recopiés dans `lib/social-icons.ts`,
  pas de dépendance. Monochromes (`currentColor`), jamais les couleurs des marques.
- **Mesure** : `social_click` (`network`, `placement` : `header` | `mobile_strip` | `footer`).

## Partage du carnet par lien (JEP-21)

Deux partages externes, à côté du partage nominatif (`ShareBookButton`,
`book_shares`) : le **site** (« Partager Je pâtisse ! », pied de page,
`ShareSiteButton`) et le **carnet** par un lien public
`/carnet/partage/<jeton>`. Même panneau pour les deux (`SocialSharePanel` :
feuille native, Facebook, Pinterest, WhatsApp, X, e-mail, Instagram, copie) ;
chaque page porte sa carte d'aperçu (`app/opengraph-image.tsx`,
`app/carnet/partage/[jeton]/opengraph-image.tsx`).

- **Jeton signé, pas de table** (`lib/book-link.ts`) : le lien est permanent
  et non révocable (arbitrage JEP-21), il n'y a donc rien à mémoriser — un
  HMAC de l'id du propriétaire suffit, sans migration. Secret
  `CARNET_PARTAGE_SECRET`, à défaut dérivé de `SUPABASE_SERVICE_ROLE_KEY`.
  **Changer l'un ou l'autre invalide tous les liens distribués** — c'est
  aussi la seule révocation possible. Un besoin de révocation par carnet
  imposera une table ; ce module est le seul endroit à changer.
- **Un lien n'ouvre jamais les brouillons** (`PORTEE_LIEN = 'published'`) :
  il circule sans qu'on sache jusqu'où. Déverrouiller n'écrase jamais un
  partage nominatif existant (`ignoreDuplicates`), qui peut être plus large.
- **L'aperçu ne montre rien de privé** (`getApercuCarnet`, clé service_role) :
  nom, nombre de recettes, et une mosaïque des photos de recettes **publiques**
  uniquement. Le flou est un décor : une image floutée en CSS reste
  téléchargeable nette, il ne doit donc jamais porter une photo privée.
- **Le jeton traverse l'inscription par `next`**, que le parcours transporte
  déjà de bout en bout (e-mail confirmé des jours plus tard, Google,
  `/choix-pseudo`) : `next = /carnet/partage/<jeton>/deverrouiller`. Cette
  destination est une **page**, pas un Route Handler : `LoginForm` rejoint
  `next` par `router.replace`, qui attend un rendu React. Elle écrit la
  ligne `book_shares` au nom du propriétaire (ce que la RLS refuse au
  destinataire, à juste titre), puis renvoie vers `/carnet?scope=shared`.
- **Instagram n'a pas d'URL de partage** : feuille native du téléphone si
  disponible, sinon copie du lien avec mode d'emploi (story, bio).
- **Un article du blog se partage aussi** (`ShareSiteButton` paramétré par
  `chemin` / `titre` / `texte`, ligne d'auteur). Sa carte reste celle de
  `generateMetadata` : couverture de l'article, et une description complétée
  par le début du texte quand l'auteur n'a saisi qu'une phrase courte
  (`descriptionPartage`, `lib/blog-content.ts`). Un `openGraph` de page
  **remplace** celui du layout : `siteName` et `locale` y sont donc redonnés.

## Cartes d'aperçu de partage (JEP-281)

Ce qu'affichent Facebook, WhatsApp, Pinterest… quand on colle un lien : quatre
cartes, chacune dans son `opengraph-image.tsx`. Toutes sont **rendues à la
demande** (`dynamic = 'force-dynamic'`), jamais pendant la construction (la
construction de l'aperçu de la PR #303 avait saturé la mémoire du nœud).

| Page | Carte | Image |
|---|---|---|
| Site (`/`, et toute page sans carte propre) | `app/opengraph-image.tsx` | générée (`next/og`) : logo, slogan, 4 fonctionnalités, bouton, photo |
| Carnet partagé | `app/carnet/partage/[jeton]/opengraph-image.tsx` | générée (mosaïque de photos publiques) |
| Article du blog | `app/blog/[slug]/opengraph-image.tsx` | couverture recadrée par `sharp` |
| Recette | `app/recette/[id]/opengraph-image.tsx` | photo recadrée par `sharp` |

- **Recadrage serveur en 1,91:1 (1200×630, JPEG)** pour les articles et les
  recettes : les couvertures d'article sont en 2,4:1 (imposé par la mise en page)
  et Facebook en rognait les bords. Aucune colonne ni champ d'éditeur en plus :
  la route lit la couverture existante, les articles déjà publiés sont couverts.
  **La source est restreinte à notre stockage** (`articles/` et `recettes/` de
  `jp-photos`, `cleSourceRecette`) — jamais une URL libre, le serveur la
  téléchargerait (SSRF). Photo absente, externe ou illisible : carte de marque
  avec le titre en Playfair, **jamais d'erreur**. Les cartes de repli sont
  converties en JPEG (`carteEnJpeg`) pour correspondre au `contentType` déclaré.
- **Rien d'une recette non indexable n'en sort** : `recetteIndexable` (la règle
  du plan du site et du `noindex` de la fiche) décide. Brouillon, recette privée,
  projet en cours → carte de marque sans titre ni photo, et `og:title` /
  `og:description` restent ceux du site. Les balises de la fiche
  (`generateMetadata`) donnent titre et description (`descriptionRecettePartage`,
  `lib/recette-partage.ts`, ramenée à 125 caractères) seulement pour une recette
  indexable. Redonner `siteName` et `locale` : un `openGraph` de page **remplace**
  celui du layout.
- **Carte du site : la photo se règle dans Admin → Photos du site**, bloc « Carte
  de partage du site » (`SiteCoverPhotoManager`, `site_settings.og_site_cover`,
  clé publique de `lib/data/reference.ts`). **JPEG ou PNG, cadrage vertical
  500 × 630 px** : le moteur d'image ne lit ni le WebP ni l'AVIF, et une seule image
  illisible ferait échouer toute la carte — `chargerImageOg` (`lib/og-image.ts`)
  filtre sur le type réel, borne temps et taille, et laisse tomber la photo
  plutôt que la carte (texte seul). C'est pourquoi on n'y reprend pas la photo par
  défaut des recettes, souvent en WebP. Aucune migration.
- **Polices : TTF statiques dans `app/fonts/og/`** — le moteur de `next/og` ne lit
  ni le WOFF2 servi par `next/font` ni les polices variables. Playfair Display 700
  (instance gras tirée de la police variable) pour les titres, Parisienne 400
  (`parisienne-latin.woff2` reconverti) pour le « Je pâtisse ! » du logo. Lues une
  fois par processus (`optionsPolice`) ; fichier absent → police par défaut du
  générateur, sans erreur. Un seul texte par carte n'a pas sa propre police : le
  moteur applique à tout texte sans `fontFamily` la première police déclarée
  (Playfair), d'où `FAMILLE_TITRE` posée sur la colonne de la carte du site.
- **Titre de partage du site** (`og:title`) : « Je pâtisse ! — Ton carnet de
  recettes, de l'idée à la fournée », plus long que le titre de l'onglet (les
  inspecteurs conseillent 50 à 60 caractères). Le même slogan sert la description
  du site, le manifeste PWA et `MESSAGE_PARTAGE_SITE`. **Le changer, c'est le
  changer partout** : `grep` sur l'ancien texte, il est répété dans cinq fichiers.
- **Vérifier** : opengraph.xyz sur la racine, un lien de carnet, un article et une
  recette publiée ; une recette privée ne doit montrer ni titre ni photo. Les
  réseaux gardent une carte en cache plusieurs jours : forcer la relecture dans le
  débogueur de partage Facebook.

## Installation (PWA)

Le site est installable (icône sur l'écran d'accueil, mode `standalone`) via
`public/manifest.json`. Longtemps sans service worker actif — un choix
délibéré, pas un oubli — jusqu'à ce que ça bloque l'installation sur un
navigateur précis.

- **Chrome/Edge n'exigent plus de service worker pour installer** depuis
  respectivement leurs versions 108 (mobile) et 112 (desktop) : un manifeste
  valide en HTTPS suffit à proposer l'installation. **Samsung Internet, lui,
  l'exige toujours** — manifeste valide *et* service worker portant un
  gestionnaire `fetch` — sans quoi aucune bannière n'apparaît, quel que soit le
  manifeste. D'où le retour d'un vrai service worker (`app/sw.js/route.ts`),
  après l'avoir neutralisé pendant la migration Next.js (cf. ci-dessous).
- **Historique — pourquoi il n'y en avait plus.** La version vanilla du site
  enregistrait un service worker sur ce domaine. Resté actif dans les
  navigateurs des visiteurs après le passage à Next.js, il continuait de
  servir des pages depuis son cache en ignorant le `no-store` envoyé par le
  serveur — le carnet de recettes affichait un état périmé qu'un simple F5 ne
  corrigeait pas, seul un vidage manuel du cache y parvenait. `/sw.js` a donc
  longtemps été un worker **auto-destructeur** (se désenregistre lui-même,
  purge les caches, recharge les onglets ouverts) — un service worker ne
  pouvant pas être désinscrit à distance, c'est la seule méthode fiable pour
  atteindre les navigateurs qui le portent encore.
- **Garde-fou du nouveau worker, impératif : jamais de HTML dynamique ni de
  réponse d'API en cache.** Toute navigation passe en réseau d'abord ; le
  cache n'intervient qu'en dernier recours, hors ligne, et ne sert alors que
  `/hors-ligne` — une page statique dédiée, sans dépendance à une donnée que
  le worker ne peut pas fournir hors ligne. Seuls quelques fichiers immuables
  (icônes, manifeste) sont précachés. C'est ce qui permet de réintroduire un
  service worker sans rejouer la régression ci-dessus.
- **Servi par une route (`app/sw.js/route.ts`), pas par `public/`** : ça
  permet un interrupteur d'arrêt côté serveur (`PWA_DISABLE_SERVICE_WORKER`,
  cf. tableau des variables d'environnement) — engagé, la route sert le worker
  auto-destructeur de l'historique ci-dessus, sans toucher au code du
  navigateur. Le nom du cache est dérivé de `VERCEL_GIT_COMMIT_SHA` : chaque
  déploiement purge donc le précédent à l'activation, sans version à
  incrémenter à la main.
- **`ServiceWorkerRegistrar`** (`components/ServiceWorkerRegistrar.tsx`,
  monté dans le layout racine) désinscrit tout enregistrement qui ne pointe
  pas vers `/sw.js` actuel — reliquat de la version vanilla ou enregistrement
  fait sous un autre chemin — avant d'enregistrer le worker courant. Il
  n'a rien à connaître de l'interrupteur d'arrêt : `register('/sw.js')`
  installe tel quel ce que la route sert.
- **Bouton d'installation maison** (`components/InstallPwaBanner.tsx`,
  `lib/use-install-prompt.ts`) : Chrome/Edge et Samsung Internet antérieur à
  la version 27 émettent `beforeinstallprompt`, capté pour afficher un bouton
  qui déclenche l'invite native au clic plutôt que la mini-infobar du
  navigateur. **Samsung Internet ≥ 27 ne l'émet plus** — Samsung a choisi de
  piloter l'installation depuis son propre menu plutôt que par cet événement
  Chrome — la bannière bascule alors, après un court délai sans événement, sur
  une fiche d'instructions (menu ⋮ → « Ajouter une page à »). Même repli pour
  Safari iOS, qui n'a jamais émis cet événement.
- **Rejet temporaire, pas définitif** (`localStorage`, 30 jours) : fermer la
  bannière une fois ne dit pas qu'on ne veut jamais installer l'application.
- **Le worker porte aussi les notifications sur le téléphone** (`push`,
  `notificationclick`, `pushsubscriptionchange`) — cf. « Notifications ».
  Engager l'interrupteur d'arrêt désinscrit le worker, donc **coupe tous les
  abonnements push** des navigateurs qui reçoivent le remplaçant.
- **Visible aux visiteurs comme aux membres** : installer l'application n'est
  pas une action de compte, la bannière est montée dans le layout racine, hors
  de toute condition de session.

## Cookies et consentement

Politique de cookies = **§ 10 de `/confidentialite`** (ancre `#cookies`),
jamais une page à part : `/cookies` n'est qu'une redirection 307 posée dans
`next.config.mjs` (évaluée avant `middleware.ts`, donc valable sous
`COMING_SOON`). Deux textes finiraient par se contredire — c'est ce qui était
arrivé au § 10, qui affirmait « aucun outil de mesure d'audience » (JEP-128).

- **Google Analytics 4 n'est chargé qu'après « Accepter »**
  (`components/CookieConsent.tsx`, `lib/consent.ts`) : aucun Consent Mode
  « denied » qui chargerait `gtag.js` avant le choix. Sans
  `NEXT_PUBLIC_GA_ID`, ni script, ni bandeau, ni bouton.
- **Refuser pèse autant qu'accepter** (deux boutons identiques, même niveau) ;
  le choix vit dans le stockage local, 6 mois, puis la question est reposée.
- **Retirer son accord** (« Gérer mes cookies », pied de page et § 10) coupe GA
  dans la page (`ga-disable-<ID>`) et efface les `_ga*` sur chaque niveau de
  domaine — GA les pose sur `.jepatisse.com`.
- **ID de mesure : `G-NCXHK395QN`** (propriété « Je pâtisse ! », JEP-89). Le nom
  des cookies `_ga_NCXHK395QN` figure au § 10 : changer d'ID impose de changer
  le texte. L'ID rédigé à l'origine dans le ticket (`G-DLLDP40QE5`) n'existait
  pas dans la propriété — GA serait resté muet sans aucune erreur. Il est
  **inscrit au build** : poser la variable dans le panneau Virtuozzo puis
  *reconstruire* (un redémarrage ne suffit pas), et le vérifier dans les
  fichiers construits (`grep -rl <ID> .next/static`), pas par `pm2 env`.
- **`dev.jepatisse.com` est du trafic interne** : son script d'initialisation
  pose `traffic_type: 'internal'` (nom d'hôte lu dans le navigateur, le même
  build servant `dev` et `www`), exclu des rapports par le filtre de données
  « Trafic interne » de GA4 (à passer de *Test* à *Actif* après vérification —
  l'exclusion est définitive). `www` (page d'attente) reste mesuré.
- **Événements d'usage : `trackEvent` (`lib/analytics.ts`)**, typé par une
  liste fermée (`EvenementsAudience`) — jamais de chaîne libre, jamais de
  donnée personnelle (l'identifiant de recette est admis). Muet tant que
  `window.gtag` n'existe pas, donc avant « Accepter ». Émis **après** la
  réussite de l'écriture, jamais à l'intention : `ajouter_favori` /
  `retirer_favori` (`FavoriteHeart`, `FavoriteButton`), `creer_fournee` et
  `ajuster_recette` (`BatchWidget`, au geste normal de la fiche — les essais du
  mode projet ne sont pas comptés), `terminer_fournee` (`BatchView` ET
  `PlanningDayView`, deux chemins), `generer_liste_courses` (création d'une
  liste, pas l'ajout à une liste existante), `importer_recette` (`ImporterForm`).
  Les paramètres (`mode`, `source`, `method`, `recipe_id`) doivent être déclarés comme
  **dimensions personnalisées** dans GA pour sortir dans les rapports. Les
  chiffres ne comptent que les visiteurs consentants.
- **`sign_up` : l'inscription est terminée quand le pseudo du compte est
  enregistré pour la PREMIÈRE fois** (`lib/inscription.ts`, JEP-89) — pas à la
  création du compte (un compte e-mail non confirmé n'est pas un inscrit), pas
  à un changement de pseudo ultérieur. Deux chemins mènent à cet instant, et le
  navigateur ne les voit pas pareil :
  - `/api/pseudo/choisir` (Google, et e-mail dont le pseudo n'a pu être écrit)
    répond `inscription: 'google' | 'email' | null` — `null` si le membre avait
    déjà un pseudo (lu **avant** l'écriture), la route servant aussi à en
    changer ; `PseudoChooser` envoie l'événement ;
  - `/auth/callback` écrit le pseudo d'une inscription par e-mail côté serveur
    puis **redirige** : il pose `?inscription=email` sur la destination
    (`avecMarqueInscription`), que `components/InscriptionTracker.tsx` (layout
    racine) lit, **retire de l'adresse avant toute attente**, puis envoie par
    `trackEventQuandPret` — GA n'est pas encore chargé à l'arrivée, `trackEvent`
    seul perdrait l'événement. Le marqueur ne porte aucune donnée personnelle.
  Méthode d'après `app_metadata.provider` (`email` ou `google`, tout autre
  fournisseur : pas d'événement). **Limite connue** : pas de seuil d'ancienneté
  du compte (le jeton de session n'en porte pas la date) — un compte plus
  ancien sans pseudo compterait comme une inscription ; sans objet tant que le
  site n'est ouvert qu'aux testeurs.
- **Configuration GA décrite par le § 10, à garder alignée** : cookies 13 mois
  (`cookie_expires`, GA pose 2 ans par défaut), signaux Google et
  personnalisation publicitaire désactivés. La conservation 14 mois se règle
  dans la console Google Analytics, pas dans le code.

## Données de référence (cache)

Les neuf référentiels (`tags`, `recipe_types`, `difficulties`, `units`,
`mold_types`, `allergens`, `ingredient_refs`, `utensils`,
`ingredient_conversions`) et les clés publiques de `site_settings` sont servis
par **`lib/data/reference.ts`**, jamais lus directement. Ils pesaient 22 920
requêtes sur le relevé du 25/08/2026, soit 51 % du trafic REST — la fiche
recette à elle seule en chargeait cinq, plus `tags` via le `Header`.

- **Trois couches** : `unstable_cache` (cache serveur partagé entre requêtes
  et entre visiteurs, avec étiquettes — Next 15.1, pas la directive `use
  cache`), `cache()` React par-dessus (déduplication intra-rendu), et un repli
  non mis en cache sur le client à cookies. Motif éprouvé dans `lib/blog.ts`.
- **Une lecture par table, plusieurs formes en sortie.** `getTags`,
  `getHomeCategories` et `getTagBySlug` partagent une seule lecture ; idem pour
  les deux formes d'`allergens` et les trois d'`ingredient_refs`. Ne pas
  rajouter d'accesseur qui interroge la base — c'est ce qui avait produit les
  doublons. `lib/taxonomy.ts`, `lib/imports.ts` etc. ne sont plus que des
  ré-exports.
- **Toute écriture invalide son étiquette**, sinon la valeur reste périmée
  jusqu'à 24 h : `revalidateReference('units')` (`lib/revalidate-reference.ts`)
  **avant** `router.refresh()` — ce dernier seul relirait la valeur en cache.
- **Lecture au rôle `anon`** (`unstable_cache` interdit les cookies) : ne
  jamais y faire passer une donnée dépendant de l'utilisateur. Et comme une RLS
  qui refuse renvoie zéro ligne plutôt qu'une erreur, **un référentiel vide est
  traité comme un symptôme, jamais comme un résultat** — il n'est pas mis en
  cache et la lecture est refaite avec la session. `site_settings` excepté :
  n'avoir aucune bannière est normal.

Règles complètes et pièges : `docs/note-regression-cache.md`.

## Base de données (Supabase / PostgreSQL)

Types générés dans `lib/database.types.ts` (source de vérité). Tables
principales :

| Domaine | Tables |
|---|---|
| Utilisateurs | `profiles`, `allowlist` |
| Recettes | `recipes`, `recipe_steps`, `step_photos`, `ingredient_groups`, `ingredients`, `recipe_utensils`, `recipe_tags`, `tags`, `difficulties` |
| Référentiels | `units`, `ingredient_refs`, `utensils`, `molds`, `mold_types` |
| Interactions | `favorites`, `comments` |
| Fournées | `batches`, `batch_steps`, `batch_substeps`, `batch_ingredients`, `batch_utensils`, `batch_photos` (photos de réalisation, JEP-382) |
| Notifications | `notifications`, `notification_preferences` (+ `push`), `notification_outbox`, `email_digest_queue`, `push_subscriptions` — voir « Notifications » ci-dessus |
| Communauté | `ideas`, `idea_votes` — voir « Boîte à idées » ci-dessus (fonctions `list_ideas`, `suggest_similar_ideas`) |
| Projets | `recipe_projects`, `recipe_project_components` (+ `scaling_mode`, `recipes.kind` / `recipes.project_stage`, `recipe_steps.component_id`, fonction `owns_recipe`) — voir « Mode projet » ci-dessus |
| Planification | `planning`, `plan_steps`, `plan_substeps`, `plan_ingredients`, `plan_utensils`, `executions`, `execution_steps`, `execution_substeps`, `execution_ingredients`, `execution_utensils` — voir « Recettes planifiées » ci-dessous |
| Courses | `shopping_lists`, `shopping_list_items` |
| Import IA | `imports` |
| Site | `site_settings` (bannières d'accueil) |
| Impersonation | `impersonation_sessions`, `impersonation_events` |
| Recherche | colonne générée `recipes.fts` (GIN), vue `author_ratings`, fonctions `mc_norm`, `search_advanced_recipes`, `suggest_ingredients` |
| Contact | `contact_messages`, `contact_replies`, `contact_status_history`, `contact_message_photos` — voir « Contact et suivi Jira » ci-dessus, RLS sans policy d'écriture (`docs/contact-jira.md`) |

- Sécurité par **Row Level Security** (les requêtes passent par la session
  de l'utilisateur, jamais par une clé service côté front).
- **Recette privée = illisible par les autres, même publiée** (26/10/2026) :
  la policy « Recettes publiées lisibles par tous » de `recipes` exige
  `status = 'published' AND is_public is not false` (ou l'auteur). Avant, elle
  ne lisait que `status` : une recette publiée puis rendue privée restait
  ouverte à tous par son URL, dans les listes et le fil des abonnements. Le
  partage (`recipes_partagees`) et la modération ont leurs propres policies.
- **Images sur le stockage objet Swift**, pas en base : les colonnes portent
  une URL. Le dépôt est un `PUT` direct navigateur → conteneur, autorisé par
  une signature TempURL mintée par `/api/stockage/televersement` — les octets
  ne traversent jamais l'application. Compression côté client dans
  `lib/images.ts`. Deux conteneurs, `jp-photos` (public) et `jp-contact`
  (privé, données personnelles), cloisonnés par des clés de signature
  distinctes.
- Régénération des types : workflow GitHub Actions manuel
  (`.github/workflows/gen-types.yml`, tunnel SSH par le nœud applicatif,
  résultat en pull request), dont l'en-tête
  décrit le mode opératoire.

## Crédits IA (JEP-405)

**Les fonctions d'IA débitent une dotation mensuelle unique de crédits**, et
non plus un quota par fonction : fonctionnalité FLOW `credits_ia_mensuel` de la
grille (PLUS 120, PRO 300, PRO_ESSAI 40, FREE sans accès). Grille pure et
testée : `lib/credits-ia.ts`, **seul endroit où un coût est écrit** —
ajustement 1 (2 pour un dessert à plusieurs couches envoyé avec ses étapes, ou une préparation de projet envoyée avec son assemblage), structure de projet 1, préparation de projet 5 (2 jusqu'au 11/12/2026, sous Haiku), relecture d'un projet par le chef IA 90 (Opus, recalé le 19/12/2026), import texte ou
PDF 3 / 6 / 9 selon la longueur du texte envoyé (seuils 8 000 et 20 000
caractères, recalculés par la route), import photo 2 + 3 par page (8 pages au
plus). Règle de chiffrage d'une nouvelle fonction : coût p90 ÷ 0,004 $, arrondi
au-dessus (relevé `ai_usage` du 11/11/2026).

- **L'accès reste porté par les clés d'origine** (`import_ia_mensuel`,
  `ajustement_ia_mensuel`, `mode_projet_ia_mensuel`, passées en « oui / non ») :
  le mode projet reste fermé au PLUS quel que soit son solde. `reserverCredits`
  (`lib/quota-route.ts`) vérifie ce droit (`DROIT_ACTION`), puis débite.
- **Plafond de 200 crédits par action, tenu par la base** (`PLAFOND_CREDITS_ACTION`) : `mc_debiter_credits` refuse au-delà (`MC_CREDITS_MONTANT`, traduit en message clair par `reserverCredits`) et la contrainte `ai_credit_movements_credits_check` aussi. Il valait 50 jusqu'au 20/12/2026 et refusait la relecture du chef IA (90). **Une action plus chère impose de relever les deux d'abord** (`psql` en tant que `postgres`, nœud 216075 : `alter table … drop constraint … add constraint …` puis `replace(pg_get_functiondef(…), 'p_credits > 200', …)`) ; un test vérifie que chaque coût de la grille reste dessous.
- **Débit et journal dans la même transaction** : `mc_debiter_credits`
  (SECURITY DEFINER, `postgres`) appelle `mc_consume` puis écrit la ligne de
  `ai_credit_movements` — l'historique ne peut pas diverger du solde. Elle tient
  aussi, sous verrou, le plafond de pages d'un import photo. **Rendre** passe par
  `mc_rendre_credits`, exécutable par la seule clé service_role : appelable par
  un membre, elle lui rendrait ses crédits après un appel réussi. Elle rend sur
  la période du débit et passe la ligne à `rendu`, une seule fois.
- **Import photo** : le navigateur tire un `groupe` (UUID) par import ; chaque
  page est débitée par `/api/transcribe-photo` (qui ne consommait rien jusque-là
  et restait appelable sans limite une fois le quota épuisé). `/api/import-url`
  n'applique le forfait de mise en forme (2) que si ce groupe porte des pages
  payées par ce membre, sinon le tarif par longueur. L'écran vérifie le solde
  avant la première page (`soldeCouvre`, `ImporterForm`).
- **Fonction absente** (SQL pas joué) : l'action passe sans débit, journalisé
  (« échouer en ouvert sur une erreur de configuration »). Mais sans la ligne
  `credits_ia_mensuel` dans la grille, toutes les fonctions IA sont refusées :
  **SQL avant déploiement**.
- **Tarif affiché sur la page des plans** (`lignesCoutIA`, `lib/credits-ia.ts`,
  rendu par `PlansPage`) : une fonction d'IA n'y montre plus un plafond mensuel
  mais son **coût en crédits** — import déplié en trois lignes (texte collé, PDF,
  photos), ajustement, mode projet —, avec une **fourchette** quand un calcul
  précède l'imputation (« 3 à 9 crédits IA » selon la longueur du texte, « 5 à 26 »
  pour 1 à 8 pages) et la précision en petit sous le chiffre (pas d'infobulle :
  pas de survol au doigt). Textes **calculés depuis les constantes de la grille**,
  jamais saisis en base : la page ne peut pas s'écarter de ce qui est facturé.
  Les formules sans droit gardent « — ». Une nouvelle fonction d'IA se déclare
  dans `lignesCoutIA`, avec son test.
- **Journal `ai_credit_movements`** : lecture du propriétaire (RLS), aucune
  policy d'écriture, purge à 13 mois (pg_cron). Dans `TABLES_A_VIDER` et
  l'export (`historique_credits_ia`). Recharges payantes : plus tard, ticket
  séparé.
- **Historique dans `/reglages`** (lot 3, `CreditsIaHistorique`, bloc repliable
  sous « Mon forfait ») : une ligne par ACTION — un import photo de 3 pages
  n'est pas quatre lignes (`regrouperOperations`, `lib/credits-historique.ts`,
  pur et testé : regroupement par `groupe`) —, rangée par **période de dotation**
  (`periode_debut`, posée au débit), la plus récente dépliée. **Le total d'une
  période égale la jauge** de « Mon forfait » : même période, lignes rendues
  exclues. Un appel en échec reste visible, « rendu ». Lien vers le brouillon
  seulement si l'import existe encore (`lienOperation`). Lecture
  `getHistoriqueCredits` (`lib/credits-historique-data.ts`), table absente :
  bloc masqué. La jauge « Crédits IA » de `UsageCard` vient de la grille
  (fonctionnalité FLOW), sans code propre.
- **Coût et solde avant le clic** : chaque bouton IA annonce son coût
  (« Ajuster avec l'IA · 1 crédit IA », « Générer · 2 crédits IA », « Importer ·
  6 crédits IA » — exact pour un texte et pour des photos, fourchette pour un PDF,
  dont le texte n'est connu qu'après lecture) et le solde restant. **Un bouton se
  grise quand le solde ne couvre pas SON coût** (`creditsRestants` /
  `soldeSuffisant`), pas seulement à zéro : 1 crédit restant ne suffit pas à une
  préparation de projet (2). La garde réelle reste `mc_debiter_credits`.
- **Alerte à 80 %** (`credits_ia_80`, catégorie `abonnement`, rubrique
  `abonnement.credits`) : émise par `reserverCredits` au débit qui FRANCHIT le
  seuil (`seuilFranchi`, pur et testé), **une fois par période** — clé de
  dédoublonnage = date de recharge, donc un remboursement suivi d'un nouveau débit
  ne la renvoie pas. Cloche + téléphone par défaut, **e-mail désactivé** mais
  réglable (rubrique propre). Best-effort absolu : une panne ne fait jamais échouer
  l'action IA, déjà débitée. Aucune migration (`notification_dedupe` existe).
  **La catégorie « Abonnement » compte deux rubriques depuis JEP-405** :
  `abonnement.echeances` (les événements d'avant) et `abonnement.credits` ; une
  préférence enregistrée au niveau de la catégorie vaut pour les deux — un e-mail
  refusé ne redevient pas un e-mail reçu.
- **Aide** : bloc `reglages.credits_ia` (« Comment marchent les crédits IA »,
  contenu à saisir dans Admin → Blocs d'aide), à côté de l'historique.

## Rédaction des textes par IA (JEP-414)

Bouton **« Proposer avec l'IA »** à côté du libellé de cinq champs — description, conseils de la
recette, dégustation et conservation, conseils d'une étape, préparation à
l'avance d'une étape — et action de rail **« Compléter avec l'IA »** (tous les
champs vides en un appel), dans `/creer`, la relecture d'import et le mode
projet (description et conseils de la page, conseils et préparation à l'avance
dans « Modifier cette préparation » ; « Compléter » écrit directement les
étapes du projet en base, puis resynchronise). Droit **`redaction_ia`** (oui /
non : PLUS, PRO, essai PRO). Logique pure et testée : `lib/redaction-ia.ts` ;
invite : `lib/ai/redaction.ts` ; route : `POST /api/recette/rediger` ;
composants : `components/redaction/RedactionIA.tsx` (`ZoneRedaction` rend le bouton et le panneau de relecture séparément : le bouton va dans l'en-tête du champ, y compris dans un `<summary>` — son clic rouvre le volet sans le basculer —, le panneau sous le champ) ; droit et solde lus par la
page : `etatRedaction` (`lib/redaction-ia-data.ts`).

- **Coût** (`lib/credits-ia.ts`) : **suit le modèle qui rédige le champ**
  (JEP-438, 29/11/2026) — 1 crédit pour un champ du modèle rapide (description,
  conseils de la recette, conseils d'une étape), **2 pour un champ du modèle fort**
  (dégustation et conservation, préparation à l'avance, complément sur les
  quantités : `CHAMPS_MODELE_FORT`, liste unique dont `estChampConservation` déduit le
  modèle appelé — prix et modèle ne peuvent pas diverger). « Compléter »
  (`redaction_completion`) **additionne le coût de chaque champ vide** (plus de
  tranche de 3 ni de minimum), au plus 12 étapes par appel. **Le serveur recompte les
  champs vides** sur la recette reçue (`champsVides`) : le navigateur ne peut
  pas payer moins en en annonçant moins. Modèle `IMPORT_MODEL` (Haiku).
  Crédits rendus si l'appel échoue. Coût à remesurer sur `ai_usage`
  (`feature = 'redaction_ia'`).
- **L'IA propose, le membre décide** : proposition modifiable, puis
  « Ajouter » (champ vide → le texte seul ; sinon l'existant, **une ligne
  vide**, puis l'ajout — pas de trait : il s'afficherait sur la fiche),
  « Remplacer » ou « Annuler ». Préparation à l'avance : l'IA dit d'abord si
  l'étape s'y prête (« impossible » est une réponse affichée, rien à ajouter) ;
  « Ajouter » coche la case et complète la note si l'ensemble tient en
  200 caractères, la remplace sinon. Rien n'est enregistré par la route : le
  formulaire l'est par son bouton (ou l'enregistrement automatique du projet).
- **Aucune marque « IA » sur la recette publiée** (arbitrage du 19/11/2026) :
  le texte ajouté devient celui de l'auteur, qui en répond (CGU § 6 et § 9,
  CGV § 15, version du 19/11/2026). D'où l'avertissement sous chaque
  proposition, renforcé pour la conservation, et la consigne de prudence de
  l'invite (durées courtes, chaîne du froid).
- **Répartition des rôles dans l'invite** (v2, 20/11/2026, reprise de la compétence
  `fiche-composant`) : le conseil d'ÉTAPE est lu en mode Pâtisser pendant la
  réalisation (court, actionnable, propre à l'étape) ; les conseils de la RECETTE
  restent généraux et ne répètent aucun conseil d'étape, déjà saisi ou proposé dans
  la même réponse ; la conservation n'apparaît que dans son champ. Les champs
  d'étape sont demandés AVANT ceux de la recette (`buildRedaction`), pour que le
  modèle écrive le général en sachant ce qu'il a dit étape par étape ; la route
  remet les propositions dans l'ordre de l'éditeur. Pas de « revue du chef » en
  second appel (doublerait le coût) : sa checklist est dans l'invite.
- **Deux modèles (v3, 20/11/2026)** : les champs de **conservation** (`degustation`,
  `avance_etape`, `estChampConservation`) passent par `REDACTION_CONSERVATION_MODEL`
  (défaut `claude-sonnet-5`, tarif 2 $ / 10 $ par million de jetons), les autres par
  `IMPORT_MODEL` (Haiku) : une durée fausse peut rendre malade, et ces champs sont le
  plus souvent vides (le modèle raisonne seul) ou à vérifier. Un appel par groupe, en
  parallèle ; un groupe en échec n'annule pas l'autre (crédits rendus seulement si rien
  n'est revenu). **Coût : 2 crédits par champ du modèle fort** (JEP-438, cf. « Coût » ci-dessus), à remesurer sur `ai_usage`. **Ce que l'auteur a écrit PRIME** : une durée déjà écrite
  n'est jamais raccourcie ni contredite, et la note de préparation à l'avance n'est pas
  « complétée » (l'IA la reprend telle quelle) ; la prudence « durée la plus courte » ne vaut
  que pour une durée que l'IA doit proposer elle-même. Cause du décalage avec la compétence
  `fiche-composant` (note « 5 jours » contredite par une proposition « 1 jour ») : consignes
  de prudence contraires à la note existante, envoyée en « complément ».
- **Temps de repos ≠ durée de conservation (v4, 29/11/2026, sans ticket)** : seule une
  durée de CONSERVATION écrite fait foi. Un temps de repos, de prise ou de réfrigération
  des étapes (« placer 4 h au réfrigérateur ») est un MINIMUM de fabrication : il ne borne
  jamais la conservation. Bug constaté sur une ganache (prise de 4 h → proposition « Jusqu'à
  4 h au réfrigérateur » au lieu d'environ 3 jours) : la règle PRIME, la « durée courte » de
  la consigne et « en cas de doute, la plus courte » poussaient toutes vers les 4 h. La
  consigne `avance_etape` demande désormais une durée prudente mais réaliste pour le type
  de préparation, le contenant (hermétique, filmé au contact) et la congélation si elle
  convient. La prudence reste : « la plus courte des durées réalistes », jamais le repos.
- **Complément d'informations sur les quantités** (JEP-438, 29/11/2026) : sixième champ (`complement`, `yield_notes`), dans `/creer` et la relecture d'import, pas dans le mode projet. **Proposé seulement pour un rendement « Par nombre d'unités / poids » en g, kg, ml, cl ou l** (`complementPossible`, `lib/redaction-ia.ts`, qui réutilise `uniteMasseVolume`) : pièces, unités, personnes, moule et dimensions sont exclus — un moule se règle par les ajustements de fournée (moule, IA), qu'un texte figé doublerait et contredirait. La **route revérifie** (`cibleValide`, `champsVides`) d'après `rendementQte` / `rendementUnite` envoyés : le navigateur masque le bouton, il ne décide pas. L'IA y donne la masse UTILISABLE (nette de la perte de réalisation) puis des utilisations chiffrées par format, ou « rien de pertinent » (`possible: false`, réponse affichée, rien à ajouter, crédit débité). **Modèle fort** (`REDACTION_CONSERVATION_MODEL`, Sonnet) comme la conservation (`estChampConservation`) ; 2 crédits (modèle fort) ; invite v5. Aucune migration : action `redaction_champ` existante.
- **Jamais de film alimentaire au four, papier aluminium à la place** (invite v6, 15/12/2026, sans ticket) : le film alimentaire ne se conseille qu'au froid (« filmé au contact »). Même règle pour la proposition d'une préparation du mode projet (`lib/ai/project-component.ts`), ainsi que les compétences `fiche-composant` (rédaction et revue du chef) et `recette-jira` (revue MOF, où le remplacement est une CORRECTION numérotée pour rester tracé dans Jira : la transcription d'origine garde le film). **Pas dans l'import** (`PROMPT` de `lib/ai/import-pivot.ts`, arbitrage du 15/12/2026) : il reste fidèle à la recette envoyée, film au four compris.
- **Le contexte envoyé** est la recette telle qu'elle est À L'ÉCRAN (titre,
  rendement, étapes, ingrédients, temps, textes déjà saisis) — un champ déjà
  rempli est COMPLÉTÉ, sans répétition. Mode projet : la recette de la page lit
  les étapes en base ; la fenêtre « Modifier cette préparation » monte son
  propre fournisseur, sur le brouillon.
- **Sans fournisseur** (back-office, autres écrans), aucun bouton ; sans le
  droit, `LockedAction` à la place du bouton et une fenêtre qui renvoie vers
  `/plans` depuis le rail.
- **Migration préalable** (sinon la route refuse tout) : ligne `redaction_ia`
  dans `features` / `plan_features` (pgweb), code `redaction_ia` dans
  `ai_features` (pgweb), et la contrainte CHECK de
  `ai_credit_movements.action` doit accepter `redaction_champ` et
  `redaction_completion` (`psql`, nœud 216075).

## Routes IA (API Anthropic)

- `POST /api/import-url` — analyse un texte de recette collé et produit un
  brouillon de recette structuré (pas d'import par URL : le JSON-LD
  schema.org des pages de recette liste les ingrédients à plat pour toute la
  recette sans les rattacher à leurs étapes, ce qui pousse l'IA à deviner un
  partage de quantité silencieusement faux quand un ingrédient est réutilisé
  dans plusieurs étapes). `maxDuration = 60 s`, quota journalier configurable
  (`IMPORT_DAILY_QUOTA`, défaut 20).
- `POST /api/transcribe-photo` — transcrit **une** photo de page en texte
  (import par photo). Une photo par requête, et non un lot : le corps d'une
  fonction serverless étant borné (~4,5 Mo), grouper les pages les obligeait à
  être réduites à une définition où le texte d'une page de livre devenait
  illisible pour l'IA (« 150 °C » lu « 160 °C »). Le navigateur lance les
  requêtes en parallèle, assemble les transcriptions et les envoie à
  `/api/import-url`. `maxDuration = 60 s`.
- `POST /api/scale-recipe` — calcule un coefficient d'ajustement des
  quantités (changement de moule/dimensions). `maxDuration = 30 s`. Rend aussi
  `rendement_ajuste` (`propositions`, `complement`) : la quantité produite et le
  complément d'informations de la recette d'origine **réécrits pour ce
  coefficient** (taille de moule, pièces, personnes), affichés sous
  l'explication dans « Lancer une fournée » (`BatchWidget`), jamais
  enregistrés. Rien n'est demandé de plus à l'utilisateur. Une dimension de
  moule rempli à hauteur constante suit **√coefficient** (surface), arrondie à
  une taille du commerce, valeur calculée entre parenthèses ; une partie sans
  élément chiffré vaut `null` (l'IA n'invente rien). **Jusqu'à 3 propositions**
  quand le rendement associe un nombre de pièces et une dimension de moule :
  même nombre dans un moule agrandi, même moule en plus grand nombre (si le
  nombre tombe juste), éventuellement une autre combinaison — affichées « au
  choix » ; le complément reste unique. Le mode projet ignore ce
  champ. Retoucher le coefficient à la main laisse le texte affiché, avec la
  mention du coefficient pour lequel il a été calculé.
- `POST /api/projet/structure` — déduit d'une intention en texte libre le
  format visé ET la liste ordonnée des composants. Un seul appel pour les deux
  (la même phrase porte l'un et l'autre ; deux appels feraient payer deux fois
  la même lecture, avec le risque qu'ils se contredisent), même si
  l'utilisateur, lui, garde deux écrans. **Best-effort** : clé absente, panne
  ou réponse illisible → proposition vide, le dialogue reste utilisable
  entièrement à la main. `maxDuration = 30 s`.
- `POST /api/projet/composant` — propose une recette de base pour un composant
  (§5.4). L'échec est ici **remonté**, contrairement à la route précédente :
  l'utilisateur a explicitement demandé une proposition, il doit savoir qu'elle
  n'est pas venue. `maxDuration = 60 s`. **Contrôle du chef dans le même
  appel** (11/12/2026, prompt v2 de `buildComponentContenu`) : l'IA tient le
  rôle d'un MOF et relit sa recette avant de la rendre (ratio de référence,
  quantités pour le format et le rôle, cuisson, gestes, dosages sensibles,
  sécurité alimentaire) — la revue du chef de `fiche-composant`, sans le
  rendement ni les utilisations, et sans second appel (coût, délai de 60 s de
  l'équilibreur). Modèle `PROJET_COMPOSANT_MODEL` (Sonnet 5), `max_tokens`
  4 000 (la réflexion s'y décompte), **5 crédits, valeur provisoire** à recaler
  sur le p90 de `ai_usage` (`feature = 'projet_composant'`).

**Import en lot depuis Jira** (JEP-242) : des recettes préparées dans des
tickets Jira (texte + photo finale du dessert) sont importées en **brouillon**
chez un membre donné, sans appel à l'API Anthropic. La structuration est faite
par Claude Code dans la session, au format exact de sortie de l'IA
(`RecetteIA`, cf. `PROMPT` de `lib/ai/import-pivot.ts` — mêmes règles de
fidélité), dans `imports-jira/<CLÉ>.json`. Le membre destinataire (e-mail ou pseudo)
est donné **au lancement du workflow**, jamais dans le dépôt : une adresse
e-mail enregistrée resterait dans l'historique git. Tout ce qui suit l'appel IA dans `/api/import-url` est rejoué
à l'identique par `lib/import-jira.ts` ; le workflow manuel
`.github/workflows/import-jira-recettes.yml` (simulation d'abord, puis
`importer`) retrouve le membre, dépose la photo sur `jp-photos/recettes/`,
insère la ligne `imports`, commente le ticket et le passe à « Revue en
cours » (garde-fou `resoudreTransition` contre « Déployé »). Idempotent par la marque
`Jira <CLÉ>` dans `imports.fichier_original`. `lib/import-jira.test.ts` valide
chaque fichier du dossier à la CI.
**Le ticket Jira est facultatif** : une recette sans ticket (un composant
rédigé hors de Jira) porte une **clé locale** `local-<nom>` (`natureCle`), et
s'importe par le même workflow — sans photo, sans aucun appel à Jira, marque
`Import local-<nom>`. Le préfixe et la lettre qui le suit sont imposés pour
qu'une clé locale ne puisse jamais avoir la forme d'un ticket, même en
majuscules. Mode opératoire de bout en bout (JSON + compte destinataire →
brouillon) : compétence `.claude/skills/import-recette/` ; chaîne complète
depuis le seul nom d'un composant (fiche + revue du chef, validation, membre,
import, lien de relecture) : `/nouveau-composant` ; chaîne complète depuis un
ticket Jira (transcription fidèle, revue « MOF » dans un agent Opus séparé qui
PROPOSE des ajustements numérotés, choix de l'utilisateur, import, trace des
ajustements retenus en commentaire du ticket) : `/recette-jira <CLÉ>`
(`.claude/skills/recette-jira/`, `ecarts.py` liste mécaniquement les écarts
entre la version du ticket et la version importée). Destinataire donné par
pseudo → l'import suit la simulation sans nouvelle question (arbitrage du
09/10/2026) ; par e-mail → confirmation du pseudo trouvé d'abord. Une
**fiche de composant** (entrées `astuces_recette` préfixées « Utilisation — »)
arrive en relecture avec son rendement déjà réglé (`rendementComposant`) :
« Par nombre d'unités / poids » avec la masse en grammes, format et
utilisations dans « Complément d'informations sur les quantités »
(`notes_quantites`), seules les variantes restant dans les notes. **La masse
retenue est la masse UTILISABLE**, nette de la perte de réalisation (fouet,
cul-de-poule, évaporation, estimée par composant) : le rendement s'écrit
« … — environ 450 g de pâte utilisable (500 g d'ingrédients, perte ≈ 10 %) »
et les utilisations se calculent sur 450 g, jamais sur la somme des
ingrédients. Les conseils de réussite vont dans les conseils de l'étape, les
variantes seules dans ceux de la recette. Rédaction, revue du chef et
contrôle mécanique (`controle.py`) : compétence `.claude/skills/fiche-composant/`,
versionnée dans le dépôt (elle remplace celle du compte de l'utilisateur).

**L'import par photo se fait en deux passes**, dans deux requêtes distinctes :
*lire*, puis *structurer*. Un appel unique devait déchiffrer la page et la
structurer en même temps — deux tâches difficiles à la fois, qui faisaient lire
une page à deux colonnes en travers et fusionner des sous-préparations
indépendantes. La transcription rend au modèle de structuration ce que l'import
par texte collé lui donne depuis toujours : du texte déjà linéarisé.
- Clé `ANTHROPIC_API_KEY` **côté serveur uniquement** ; modèle configurable
  via `IMPORT_MODEL` (défaut `claude-haiku-4-5`). Les appels sont en
  **streaming** : en mode bloquant, une extraction de plusieurs milliers de
  tokens dépasse le `maxDuration` de la route sans rien laisser observer.

## Variables d'environnement

| Variable | Rôle | Exposition |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase | Publique (inlinée au build) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé publique Supabase | Publique (inlinée au build) |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé service_role (impersonation : lien temporaire + audit ; écritures et lectures du module contact/Jira, qui n'a aucune policy RLS d'écriture) | Serveur uniquement |
| `STRIPE_SECRET_KEY` | Authentification aux API Stripe (Checkout, portail, échéanciers, webhook sortant vers `test_helpers/test_clocks` en test) — version de l'API épinglée dans le Dashboard Stripe, pas dans le code (§14 `docs/abonnements.md`) | Serveur uniquement |
| `STRIPE_WEBHOOK_SECRET` | Vérifie la signature du webhook entrant (`/api/webhooks/stripe`, corps brut) — absente : la route répond 503 plutôt que de traiter un événement dont l'origine ne peut plus être garantie | Serveur uniquement |
| `NEXT_PUBLIC_GA_ID` | Identifiant de mesure Google Analytics 4 (JEP-128). Absent : aucun traceur, aucun bandeau de consentement, pas de bouton « Gérer mes cookies » — cf. « Cookies et consentement » | Publique (inlinée au build) |
| `ANTHROPIC_API_KEY` | API Claude (import / ajustement) | Serveur uniquement |
| `IMPORT_MODEL` | Modèle de structuration (optionnel, défaut `claude-haiku-4-5`) | Serveur uniquement |
| `TRANSCRIBE_MODEL` | Modèle de lecture des photos (optionnel, défaut `claude-sonnet-5`) | Serveur uniquement |
| `PROJET_COMPOSANT_MODEL` | Modèle de « Demander une proposition à l'IA » d'une préparation du mode projet (optionnel, défaut `claude-sonnet-5` ; `claude-haiku-4-5` pour revenir au modèle rapide) | Serveur uniquement |
| `AJUSTEMENT_COUCHES_MODEL` | Modèle de l'ajustement IA d'un dessert à plusieurs couches (coefficient par préparation, optionnel, défaut `claude-sonnet-5`). Coût : `COUT_AJUSTEMENT_COUCHES` | Serveur uniquement |
| `PROJET_REVUE_MODEL` | Modèle de la relecture d'un projet par le chef IA (optionnel, défaut `claude-opus-5`). Le coût en crédits (`COUT_PROJET_REVUE`) est calculé pour Opus | Serveur uniquement |
| `PSEUDO_MODERATION_MODEL` | Modèle du contrôle des pseudos à l'inscription (optionnel, défaut `claude-haiku-4-5`) | Serveur uniquement |
| `COMMENT_MODERATION_MODEL` | Modèle du score IA sur les avis d'une fournée terminée (optionnel, défaut `claude-haiku-4-5`) | Serveur uniquement |
| `YOUTUBE_API_KEY` | Durée des tutos vidéo (JEP-439, optionnelle) : YouTube Data API v3, lecture publique. Absente : pas de durée, rien ne casse. Lue à l'exécution | Serveur uniquement |
| `IMPORT_DAILY_QUOTA` | Quota d'imports/jour (optionnel) | Serveur uniquement |
| `COMING_SOON` | `true` affiche la page d'attente (`/bientot-disponible`) à la place du site. **Absente depuis l'ouverture au public (JEP-372)** ; la remettre à `true` sur le nœud applicatif est le retour arrière. Voir « Domaines » : `dev.jepatisse.com` en est exempté par `middleware.ts`, quel que soit ce réglage. | Serveur uniquement |
| `CRON_SECRET` | Protège les routes planifiées (`/api/cron/*`) : l'appelant doit envoyer `Authorization: Bearer <CRON_SECRET>`. Vercel l'ajoutait automatiquement à ses appels programmés ; une fois les crons portés sur GitHub Actions, c'est au workflow de poser l'en-tête. | Serveur uniquement |
| `MAINTENANCE_FREEZE` | `true` bloque **tout** le site par un 503, les deux domaines compris — fenêtre de bascule uniquement, à retirer après. Contrairement à `COMING_SOON`, n'exempte pas `dev.jepatisse.com` ; ne couvre ni `/api/*` ni les écritures directes du navigateur vers Supabase (cf. en-tête de `middleware.ts`) | Serveur uniquement |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` | Client SMTP unique (`lib/email.ts`) — Brevo depuis la migration Infomaniak | Serveur uniquement |
| `EMAIL_SENDER` | Adresse d'expédition des e-mails applicatifs (`noreply@jepatisse.com`) | Serveur uniquement |
| `EMAIL_SENDER_NAME` | Nom affiché de l'expéditeur (optionnel, défaut « Je pâtisse ! », JEP-377) | Serveur uniquement |
| `CONTACT_NOTIFICATION_TO` | Destinataire de la notification à chaque nouvelle demande de contact | Serveur uniquement |
| `EMAIL_REPLY_TO` | Adresse « répondre à » des e-mails transactionnels du module contact | Serveur uniquement |
| `CONTACT_FORM_SECRET` | Signe le jeton anti-robot du formulaire de contact (délai minimum) — absent : dégradé, jamais bloquant | Serveur uniquement |
| `IP_HASH_SALT` | Sel de hachage des adresses IP du formulaire de contact (jamais stockées en clair) | Serveur uniquement |
| `JIRA_BASE_URL` / `JIRA_EMAIL` / `JIRA_API_TOKEN` | Authentification Jira (création de ticket, recherche de statut) | Serveur uniquement |
| `JIRA_PROJECT_KEY` / `JIRA_ISSUE_TYPE_BUG` | Projet et type de ticket pour un signalement de bug | Serveur uniquement |
| `JIRA_STATUS_TO_DEPLOY` / `_ID`, `JIRA_STATUS_DEPLOYED` / `_ID` | Noms (et id, en priorité) des statuts Jira « développé » et « déployé » — cf. « Contact et suivi Jira » | Serveur uniquement |
| `JIRA_WEBHOOK_SECRET` | Secret HMAC du webhook Jira entrant | Serveur uniquement |
| `SWIFT_STORAGE_URL` | Racine du stockage objet, telle que la rend `swift auth` (`https://<hôte>/v1/AUTH_<projet>`) — lot B | Serveur uniquement |
| `SWIFT_TEMPURL_KEY_PHOTOS` | Clé de signature TempURL du conteneur `jp-photos` (public). **Doit différer de la suivante** : c'est ce qui cloisonne réellement les deux conteneurs | Serveur uniquement |
| `SWIFT_TEMPURL_KEY_CONTACT` | Clé de signature TempURL du conteneur `jp-contact` (privé, photos de contact — données personnelles) | Serveur uniquement |
| `CARNET_PARTAGE_SECRET` | Signe les liens de partage de carnet (`lib/book-link.ts`, JEP-21) — optionnelle : absente, dérivée de `SUPABASE_SERVICE_ROLE_KEY`. La changer invalide tous les liens déjà distribués | Serveur uniquement |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Clés de signature Web Push (notifications sur le téléphone). La publique est transmise au navigateur par le rendu serveur — pas de `NEXT_PUBLIC_`, donc un redémarrage suffit, sans reconstruction. Absentes : canal masqué, rien ne casse. **Les changer coupe tous les appareils abonnés** | Serveur uniquement |
| `VAPID_SUBJECT` | Contact déclaré aux services de push (`mailto:…`, optionnel, défaut `mailto:noreply@jepatisse.com`) | Serveur uniquement |
| `OUTBOX_BOUCLE` | `true` démarre, au lancement du processus, la boucle interne qui vide la file de notifications chaque minute (`instrumentation.ts`, `lib/outbox-boucle.ts`). **Opt-in strict, à poser sur le seul nœud de production** : sur l'aperçu de PR (même base), la file serait vidée en double. Lue à l'exécution : un redémarrage du nœud suffit, sans reconstruction. Absente : seul le cron GitHub vide la file, avec ses retards | Serveur uniquement |
| `GOOGLE_PICKER_CLIENT_ID` / `GOOGLE_PICKER_API_KEY` / `GOOGLE_PICKER_APP_ID` | Google Drive (JEP-408) : identifiant OAuth web, clé API restreinte (référents du site), numéro du projet Google Cloud. Transmis au navigateur par le rendu : un redémarrage suffit. Les trois requis | Serveur (identifiants publics, rendus au navigateur) |
| `GOOGLE_PHOTOS_ACTIF` | `true` propose Google Photos (même identifiant OAuth que Drive), une fois l'API Photos Picker activée et la portée validée par Google | Serveur uniquement |
| `DROPBOX_APP_KEY` | Clé de l'application Dropbox (Chooser, JEP-408) | Serveur (publique, rendue au navigateur) |
| `MICROSOFT_CLIENT_ID` | Application Microsoft « monopage » : OneDrive et OneNote (JEP-408) | Serveur (public, rendu au navigateur) |
| `NOTION_CLIENT_ID` / `NOTION_CLIENT_SECRET` | Intégration publique Notion (JEP-408). Le secret ne quitte jamais le serveur ; les deux requis | Serveur uniquement |
| `NEXT_PUBLIC_STRIPE_PORTAIL_CONNEXION_URL` | Page de connexion au portail client Stripe, proposée aux comptes suspendus ou désactivés (JEP-272). Optionnelle ; URL `test_` en test, à remplacer en production | Publique (inlinée au build) |
| `UNCONFIRMED_ACCOUNT_TTL_DAYS` | Âge (en jours) à partir duquel un compte jamais confirmé est candidat à la purge (JEP-262, lot 4). Optionnelle : défaut 30, plancher 7, valeur illisible = défaut. Lue à l'exécution. La suppression elle-même n'est armée que par la variable de **dépôt GitHub** `PURGE_COMPTES_ACTIVE` | Serveur uniquement |
| `PWA_DISABLE_SERVICE_WORKER` | `true` fait servir par `app/sw.js/route.ts` un worker auto-destructeur (se désenregistre, purge les caches) plutôt que le worker actif — interrupteur d'arrêt de la PWA, cf. « Installation (PWA) » ci-dessous. Variable lue côté serveur à l'exécution, pas au build : un changement prend effet au redémarrage du nœud, sans reconstruction. | Serveur uniquement |

Modèle local : `.env.local.example` → `.env.local`.

## Déploiement

Mode opératoire complet, pièges de construction compris : **`DEPLOY.md`**.
Historique de la migration depuis Vercel + Supabase :
`docs/migration-infomaniak.md`.

- **Trois environnements Virtuozzo, à Genève.** `jepatisse-app` porte
  l'application (pile Node.js 22.x native + `pm2`, nœud 216658) derrière son
  équilibreur NGINX (216680). `jepatisse-bdd` porte la base (PostgreSQL 17.6,
  216075), GoTrue (216114) et PostgREST (216242) derrière l'équilibreur qui
  sert `auth.jepatisse.com` (216115) et y tient le rôle de Kong sur
  `/auth/v1/` et `/rest/v1/`. Deux environnements distincts pour l'app et la
  base, et non un seul : le moteur d'un environnement Jelastic est figé à sa
  création, et l'image Docker de la base y interdit les piles natives. Effet
  heureux : un redéploiement applicatif ne peut pas atteindre la base. Un
  troisième, `jepatisse-preview` (216804), sert les aperçus de PR.
- **Après avoir poussé/créé une PR, vérifier la disponibilité de l'étiquette
  `preview`** (un seul nœud d'aperçu, une PR à la fois — cf. `DEPLOY.md`
  § « Aperçu d'une PR ») : lister les PR ouvertes portant déjà `preview`.
  Toujours **annoncer le résultat** à l'utilisateur (créneau libre, ou déjà
  pris par telle PR). Si le créneau est libre, **proposer** de poser
  l'étiquette sur la PR courante plutôt que la poser d'emblée — c'est un
  geste délibéré (construction sur une vraie machine avec de vrais secrets),
  pas une étape automatique du push.
  **Aucun run d'aperçu après un push : vérifier d'abord `mergeable_state` de la PR** (`gh api repos/{owner}/{repo}/pulls/{n} --jq .mergeable_state`). **Une PR en conflit avec `main` (`dirty`) ne déclenche AUCUN workflow `pull_request`** : ni `synchronize`, ni `labeled`, ni `unlabeled` ne lancent quoi que ce soit, sans erreur ni message. C'est la vraie cause de l'absence d'aperçu sur la PR #506 les 02-03/12/2026 (quatre pushes et plusieurs reposes d'étiquette sans effet), que l'on avait d'abord mise sur le compte d'un incident GitHub — à tort. Remède : fusionner `origin/main` dans la branche, résoudre les conflits, pousser (le run part alors normalement) ; jamais un commit vide, jamais retirer puis reposer l'étiquette en boucle. « Re-run all jobs » ne remplace pas la fusion : il rejoue l'événement d'origine, donc redéploie l'ancien SHA. **Après un push qui a essuyé une erreur 500 de GitHub** (puis réussi au réessai), vérifier aussi que le run « Déploiement — aperçu d'une PR » existe pour le SHA poussé : pendant un vrai incident GitHub (le 04/11/2026, Actions, Pull Requests, Git), l'événement `synchronize` a pu ne pas être émis ; un petit commit réel le relance, une fois l'incident clos (statut sur githubstatus.com).
- **Ne jamais ajouter de nœud à la couche applicative de `jepatisse-app`.** La
  plateforme régénère `upstream common` à partir de la **couche entière** : un
  nœud ajouté s'y retrouve rangé, et l'équilibreur envoie des visiteurs dessus.
  Un `server_name` propre dans `conf.d/` n'y change rien, l'upstream est réécrit
  au-dessus. C'est ce qui a mis `dev.jepatisse.com` en panne le 14/09 — il
  servait l'application Express d'usine d'un nœud vide. Un besoin de nœud
  supplémentaire se règle par un **environnement séparé** (c'est ce qu'est
  `jepatisse-preview`). Corollaire : `nginx -s reload` étant refusé depuis le
  Web SSH, une configuration régénérée n'est relue que par un **redémarrage du
  nœud d'équilibrage** depuis le tableau de bord — entre les deux, 502 sur tout,
  alors que le fichier sur disque est juste et que l'application répond en
  local. Cf. `DEPLOY.md` § « Aperçu d'une PR ».
- **Une nouvelle origine web doit être autorisée par l'API des DEUX côtés**,
  sinon elle ne peut ni se connecter ni écrire : le motif CORS de
  l'équilibreur `jepatisse-bdd` (216115, `/etc/nginx/conf.d/ssl.conf`) pour toute
  connexion et toute écriture, ET `GOTRUE_URI_ALLOW_LIST` (216114) pour la
  connexion Google spécifiquement. Le symptôme ne nomme ni l'un ni l'autre :
  un « Failed to fetch » de `supabase-js`. Vaut pour l'aperçu, et pour tout
  domaine qu'on ajouterait ensuite. Mode opératoire complet dans `DEPLOY.md`.
- **Le déploiement construit sur le nœud** — mais **`.github/workflows/deploiement-app.yml`
  peut le faire lui-même à chaque push sur `main`**, s'il est armé (variable de
  dépôt `DEPLOIEMENT_ACTIF`, cf. `DEPLOY.md` § « Déployer `main`
  automatiquement »). **Ne jamais affirmer qu'une fusion sur `main` exige un
  geste manuel (Web SSH, commande canonique) sans avoir vérifié l'armement** —
  la dernière exécution du workflow sur `main` le montre directement : un job
  « Construire et redémarrer le nœud » dont l'étape « Ce qui serait fait
  (simulation) » est *skipped* (pas *success*) veut dire qu'il a réellement
  construit sur le nœud, pas simulé. Erreur commise le 27/09 sur JEP-250 :
  annoncé comme geste manuel restant à faire, alors que le workflow avait déjà
  déployé et vérifié le HTTP 200 avant même la fin de la réponse. La procédure
  manuelle décrite plus bas reste la porte de sortie si le workflow est
  désarmé ou échoue, jamais la première hypothèse.
- **Le nœud construit à côté du build en service** (JEP-299,
  `scripts/deploiement-app.sh`) : build dans `.next-construction`
  (`NEXT_DIST_DIR`, lu par `next.config.mjs` au seul build), puis, seulement
  s'il réussit, `.next` → `.next-precedent` et `.next-construction` → `.next`,
  puis `pm2 restart`. Une construction échouée laisse le site sur la version
  précédente (fini le `rm -rf .next` préalable et ses `ChunkLoadError`). Ne
  jamais poser `NEXT_DIST_DIR` sur le processus ni dans le panneau : `next
  start` doit lire `.next`. Retour arrière d'un cran : `DEPLOY.md`.
- **`pm2` ne lit jamais `scripts.start`** : c'est `ecosystem.config.js` qui
  pilote le démarrage, avec `instances: 1`. Ce n'est pas un réglage de charge
  mais une **contrainte de justesse** — `unstable_cache` et `revalidateTag`
  sont par processus, plusieurs instances désynchroniseraient les
  référentiels.
- **Le panneau de variables n'est pas l'environnement du processus.** Après
  toute modification, vérifier avec `pm2 env 0 | grep <NOM>` et redémarrer le
  nœud ; `pm2 restart --update-env` propage le shell appelant, donc parfois
  l'ancienne valeur. Sur un nœud Docker, lire `/proc/<pid>/environ` du vrai
  processus — **pas** `/proc/1/environ`, qui est le lanceur de la plateforme.
  Ce piège a coûté deux pannes le 13/09 (§ 7.17 du dossier).
- Les `NEXT_PUBLIC_*` comptent **aux deux moments** : inlinées dans le bundle
  navigateur au build, relues dans `process.env` par le code serveur à
  l'exécution. Un changement impose donc une reconstruction **et** une valeur
  juste dans le panneau.
- **`maxDuration` est une directive Vercel, inerte ici.** C'est le
  `proxy_read_timeout` de l'équilibreur (60 s par défaut) qui borne désormais
  une route longue. Un import IA coupé se présente en **504 de l'équilibreur**,
  pas en erreur applicative.
- **Domaines, tous sur Infomaniak depuis la phase 3 du lot A** (§ 7.21).
  `www.jepatisse.com` est le domaine canonique, servi par Virtuozzo (CNAME
  vers l'hôte de l'environnement), ouvert au public depuis JEP-372
  (`COMING_SOON` retirée du nœud applicatif). `jepatisse.com`
  et les deux `.fr` redirigent en 301 via la **redirection web** du manager
  Infomaniak (pas de CNAME à l'apex, qui l'interdit). **`dev.jepatisse.com`**
  reste l'URL de test, exemptée de la page d'attente par `middleware.ts`
  (comparaison sur `Host`) : elle continue de servir les vérifications, et
  c'est la seule qui reste ouverte si `COMING_SOON` est remise à `true`
  (retour arrière).
- **Redirection HTTP → HTTPS et HSTS** posés sur l'équilibreur (§ 7.21,
  fichiers `nginx-jelastic.conf` et `conf.d/ssl.conf` du nœud 216680) — deux
  protections que Vercel fournissait sans qu'on les demande, et qui manquaient
  à la bascule.
- **Résidu Vercel, à retirer** : le projet `mc` ne sert plus aucun domaine
  (URL `*.vercel.app` seule) ; un second projet `dev_jp` déploie le même
  dépôt sur `mc-oqp7.vercel.app`, sans domaine propre non plus. Les deux
  crons tournent depuis GitHub Actions
  (`.github/workflows/cron-*.yml`) ; `vercel.json` a disparu. Ne reste que le
  retrait des deux projets eux-mêmes (phase 4).

## Commandes

```bash
npm run dev         # serveur de développement (http://localhost:3000)
npm run build       # build de production
npm run start       # serveur de production local
npm run lint        # ESLint (next/core-web-vitals)
npm run typecheck   # tsc --noEmit
npm run gen:types   # régénère lib/database.types.ts depuis la base live
```
## Règles de fonctionnement

Avant toute réponse, effectuer systématiquement une phase de qualification.
Attendre mon OK avant de lancer les modifications

#### 1. Qualification

Identifier :

- Le type de demande :
  - Architecture
  - Développement
  - Analyse fonctionnelle
  - UX / UI
  - Documentation
  - Organisation produit
  - Gestion de projet
  - Migration technique
  - Autre

- Le niveau de complexité :
  - Faible
  - Moyen
  - Élevé

- Le niveau de risque :
  - Faible
  - Moyen
  - Élevé

- Le volume de contexte nécessaire :
  - Local
  - Produit
  - Multi-produits
  - Organisation

#### 2. Recommandation du modèle

Afficher systématiquement :

MODELE RECOMMANDE :
JUSTIFICATION :

Règles :

###### Haiku

Utiliser pour :

- Reformulation
- Résumé
- Documentation simple
- Compte rendu
- Questions courantes

###### Sonnet

Utiliser pour :

- Développement quotidien
- React
- API
- SQL
- Debug
- Refactoring local
- Tests
- Revue de code

###### Opus

Utiliser pour :

- Architecture applicative
- Migration PC SOFT vers React
- Urbanisation du SI
- Design System
- Analyse transverse
- Dette technique
- Plan de transformation
- Arbitrage d'architecture
- Analyse multi-produits
- Organisation du Bureau d'Études

#### 3. Vérification critique

Avant de produire la réponse :

- Rechercher les hypothèses implicites.
- Identifier les risques.
- Identifier les limites de l'analyse.
- Vérifier la cohérence globale.
- Proposer une alternative si elle présente des avantages.

#### 4. Réponse

Structurer systématiquement :

###### Analyse

###### Recommandation

###### Risques

###### Plan d'action

#### 5. Suivi d'une tâche en attente (PR, déploiement…)

Ne jamais programmer soi-même un réveil automatique récurrent quand le
seul blocage restant est une action humaine (test manuel sur un aperçu,
décision, validation) — un point de contrôle périodique n'a de sens que
s'il peut trouver du nouveau sans intervention (CI en cours, conflit,
revue). Incident vécu le 17-18/09 sur la PR #282 : six réveils horaires
consécutifs n'ont rien trouvé de neuf, chacun rechargeant tout le contexte
de la session pour zéro information — pur gaspillage de quota, sur une
nuit entière où seul un test manuel restait à faire.

À la place : poser la question, avec une durée conseillée (« je reviens
vérifier dans 30 minutes, ou une autre durée te convient mieux ? »), et
attendre l'ordre avant de programmer quoi que ce soit. Ne reprogrammer
qu'une fois, jamais en boucle silencieuse.

---

## Fonctionnalités déjà en place (Plan gratuit) - Liste non exhaustive
Carnet de recette privé et public
Ajustement de la recette par quantité à produire ou par type de moule
Ajustement de la recette en fonction de la quantité d'un ingrédient disponible
Fournées (planification puis cuisson guidée d'une recette adaptée, écran /fournee/[id])
Gestion de la liste des courses
Remplacement d'un ingrédient d'une fournée par une autre recette
(le praliné acheté devient le praliné fabriqué : ses étapes s'insèrent dans le
déroulé, ses ingrédients rejoignent les courses)
Boîte à idées communautaire pour le développement du site (liste triable,
votes, proposition d'idée avec prévention des doublons)



## Fonctionnalités déjà en place (Plan payant) - Liste non exhaustive
Ajustement de la recette par IA (texte libre)
Import de recette par photos (pages photographiées, lues par IA)
Import de recette par PDF
Import de recette par copier/coller (l'import depuis une URL a été retiré : le JSON-LD des pages de recette ne rattache pas les ingrédients à leurs étapes, ce qui produisait des quantités erronées sur les ingrédients réutilisés dans plusieurs étapes)



## Fonctionnalités à venir (Plan gratuit) - Liste non exhaustive

Communauté de patissier, personnes suivies, like sur les profils et sur les recettes

Marquage d'une étape déjà réalisée dans une recette planifiée (retire ses
ingrédients des courses et de la mise en place, cuisson conservable).

Déclenchement automatique du chronomètre du téléphone selon le timing des étapes.

Identification et gestion des allergènes.

Versioning de recettes (système de fork) pour créer et visualiser l'évolution d'une recette.

Création et consultation de fiches techniques et fiches d'erreurs.

Intégration de lecteurs vidéo YouTube directement dans les étapes de recette.

Système d'envoi de message automatique lors d'un refus de publication.

Messagerie interne entre utilisateurs.




## Fonctionnalités à venir (Plan payant) - Liste non exhaustive

Importation automatisée de recettes depuis des sites internet tiers grâce à l'IA

Génération de fiches techniques professionnelles (poids final, portions, coût matière, prix de revient, DLC conseillée).

Calcul et gestion des coûts matières.

Partage sécurisé de carnets de recettes privés.

Assistant IA contextuel (calculs de portions, conversions de moules, substitution d'ingrédients).

Suivi et gestion des stocks d'ingrédients.

Compagnon vocal déporté pour pilotage des recettes et minuteurs sans contact manuel.
