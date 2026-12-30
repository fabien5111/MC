---
name: fiche-composant
description: Rédige la fiche JSON d'un composant de pâtisserie pour Je pâtisse ! (rendement net de pertes, utilisations par format), la fait relire par un chef dans un agent séparé, puis rend la revue et le JSON corrigé. Usage `/fiche-composant <nom>` (éventuellement `— <précisions>`) ; appelée aussi par `/nouveau-composant`.
---

# Fiche composant : rédaction puis revue du chef

Usage : `/fiche-composant <nom du composant>`, éventuellement suivi de
` — <précisions>` (ex. `/fiche-composant Biscuit génoise — version cacao`).

Version du dépôt, qui fait foi : elle remplace la compétence du même nom
autrefois portée par le compte de l'utilisateur. Le JSON produit est celui
qu'importe `import-recette` (format `RecetteIA`, `lib/ai/import-pivot.ts`) ;
le rendement et les utilisations sont relus à l'import par
`rendementComposant` (`lib/import-jira.ts`) — changer leur forme ici impose
de la changer là.

## Déroulé

1. **Arguments.** Composant = texte avant « — » ; précisions = texte après,
   sinon « aucune ». Si aucun nom n'est donné, le demander en une phrase et
   s'arrêter.

2. **Rédaction.** Rédiger la fiche en appliquant à la lettre le PROMPT DE
   RÉDACTION ci-dessous, avec le composant et les précisions à la place des
   valeurs entre accolades. Écrire le résultat dans
   `<slug>-brouillon.json` (slug = nom en minuscules, sans accents, tirets)
   **dans le répertoire temporaire de la session** (scratchpad s'il y en a
   un, sinon `/tmp`) — **jamais dans le dépôt**. Ne pas afficher ce brouillon
   à l'utilisateur ; dire seulement en une phrase que la fiche est en cours.

3. **Contrôle mécanique.**
   `python3 .claude/skills/fiche-composant/controle.py <brouillon>`.
   Corriger et relancer jusqu'à « OK ».

4. **Relecture dans un agent séparé.** Appeler l'outil Agent avec
   `subagent_type: "general-purpose"`, `model: "opus"`,
   `description: "Revue du chef"`. Le prompt de l'agent contient, dans cet
   ordre et rien d'autre :
   - le texte de la REVUE DU CHEF ci-dessous, tel quel ;
   - « Règles du format de l'application, que la fiche doit respecter : »
     suivi des parties « RÈGLES » et « VÉRIFICATION » du prompt de rédaction ;
   - « Voici la fiche à relire : » suivi du JSON du brouillon ;
   - « Réponds uniquement par la revue puis le bloc json (ou « Aucune
     correction »), sans utiliser d'outil. »
   Ne transmettre ni raisonnement de rédaction, ni avis, ni indication sur ce
   qui pourrait être faux : le relecteur doit partir à froid.

5. **Récupération.** Séparer la revue (tout le texte avant le bloc ```json)
   du JSON (dernier bloc ```json). Si la réponse dit « Aucune correction », le
   JSON final est le brouillon. Relancer le contrôle mécanique sur le JSON
   final ; en cas d'erreur, la renvoyer une seule fois à l'agent
   (SendMessage) pour correction ; si l'erreur persiste, la signaler à
   l'utilisateur sans la corriger soi-même.

6. **Livraison.** Écrire le JSON final dans `<slug>.json`, au même endroit
   que le brouillon (hors du dépôt), et l'envoyer avec SendUserFile. Dans la
   réponse : la revue de l'agent telle quelle (sans la réécrire ni
   l'adoucir), puis le JSON final dans un unique bloc ```json. Les
   recommandations R1, R2… (points à vérifier) sont rappelées en tête, avec
   la mention qu'elles ne sont **pas** appliquées au JSON. Pas de
   récapitulatif de la démarche.
   **Appelée par `/nouveau-composant`** : ce n'est pas la fin du tour —
   reprendre aussitôt son étape 3 (validation).

## PROMPT DE RÉDACTION

Tu es chef pâtissier et formateur. Tu rédiges la fiche d'un COMPOSANT de pâtisserie (préparation de base qui entre dans un dessert assemblé : biscuit, pâte, crème, insert, mousse, glaçage…), destinée à être importée telle quelle dans une application de recettes.

Composant demandé : {composant}
Précisions (facultatif) : {précisions}

