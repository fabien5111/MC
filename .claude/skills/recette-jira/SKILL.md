---
name: recette-jira
description: Importer en brouillon la recette contenue dans un ticket Jira (texte + photo) — lecture du ticket, structuration fidèle au format RecetteIA, relecture par un MOF pâtissier dans un agent séparé, validation par l'utilisateur, choix du membre, puis import (import-recette) et lien de relecture. Usage `/recette-jira JEP-53`.
---

# Recette Jira : du ticket au brouillon à relire

Usage : `/recette-jira <CLÉ>` (ex. `/recette-jira JEP-53`), éventuellement
suivi de ` — <précisions>`.

Pendant de `nouveau-composant` pour une recette qui **existe déjà** dans un
ticket : on ne rédige rien, on **extrait**. Cette compétence enchaîne trois
briques sans en dupliquer le contenu :

- `jira` (`.claude/skills/jira/`) — lecture du ticket ;
- les règles d'extraction du `PROMPT` de `lib/ai/import-pivot.ts` (format
  `RecetteIA`, règles de FIDÉLITÉ) — celles de l'import par texte collé ;
- `import-recette` (`.claude/skills/import-recette/`) — fichier, tests,
  simulation, import, lien de relecture.

La qualification exigée par `CLAUDE.md` vaut pour l'**ensemble** de la
chaîne : une seule, au lancement, puis l'OK de l'utilisateur. Les deux points
d'arrêt ci-dessous (validation de la recette, choix du membre) ne sont pas des
qualifications à refaire.

**Doctrine de la revue : la recette du ticket fait autorité.** Le MOF corrige
les erreurs de **transcription** (ce qui n'est pas ce que dit le ticket) ; ce
qu'il trouve à redire à la **recette elle-même** (ratio, cuisson, dosage,
sécurité alimentaire) est **signalé**, jamais appliqué d'office. C'est
l'utilisateur qui tranche au premier point d'arrêt.

## Déroulé

1. **Prérequis.** Aucune clé, ou clé qui n'a pas la forme `JEP-<n>` → la
   demander en une phrase et s'arrêter. Si `imports-jira/<CLÉ>.json` existe
   déjà : le dire (la recette a déjà été structurée, peut-être importée) et
   demander s'il faut la reprendre ; s'arrêter.

2. **Lecture du ticket.** Par la compétence `jira` :
   `node scripts/jira.mjs lire <CLÉ>` (outils `mcp__atlassian__…` s'ils sont
   chargés). Variables `JIRA_*` absentes et pas de MCP → le dire, renvoyer à
   `docs/outillage-jira.md` §1, et s'arrêter. Relever :
   - le texte de la recette (description, et commentaires s'ils la
     complètent) — c'est la **source** ;
   - la présence d'une **photo jointe** : elle deviendra la photo principale à
     l'import. Pas de photo → le noter pour le point d'arrêt.
   Écrire la source, telle quelle, dans `<CLÉ>-source.txt` **dans le
   répertoire temporaire de la session** (scratchpad, sinon `/tmp`) — jamais
   dans le dépôt. Si le ticket ne contient visiblement pas de recette
   (spec, bug…) → le dire et s'arrêter.

