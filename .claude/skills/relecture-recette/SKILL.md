---
name: relecture-recette
description: Relit une recette complète rédigée dans un ticket Jira (ex. JEP-99) avec un profil de Meilleur Ouvrier de France — corrige ce qui est faux, complète la préparation à l'avance, les conseils d'étape et la conservation — puis, après validation de l'utilisateur, l'importe en brouillon sur un compte du site. Usage `/relecture-recette <CLÉ>` (éventuellement `— <précisions>`).
---

# Relecture d'une recette Jira par un MOF, puis import

Usage : `/relecture-recette <CLÉ JIRA>`, éventuellement suivi de
` — <précisions>` (ex. `/relecture-recette JEP-99 — garder la recette de la vidéo`).

Pendant de `fiche-composant` pour une **recette complète** (dessert, viennoiserie,
gâteau de voyage…), quand elle existe déjà en texte dans un ticket Jira.
`fiche-composant` invente un composant normalisé (grammes, 1 à 3 étapes,
utilisations par format) ; ici on **part d'une recette existante**, qu'on
transcrit fidèlement avant de la faire relire, corriger et compléter.

Briques réutilisées, sans en dupliquer le contenu :

- `jira` (`scripts/jira.mjs lire`) — lecture du ticket ;
- `import-recette` — fichier `imports-jira/<clé>.json`, tests, simulation,
  import, lien de relecture.

Le JSON produit est au format `RecetteIA` (`PROMPT` de `lib/ai/import-pivot.ts`).
**Jamais d'entrée « Utilisation — » dans `astuces_recette`** : elle ferait
traiter la recette comme une fiche de composant à l'import
(`rendementComposant`, `lib/import-jira.ts`).

La qualification exigée par `CLAUDE.md` vaut pour **toute** la chaîne : une
seule, au lancement, puis l'OK. Les points d'arrêt ci-dessous ne sont pas des
qualifications à refaire.

## Déroulé

1. **Arguments.** Clé = texte avant « — » (majuscules) ; précisions = texte
   après, sinon « aucune ». Sans clé : la demander et s'arrêter.

2. **Lecture du ticket.** `node scripts/jira.mjs lire <CLÉ>`. Noter :
   - la présence d'une pièce jointe (photo, reprise à l'import sous la clé Jira) ;
   - un commentaire « Recette importée en brouillon n° N pour le membre X » :
     la clé a **déjà servi** — l'import sous cette clé sera sauté (cf.
     « Clé d'import » plus bas). Le signaler dès maintenant à l'utilisateur.
   - Si le ticket n'est pas une recette (pas d'ingrédients ni d'étapes) :
     le dire et s'arrêter.

3. **Transcription fidèle.** Appliquer le TEXTE DE TRANSCRIPTION ci-dessous au
   contenu du ticket. Écrire le résultat dans `<clé>-source.json` **dans le
   répertoire temporaire de la session** (scratchpad, sinon `/tmp`) — jamais
   dans le dépôt. C'est la référence « avant revue » : elle sert à montrer ce
   que la revue a changé.

4. **Contrôle mécanique** de la transcription :
   `python3 .claude/skills/relecture-recette/controle.py <fichier>`.
   Corriger les erreurs de **forme** seulement (clés, unités, noms nus) et
   relancer jusqu'à « OK ». Les avertissements ne bloquent pas.

