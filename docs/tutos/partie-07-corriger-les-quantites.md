# Script — Partie 7 sur 8 : Corriger les quantités d'une recette

> Série « Création / modification d'une recette ». Remplace l'ancien tuto 06 (« Modifier après une fournée »).
> Deux voies à montrer : **sans fournée** (bouton « Ajuster les quantités » de l'éditeur) et **après une fournée** (retours de fournée).
> Voix : Victoria, vitesse 1,15. Règles : `regles-voix-elevenlabs.md`.

## Page de garde

Partie 7 sur 8 · **Corriger les quantités d'une recette** · Dans cette partie : ajuster sans fournée · corriger après une fournée.

## Texte de voix (une phrase par ligne, 2 s de silence entre elles) — 15 phrases

1. Dans cette partie, nous allons voir comment corriger les quantités d'une recette : directement dans l'éditeur, ou à partir de ce que vous avez constaté pendant une fournée.
2. Premier point : ajuster sans fournée.
3. Dans l'éditeur, chaque étape propose le bouton « Ajuster les quantités ». Il corrige les quantités de la recette elle-même.
4. Il y a 3 façons de l'utiliser. « Quantité obtenue » : vous indiquez ce que vous avez obtenu en trop ou en moins, en grammes. Le site en déduit le coefficient.
5. « Poids visé » : vous indiquez le poids que vous voulez obtenir pour cette étape. Et « Coefficient » : vous saisissez directement le multiplicateur.
6. Choisissez ensuite d'appliquer la correction à cette étape, ou à toute la recette. L'aperçu montre le résultat avant de valider.
7. Cliquez sur « Appliquer » : rien n'est écrit tant que vous n'avez pas enregistré la recette.
8. Deuxième point : corriger après une fournée.
9. Pendant la fournée, à la fin de chaque étape, notez votre commentaire et la quantité obtenue : par exemple, 60 grammes en trop pour le lémeune keurd. Vous pouvez aussi noter un geste précis, avec l'icône de note de la sous-étape.
10. À la fin de la fournée, relisez vos notes. L'épingle décide si une remarque sera rappelée lors de vos prochaines fournées. Vous pouvez aussi ajouter un commentaire général.
11. Revenez ensuite dans l'éditeur de la recette. Sous l'étape concernée, vos retours de fournée s'affichent, avec le coefficient de la fournée.
12. Le bouton « Ajuster les ingrédients de cette étape » propose le coefficient à appliquer : ici, 0,92. Il corrige les quantités de l'étape, et il vous reste à enregistrer.
13. Les notes sur un geste s'affichent sous la sous-étape concernée : ici, « cuire 2 minutes de moins ». Corrigez simplement le texte de la sous-étape, puis enregistrez.
14. Une fois la correction faite, désépinglez le commentaire : il ne s'affichera plus lors de vos prochaines fournées.
15. Voilà : vous pouvez corriger les quantités directement, ou à partir de vos fournées. Votre recette gagne en précision à chaque essai.

## Plans (sur la copie de la tarte)

| Phrase | Écran | Gestes |
|---|---|---|
| 1 | Page de garde | — |
| 2 | Écran « 1 — Ajuster sans fournée » | — |
| 3 | Éditeur, étape Lemon curd | Curseur sur « Ajuster les quantités », clic : le panneau s'ouvre |
| 4 | Panneau, onglet « Quantité obtenue » | « En trop », saisie de 60 g, aperçu |
| 5 | Onglets « Poids visé » puis « Coefficient » | Clic sur chaque onglet, saisie d'un coefficient |
| 6 | « Appliquer à » | Cette étape / Toute la recette, aperçu |
| 7 | Bouton « Appliquer » | Clic (non enregistré) |
| 8 | Écran « 2 — Corriger après une fournée » | — |
| 9 | Fournée, mode Pâtisser | Bloc « Fin d'étape » (« Remplir maintenant », commentaire, 60 g « en trop »), puis icône de note d'un geste, champ « Note sur ce geste » + « OK » |
| 10 | « Fin de la fournée » | Épingle, commentaire général (fenêtre ouverte, non validée) |
| 11 | Éditeur, étape Lemon curd | « Retours de mes fournées » (coef ×1,62) |
| 12 | Bouton « Ajuster les ingrédients de cette étape (×0,92) » | Clic, confirmation, quantités modifiées dans le formulaire (non enregistré) |
| 13 | Éditeur, sous-étape « Ajouter le jus et les zestes… » | Retour sous la sous-étape ; texte de la sous-étape corrigé à l'écran (non enregistré) |
| 14 | Épingle du retour | Clic → « Ce commentaire ne s'affichera plus lors de vos prochaines fournées… » → « Ne plus l'afficher » ; l'épingle s'éteint (le retour reste visible jusqu'au rechargement) |
| 15 | Éditeur ou fiche | Plan fixe |

## Données de démonstration

- Fournée n° 223 (copie de la tarte) **terminée** : étape Lemon curd — « Crème trop abondante : il en restait après le remplissage de la tarte. », 60 g en trop ; note de geste « Cuire 2 minutes de moins : la crème prend très vite. » sur « Ajouter le jus et les zestes, cuire jusqu'à épaississement. » ; commentaire général « Un peu trop de crème citron : en préparer environ 10 % de moins. »
- Pour la phrase 9 (saisie en direct), une **nouvelle fournée** est lancée puis laissée en cours (à supprimer au nettoyage).
- Phrase 14 : le désépinglage écrit un choix (table `remarques_gardees`). **Le réépingler juste après le plan** (même page, avant tout rechargement) pour que les retours restent affichés aux plans suivants.

## À vérifier avant tournage

- Chaque plan repart de la page rechargée : « Appliquer », le bouton d'ajustement et la correction de la sous-étape ne sont **pas enregistrés**.
- Le calcul « Quantité obtenue » est fiable sur Lemon curd (conversions connues) ; il ne l'est pas sur la Pâte sucrée (pas de conversion pour la pincée de sel).
- Confirmation après « Ajuster les ingrédients de cette étape » : libellé à relever au tournage.
- Prononciation de « lémeune keurd ».
