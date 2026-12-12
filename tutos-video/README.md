# Tutoriels vidéo — « Création / modification d'une recette »

Série de 8 vidéos d'aide pour le site **Je pâtisse !**, produites en novembre 2026 : voix off ElevenLabs
(Victoria, vitesse 1,15) fournie par l'utilisateur, gestes filmés sur `dev.jepatisse.com` avec Playwright
(compte de démonstration « Julie pâtisse »), montage ffmpeg, jingle de fin.

- **Textes de voix et plans** : `docs/tutos/partie-0N-*.md` (parties 1 à 3, 6 à 8) et anciens scripts `docs/tutos/0N-*.md`.
- **Méthode, règles éditoriales et pièges** : compétence `.claude/skills/tuto-video/` (`SKILL.md`, `references/pieges.md`).
- **Ce dossier** : tout ce qui permet de remonter les vidéos, et les vidéos finales.

## Contenu

| Dossier | Rôle |
|---|---|
| `videos/` | Les 8 vidéos finales (jingle compris, ≈ 47 Mo) |
| `assets/` | Visuel de la page de garde (`fond-garde.webp`, fourni par l'utilisateur) et jingle (`jingle.mp4`) |
| `partie-N/` (N = 1, 2, 3, 6, 7, 8) | `chap.js` (tournage), `spec.json` (montage), `cartes.json` (garde et chapitres), `plan.json` (longueurs et décalages calculés), `seg/` (la voix, une phrase par fichier, en FLAC), `clips/` (plans filmés), photos de démonstration |
| `partie-4-et-5-heritage/` | Parties 4 et 5 : produites avec l'ancienne chaîne (avant la compétence), scripts tels quels |
| `produire.sh` | Remonte une partie à partir de ces sources |

## Remonter une vidéo (sans recompte de démonstration)

```bash
tutos-video/produire.sh 8      # écrit tutos-video/videos/partie8-ia.mp4
```

Il décode la voix (FLAC → WAV), régénère les cartes (`cartes.js`, polices du site dans `app/fonts`), puis
monte (`monter.py`). Les plans filmés (`clips/`) sont archivés : on peut changer la voix, un texte de carte ou le
jingle sans refilmer.

## Refilmer un plan

Il faut `DEMO_EMAIL` et `DEMO_PASSWORD` (compte de démonstration, jamais écrits dans le dépôt) :

```bash
cd tutos-video/partie-3
node ../../.claude/skills/tuto-video/scripts/connexion.js          # écrit state.json (ne pas versionner)
node chap.js CF                                                     # refile un seul plan, ex. « CF »
```

- Les durées de chaque plan viennent de `plan.json` (calculé par `monter.py spec.json --plan` à partir de la voix) :
  si la voix change, relancer `--plan`, puis refilmer les plans dont la longueur a changé (ou prolonger la dernière image avec `ffmpeg -vf tpad`).
- **Les données de démonstration ont été supprimées** (copie de la « Tarte au citron meringuée », fournées de test,
  brouillons). `chap.js` s'attend à `copie-id.txt` (identifiant d'une copie de la tarte de Julie, `8c2a2041…`, obtenue par
  « Dupliquer la recette ») : la recréer avant de refilmer. Les parties 1, 2 et 3 ne créent rien d'enregistré, sauf la
  partie 1 (brouillon « Le Saint-Honoré Traditionnel ») et la partie 3 (une fournée de test) — à supprimer ensuite.
- Avant tout nouveau tournage : **relire `references/pieges.md`** (attente de 12 s après un enregistrement, liste déroulante
  native non captée par la vidéo, boutons à icône, etc.).

## État des parties

| Partie | Vidéo | Durée | Remarques |
|---|---|---|---|
| 1 | `partie1-essentiel.mp4` | 2 min 17 | Phrase ajoutée par l'utilisateur (question « photo retravaillée avec l'IA ») : placement déduit de la durée, non transcrit |
| 2 | `partie2-taille.mp4` | 2 min 20 | Fin de l'audio remplacée (niveau sonore) ; dernière image du plan CH prolongée de 0,4 s |
| 3 | `partie3-etape.mp4` | 2 min 04 | Voix en 3 fichiers (phrases 1–11, 12–15 d'origine, 15–19 refaites) ; niveau des phrases 12+ baissé de 2 dB |
| 4 | `partie4-calendrier.mp4` | — | Ancienne chaîne (`partie-4-et-5-heritage/assemble4.py`) |
| 5 | `partie5-ajustement.mp4` | — | Idem ; voix patchée par `seg2/` |
| 6 | `partie6-verifier.mp4` | 1 min 49 | 2 phrases corrigées par DTW (`outil-recalage-phrases.py`) |
| 7 | `partie7-quantites.mp4` | 1 min 59 | Une phrase corrigée par DTW ; tournage sur l'étape « Pâte sucrée » |
| 8 | `partie8-ia.mp4` | 1 min 37 | Attente de l'IA coupée au montage (`P4.cut.json` régénéré à chaque tournage) |

## Décisions de l'utilisateur (1er décembre 2026)

- **Écrans de chapitre** : on garde ceux produits avec les vidéos (titre du chapitre sur le visuel de garde). L'utilisateur ne fournit pas de visuels dédiés ; s'il le fait plus tard, ils remplaceront `cards/chapN.png` (via `cartes.json`) puis on remonte avec `produire.sh`.
- **Pages de garde des parties 1 et 2** : on garde les 4 points ; le dernier frôle le logo, c'est accepté.
- **Validation** : les 8 parties sont validées ; le compte de démonstration a été nettoyé.

## Limites connues

- **Les sons n'ont pas été écoutés** par l'outil de production (aucun moyen de transcrire l'audio) : seuls les niveaux et le calage image/voix ont été contrôlés.
- Les fichiers mp3 bruts d'ElevenLabs ne sont pas archivés : `seg/` contient la voix finale, phrase par phrase.
- Parties 4 et 5 : la chaîne d'origine n'a pas été migrée vers la compétence ; `partie-4-et-5-heritage/` est un instantané de travail, non nettoyé.
