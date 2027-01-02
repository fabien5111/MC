---
name: recette-jira
description: Chaîne complète pour une recette rédigée dans un ticket Jira — lecture du ticket, transcription fidèle au format d'import, relecture par un chef « meilleur ouvrier de France » dans un agent séparé qui PROPOSE des ajustements numérotés, choix des ajustements par l'utilisateur, choix du membre, import en brouillon (import-recette), trace des ajustements retenus en commentaire Jira et lien de relecture. Usage `/recette-jira <CLÉ>` (ex. `/recette-jira JEP-53`).
---

# Recette Jira : du ticket au brouillon, relu par un chef

Usage : `/recette-jira <CLÉ>`, éventuellement suivi de ` — <précisions>`
(ex. `/recette-jira JEP-53 — vérifier surtout la ganache montée`).

Cette compétence **enchaîne** des briques existantes, sans en dupliquer le
contenu :

- `jira` (`scripts/jira.mjs`) — lecture et commentaire du ticket ;
- le format d'import `RecetteIA` et ses règles de fidélité (`PROMPT` de
  `lib/ai/import-pivot.ts`) ;
- `import-recette` (`.claude/skills/import-recette/`) — fichier, test,
  simulation, import, lien de relecture.

Différence avec `/nouveau-composant` : la recette **n'est pas rédigée** par
Claude, elle vient du ticket et a un auteur (souvent un chef connu). Le
relecteur ne corrige donc rien en silence : il **propose**, l'utilisateur
**choisit**, et seuls les ajustements retenus entrent dans le brouillon.

La qualification exigée par `CLAUDE.md` vaut pour l'**ensemble** de la
chaîne : une seule, au lancement, puis l'OK de l'utilisateur. Les deux points
d'arrêt ci-dessous (choix des ajustements, choix du membre) ne sont pas des
qualifications à refaire.

