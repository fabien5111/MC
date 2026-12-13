# Script — Installer l'application sur son téléphone

> Vidéo « Prise en main » (hors série « Création » et « Import »). Voix : Victoria, vitesse 1,15. Règles : `.claude/skills/tuto-video/references/regles-voix-elevenlabs.md`.
> Bannière relevée sur dev le 04/12/2026 et capture de l'utilisateur (Android sans invite native). Écrans du système **dessinés** (génériques,
> sans reproduire l'interface d'Apple, de Google ou de Samsung) : `tutos-video/install-pwa/maquettes/` (`ecrans.html` les régénère).

## Page de garde

Prise en main · **Installer l'application** · Sur l'écran d'accueil de votre téléphone · Dans cette partie : Android, avec Chrome · Samsung Internet · iPhone, avec Safari.
(`tutos-video/install-pwa/cartes.json` → `cards/`. Le kicker « Prise en main » est à changer si une série porte ce tuto.)

## Texte de voix (14 phrases, dont `s01b` ajoutée le 04/12/2026, une par ligne, 2 s de silence entre elles)

```
Dans cette partie, nous allons installer Je pâtisse sur l'écran d'accueil de votre téléphone : vous l'ouvrez ensuite en un geste, en plein écran, avec des notifications comme une application. La marche à suivre dépend de votre navigateur. Je pâtisse n'est pas encore disponible dans les stores
<break time="2.0s" />
Pour commencer, ouvrez votre navigateur et saisissez l'adresse : jepatisse point com.
<break time="2.0s" />
Premier point : Androïd, avec Chrome.
<break time="2.0s" />
Quand vous ouvrez le site, une bannière s'affiche en bas de l'écran et rappelle la marche à suivre. La croix la ferme : elle ne reviendra pas avant un mois.
<break time="2.0s" />
Appuyez sur les trois points, en haut à droite, puis sur Installer l'application. Confirmez avec Installer : l'icône arrive sur votre écran d'accueil.
<break time="2.0s" />
Deuxième point : Samsung Internet.
<break time="2.0s" />
Ici, la bannière vous guide : ouvrez le menu du navigateur, puis choisissez Ajouter une page à.
<break time="2.0s" />
Dans la liste, appuyez sur Écran d'accueil, puis confirmez : l'icône apparaît.
<break time="2.0s" />
Troisième point : iPhone, avec Safari.
<break time="2.0s" />
Safari n'a pas de bouton d'installation : tout passe par le menu de partage. Appuyez sur l'icône Partager, en bas de l'écran.
<break time="2.0s" />
Faites défiler la liste, choisissez Sur l'écran d'accueil, puis Ajouter.
<break time="2.0s" />
L'icône est maintenant sur votre écran d'accueil.
<break time="2.0s" />
Selon la version de votre téléphone, les libellés peuvent légèrement varier, mais le principe reste le même.
<break time="2.0s" />
Voilà : ouvrez Je pâtisse depuis son icône, et retrouvez votre carnet en un geste.
```

Estimation : environ 230 mots, soit 1 min 20 de voix ; avec les pauses et les écrans de chapitre, 1 min 50 à 2 min (dérogation de la skill, ≤ 120 s). Durée réelle connue après découpe de l'audio.

## Plans (vue téléphone `mobile: true` pour le vrai site ; écrans dessinés montés en plans fixes)

