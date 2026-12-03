#!/bin/bash
# Remonte la vidéo d'une partie à partir des sources du dépôt (voix, plans filmés, cartes) — sans compte de démonstration.
# Usage : tutos-video/produire.sh <N>          (N = 1, 2, 3, 6, 7 ou 8)
# Écrit la vidéo dans tutos-video/videos/. Prérequis : ffmpeg, node (+ playwright pour les cartes), python3.
set -e
N="$1"; [ -z "$N" ] && { sed -n 2,5p "$0"; exit 1; }
RACINE="$(cd "$(dirname "$0")/.." && pwd)"; P="$RACINE/tutos-video/partie-$N"; [ -d "$RACINE/tutos-video/$N" ] && P="$RACINE/tutos-video/$N"   # ou un dossier : fournees-1
[ -d "$P" ] || { echo "partie-$N introuvable (les parties 4 et 5 sont dans partie-4-et-5-heritage, voir README)"; exit 1; }
cd "$P"
for f in seg/*.flac; do [ -f "${f%.flac}.wav" ] || ffmpeg -v error -y -i "$f" "${f%.flac}.wav"; done   # la voix est archivée en FLAC
node "$RACINE/.claude/skills/tuto-video/scripts/cartes.js" cartes.json cards                           # pages de garde et chapitres
python3 "$RACINE/.claude/skills/tuto-video/scripts/monter.py" spec.json                                # montage + jingle
echo "→ $RACINE/tutos-video/videos/"
