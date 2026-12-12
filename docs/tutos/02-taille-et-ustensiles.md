# Script tuto — Taille de la recette et ustensiles

> Série « Création / modification d'une recette » — tuto 02 sur 08.
> Blocs d'aide rattachés : `creer.taille` (« Indiquer la taille de la recette »), `creer.ustensiles` (« Lister les ustensiles »).

---

## Fiche technique

| Champ | Valeur |
|---|---|
| Fonctionnalité | Taille / Nombre de portions, ustensiles |
| Durée cible maximum | 90 s |
| Nombre de mots visé | ~220 |
| Public | Nouvel utilisateur |
| Statut | Brouillon |
| Dernière mise à jour | 2026-11-27 |

## Objectif

> À la fin de cette vidéo, l'utilisateur sait renseigner la taille de sa recette pour qu'elle s'ajuste seule, et lister ses ustensiles sans dimensions.

Le bloc « ? » donne les trois modes et l'exemple des cercles. **La vidéo ajoute le résultat : la même recette ajustée pour un autre moule.**

## Prérequis de tournage

- [ ] Recette démo « Tarte au citron » en brouillon : titre, 1 étape, quelques ingrédients en grammes
- [ ] Départ sur `/creer?id=…`, section « Taille / Portions » visible
- [ ] Un moule « Cercle à tarte » existe au référentiel
- [ ] 1920×1080, zoom 100 %

---

## Script

### Accroche (0:00 – 0:10)

| Voix off | À l'écran |
|---|---|
| Votre tarte est prévue pour vingt centimètres. Et si vous voulez six tartelettes ? | Section « Taille / Portions » |

### Étapes

| # | Voix off | À l'écran | Note de montage |
|---|---|---|---|
| 1 | Trois façons d'indiquer la taille. La plus simple : un nombre d'unités ou un poids. | Les trois boutons « Par nombre d'unités / poids », « Par type de moule / cercle », « Description libre ». Clic sur le premier, saisie « 6 » | Zoom sur les trois boutons |
| 2 | Pour un moule précis, choisissez le type et les dimensions. | Clic « Par type de moule / cercle », choix du cercle, Ø 20 cm × 2 cm | |
| 3 | Aucune des deux ne convient ? Décrivez en texte. Mais pour ajuster, il faudra alors l'IA, ou saisir vous-même un coefficient. | Clic « Description libre », « 1 plaque de 40 × 30 cm ». Incrustation : bouton « Ajuster avec l'IA » et champ du coefficient | 8 s. Pas de manipulation de l'IA ici : tuto 08 |
| 4 | Le complément d'informations sert à l'IA pour ajuster les quantités. Écrivez par exemple « pour dix personnes » ou « prévoir une tarte de 26 × 4 cm ». | Champ « Complément » : saisie des deux exemples | Zoom sur le champ. Ralenti sur la phrase |
| 5 | Voyons l'effet. Sur la fiche, lancez une fournée avec six tartelettes de 8 cm. | Fiche → « Lancer une fournée » → ajustement par moule → 6 × Ø 8 cm. Quantités recalculées | **Plan clé**, ralenti sur les quantités avant / après |
| 5 bis | Vous connaissez déjà le coefficient ? Saisissez-le directement. | Même panneau : saisie d'un coefficient (ex. 1,5), quantités recalculées | 8 s. Montrer que le résultat est immédiat, sans IA |
| 6 | Passons aux ustensiles. Évitez d'y mettre les dimensions. | Section « Ustensiles nécessaires » | |
| 7 | Un entremets de 26 cm : un cercle de 26 pour le montage, un de 24 pour le biscuit. Indiquez le rôle en commentaire. | Ligne « Cercle de 6 cm de hauteur » + commentaire « Taille finale de l'entremets » ; ligne « Cercle de 4,5 cm de hauteur » + commentaire « Diamètre 2 cm plus petit pour la cuisson du biscuit » | Zoom sur le champ commentaire |
| 8 | Vous pouvez aussi les saisir dans chaque étape. Ils rejoignent la liste globale. | Aperçu d'un ustensile ajouté dans une étape, puis la liste globale complétée | Reste très court : le tuto 03 le détaille |

### Conclusion (dernières 10 s)

| Voix off | À l'écran |
|---|---|
| Taille renseignée, ustensiles sans dimensions : vous changez de moule en deux clics. Prochaine vidéo : l'écriture d'une étape. | Section remplie, puis outro |

---

## Notes de montage

- Le plan 5 est le bénéfice du tuto : le montrer entier, sans coupe.
- **Zooms** : 0,3 s. **Coupes** : tout chargement de plus d'une seconde.
- Sous-titres relus (« Ø » se lit « diamètre »).

## Termes à prononcer correctement

| Mot | Écrire dans l'outil TTS |
|---|---|
| Ø 8 cm | « diamètre huit centimètres » |
| 26 × 6 cm | « vingt-six par six centimètres » |
| tartelettes | tartelettes |

## Points à vérifier avant tournage

- **Durée** : avec les deux ajouts (plans 4 et 5 bis, phrase 3 plus longue), le script dépasse probablement 90 s. Chronométrer à voix haute. Si besoin, couper le plan 8 ou passer la cible à 120 s.
- **Saisie directe du coefficient** : fonction récente. Confirmer à l'écran où se trouve le champ (panneau « Lancer une fournée ») et son libellé exact avant de tourner le plan 5 bis. Le bloc d'aide `creer.taille` ne la mentionne pas encore : à ajouter.
- Description libre : l'ajustement par l'IA coûte des crédits (formules Plus et Pro). Le dire dans le tuto 08, pas ici.
- Libellé réel du champ complément et de l'étape d'ajustement dans « Lancer une fournée » (le script suit le bloc d'aide).
- Le comportement exact du coefficient quand on passe de Ø 20 cm à 6 × Ø 8 cm (prendre une recette dont on connaît le résultat attendu).
- Le bloc `creer.taille` cite « Complément d'informations » : confirmer le titre exact du champ à l'écran.