| Phrase | Écran | Gestes |
|---|---|---|
| 1 | Page de garde | — |
| 1 bis | Écran dessiné `ad` : barre d'adresse avec « jepatisse.com » saisi, cerclée  | — |
| 2 | Écran « 1 — Android, avec Chrome » | — |
| 3 | **Vrai plan** : dev, agent Android, **sans** `beforeinstallprompt`, bannière « Installer Je pâtisse ! » avec son texte d'instructions | Curseur sur le texte, puis sur la croix (sans cliquer) |
| 4 | `a1` (menu ⋮, « Installer l'application » cernée) → `a2` (boîte « Installer l'application ? ») → `a3` (icône sur l'accueil) | Curseur sur chaque cerclage ; +2 s sur `a3` |
| 5 | Écran « 2 — Samsung Internet » | — |
| 6 | **Vrai plan** : dev, agent Samsung Internet, bannière « Ouvrez le menu ⋮ de Samsung Internet, puis « Ajouter une page à » → « Écran d'accueil » » | Curseur sur le texte |
| 7 | `s1` (menu, « Ajouter une page à » cernée) → `s2` (liste, « Écran d'accueil » cernée) → `s3` (icône) | +2 s sur `s3` |
| 8 | Écran « 3 — iPhone, avec Safari » | — |
| 9 | `i1` (barre Safari, Partager cerné) | — |
| 10 | `i2` (« Sur l'écran d'accueil » cernée) → `i3` (« Ajouter » cerné) | — |
| 11 | `i4` (icône sur l'accueil) | +2 s |
| 12-13 | `a3` / `s3` / `i4` côte à côte, puis jingle | montage |

Les plans dessinés se montent comme des clips : image fixe (`ffmpeg -loop 1`) posée au centre du fond crème, cadre bordeaux, comme les plans `mobile: true`.

## À vérifier avant tournage

- **Bouton « Installer »** : il n'existe que si le navigateur émet `beforeinstallprompt` (Chrome/Edge). Non montré : la bannière filmée est celle des navigateurs sans invite native, comme sur la capture de l'utilisateur.
- **Phrase 3** : le texte de la bannière Android est « Ouvrez le menu de votre navigateur, puis « Installer l'application » ou « Ajouter à l'écran d'accueil » ». La voix le résume sans le lire mot à mot.
- **Samsung Internet** : le code et la bannière parlent du menu ⋮, ce que reprend `s1` (barre du bas). **À confirmer sur un vrai Samsung** : le menu réel peut se nommer autrement (≡) et « Ajouter une page à » / « Écran d'accueil » peut varier selon la version. Si c'est le cas, modifier le texte de `s1`/`s2` et la phrase 6.
- **Phrase 3 (« un mois »)** : fermeture mémorisée 30 jours (`maryse.pwa.install-dismissed-at`).
- **Phrase 9** : « Safari n'a pas de bouton d'installation » — exact (Safari iOS n'émet pas l'événement), mais c'est le site qui n'en propose pas ; à garder ou à retirer selon ta préférence.
- Contexte de tournage vierge : cookies refusés, `maryse.pwa.install-dismissed-at` absent, bannière visible seulement sous 1024 px et hors mode installé.
- Prononciation de « Je pâtisse » : à valider à l'oreille (phrases 1, 13).
- Rappel : Claude n'écoute pas le son.

## Production (04/12/2026)

- Audio : deux fichiers ElevenLabs (phrases 1 à 7, puis 8 à 13), `tutos-video/install-pwa/audio/`, découpés par `couper_audio.py` (voix : 66 s ; phrases 1 et 2 régénérées le 04/12/2026 à 14:09, « Androïd » écrit ainsi pour la prononciation).
- Les deux vraies bannières sont filmées par `tournage.js` (agents utilisateur Android et Samsung Internet, option `ua` ajoutée à `rec.js`) ; les écrans du système sont montés par `construire_clips.py`.
- Chapitre Samsung en **un seul plan** (`samsung`) : bannière, puis menu, liste et icône, pour que l'image suive la voix.
- Montage : `python3 ../../.claude/skills/tuto-video/scripts/monter.py spec.json` → `installer-application.mp4` (97 s, jingle compris).
- Titre en haut des cartes : « Prise en main » (garde et écrans de chapitre).
- Pas de version « zoom » : l'étape 6 bis ne s'applique pas (plans téléphone, `tout_ignorer`).
- `s01b` (4,2 s) : fichier ElevenLabs réglé `s50` (sans vitesse 1,15 dans le nom), à comparer à l'oreille avec le reste.