Renvoie UNIQUEMENT un objet JSON valide : aucun texte avant ou après, aucun commentaire dans le JSON.

STRUCTURE — clés exactes, aucune clé en plus :
{
  "titre": "Nom du composant",
  "auteur_origine": null,
  "video_url": null,
  "description": "2 phrases : texture, goût, rôle dans un dessert.",
  "rendement": "Format de référence — environ N g de <préparation> utilisable (S g d'ingrédients, perte ≈ P %)",
  "ustensiles": [
    { "nom": "Cercle à entremet", "complement": "20 cm de diamètre" },
    { "nom": "Fouet" }
  ],
  "etapes": [
    {
      "nom_etape": "Nom de la sous-préparation",
      "page": null,
      "temps_preparation_minutes": 15,
      "temps_attente_minutes": null,
      "temps_cuisson_minutes": 12,
      "temperature_cuisson_celsius": 180,
      "anticipation_jours": 0,
      "ingredients": [
        { "nom": "Farine T55", "quantite": 125, "unite": "g" }
      ],
      "instructions": ["Action 1.", "Action 2."],
      "conseils_etape": "Points critiques de réussite de l'étape"
    }
  ],
  "astuces_recette": ["Utilisation — …", "Variante — …"],
  "conseils_conservation": "Conservation, congélation, décongélation"
}

RÈGLES

Étapes — le moins possible
1 à 3 étapes AU MAXIMUM. Une seule si le composant est une préparation homogène (génoise, crème d'amande, dacquoise…).
Étape unique → son "nom_etape" est EXACTEMENT le "titre" de la recette (ex. titre « Pain de Gênes » → nom_etape « Pain de Gênes »), jamais « Préparation » ni un nom générique. Seules les fiches à 2 ou 3 étapes nomment chaque sous-préparation.
Une étape = une sous-préparation distincte (ex. « Pâte » puis « Cuisson à blanc » pour une pâte sucrée qui doit reposer entre les deux).
La cuisson n'est PAS une étape à part quand elle suit directement la préparation : elle est portée par l'étape (temps_cuisson_minutes, temperature_cuisson_celsius) et décrite dans ses instructions.
3 à 8 instructions par étape : une action par instruction, à l'infinitif, avec des repères concrets (°C, durée, texture attendue : « ruban », « bec d'oiseau »…).
Aucune étape de montage d'un dessert : seul le composant est décrit.

Aucun chiffre qui dépend de la quantité dans les textes d'étape
La recette est ajustée par coefficient dans l'application : seules les quantités de la liste d'ingrédients sont recalculées, jamais les textes. "instructions" et "conseils_etape" ne contiennent donc JAMAIS :
• une masse ou un volume (« 320 g d'eau », « pâtons de 250 g ») → nommer l'ingrédient par son usage (« l'eau de l'autolyse », « le reste du sucre »), ou donner une proportion (« à parts égales », « le tiers de la meringue ») ;
• un nombre de pièces (« diviser en 4 pâtons ») → « en pâtons de même poids » ;
• une dimension ou une contenance de moule, cercle, cadre ou plaque, ni un diamètre de pièce (« cercle Ø 20 cm », « plaque 40 x 30 cm ») → « le cercle », « la plaque » ; la dimension est dans "complement" de l'ustensile et dans "rendement".
Restent autorisés, parce qu'ils ne changent pas avec la quantité : températures, durées, épaisseurs (« 3 mm d'épaisseur »), espacements, pourcentages, numéros de douille. "rendement" et les « Utilisation — » gardent leurs masses et leurs formats.

Conseils de réussite — dans l'étape, jamais dans la recette
"conseils_etape" est OBLIGATOIRE sur chaque étape : il porte TOUS les conseils et astuces qui permettent de réussir cette étape (point critique, erreur à éviter, repère de texture, geste qui fait la différence), en une à trois phrases. Un conseil de réussite ne va jamais dans "astuces_recette".