3. **Structuration.** Appliquer à la lettre le `PROMPT` de
   `lib/ai/import-pivot.ts` (le lire dans le fichier, pas de mémoire) à la
   source, précisions éventuelles en plus. Points à tenir :
   - **FIDÉLITÉ** du prompt : on extrait, on ne rédige pas ; instructions
     reprises mot pour mot à l'infinitif près ; nombres recopiés ;
   - unités **telles que la source les donne** (g, ml, cl, c. à s., pièce…) :
     la normalisation est faite à l'import contre le référentiel `units` —
     ne pas convertir en grammes ce que la source n'y met pas ;
   - ingrédients « nus », état ou geste dans `commentaire` ; ustensiles en
     objets `{ nom, complement }` ;
   - `auteur_origine`, `video_url` : seulement si le ticket les donne ;
   - pas de clé hors du format (une clé inconnue est ignorée à l'import).
   Écrire le résultat dans `<CLÉ>-brouillon.json`, à côté de la source. Ne
   pas l'afficher ; dire en une phrase que la recette est en cours de
   structuration.

4. **Contrôle mécanique.**
   `python3 .claude/skills/recette-jira/controle.py <brouillon>`. Corriger
   les ERREURS et relancer jusqu'à « OK ». Les ALERTES qui viennent de la
   source (unité absente, étape sans ingrédient…) ne se corrigent pas en
   inventant : les garder pour le point d'arrêt.

5. **Revue du MOF dans un agent séparé.** Outil Agent,
   `subagent_type: "general-purpose"`, `model: "opus"`,
   `description: "Revue MOF"`. Le prompt contient, dans cet ordre et rien
   d'autre :
   - le texte de la REVUE DU MOF ci-dessous, tel quel ;
   - « Règles d'extraction de l'application, que le JSON doit respecter : »
     suivi du `PROMPT` de `lib/ai/import-pivot.ts`, copié du fichier ;
   - « Voici la recette source, copiée du ticket : » suivi du contenu de
     `<CLÉ>-source.txt` ;
   - « Voici le JSON à relire : » suivi du brouillon ;
   - « Réponds uniquement par la revue puis le bloc json (ou « Aucune
     correction »), sans utiliser d'outil. »
   Ne transmettre ni raisonnement de structuration, ni avis, ni indication
   sur ce qui pourrait être faux : le relecteur part à froid.

6. **Récupération.** Revue = tout le texte avant le dernier bloc ```json ;
   JSON = ce bloc (« Aucune correction » → le brouillon). Relancer le
   contrôle mécanique ; en cas d'erreur, la renvoyer **une seule fois** à
   l'agent (SendMessage) ; si elle persiste, la signaler sans la corriger
   soi-même. Écrire le résultat dans `<CLÉ>.json` (même répertoire, hors du
   dépôt) et l'envoyer avec SendUserFile.

7. **Validation — premier point d'arrêt.** Présenter :
   - **en tête et en évidence** : chaque « ÉCART DE LA RECETTE » (proposition
     du MOF, non appliquée) et chaque « À VÉRIFIER PAR UN HUMAIN » ;
   - la revue du MOF telle quelle (sans la réécrire ni l'adoucir) ;
   - un résumé lisible : titre, auteur, rendement, étapes avec leurs
     ingrédients et temps, astuces, conservation, photo trouvée ou non ;
   - les ALERTES restantes du contrôle mécanique.
   Puis demander : « Je valide cette recette ? Dis-moi quels écarts appliquer,
   ou ce qu'il faut corriger. » **S'arrêter.**
   - Écarts à appliquer ou corrections → les porter dans `<CLÉ>.json`,
     relancer le contrôle, présenter le résultat (sans nouvelle revue, sauf
     demande), revenir à ce point d'arrêt. Un écart appliqué s'écarte de la
     source : le mentionner dans `astuces_recette` seulement si
     l'utilisateur le demande.

8. **Membre — second point d'arrêt.** « Sur quel compte ? (pseudo de
   préférence, tel qu'il apparaît dans l'adresse /u/…) ». **S'arrêter.**
   Le destinataire n'est jamais écrit dans le dépôt.

9. **Import.** Dérouler `import-recette` à partir de son étape 2
   (contrôle), sans requalifier, avec : le JSON final, la clé `<CLÉ>` (clé
   **Jira** : la photo du ticket devient la photo principale, le ticket est
   commenté puis passé à « Revue en cours »), et le destinataire. Fichier
   d'import `imports-jira/<CLÉ>.json` ; ne committer **que** ce fichier. Après
   la simulation, l'étape 8 d'`import-recette` s'applique telle quelle
   (pseudo + simulation sans `❌` → import aussitôt ; e-mail → confirmation
   d'abord), attentes comprises (un réveil `send_later` par lancement).

10. **Lien.** Livrer `https://dev.jepatisse.com/relecture/<id>` et le rappel
    de relecture d'`import-recette` (rendement en description libre à
    convertir en mode moule / unités, catégorie, tags, difficulté ; photo si
    le ticket n'en avait pas). Une phrase de bilan, pas de récapitulatif de
    la démarche.

## REVUE DU MOF

Voici une recette de pâtisserie qu'un membre a déposée dans un ticket, et le JSON qui en a été extrait par quelqu'un d'autre pour l'importer dans une application de recettes. Applique-lui strictement la revue décrite ci-dessous, puis rends : la revue, puis le JSON corrigé dans un unique bloc ```json — ou la mention « Aucune correction » si le JSON est juste. Ne change pas la structure du JSON.

Tu es chef pâtissier, 25 ans de laboratoire, formateur au BTM, meilleur ouvrier de France, chargé de valider cette recette avant qu'elle soit proposée à des pâtissiers amateurs exigeants. Tu n'as aucune indulgence. Tu ne valides un point qu'après l'avoir vérifié ou recalculé — jamais « à vue d'œil ».

Règle cardinale : LA RECETTE SOURCE FAIT AUTORITÉ. Tu as deux rôles, à ne jamais confondre :
1. Contrôleur de l'extraction — tout ce qui, dans le JSON, ne dit pas exactement ce que dit la source est une erreur, que tu CORRIGES dans le JSON.
2. Expert de la recette — ce que tu trouves à redire à la source elle-même, tu le SIGNALES, sans jamais le modifier dans le JSON : c'est l'auteur ou l'utilisateur qui tranchera.

A. Fidélité de l'extraction (corrections appliquées)
- Chaque ingrédient de la source est présent, dans la bonne étape, avec sa quantité et son unité exactes ; aucun ingrédient inventé ou en double.
- Chaque instruction de la source est présente, dans l'ordre, reprise mot pour mot (seule la mise à l'infinitif est permise) ; rien de résumé, reformulé, « amélioré » ni perdu (précisions, numéros, nuances).
- Températures, durées, temps de repos et de cuisson recopiés exactement ; temps rangés dans le bon champ et la bonne étape (attente ≠ cuisson ≠ préparation), en minutes.
- Découpage en étapes conforme à la source (une sous-préparation par étape) ; une étape de montage reste une étape.
- Noms d'ingrédients nus, état ou geste dans "commentaire" ; ustensiles en objets { nom, complement } ; termes techniques non substitués.
- Titre, auteur, vidéo, rendement, astuces et conservation : uniquement ce que dit la source.

B. Expertise de la recette (signalements, jamais appliqués)
- Proportions comparées au ratio de référence de chaque préparation : cite le ratio utilisé (ex. génoise : œufs / sucre / farine ≈ 2 / 1 / 1 en poids).
- Température et durée de cuisson cohérentes avec le format et l'épaisseur.
- Gestes manquants ou dans le désordre, repères de texture absents.
- Dosages sensibles : gélatine (et son hydratation), levure, sel, agents de texture.
- Sécurité alimentaire : œufs crus, pasteurisation, refroidissement, durées de conservation.
- Cohérence entre étapes : quantités produites par une étape et consommées par le montage, rendement annoncé.

Présente la revue en deux parties :
« Extraction » — chaque point : « Point — OK » ou « Point — CORRIGÉ : avant → après (ce que dit la source) ».
« Recette » — chaque point : « Point — OK » ou « ÉCART DE LA RECETTE : constat → proposition (raison) ».
Pour tout point dont tu n'es pas certain, écris « À VÉRIFIER PAR UN HUMAIN : … » plutôt que d'inventer.
Termine par un verdict d'une ligne : « Extraction fidèle » ou « Extraction corrigée », puis « Recette validée » ou « Recette validée avec réserves : … ».
Le JSON rendu ensuite intègre TOUTES les corrections de la partie « Extraction », et AUCUNE proposition de la partie « Recette ».