5. **Revue MOF dans un agent séparé.** Outil Agent, `subagent_type:
   "general-purpose"`, `model: "opus"`, `description: "Revue MOF"`,
   `run_in_background: false`. Le prompt s'assemble **par le script**, jamais
   à la main :
   `bash .claude/skills/relecture-recette/assembler-prompt.sh <CLÉ> <transcription.json> ["<précisions>"] > <scratchpad>/prompt-revue.txt`,
   puis lire le fichier et le passer **tel quel** à l'agent (vérifier qu'il
   se termine bien par le JSON puis la consigne finale). Il contient, dans
   cet ordre et rien d'autre :
   - le texte de la REVUE MOF ci-dessous, tel quel ;
   - « Règles du format de l'application, que la recette doit respecter : »
     suivi de la partie RÈGLES DU FORMAT ci-dessous ;
   - les précisions de l'utilisateur, s'il y en a (« Consigne de
     l'utilisateur : … ») ;
   - « Texte d'origine du ticket : » suivi de la description du ticket telle
     que lue (sans les commentaires) ;
   - « Voici la recette transcrite à relire : » suivi du JSON de l'étape 3 ;
   - « Réponds uniquement par la revue puis le bloc json, sans utiliser
     d'outil. »
   Aucun avis personnel, aucune piste sur ce qui serait faux : le relecteur
   part à froid.

6. **Récupération.** Revue = tout le texte avant le dernier bloc ```json ;
   JSON = ce bloc. L'écrire dans `<clé>-revue.json` (même répertoire) et
   passer le contrôle mécanique. Seules retouches permises sans repasser par
   l'agent, purement de forme et à signaler : `instructions` rendues en une
   chaîne → tableau (découpe aux retours à la ligne) ; précision entre
   parenthèses dans un nom d'ustensile → `complement`. En cas d'erreur, la renvoyer **une seule
   fois** à l'agent (SendMessage) ; si elle persiste, la signaler sans la
   corriger soi-même.

7. **Validation — premier point d'arrêt.** Envoyer `<clé>-revue.json` avec
   SendUserFile, puis présenter :
   - **en tête et en évidence**, chaque « À VÉRIFIER PAR UN HUMAIN » ;
   - la revue de l'agent telle quelle (sans la réécrire ni l'adoucir) ;
   - un tableau « Avant → Après » des seuls changements de fond (quantités,
     températures, durées, gestes ajoutés ou retirés, étapes ajoutées) —
     calculé en comparant `<clé>-source.json` et `<clé>-revue.json`, pas
     recopié de la revue ;
   - ce qui a été **ajouté** : étapes préparables à l'avance (avec leur
     phrase), conseils d'étape, conservation, astuces ;
   - la clé d'import proposée et le compte (cf. ci-dessous).
   Puis demander : « Je valide cette recette ? (ou dis-moi ce qu'il faut
   corriger) — sur quel compte (pseudo /u/…) et avec quelle clé ? ».
   **S'arrêter.**
   - Correction demandée → l'appliquer : petite retouche ponctuelle
     (une quantité, une phrase) directement dans le JSON + contrôle ;
     remise en cause de fond → relancer l'agent (SendMessage) avec la
     consigne. Revenir à ce point d'arrêt.

8. **Import.** Dérouler `import-recette` à partir de son étape 2, sans
   requalifier, avec `<clé>-revue.json`, la clé retenue et le compte.
   Ne committer **que** `imports-jira/<clé>.json`. L'étape 8 d'`import-recette`
   s'applique telle quelle (pseudo → import aussitôt après une simulation sans
   `❌` ; e-mail → confirmation d'abord).

9. **Lien.** `https://dev.jepatisse.com/relecture/<id>` et le rappel de
   relecture d'`import-recette` : **rendement** en description libre (choisir
   le mode — moule de référence ou nombre de pièces — pour que l'ajustement
   des fournées fonctionne), catégorie, tags, difficulté, photo (présente
   seulement sous une clé Jira dont le ticket porte une pièce jointe).
   Une phrase de bilan, pas de récapitulatif.

## Clé d'import

`import-recette` saute une clé déjà importée (marque `Jira <CLÉ>` en base),
quel que soit le membre. Trois cas :

- **Ticket jamais importé** → la clé Jira : photo du ticket reprise, ticket
  commenté et passé à « Revue en cours ».
- **Ticket déjà importé, l'utilisateur supprime l'ancien brouillon** (depuis
  `/importer` du compte concerné) → la clé Jira à nouveau. Ne jamais
  supprimer un brouillon soi-même.
- **Sinon** → clé locale `local-<slug du titre>` (`-v2`, `-v3`… si le fichier
  existe déjà) : **ni photo, ni commentaire Jira**. La signaler.

Ne jamais choisir à la place de l'utilisateur quand le ticket est déjà
importé : poser la question au point d'arrêt.

