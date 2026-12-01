# Script tuto — Une étape bien écrite

> Série « Création / modification d'une recette » — tuto 03 sur 08.
> Blocs d'aide rattachés : `creer.description_etape` (« Rédiger la description d'une étape »). Le texte sur les ingrédients se trouve aujourd'hui dans `creer.jour_et_avance` (voir « Points à vérifier »).

---

## Fiche technique

| Champ | Valeur |
|---|---|
| Fonctionnalité | Saisie d'une étape : titre, ingrédients, description, sous-étapes, temps, ustensiles, photos |
| Durée cible maximum | **120 s** (dérogation) |
| Nombre de mots visé | ~290 |
| Public | Nouvel utilisateur |
| Statut | Brouillon |
| Dernière mise à jour | 2026-11-24 |

## Objectif

> À la fin de cette vidéo, l'utilisateur sait saisir une étape complète : ingrédients séparés du commentaire, gestes en sous-étapes, temps, ustensiles et photos.

Le bloc « ? » explique les sous-étapes, les photos et les ustensiles d'étape. **La vidéo ajoute les ingrédients (suggestions, allergènes, nom et commentaire séparés), les temps et le fil ganache, repris au tuto 05.**

## Prérequis de tournage

- [ ] Recette démo « Tarte au citron », section « Étapes » visible, une étape vide
- [ ] Texte d'une étape prêt dans le presse-papiers (4 gestes, un par ligne)
- [ ] 3 photos prêtes dont une **copiée dans le presse-papiers**
- [ ] Départ sur `/creer?id=…`, 1920×1080, zoom 100 %

---

## Script

### Accroche (0:00 – 0:10)

| Voix off | À l'écran |
|---|---|
| Une étape claire se lit d'un coup d'œil, mains dans la farine. Construisons-en une. | Section « Étapes », première étape vide |

### Étapes

| # | Voix off | À l'écran | Note de montage |
|---|---|---|---|
| 1 | Donnez un titre à l'étape. | Saisie « Réalisation de la ganache » | |
| 2 | Ajoutez vos ingrédients. La liste vous propose ceux du référentiel. | Clic « Ajouter un ingrédient », frappe « crè », suggestion « Crème liquide 30 % » | Zoom sur la liste |
| 3 | Choisir dans la liste ajoute aussi les allergènes. | Pastille allergène « lait » qui apparaît | |
| 4 | Séparez bien le nom et le commentaire. Pour une ganache montée : deux lignes de crème, « à chauffer » et « froide ». | Ligne 1 : 150, g, commentaire « à chauffer ». Ligne 2 : 150, g, commentaire « froide » | **Plan clé** : zoom sur les deux commentaires. À reprendre au tuto 05 |
| 5 | Vos listes de courses en dépendront. | Pas de manipulation, plan fixe 2 s | |
| 6 | Écrivez la description. Un geste par ligne. | Coller le texte (4 lignes) dans « Description » | |
| 7 | « Éclater en sous-étapes » en fait des blocs, réordonnables. | Clic « Éclater en sous-étapes », glisser un bloc | Ralenti sur le glisser |
| 8 | Pendant la fournée, chaque sous-étape se coche. | Aperçu rapide d'une fournée, cases cochées | 3 s |
| 9 | Saisissez les temps, en minutes ou en heures. | Réalisation 20 min ; repos : bascule « h », « 12 », raccourci « Une nuit » | |
| 10 | Ajoutez les ustensiles de l'étape. Ils rejoignent la liste globale. | Ligne « Cul-de-poule », puis liste « Ustensiles nécessaires » complétée | |
| 11 | Pour les photos : collez, importez ou prenez-les dans le cloud. | Ctrl+V sur un emplacement. Clic droit n'est pas utilisé. Aperçu du bouton « Depuis… » | Mentionner le cloud en une phrase, sans le détailler : voir tuto 08 |
| 12 | Dix photos ? Huit au maximum par étape. Glissez pour réordonner. | Deux photos échangées par glisser-déposer | |

### Conclusion (dernières 10 s)

| Voix off | À l'écran |
|---|---|
| Une étape bien écrite se suit sans réfléchir. Prochaine vidéo : planifier les jours et ajuster les quantités. | Étape remplie, puis outro |

---

## Notes de montage

- Durée : si le montage dépasse 120 s, couper les plans 8 et 12 (déjà évoqués dans le bloc « ? »).
- **Zooms** : 0,3 s. **Coupes** : tout chargement de plus d'une seconde.

## Termes à prononcer correctement

| Mot | Écrire dans l'outil TTS |
|---|---|
| ganache montée | ganache montée |
| cul-de-poule | « cul de poule » |
| allergènes | allergènes |

## Points à vérifier avant tournage

- Le texte sur les ingrédients est dans le bloc `creer.jour_et_avance` : à l'écran, le « ? » proposé juste avant les lignes d'ingrédient peut ne pas exister. D'où la recommandation d'un bloc `creer.ingredients`.
- Le plan 11 : ne pas décrire le cloud, qui relève de la vidéo 08.
- Plan 12 : nombre de photos par étape et réordonnancement à confirmer sur dev (8 photos annoncées par le code).
