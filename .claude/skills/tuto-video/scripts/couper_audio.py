#!/usr/bin/env python3
"""Coupe un fichier ElevenLabs unique en phrases, sur les silences longs (>= 1,5 s).

Usage : couper_audio.py <fichier.mp3> <dossier_sortie> nom1,nom2,...   [--min 1.5] [--bruit -35dB]
Écrit <dossier>/<nom>.wav (mono 44,1 kHz) et <dossier>/durations.json {nom: secondes}.
Échoue si le nombre de segments trouvés diffère du nombre de noms : le fichier est alors à regénérer
(une pause de 2 s doit séparer chaque phrase : <break time="2.0s" />).
"""
import json, os, re, subprocess, sys

def main():
    a = sys.argv[1:]
    if len(a) < 3: sys.exit(__doc__)
    fichier, sortie, noms = a[0], a[1], a[2].split(',')
    mini = float(a[a.index('--min') + 1]) if '--min' in a else 1.5
    bruit = a[a.index('--bruit') + 1] if '--bruit' in a else '-35dB'
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', fichier, '-af', f'silencedetect=noise={bruit}:d={mini}', '-f', 'null', '-'], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', out)]
    en = [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', out)]
    total = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', fichier]).decode())
    if len(en) < len(st): en.append(total)  # silence final éventuel
    bornes = [(0.0, st[0] if st else total)] + [(en[i], st[i + 1]) for i in range(len(st) - 1)] + ([(en[len(st) - 1], total)] if st else [])
    print(f'{len(bornes)} segments trouvés pour {len(noms)} noms ; silences :', [(round(x, 2), round(y - x, 2)) for x, y in zip(st, en)])
    if len(bornes) != len(noms): sys.exit('ERREUR : nombre de segments différent — régénérer avec des pauses de 2 s entre les phrases.')
    os.makedirs(sortie, exist_ok=True)
    dur = {}
    for nom, (d, f) in zip(noms, bornes):
        w = os.path.join(sortie, f'{nom}.wav')
        subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{max(0, d - 0.03):.3f}', '-to', f'{min(total, f + 0.05):.3f}', '-i', fichier, '-ar', '44100', '-ac', '1', w])
        dur[nom] = round(float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', w]).decode()), 3)
        print(f'  {nom:8s} {dur[nom]:6.2f} s')
    chemin = os.path.join(sortie, 'durations.json')
    ancien = json.load(open(chemin)) if os.path.exists(chemin) else {}
    ancien.update(dur); json.dump(ancien, open(chemin, 'w'), indent=1)

main()