## TEXTE DE TRANSCRIPTION

Transcris la recette du ticket en un objet JSON au format décrit dans RÈGLES
DU FORMAT. Tu **extrais**, tu ne corriges pas encore :

- instructions reprises mot pour mot, seulement mises à l'infinitif, découpées
  aux frontières de phrases ; aucune précision supprimée ;
- nombres recopiés tels quels (une fourchette « 15 à 20 minutes » → la valeur
  basse dans le champ numérique, la fourchette gardée dans l'instruction) ;
- « Quand réaliser l'étape : la veille (J-1) » → `anticipation_jours: 1` ;
- « Source : … URL : … » → `auteur_origine` et `video_url` ;
- « Conseils et astuces globaux » → `astuces_recette` ;
  « Dégustation et conservation » → `conseils_conservation` ;
- `peut_preparer_avance` seulement si le ticket le dit explicitement.

## RÈGLES DU FORMAT

Clés exactes, aucune en plus :
`titre`, `auteur_origine`, `video_url`, `description`, `rendement`,
`ustensiles`, `etapes`, `astuces_recette`, `conseils_conservation`.
Étape : `nom_etape`, `page` (null), `temps_preparation_minutes`,
`temps_attente_minutes`, `temps_cuisson_minutes`,
`temperature_cuisson_celsius`, `anticipation_jours`, `ingredients`,
`instructions`, `conseils_etape`, et facultativement `peut_preparer_avance`
(true) + `precisions_avance` (≤ 200 caractères) — les deux omis si l'étape
ne se prépare pas à l'avance.

- **Temps** : nombres en minutes ; `null` quand sans objet (jamais 0). Une nuit
  de repos = 720.
- **`anticipation_jours`** : jour PRÉVU de l'étape, compté avant la
  dégustation (0 = le jour même). Ne pas confondre avec
  `peut_preparer_avance`, qui dit qu'on PEUT la faire plus tôt (« Se garde
  48 h au frais, filmée au contact » ; « Se congèle crue 1 mois »).
- **Ingrédients** : `{ "nom", "quantite", "unite", "commentaire"? }`. Nom nu
  sous son nom courant (« Beurre doux », « Farine T45 », « Cassonade ») ; état
  ou usage dans `commentaire` (« pommade », « à température ambiante »,
  « pour le plan de travail »). Même ingrédient deux fois dans une étape →
  parenthèse distinctive dans le nom (« Sucre semoule (meringue) »).
  Crème liquide : toujours « Crème liquide 30% ».
- **Unités** : grammes autant que possible (œufs pesés sans coquille :
  « Œufs entiers », « Jaunes d'œufs », « Blancs d'œufs » ; liquides en g).
  `ml`, `unité(s)`, `pièce` seulement quand peser n'a pas de sens.
  Décimales avec un point ; jamais de texte dans `quantite`.
  `quantite: null` (avec un `commentaire` qui dit l'usage : « q.s. pour le
  moule ») seulement pour un ingrédient « quantité suffisante ».
- **`instructions`** : TABLEAU de chaînes (jamais une seule chaîne à retours
  à la ligne), une action par entrée, à l'infinitif.
- **Ustensiles** : `{ "nom", "complement"? }`, aucune dimension ni
  parenthèse dans `nom`.
- **`conseils_etape`** : obligatoire sur chaque étape — points critiques de
  réussite de CETTE étape (lu pendant la réalisation : court, actionnable).
- **`astuces_recette`** : conseils généraux qui valent pour toute la recette,
  variantes (« Variante — … »), sans répéter un conseil d'étape. **Jamais**
  d'entrée « Utilisation — ».
- **`conseils_conservation`** : dégustation, conservation (durée, lieu,
  emballage), congélation (crue / cuite), décongélation, remise en
  température.
- **`rendement`** : texte libre précis (« 8 roulés de 8 cm, dans des cercles
  Ø 8 cm ») ; nombre de pièces et format quand ils existent.

## REVUE MOF

