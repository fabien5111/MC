#!/bin/bash
# Planche-contact pour vérifier le calage image/voix sans écouter : planche.sh <video.mp4> <t1> <t2> ... → planche.png
# Prendre les instants où la voix décrit un geste, et regarder que l'image montre ce geste.
set -e
V="$1"; shift; rm -f /tmp/pl_*.png; i=0
for s in "$@"; do
  ffmpeg -y -loglevel error -ss "$s" -i "$V" -frames:v 1 -vf "scale=640:-1,drawtext=text='${s} s':x=8:y=8:fontsize=28:fontcolor=red:box=1:boxcolor=white@0.85" "$(printf '/tmp/pl_%02d.png' $i)"
  i=$((i+1))
done
ffmpeg -y -loglevel error -pattern_type glob -i '/tmp/pl_*.png' -filter_complex "tile=4x$(( (i+3)/4 ))" planche.png && echo "planche.png ($i images)"
