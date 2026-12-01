# Série « Les fournées » — plan et blocs d'aide de référence

> Série de 10 parties (~2 min chacune), validée le 01/12/2026. Mêmes règles que « Création / modification
> d'une recette » : voix Victoria (ElevenLabs, vitesse 1,15), vouvoiement, nombres en chiffres, jamais de
> « Bonjour », jamais de renvoi vers une autre partie, jingle à la fin, une phrase par ligne,
> `<break time="2.0s" />` entre deux phrases. **Chaque modification montrée est suivie de son retour en arrière.**
> Tournage en 1920 × 1080, un plan téléphone pour la photo (partie 8).

## Découpage

| # | Titre | Recette | Contenu |
|---|---|---|---|
| 1 | Lancer une fournée | Macarons | Date, types d'ajustement, 50 macarons (100 coques), commentaire, « Lancer et préparer » / « Lancer et pâtisser » |
| 2 | Préparer : note et ajustement | Macarons | Note de fournée, « Ma note » d'étape, « Modifier l'ajustement » (130 g de blancs au lieu de 141 g) ; retour à 50 macarons |
| 3 | Préparer : retoucher les ingrédients et les gestes | Tarte au chocolat | Coefficient d'un ingrédient, chocolat noir supprimé → « Chocolat 66 % » ajouté, sous-étape « Casser les chocolats… » ajoutée et remontée, total des ingrédients ; retours |
| 4 | Préparer : remplacer par une recette | Macarons | Pâte de pistache → recette « Pâte de pistache » ; coques meringue française → « Coques de macarons à la meringue italienne » ; annulations |
| 5 | Préparer : organiser sa fournée | Tarte au chocolat | Jour d'une étape (rétablir), pâte sucrée « réalisée » au congélateur en gardant la cuisson, liste de courses (tuto dédié à venir) |
| 6 | Le planning | Les 2 fournées | Vue par jour, filtres, déplacer une étape (souris, flèches, autre jour), accès Préparer / Pâtisser |
| 7 | Pâtisser : une étape à la fois | Macarons | Ingrédients, sous-étapes, rappels de quantités, coches (et décoche), navigation |
| 8 | Pâtisser : photos et commentaires | Macarons + tarte | Photos (téléphone / ordinateur), commentaires ingrédient / sous-étape / fin d'étape ; auteur ou non |
| 9 | Clôturer et donner son avis | Macarons | Écran de fin, épingles, « Fournée validée », photos, avis ; « Reprendre cette fournée » |
| 10 | Après la fournée | Macarons | Mes réalisations, retours dans la fiche (auteur ou non), fournées terminées, « Refaire » |

## Données de démonstration (dev, compte « Julie pâtisse », formule Pro)

| Recette | Identifiant | Auteur | Notes |
|---|---|---|---|
| Macarons à la pistache (meringue française) | `414cf736-e6e6-4150-86fd-e47161b1324d` | Julie | 32 macarons = 64 coques ; 90 g de blancs ; ganache : 60 g de pâte de pistache ; 2 étapes à J-1 |
| Tarte au chocolat de Philippe Conticini | `194c27ec-9cd6-4f72-a803-0afc9bd56f59` | Fabien (Julie non-auteur) | Pâte sucrée (congélateur, cuisson 25 min à 160 °C) ; ganache : 170 g de chocolat noir |
| Coques de macarons à la meringue italienne | `787284fc-ad03-475f-9954-3470e19dfa5b` | Fabien | Étape « Clarifier les blancs » à J-4 |
| Pâte de pistache | `a9393f07-72da-4f9e-8e7c-12e883add4dc` | Fabien | Remplacement d'ingrédient (partie 4) |

Avant tournage : fournée « Entremets Chocolat-Passion » de Julie supprimée (01/12/2026) ; reste la fournée
terminée « Tarte au praliné noisette » (n° 186) et des photos de réalisation, conservées.
**À supprimer après tournage** : toutes les fournées créées pour la série (macarons, tarte).

## Blocs d'aide de l'écran (textes fournis par l'utilisateur, 01/12/2026)

La vidéo **montre** ; elle ne relit pas ces textes.

- **Panneau « Lancer une fournée »** : 3 façons d'ajuster (moule ou quantité, ingrédient disponible, IA) ; la fournée est
  une copie de la recette, elle ne change pas si la recette change ; « Lancer et préparer » pour ajuster
  (remplacer un ingrédient, étape déjà réalisée…) ; « Lancer et pâtisser » pour commencer directement.
- **Mode Préparer, en tête** : Préparer organise (jours, ingrédients, courses), Pâtisser cuisine étape par étape et note ;
  note personnelle propre à la fournée (« Pour l'anniversaire de Chloé ») ; modifier l'ajustement (100 coques, blancs à quelques grammes près).
- **Bloc « Ajouter à une liste de courses »** : choisir les ingrédients, nouvelle liste ou liste existante ; fusion ensuite
  possible de 2 ingrédients proches (crème à chauffer / crème froide).
- **1re étape, à côté du titre** : remplacer une étape par sa propre recette (icône double flèche) ; changer le jour dans
  le sélecteur de date ; par ingrédient : remplacer par une recette, modifier la quantité, supprimer, ajouter (liste et
  courses à jour, tout s'annule) ; réordonner les sous-étapes (poignée, flèches sur téléphone), en ajouter.
- **1re étape, avant « Réalisée partiellement ou complètement »** : déplacer par le sélecteur de date ; étape déjà faite
  (pâte sucrée au congélateur) → ingrédients hors courses et mise en place ; décocher une ligne pour la garder (œuf de
  dorure, cuisson de la pâte sucrée).
- **1re étape, avant « Ma note »** : indications retrouvées en mode Pâtisser (matériel, adaptation, rappel) ; différent
  du compte rendu saisi en mode Pâtisser.
- **Bloc « Ingrédients de l'étape »** : « Remplacer par une recette » (praliné) ; étapes ajoutées à la place et au jour
  choisis, l'ingrédient quitte les courses, vaut pour toutes les étapes où il est présent, annulable.
- **Mode Pâtisser, en tête** : cocher étapes, ingrédients, sous-étapes ; rappels de quantités sous les sous-étapes
  déduits des libellés (peuvent manquer si les noms diffèrent trop) ; quantités réelles et commentaires (corriger sa
  recette si auteur, sinon conservés pour les prochaines fournées) ; photos ajoutées aux étapes si auteur (réutilisables
  dans la recette), sinon restent dans la fournée ; « Fin d'étape » : commentaire et quantité en trop / manquante.
- **Écran « Fin de la fournée »** : commentaire global, contrôle des commentaires des étapes, photos du résultat (→ « Vos
  réalisations », mise en avant sur le profil public) ; « Fournée validée » (repère dans la fiche, point de départ d'une
  nouvelle fournée) ; terminer et donner un avis avec 2 photos.

> Libellé réel relevé sur dev (01/12/2026) : la case s'appelle « Déjà réalisée avant la fournée » (à droite du
> titre de l'étape) ; le bloc d'aide parle encore de « Réalisée partiellement ou complètement ».
> Pas de bloc d'aide pour le planning, l'avis ni « Mes réalisations » : parties 6, 9 et 10 écrites d'après le code.
