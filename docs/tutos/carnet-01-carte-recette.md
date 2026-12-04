# Script — Mon carnet de recettes, partie 1 sur 7 : Lire une carte recette

> Série « Mon carnet de recettes ». Voix : Victoria, vitesse 1,15. Règles : `.claude/skills/tuto-video/references/regles-voix-elevenlabs.md`.
> Écran relevé sur dev le 04/12/2026, vue de tournage 1280×720 (compte Julie, formule Pro).
> Carte publique (accueil, `RecipeCardLayout`) : photo ; en haut à droite « Lancer une fournée » (calendrier) et cœur ; maryses + libellé
> (« Avancé ») ; temps « 25 min (4h37) » (infobulle « Préparation 25 min · total 4h37 ») ; picto `event_upcoming` (infobulle « Certaines
> étapes peuvent être préparées à l'avance ») ; titre, description sur 2 lignes ; « ALLERGÈNES : » + pictos (infobulle = nom) ; pied
> « Fabien (5 ★) » (note moyenne de l'auteur, lien vers son profil) ; note de la recette à droite seulement si elle a des avis.
> Ma carte dans le carnet (`MineCard`) : étiquettes « Publiée / Brouillon / En attente / Refusée » et « Privée / Publique » ; boutons
> fournée, « Modifier », cœur, corbeille ; pied = date de création.
> Carte d'un autre dans le carnet (`OtherCard`) : cadre bordeaux ; « Retirer ce partage » (lien barré) si elle vous est partagée,
> « Ne plus suivre … » (silhouette) si elle vient d'un abonnement ; fournée, cœur ; pied = auteur.

## Page de garde

Mon carnet de recettes · Partie 1 sur 7 · **Lire une carte recette** · Dans cette partie : les informations de la carte · les boutons
de la photo · les cartes de votre carnet.

## Texte de voix (14 phrases, une par ligne, 2 s de silence entre elles)

```
Dans cette partie, nous allons lire une carte recette : ce qu'elle annonce d'un coup d'œil, avant même de l'ouvrir, et les gestes qu'elle permet.
<break time="2.0s" />
Premier point : les informations de la carte.
<break time="2.0s" />
Les maryses indiquent la difficulté, de 1 à 5, avec son libellé à côté : ici, « Avancé ».
<break time="2.0s" />
À droite, le temps de préparation, puis, entre parenthèses, le temps total, repos et cuisson compris. Survolez-le pour lire le détail.
<break time="2.0s" />
Le petit calendrier signale qu'au moins une étape peut être préparée à l'avance : pratique pour répartir le travail sur plusieurs jours.
<break time="2.0s" />
Sous le titre et la description, les pictos d'allergènes : survolez-en un pour lire son nom. Ils aident à trier, mais ne garantissent rien : vérifiez toujours la liste des ingrédients.
<break time="2.0s" />
En bas, le nom du pâtissier et la note moyenne de ses recettes ; un clic ouvre son profil. Quand la recette a reçu des avis, sa propre note s'affiche à droite.
<break time="2.0s" />
Deuxième point : les boutons de la photo.
<break time="2.0s" />
Le calendrier lance une fournée de cette recette. Le cœur la range dans vos favoris.
<break time="2.0s" />
Troisième point : les cartes de votre carnet.
<break time="2.0s" />
Sur vos propres recettes, deux étiquettes : le statut, <break time="0.3s" /> brouillon, en attente, publiée ou refusée, <break time="0.3s" /> et la visibilité, privée ou publique.
<break time="2.0s" />
Vous y trouvez aussi le bouton pour modifier la recette, et la corbeille pour la supprimer.
<break time="2.0s" />
Une recette d'un autre membre se reconnaît à son cadre bordeaux. Le lien barré retire une recette qu'on vous a partagée, et la silhouette arrête de suivre son auteur.
<break time="2.0s" />
Voilà : une carte vous dit l'essentiel d'une recette, et vous laisse agir sans l'ouvrir.
```

Estimation : environ 240 mots, soit 1 min 25 de voix ; avec la garde et les 3 écrans de chapitre, environ 1 min 45 (dérogation à 120 s).

## Plans (compte Julie)

| Phrase | Écran | Gestes |
|---|---|---|
| 1 | Page de garde | — |
| 2 | Écran « 1 — Les informations de la carte » | — |
| 3 | Accueil, carte « Caramel coulant fleur de sel » (Fabien) centrée | Curseur sur les maryses, puis sur « Avancé » |
| 4 | Idem | Curseur sur « 25 min (4h37) » : infobulle |
| 5 | Idem | Curseur sur le petit calendrier : infobulle |
| 6 | Idem | Curseur le long du titre et de la description, puis sur le picto du lait : infobulle |
| 7 | Idem | Curseur sur « Fabien (5 ★) » (sans cliquer) |
| 8 | Écran « 2 — Les boutons de la photo » | — |
| 9 | Même carte | Curseur sur le calendrier (infobulle « Lancer une fournée »), puis sur le cœur (sans cliquer) ; +2 s |
| 10 | Écran « 3 — Les cartes de votre carnet » | — |
| 11 | `/carnet`, carte « Macarons à la pistache » (Publiée, Privée) | Curseur sur « Publiée », puis sur « Privée » |
| 12 | Idem | Curseur sur « Modifier » (infobulle), puis sur la corbeille (sans cliquer) |
| 13 | `/carnet`, carte « Caramel coulant fleur de sel » (cadre bordeaux), puis carte d'un pâtissier suivi | Curseur le long du cadre, sur le lien barré (infobulle « Retirer ce partage »), puis sur la silhouette (infobulle « Ne plus suivre … ») |
| 14 | `/carnet`, rangée de cartes | Plan fixe |

## À vérifier avant tournage

- **Phrase 7, note de la recette** : aucune recette visible du compte n'a d'avis publié au 04/12/2026 (aucune note à droite du pied). Soit on
  dépose et valide un avis sur une recette de démo (compte tiers + modération), soit la phrase est dite sur un plan sans note — ce qui la rend
  invérifiable à l'image. **À trancher.**
- **Phrase 13, silhouette « Ne plus suivre »** : n'apparaît que sur une recette venue d'un abonnement **sans** partage. Toutes les recettes
  d'autres membres du carnet de Julie sont partagées (lien barré). Vérifier la portée « Abonnements » ; sinon, Julie doit suivre un pâtissier
  dont une recette publiée ne lui est pas partagée.
- **Phrase 11** : seules « Publiée », « Brouillon », « Privée » existent dans le carnet de Julie ; « En attente » et « Refusée » sont dites,
  pas montrées (acceptable).
- **Le carnet de Julie porte 3 copies « Tarte au citron meringuée - copie »** (tournages précédents) : à supprimer avant de filmer le carnet,
  avec l'accord de l'utilisateur.
- **Le cœur et la corbeille ne sont pas cliqués** : favoris et suppression ont leur propre partie (3) ; la partie ne modifie aucune donnée.
