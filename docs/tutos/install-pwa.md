# Tuto — Installer Je pâtisse ! sur son téléphone

Vidéo autonome (hors série « Création / modification d'une recette »). Cible : 80 à 90 s.
Écrans du système **dessinés** (génériques, sans reproduire l'interface d'Apple ou de Google) : `tutos-video/install-pwa/maquettes/`.

## Texte de voix (une phrase par ligne, `<break 2.0s>` entre phrases)

s01 Installer Je pâtisse sur votre téléphone prend moins d'une minute. <break time="2.0s" />
s02 Vous retrouvez ensuite le site en un geste, plein écran, comme une application. <break time="2.0s" />
s03 Premier point : sur Android. <break time="2.0s" />
s04 Ouvrez le site dans votre navigateur. Une bannière vous rappelle la marche à suivre : ouvrir le menu du navigateur, puis choisir Installer l'application, ou Ajouter à l'écran d'accueil. <break time="2.0s" />
s05 Appuyez donc sur les trois points, en haut à droite, puis sur Installer l'application. <break time="2.0s" />
s06 Confirmez, et l'icône arrive sur votre écran d'accueil. <break time="2.0s" />
s07 Deuxième point : sur iPhone. <break time="2.0s" />
s08 Ouvrez le site dans Safari, puis appuyez sur l'icône Partager, en bas de l'écran. <break time="2.0s" />
s09 Faites défiler la liste et choisissez Sur l'écran d'accueil, puis Ajouter. <break time="2.0s" />
s10 L'icône apparaît sur votre écran d'accueil. <break time="2.0s" />
s11 Selon votre téléphone et la version de votre navigateur, les libellés peuvent légèrement varier. <break time="2.0s" />
s12 Dans tous les cas, ouvrez ensuite Je pâtisse depuis son icône : vous êtes prêt.

(≈ 190 mots ≈ 67 s de voix + pauses ≈ 90 s. À mesurer sur l'audio réel.)

## Plans

| Segment | Plan | Source |
|---|---|---|
| s01-s02 | Page de garde (titre « Installer Je pâtisse ! sur son téléphone ») | `cartes.js` |
| s03 | Écran de chapitre 1 « Sur Android » | `cartes.js` |
| s04 | **Vrai plan** : site sur dev en vue téléphone Android (agent utilisateur Android, **sans** simuler `beforeinstallprompt`), bannière « Installer Je pâtisse ! » avec son texte « Ouvrez le menu de votre navigateur, puis « Installer l'application » ou « Ajouter à l'écran d'accueil » », sans bouton ; curseur sur le texte | `rec.js` `mobile: true` |
| s05 | Écran dessiné `a1` : menu ⋮, entrée « Installer l'application » cernée | `maquettes/a1.png` |
| s06 | `a2` (boîte « Installer l'application ? ») puis `a3` (icône sur l'accueil) | `maquettes/a2.png`, `a3.png` |
| s07 | Écran de chapitre 2 « Sur iPhone » | `cartes.js` |
| s08 | `i1` : barre Safari, icône Partager cernée | `maquettes/i1.png` |
| s09 | `i2` (« Sur l'écran d'accueil » cerné) puis `i3` (bouton Ajouter) | `maquettes/i2.png`, `i3.png` |
| s10 | `i4` : icône sur l'accueil | `maquettes/i4.png` |
| s11-s12 | Plan fixe `a3` puis `i4` côte à côte, jingle | montage |

## Points à vérifier

- **Bannière Android réelle** (capture de l'utilisateur) : titre « Installer Je pâtisse ! », texte d'instructions, lien « Vous ne trouvez pas l'option ? », pas de bouton (navigateur sans invite native). Le bouton « Installer » n'existe que si le navigateur émet `beforeinstallprompt` : il n'est pas montré. Sur iPhone « Appuyez sur l'icône Partager, puis « Sur l'écran d'accueil » ».
- La bannière n'apparaît que sous 1024 px, hors mode installé, et se masque 30 jours si on la ferme : contexte de tournage vierge (`maryse.pwa.install-dismissed-at` absent, cookies refusés).
- **Samsung Internet** (menu ⋮ → « Ajouter une page à » → « Écran d'accueil ») n'est pas couvert : à ajouter ou à laisser de côté ?
- Écrans dessinés : à dire à l'écoute / à l'image, la phrase s11 prévient que les libellés varient.
- Prononciation de « Je pâtisse » dans la phrase s01/s12 : à valider à l'oreille.
