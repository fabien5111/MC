#!/usr/bin/env python3
"""Construit les plans faits d'écrans dessinés (maquettes/*.png) : téléphone centré sur fond crème, filet bordeaux,
comme les plans `mobile: true` de rec.js. Durées lues dans plan.json (monter.py --plan). Lancer depuis ce dossier."""
import json, subprocess
plan = json.load(open('plan.json')); M = 'maquettes/'
BORD, CREME = '0x3d0a14', '0xfff8f7'
def cadre(h, bordure=True): return f"scale=-2:{h}" + (f",drawbox=0:0:iw:ih:color={BORD}:t=6" if bordure else '')
def sequence(nom, items, sortie):
    """items = [(source, durée | None)] ; None = jusqu'à la fin du plan. source = .png ou (clip.mp4, début)."""
    L = plan[nom]['longueur'] + 0.4; ent = []; filt = []; tot = 0; n = len(items)
    for k, (src, d) in enumerate(items):
        d = (L - tot) if d is None else d; tot += d
        if isinstance(src, tuple):
            ent += ['-ss', str(src[1]), '-t', f'{d:.2f}', '-i', src[0]]
            filt.append(f"[{k}:v]fps=25,setsar=1[v{k}]")
        else:
            ent += ['-loop', '1', '-framerate', '25', '-t', f'{d:.2f}', '-i', src]
            filt.append(f"[{k}:v]fps=25,{cadre(1000)},pad=1920:1080:(ow-iw)/2:40:color={CREME},setsar=1[v{k}]")
    filt.append(''.join(f'[v{k}]' for k in range(n)) + f"concat=n={n}:v=1:a=0[out]")
    subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error'] + ent + ['-filter_complex', ';'.join(filt), '-map', '[out]', '-pix_fmt', 'yuv420p', '-r', '25', '-c:v', 'libx264', sortie])
    print(sortie, round(tot, 2), 's')
# Android : menu pendant « trois points… Installer l'application », boîte pendant « Confirmez », icône ensuite (+2 s de résultat).
sequence('sys_android', [(M+'a1.png', 4.3), (M+'a2.png', 2.4), (M+'a3.png', None)], 'clips/sys_android.mp4')
# Samsung : bannière filmée (début), menu à « choisissez Ajouter une page à », liste à « Dans la liste », icône à « l'icône apparaît ».
sequence('samsung', [(('clips/ban_samsung.mp4', 0), 3.4), (M+'s1.png', 2.3), (M+'s2.png', 2.2), (M+'s3.png', None)], 'clips/samsung.mp4')
# Saisie de l'adresse (phrase s01b, une fois l'audio reçu : morceau « adresse » du spec).
if 'adresse' in plan: sequence('adresse', [(M+'ad.png', None)], 'clips/adresse.mp4')
sequence('sys_iphone_1', [(M+'i1.png', None)], 'clips/sys_iphone_1.mp4')
sequence('sys_iphone_2', [(M+'i2.png', 2.3), (M+'i3.png', None)], 'clips/sys_iphone_2.mp4')
sequence('sys_iphone_3', [(M+'i4.png', None)], 'clips/sys_iphone_3.mp4')
# Final : les trois écrans d'accueil côte à côte.
L = plan['final']['longueur'] + 0.4
subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error'] + sum([['-loop', '1', '-framerate', '25', '-t', f'{L:.2f}', '-i', M+f+'.png'] for f in ('a3', 's3', 'i4')], []) +
  ['-filter_complex', f"[0:v]{cadre(900)}[a];[1:v]{cadre(900)}[b];[2:v]{cadre(900)}[c];[a][b][c]hstack=inputs=3,pad=1920:1080:(ow-iw)/2:90:color={CREME},setsar=1[out]",
   '-map', '[out]', '-pix_fmt', 'yuv420p', '-r', '25', '-c:v', 'libx264', 'clips/final.mp4']); print('clips/final.mp4')