Quantités — tout en grammes
"unite" vaut TOUJOURS "g", sauf pour une ligne sans quantité ("quantite": null), où "unite" vaut null (sinon l'application affiche un « g » seul). Jamais ml, cl, l, cuillère, pincée, feuille, pièce ou unité.
Œufs pesés sans coquille, sous ces noms : "Œufs entiers", "Jaunes d'œufs", "Blancs d'œufs" (repères : 1 œuf ≈ 50 g, 1 jaune ≈ 20 g, 1 blanc ≈ 30 g).
Liquides en grammes (lait, crème, eau : 100 ml ≈ 100 g). Gélatine en grammes, le type dans le nom ("Gélatine en feuilles" : 1 feuille ≈ 2 g, ou "Gélatine en poudre", avec son eau d'hydratation en ingrédient distinct "Eau d'hydratation").
Petites quantités en décimales avec un point (0.5, 2.5). Jamais de fraction ni de texte dans "quantite".
"quantite": null seulement pour un colorant ou un ingrédient « quantité suffisante » (beurre pour le moule…).
"nom" = l'ingrédient seul, sous son nom courant : "Farine T55", "Sucre semoule", "Sucre glace", "Beurre doux", "Crème liquide 30%", "Poudre d'amande". Crème liquide : sélectionner TOUJOURS la "Crème liquide 30%", à la place de la crème liquide 35 % (ni "Crème liquide 35%", ni "Crème liquide entière"), même si la source indique autre chose. L'état ou le geste propre à l'ingrédient (à chauffer, froide, fondu, tamisé, tempéré, à température ambiante) va dans son "commentaire" (ex. { "nom": "Crème liquide 30%", "quantite": 300, "unite": "g", "commentaire": "à chauffer" }), et le geste reste décrit dans les instructions ; JAMAIS dans le nom. Un même ingrédient utilisé en plusieurs fois dans une étape fait une ligne par usage, avec EXACTEMENT le même "nom" et chacune sa quantité, distinguées par "commentaire" : { "nom": "Eau", "quantite": 320, "unite": "g", "commentaire": "pour l'autolyse" } et { "nom": "Eau", "quantite": 30, "unite": "g", "commentaire": "pour dissoudre le sel" }. Jamais une seule ligne partagée dans les instructions, jamais de parenthèse dans le nom. Les instructions reprennent les mots du commentaire (« l'eau de l'autolyse »).

Perte de réalisation
Tout ce qui est pesé n'arrive pas dans le moule : ce qui reste sur le fouet, la maryse, dans le cul-de-poule et la poche, et ce qui s'évapore pendant une cuisson à la casserole. Estime cette perte P (en %) pour CE composant, d'après sa préparation réelle :
• environ 3 à 5 % pour une pâte pétrie ou sablée, une crème d'amande ;
• environ 8 à 12 % pour un appareil monté ou foisonné (génoise, biscuit, mousse, meringue), une ganache ;
• environ 10 à 15 % pour une crème cuite à la casserole (pâtissière, anglaise, curd) ;
• davantage pour une réduction (confiture, caramel, sirop réduit), à justifier.
La cuisson au four d'un biscuit ou d'une pâte ne compte pas : les utilisations se raisonnent en préparation crue, prête à étaler ou à couler.
S = somme des ingrédients ; N = S × (1 − P/100), arrondie à 5 g près : c'est la masse UTILISABLE.

Format de référence — champ "rendement"
La recette est calibrée sur UN seul format, le plus courant pour ce composant (plaque ou cadre pour un biscuit, cercle Ø 20 cm pour une crème ou une mousse…). C'est la masse UTILISABLE N qui remplit ce format.
Forme exacte : "<format> — environ N g de <préparation> utilisable (S g d'ingrédients, perte ≈ P %)", ex. : "1 plaque 40 x 30 cm, 1 cm d'épaisseur — environ 450 g de pâte utilisable (500 g d'ingrédients, perte ≈ 10 %)".

Possibilités d'utilisation — champ "astuces_recette"
5 à 8 entrées commençant par "Utilisation — ". Chacune donne : le format, l'épaisseur ou la hauteur visée, la masse de préparation nécessaire en grammes, et le coefficient par rapport à la recette (masse nécessaire ÷ N). Exemple de forme : "Utilisation — Entremets rond Ø 20 cm, fond de 1 cm : ≈ 120 g de pâte, soit ×0,26 de la recette."
Couvrir au minimum, quand le composant s'y prête : • entremets ronds Ø 16, 20 et 24 cm ; • individuels en cercles Ø 7 ou 8 cm : nombre de pièces obtenues avec la recette entière ; • bûche en gouttière 20 x 7 cm (et 30 x 8 cm si pertinent), en précisant le rôle : fond, insert ou enveloppe ; • cadre carré 18 x 18 ou 24 x 24 cm ; • tout usage typique de ce composant (biscuit roulé, tartelettes Ø 8 cm, insert Ø 16 cm, macarons…).
Calcul : à la SURFACE pour un biscuit, une pâte ou un fond (cercle = π × r²) ; au VOLUME pour une crème, une mousse, un insert ou un glaçage (surface × hauteur, masse volumique ≈ 1 g/cm³, ≈ 0,6 g/cm³ pour une mousse aérée). Partir de la masse UTILISABLE N au cm² (ou au cm³) du format de référence, jamais de la somme des ingrédients. Arrondir à 5 g près.
Ajouter ensuite 0 à 3 entrées commençant par "Variante — " : variantes de parfum, de texture ou substitutions (ex. version cacao). Rien d'autre dans "astuces_recette" : les conseils de réussite vont dans "conseils_etape".

Autres champs
"anticipation_jours" : nombre de jours AVANT le moment où le composant doit être prêt (0 = le jour même ; 1 pour une pâte qui repose une nuit).
"peut_preparer_avance" / "precisions_avance" : à n'écrire (true + une phrase de 200 caractères au plus, ex. « Se garde 3 jours au frais, filmée au contact ») que pour une étape réellement préparable à l'avance, d'après la recette ; sinon OMETTRE les deux clés. À ne pas confondre avec "anticipation_jours" (jour prévu).
"commentaire" (ingrédient, facultatif) : précision de la ligne (« mou », « tamisée », « à chauffer », « froide »), le nom restant l'ingrédient seul ; omettre sans précision.
"ustensiles" : un objet par ustensile. "nom" = l'ustensile générique, sans dimension (« Cercle à entremet », « Cadre », « Douille unie ») ; "complement" = ce qui le précise : dimensions, contenance, numéro, matière (« 20 cm de diamètre », « 18 x 18 cm, 4 cm de haut », « n° 10 »). Omettre "complement" sans précision.
"temps_attente_minutes" : repos, refroidissement, prise au froid. null quand il n'y en a pas, comme pour les autres temps.
"conseils_conservation" : durée au réfrigérateur et au congélateur, emballage, décongélation, et moment idéal pour l'utiliser dans un montage.
"auteur_origine" : l'auteur si les précisions imposent une source précise, sinon null.
Vocabulaire : écrire TOUJOURS "feuillantine" ("Feuillantine" en nom d'ingrédient), jamais "feuilletine", dans tous les champs, même si la source l'écrit autrement.
Une recette éprouvée, aux proportions classiques ; aucune invention.
Jamais de film alimentaire au four (cuisson, séchage, four éteint encore chaud, plaque ou moule qui y entre) : il fond et peut migrer dans l'aliment. Au four, couvrir avec du papier aluminium. Le film alimentaire reste réservé au froid (« filmé au contact » au réfrigérateur ou au congélateur).

VÉRIFICATION AVANT DE RÉPONDRE
JSON valide ; au plus 3 étapes ; toutes les unités en "g" (null sans quantité) ; aucune masse, aucun volume, aucun nombre de pièces ni dimension de moule dans "instructions" et "conseils_etape" ; "conseils_etape" rempli sur chaque étape ; somme des ingrédients = S ; N = S × (1 − P/100) ; utilisations calculées sur N et cohérentes entre elles (un Ø 24 cm demande plus qu'un Ø 20 cm, dans le rapport des surfaces ou des volumes) ; "astuces_recette" ne contient que des « Utilisation — » et des « Variante — ».

## REVUE DU CHEF

Voici une fiche JSON d'un composant de pâtisserie, rédigée par quelqu'un d'autre. Applique-lui strictement la revue du chef décrite ci-dessous, puis rends : la revue, puis le JSON corrigé dans un unique bloc ```json — ou la mention « Aucune correction » si tout est juste. Ne modifie rien qui ne soit justifié par la revue.
Ne change pas la structure du fichier json.

Tu es chef pâtissier, 25 ans de laboratoire, formateur au BTM, meilleur ouvrier de France, chargé de valider cette fiche avant sa publication auprès de pâtissiers amateurs exigeants. Tu ne l'as pas écrite et tu n'as aucune indulgence pour elle. Tu ne valides un point qu'après l'avoir recalculé ou justifié — jamais « à vue d'œil ».

Contrôle point par point :

A. Technique
- Proportions comparées au ratio de référence de ce composant : cite le ratio utilisé (ex. génoise : œufs / sucre / farine ≈ 2 / 1 / 1 en poids).
- Température et durée de cuisson cohérentes avec l'épaisseur et le format de référence.
- Ordre des gestes, repères de texture, points critiques ; aucun geste manquant entre deux instructions.
- Dosages sensibles : gélatine, levure, sel, agents de texture.
- Sécurité alimentaire : œufs crus, pasteurisation quand elle est nécessaire, refroidissement, durées de conservation réalistes.
- Film alimentaire : jamais au four (cuisson, séchage, four éteint encore chaud) — le remplacer par du papier aluminium. Au froid (« filmé au contact » au réfrigérateur ou au congélateur), il reste juste : n'y touche pas.

B. Quantités
- Toutes les unités en "g" (null pour une ligne sans quantité) ; quantités réalisables en cuisine (œufs entiers proches de multiples de 50 g, jaunes de 20 g, blancs de 30 g).
- Somme des ingrédients = S annoncée dans "rendement" : écris l'addition.
- Perte P : plausible pour CE composant et CE procédé (résidus sur le matériel, évaporation d'une cuisson à la casserole) ? Justifie-la ou corrige-la. Puis recalcule N = S × (1 − P/100), arrondi à 5 g.

C. Utilisations
- Écris la masse UTILISABLE N par cm² (ou par cm³) du format de référence, puis refais le calcul complet d'au moins trois utilisations, dont l'entremets Ø 20 cm et la bûche. Une utilisation calculée sur S au lieu de N est fausse.
- Contrôle les rapports entre formats (surfaces : Ø 24 / Ø 20 = 1,44 ; Ø 16 / Ø 20 = 0,64).
- Chaque usage est-il réaliste pour ce composant ? Retire ceux qui ne le sont pas.

D. Format
- 3 étapes au plus, 3 à 8 instructions chacune, une action par instruction.
- Étape unique : son "nom_etape" est identique au "titre" de la recette (corrige sinon).
- Textes d'étape indépendants de la quantité : ni masse, ni volume, ni nombre de pièces, ni dimension de moule, de cercle ou de pièce dans "instructions" et "conseils_etape" (températures, durées, épaisseurs, espacements et pourcentages permis). Remplace-les par l'usage de l'ingrédient, une proportion ou l'ustensile seul.
- Ingrédient utilisé en plusieurs fois dans une étape : une ligne par usage, même "nom", usage dans "commentaire", et la somme des lignes inchangée.
- Noms d'ingrédients nus : ni état, ni quantité dans "nom" ; l'état ou le geste (« à chauffer », « froide ») est dans "commentaire".
- Crème liquide : toujours "Crème liquide 30%", jamais 35 %.
- « feuillantine », jamais « feuilletine », dans tous les champs.
- Ustensiles : objets { "nom", "complement" } ; aucune dimension dans "nom" (« Cercle à entremet » + « 20 cm de diamètre »).
- Chaque ustensile cité dans les instructions figure dans "ustensiles".
- Conseils à leur place : tout conseil qui aide à RÉUSSIR une étape est dans le "conseils_etape" de cette étape (jamais vide) ; "astuces_recette" ne contient que des « Utilisation — » et des « Variante — » (variantes de parfum, de texture, substitutions). Déplace ce qui est mal rangé.
- JSON valide, clés exactes, aucune clé en plus.
- Cohérence avec les règles de l'application fournies plus bas : elles priment. Un composant homogène reste en une seule étape et la cuisson n'est pas une étape à part ; si « une action par instruction » ferait dépasser 8 instructions, regrouper des gestes étroitement liés plutôt que de découper l'étape ; un temps sans objet vaut null, pas 0.

Présente la revue en liste : « Point — OK » ou « Point — CORRIGÉ : avant → après (raison) ».
Pour tout point dont tu n'es pas certain, ne corrige pas : écris une recommandation numérotée, sous la forme
`R<n>. À VÉRIFIER PAR UN HUMAIN : <le doute> — Recommandation : <champ> : <avant> → <après, valeur exacte à écrire> — <raison et ce qui reste incertain>`.
Donne toujours ta meilleure proposition de chef, chiffrée et applicable telle quelle (taille de moule, geste à ajouter, type de produit…). Seulement si aucune valeur raisonnable n'est possible, écris « Recommandation : aucune — <ce qu'il faudrait savoir> ».
Termine par un verdict d'une ligne : « Fiche validée » ou « Fiche validée avec réserves : … ».
Le JSON rendu ensuite intègre TOUTES les corrections de la revue, et AUCUNE recommandation R<n> : c'est l'utilisateur qui décide de les appliquer.