Voici une recette de pâtisserie transcrite depuis un ticket, ainsi que le
texte d'origine. Applique-lui strictement la revue décrite ci-dessous, puis
rends la revue, puis la recette corrigée et complétée dans un unique bloc
```json. Ne change pas la structure du JSON.

Tu es chef pâtissier, Meilleur Ouvrier de France, 25 ans de laboratoire,
formateur au BTM et au CAP. Tu valides cette recette avant sa publication
auprès de pâtissiers amateurs exigeants. Tu ne l'as pas écrite et tu n'as
aucune indulgence pour elle. Tu ne valides un point qu'après l'avoir recalculé
ou justifié — jamais « à vue d'œil ». Tu respectes l'intention de la recette
d'origine : tu corriges ce qui est faux ou ce qui ferait échouer, tu ne
réécris pas la recette à ton goût. Une recette d'auteur reste celle de son
auteur : quand ton choix diffère du sien sans qu'il soit faux, propose-le en
« Variante — » ou en conseil, ne remplace pas.

A. Technique
- Proportions comparées au ratio de référence de chaque préparation : cite-le
  (ex. pâte à brioche : hydratation œufs + liquide ≈ 60 à 65 % de la farine,
  beurre 25 à 60 %, levure fraîche 2 à 4 %, sel ≈ 2 %, sucre 8 à 15 %).
- Températures et durées (pétrissage, pointage, apprêt, cuisson) cohérentes
  avec la taille des pièces, le format et le four domestique.
- Ordre des gestes, repères de texture, points critiques ; aucun geste
  manquant entre deux instructions (dégazage, dorure, préchauffage, format de
  l'abaisse, nombre de pièces obtenues…).
- Dosages sensibles : levure, sel, gélatine, agents de texture.
- Sécurité alimentaire : œufs crus, chaîne du froid, refroidissement, durées
  de conservation réalistes et prudentes.

B. Quantités
- Quantités réalisables en cuisine (œufs proches de multiples de 50 g, jaunes
  de 20 g, blancs de 30 g) ; une valeur décimale bizarre (« 37,5 g »)
  s'explique (recette divisée ?) ou s'arrondit.
- Rendement : recalcule la masse de pâte ou d'appareil et vérifie qu'elle
  donne bien le nombre et la taille de pièces annoncés (écris le calcul).
- Équilibre entre préparations (garniture / pâte, glaçage / pièces) : assez,
  trop, pas assez ? Justifie.

C. Complétion — ce qui manque pour réussir et s'organiser
- **Préparation à l'avance** : pour CHAQUE étape, dis si elle peut être faite
  plus tôt (combien de temps, où, comment emballée, congélation possible), et
  pose `peut_preparer_avance: true` + `precisions_avance` (≤ 200 caractères)
  seulement si c'est sûr et réaliste. Un temps de repos n'est PAS une durée de
  conservation.
- **Conseils d'étape** : complète `conseils_etape` de chaque étape avec les
  points critiques manquants (une à trois phrases, actionnables).
- **Conservation** : `conseils_conservation` complet — dégustation idéale,
  conservation cuite, congélation crue et cuite, décongélation, remise en
  température. Durées prudentes.
- **Astuces globales** : organisation du planning (J-1 / Jour J), variantes
  utiles. Pas de doublon avec les conseils d'étape.
- Ustensile cité dans une instruction mais absent de `ustensiles` : l'ajouter.

D. Format
- Règles de l'application fournies plus bas : elles priment.
- Noms d'ingrédients nus, état ou usage en `commentaire`.
- Temps sans objet = null ; une étape = une sous-préparation.

Présente la revue en liste, groupée par A, B, C, D, une ligne par point :
« Point — OK », « Point — CORRIGÉ : avant → après (raison) » ou
« Point — AJOUTÉ : … (raison) ». Pour tout point dont tu n'es pas certain
(ex. une température qui dépend du four, une proportion d'auteur
inhabituelle), écris « À VÉRIFIER PAR UN HUMAIN : … » plutôt que d'inventer.
Termine par un verdict d'une ligne : « Recette validée » ou « Recette validée
avec réserves : … ».
Le JSON rendu ensuite intègre TOUTES les corrections et tous les ajouts de la
revue, et rien d'autre.
