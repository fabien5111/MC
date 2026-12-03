#!/usr/bin/env python3
"""Retire l'attente de l'IA d'un plan : couper_attente.py <plan> (lit <plan>.cut.json {A,B}, garde clips/<plan>.brut.mp4)."""
import json, os, subprocess, sys
n = sys.argv[1]; c = json.load(open(f'{n}.cut.json')); src = f'clips/{n}.brut.mp4'; dst = f'clips/{n}.mp4'
if not os.path.exists(src): os.replace(dst, src)
fc = f"[0:v]trim=0:{c['A']:.3f},setpts=PTS-STARTPTS[a];[0:v]trim=start={c['B']:.3f},setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0[v]"
subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-filter_complex', fc, '-map', '[v]', '-r', '25', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', dst])
print(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst]).decode().strip(), 's')
