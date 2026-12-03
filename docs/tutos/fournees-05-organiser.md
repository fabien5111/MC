# Script — Les fournées, partie 5 sur 10 : Organiser sa fournée

> Série « Les fournées ». Fournée de tournage n° 234 (tarte au chocolat, dégustation le 06/12/2026 ; étapes
> « La Pâte Sucrée » et « La Ganache et Cuisson finale », toutes deux le 06/12). Libellés relevés sur dev le 02/12/2026.

## Page de garde

Partie 5 sur 10 · **Organiser sa fournée** · Dans cette partie : changer le jour d'une étape · une étape déjà réalisée · préparer ses courses.

## Texte de voix — 15 phrases

1. Dans cette partie, nous allons voir comment organiser une fournée dans le mode Préparer : changer le jour d'une étape, indiquer une étape déjà réalisée, et préparer vos courses.
2. Premier point : changer le jour d'une étape.
3. Chaque étape porte sa date. Nous préférons faire la pâte sucrée la veille : choisissez le samedi 5 décembre dans le calendrier de l'étape.
4. Le planning de préparation se met à jour aussitôt : la pâte sucrée passe la veille de la dégustation.
5. Le jour prévu par la recette reste rappelé à côté : la flèche de retour le rétablit.
6. Deuxième point : une étape déjà réalisée.
7. Notre pâte sucrée est déjà foncée, et attend au congélateur. Cochez « Déjà réalisée avant la fournée », à droite du titre de l'étape.
8. L'étape se replie. Ses ingrédients et ses sous-étapes sont barrés : ils sortent de la liste totale et de vos courses.
9. Il reste pourtant à la cuire. Dépliez l'étape, et décochez la case de la sous-étape de cuisson : elle reste dans votre déroulé.
10. Pour revenir en arrière, décochez simplement « Déjà réalisée avant la fournée ».
11. Troisième point : préparer vos courses.
12. Dépliez le bloc « Ajouter à une liste de courses » : tous les ingrédients encore nécessaires sont cochés.
13. Décochez ce que vous avez déjà, puis choisissez une liste existante, ou créez-en une nouvelle en lui donnant un nom.
14. Cliquez sur « Valider » : les ingrédients rejoignent votre liste. Un tutoriel dédié aux listes de courses vous montrera comment les gérer.
15. Voilà : votre fournée est organisée, du planning jusqu'aux courses.

## Plans (fournée n° 234, mode Préparer)

| Phrase | Écran | Gestes |
|---|---|---|
| 3 | Étape 1, champ date (« Déplacer cette étape à un autre jour ») | Choix du 05/12 |
| 4 | « Planning de préparation » | SAM. 5 DÉC. : La Pâte Sucrée ; DIM. 6 DÉC. : La Ganache |
| 5 | Étape 1 | « recette : DIM. 6 DÉC. », bouton « Rétablir le jour de la recette » |
| 7 | Étape 1, case « Déjà réalisée avant la fournée » | Clic : « PRÉPARATION DÉJÀ RÉALISÉE » |
| 8 | Étape 1 repliée, puis liste totale | Ingrédients de la pâte sucrée absents de la liste totale |
| 9 | Étape 1 dépliée | Phrase « Les ingrédients et sous-étapes déjà pris en compte sont grisés et barrés… » ; case de « Déposer le cercle sur un tapis cuisson et enfourner 25 minutes à 160°C » décochée |
| 10 | Case de l'étape | Décochée |
| 12 | Bloc « Ajouter à une liste de courses » | Dépliage : 14 ingrédients cochés |
| 13 | Même bloc | Décocher 1 ou 2 ingrédients (sel, vanille), liste « ➕ Nouvelle liste… », nom « Tarte au chocolat » |
| 14 | « Valider » | Liste créée (à supprimer en fin de série) |

## À vérifier avant tournage

- Jour, case « déjà réalisée » et cuisson conservée sont remis à l'état d'origine après chaque prise (fournée n° 234).
- La liste de courses créée à la phrase 14 servira peut-être au tuto « listes de courses » ; sinon, la supprimer en fin de série.

## Production (02/12/2026)

- Texte supposé inchangé (aucun texte final reçu). Voix en 2 fichiers : phrases 1 à 7, puis 8 à 15 ; correspondance par les durées (q02, q06, q11 = annonces de chapitre), aucun segment parasite.
- « Valider » des courses ouvre directement la liste créée (11 articles, sel et vanille décochés) : c'est le plan de la phrase 14.
- `./reset.sh` (REST, compte de Julie) remet la fournée n° 234 dans son état d'origine (jour, « déjà réalisée », cases des lignes) et supprime la liste « Tarte au chocolat ». Fait après tournage.
- Sources : `tutos-video/fournees-5/`, vidéo `tutos-video/videos/fournees-5-organiser.mp4` (1 min 45). Remontage : `tutos-video/produire.sh fournees-5`.

- 02/12/2026 : **dates refilmées au format JJ/MM/AAAA** (le navigateur de tournage affichait les champs de date en MM/JJ/AAAA). `rec.js` et `connexion.js` lancent désormais Chromium avec `--lang=fr-FR`, `locale: 'fr-FR'` et `timezoneId: 'Europe/Zurich'` ; tous les plans de la partie ont été refilmés et la vidéo remontée.