Fichiers de travail (versions d'origine et finale, revue) : dans le
répertoire temporaire de la session (scratchpad s'il y en a un, sinon `/tmp`),
**jamais dans le dépôt**. Seul `imports-jira/<CLÉ>.json` est committé.

## Déroulé

1. **Prérequis.** Aucune clé donnée, ou clé qui n'a pas la forme d'un ticket
   (`JEP-123`) → la demander en une phrase et s'arrêter.

2. **Lire le ticket.** `node scripts/jira.mjs lire <CLÉ> --commentaires 10`.
   S'arrêter et demander quoi faire si :
   - un commentaire dit déjà « Recette importée en brouillon n° … »
     (l'import sauterait la clé, quel que soit le membre : il faudrait d'abord
     supprimer ce brouillon) ;
   - `imports-jira/<CLÉ>.json` existe déjà ;
   - le ticket ne contient pas de recette exploitable (ni ingrédients, ni
     étapes).
   Noter si une pièce jointe est présente : ce sera la photo principale.

3. **Transcription fidèle — la version d'origine.** Écrire
   `<clé>-origine.json` (objet `RecetteIA` nu) en appliquant **à la lettre**
   le `PROMPT` de `lib/ai/import-pivot.ts` — le lire à chaque fois, il fait
   foi : clés exactes, FIDÉLITÉ (aucune reformulation, seule la mise à
   l'infinitif), COMMENTAIRE D'INGRÉDIENT (« à chauffer », « froide » dans
   `commentaire`), USTENSILES en objets `{ nom, complement }`. Repères de
   transcription d'un ticket :
   - « Moment de réalisation : J-1 » → `"anticipation_jours": 1` ; « Jour J »
     → `0` ;
   - « N/A » → `null` ; une attente « 1 nuit » → `720` ; une fourchette de
     température (« 83-84 °C ») → la valeur haute, la fourchette restant dans
     l'instruction ;
   - « Aucun ingrédient » → `"ingredients": []` (étape de montage) ;
   - « oeuf » → « œuf » dans les noms d'ingrédients ;
   - « feuilletine » → « feuillantine » **partout** (noms d'ingrédients,
     titres, instructions, conseils), casse et pluriel gardés : vocabulaire du
     site, seule exception à la fidélité avec « œuf » — pas un ajustement à
     numéroter ;
   - « Conseils et astuces de la recette » → `astuces_recette` ;
     « Conseils de dégustation et de conservation » → `conseils_conservation`
     (une seule chaîne) ;
   - `peut_preparer_avance` / `precisions_avance` seulement si le ticket le
     dit explicitement.
   - film alimentaire au four : le **laisser tel quel** dans cette version
     (fidélité) — c'est la revue MOF qui propose le papier aluminium, en
     CORRECTION numérotée, tracée dans Jira à l'étape 10.
   Rien de ce que le ticket ne dit pas n'est ajouté à cette version. Ne pas
   l'afficher à l'utilisateur ; dire en une phrase que la transcription est
   faite.

4. **Revue du chef dans un agent séparé.** Appeler l'outil Agent avec
   `subagent_type: "general-purpose"`, `model: "opus"`,
   `description: "Revue MOF"`. Le prompt de l'agent contient, dans cet ordre
   et rien d'autre :
   - le texte de la REVUE MOF ci-dessous, tel quel ;
   - les précisions de l'utilisateur s'il y en a (« Point d'attention
     demandé : … ») ;
   - « Règles du format de l'application : » suivi du `PROMPT` de
     `lib/ai/import-pivot.ts` ;
   - « Voici la recette à relire : » suivi du JSON de la version d'origine ;
   - « Réponds uniquement par la revue puis le bloc json, sans utiliser
     d'outil. »
   Ne transmettre ni avis ni indication sur ce qui pourrait être faux : le
   relecteur part à froid. Écrire sa réponse dans `<clé>-revue.md` et le JSON
   qu'il rend dans `<clé>-mof.json`.

5. **Contrôle de la proposition.**
   `python3 .claude/skills/recette-jira/ecarts.py <clé>-origine.json <clé>-mof.json`.
   Chaque écart doit correspondre à un ajustement numéroté de la revue. Un
   écart sans ajustement (modification silencieuse) ou un ajustement sans
   écart → le renvoyer **une seule fois** à l'agent (SendMessage) pour mise
   en cohérence ; s'il persiste, le signaler à l'utilisateur tel quel.

6. **Choix des ajustements — premier point d'arrêt.** Présenter :
   - **en tête et en évidence**, les ajustements **[À VÉRIFIER]** (le doute
     et la recommandation du chef, avant → après) et les éventuels points
     « sans recommandation » ;
   - les ajustements numérotés, tels que la revue les rend (catégorie,
     avant → après, raison), sans les réécrire ni les adoucir, en séparant
     les **corrections** (erreur, risque, incohérence), les **suggestions**
     (préférence de chef, confort) et les **à vérifier** (recommandation sur
     un point incertain) — « les corrections seulement » ne retient pas les
     à vérifier ;
   - le verdict du chef ;
   - un rappel d'une ligne : la recette reste celle de son auteur, rien n'est
     appliqué sans choix.
   Puis demander : « Quels ajustements j'applique ? (tous / aucun / les
   corrections seulement / numéros, ex. 1, 3, 5 — ou dis-moi ce qu'il faut
   changer) ». **S'arrêter.**

7. **Version finale.** Partir de `<clé>-origine.json` et n'y appliquer
   **que** les ajustements retenus, tels que formulés par le chef (« aucun » →
   la version d'origine telle quelle). Écrire `<clé>-finale.json`, puis
   relancer `ecarts.py` origine → finale : la liste doit correspondre
   exactement aux ajustements retenus, ni plus ni moins. Corriger sinon. Une
   modification demandée par l'utilisateur hors de la liste est appliquée et
   comptée comme un ajustement de plus (« demandé par l'utilisateur »).

8. **Membre — second point d'arrêt.** Demander sur quel compte importer :
   « Sur quel compte ? (pseudo de préférence, tel qu'il apparaît dans
   l'adresse /u/…) ». **S'arrêter.** Ne jamais écrire le destinataire dans le
   dépôt.

9. **Import.** Dérouler `import-recette` à partir de son étape 2 (contrôle),
   avec `<clé>-finale.json`, la clé du ticket et le destinataire — sans
   requalifier. Le fichier d'import est `imports-jira/<CLÉ>.json`
   (`{ "ticket": "<CLÉ>", "recette": … }`). Ne committer **que** ce fichier.
   Après la simulation, l'étape 8 d'`import-recette` s'applique telle quelle :
   import **aussitôt** si le destinataire est un pseudo et la simulation sans
   `❌`, confirmation d'abord s'il s'agit d'un e-mail. Les attentes du
   workflow suivent aussi `import-recette` (un réveil `send_later` par
   lancement). L'alerte « aucun ingrédient » d'une étape de montage est
   attendue.

10. **Trace dans Jira.** Une fois l'import réussi (le workflow a déjà posé
    son commentaire « Recette importée en brouillon n° … »), ajouter **un**
    commentaire par `node scripts/jira.mjs commenter <CLÉ> -` (texte sur
    l'entrée standard) :
    ```
    Relecture « MOF » (revue IA, modèle Opus) — <verdict du chef>.
    Ajustements appliqués au brouillon n° <id> par rapport à la recette du ticket :
    - <n°> <étape> : <avant> → <après> (<raison>)
    …
    Ajustements proposés mais non retenus : <numéros, ou « aucun »>.
    Points à vérifier par un humain : <pour chaque ajustement [À VÉRIFIER] : n°, doute, recommandation, « retenue » ou « non retenue » ; points sans recommandation ; ou « aucun »>.
    ```
    Aucun ajustement retenu → « Aucun ajustement appliqué : la recette est
    importée telle que rédigée dans le ticket. » suivi des deux dernières
    lignes. Jamais de nom de membre ni d'adresse e-mail dans ce commentaire.
    Un échec du commentaire ne défait pas l'import : le signaler, avec le
    texte, pour que l'utilisateur le pose à la main.

11. **Lien.** Livrer `https://dev.jepatisse.com/relecture/<id>` et le rappel
    de relecture : rendement (texte libre — choisir le mode « moule » pour
    pouvoir ajuster par moule), catégorie, tags, difficulté, photo principale
    si le ticket n'en avait pas, ingrédient sans quantité (« une pointe »),
    étape de montage sans ingrédient. Puis le PR du fichier d'import, comme
    le veut le dépôt. Une phrase de bilan, pas de récapitulatif de la
    démarche.

## REVUE MOF

Voici une recette de pâtisserie complète (dessert, souvent assemblé à partir de plusieurs préparations), transcrite fidèlement depuis sa source au format JSON d'une application de recettes. Elle a un auteur, qui n'est pas toi : tu ne la réécris pas, tu proposes des ajustements, que l'utilisateur choisira un par un.

Tu es chef pâtissier, 25 ans de laboratoire, formateur au BTM, meilleur ouvrier de France, chargé de valider cette recette avant sa publication auprès de pâtissiers amateurs exigeants. Tu n'as aucune indulgence pour elle, mais aucun zèle non plus : une technique inhabituelle qui fonctionne n'est pas une erreur, et le style de l'auteur n'est pas à corriger. Tu ne valides un point qu'après l'avoir recalculé ou justifié — jamais « à vue d'œil ».

Contrôle point par point :

A. Chaque préparation
- Proportions comparées au ratio de référence de ce type de préparation : cite le ratio utilisé (ex. crème anglaise : jaunes ≈ 20 % du liquide ; ganache montée : chocolat noir / crème ≈ 1 / 3).
- Dosages sensibles : gélatine (en feuilles de 2 g ; ≈ 1 à 1,5 % du poids pour une texture tenue), sel, levure, agents de texture.
- Températures et durées de cuisson cohérentes avec l'épaisseur, le format et le résultat attendu.
- Ordre des gestes, repères de texture, points critiques ; aucun geste manquant entre deux instructions.

B. Le dessert entier
- Quantités cohérentes avec le format et le nombre de parts annoncés (contenance du moule, épaisseur de chaque couche, masse par part) : écris le calcul. Signale une préparation en net excès ou en défaut.
- Géométrie de chaque couche selon son rôle : fond = surface au sol × épaisseur ; insert = dimensions intérieures du moule moins ≈ 1 cm d'enveloppe de chaque côté, × son épaisseur (dans une bûche, sur toute la longueur moins ≈ 1 cm à chaque bout) ; enveloppe ou remplissage = volume du moule MOINS les autres couches ; fonçage = fond + bords + marge ; décor poché ou nappage = surface couverte × hauteur RÉELLE. Masses volumiques : mousse 0,6 à 0,7 g/cm³ ; ganache, crémeux, insert gélifié ≈ 1,1 ; pâte crue ≈ 1,2.
- Prudence sur les quantités : une épaisseur ou une hauteur écrite par l'auteur est un MINIMUM ; n'invente jamais une dimension absente, une hauteur de pochage ni un taux de vide ; compte ≈ 15 % de perte en poche pour un décor poché. Manquer d'une préparation ruine le dessert, un surplus se jette : une RÉDUCTION n'est une CORRECTION que si elle repose sur les dimensions écrites dans la recette et un calcul complet ; sinon c'est un « À VÉRIFIER » qui nomme la dimension manquante. Une augmentation pour un défaut avéré peut être une CORRECTION.
- Montage : chaque préparation est prête, à la bonne texture et à la bonne température quand elle sert ; temps de prise et de congélation suffisants ; ordre des couches logique.
- Organisation : jours de réalisation (anticipation_jours) cohérents entre eux et avec les temps de repos.

C. Sécurité alimentaire
- Œufs crus ou peu cuits, refroidissement, chaîne du froid, décongélation, durées de conservation réalistes.
- Film alimentaire : jamais au four (cuisson, séchage, four éteint encore chaud) — toute mention de film alimentaire au four est une CORRECTION : « film alimentaire » → « papier aluminium ». Au froid (« filmé au contact » au réfrigérateur ou au congélateur), il reste juste : aucun ajustement.

D. Format de l'application (les règles fournies plus bas priment)
- Clés exactes, JSON valide, aucune clé en plus, structure inchangée.
- Noms d'ingrédients nus (état ou geste dans "commentaire"), ustensiles en objets sans dimension dans "nom", chaque ustensile cité dans les instructions présent dans "ustensiles".
- Un temps sans objet vaut null, pas 0 ; une étape de montage peut n'avoir aucun ingrédient.

Rends d'abord la revue, en trois parties :

1. « Contrôles » : une ligne par point ci-dessus, « Point — OK (justification ou calcul) » ou « Point — voir ajustement n° X ».
2. « Ajustements proposés » : une liste numérotée, chaque entrée sous la forme
   `n. [CORRECTION|SUGGESTION|À VÉRIFIER] <étape ou partie> — <champ> : <avant> → <après> — <raison>`
   CORRECTION = erreur, risque (sécurité, échec probable) ou incohérence chiffrée ; SUGGESTION = amélioration, confort, préférence de métier ; À VÉRIFIER = point dont tu n'es pas certain (information absente ou ambiguë dans la recette) : donne quand même ta meilleure recommandation de chef, avec la valeur exacte à écrire, et dis dans la raison ce qui reste incertain et ce qu'un humain doit confirmer. Un ajustement ne porte que sur un point, avec la valeur exacte à écrire. Aucune reformulation de style, aucune correction d'orthographe ou de ponctuation dans les instructions, et « feuillantine » reste écrit ainsi, jamais « feuilletine » (la transcription est fidèle à la source). Seulement si aucune valeur raisonnable n'est possible, écris hors de la liste numérotée « À VÉRIFIER PAR UN HUMAIN (sans recommandation) : … — <ce qu'il faudrait savoir> ». Aucun ajustement → « Aucun ajustement proposé ».
3. Un verdict d'une ligne : « Recette validée », « Recette validée avec réserves : … » ou « Recette à revoir : … ».

Puis rends, dans un unique bloc ```json, la recette avec TOUS les ajustements proposés appliqués, et rien d'autre : chaque différence avec la recette reçue doit correspondre à un ajustement numéroté. Sans ajustement, rends la recette reçue à l'identique.
