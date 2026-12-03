#!/usr/bin/env python3
"""Monte une vidéo de tutoriel : cartes + plans filmés + voix posée phrase par phrase + jingle.

Usage : monter.py <spec.json> --plan     # écrit plan.json (longueurs à filmer et décalages des phrases)
        monter.py <spec.json>            # monte la vidéo
Voir references/exemple-spec.json. Règle de temps (identique pour le plan et le montage) :
  décalage de la phrase k d'un morceau = lead + somme(durée + pause) des phrases précédentes du morceau
  longueur d'une carte / d'un plan à filmer = lead + somme(durées + pauses) - pause + queue
Les plans filmés doivent avoir AU MOINS la longueur planifiée (le montage place la voix sur le décalage).
"""
import json, os, subprocess, sys

def probe(f): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).decode())

def main():
    spec = json.load(open(sys.argv[1])); plan_seul = '--plan' in sys.argv
    lead, pause, queue_def = spec.get('lead', 0.3), spec.get('pause', 0.5), spec.get('queue', 0.9)
    dossiers = spec['audio']['dossiers']
    def wav(n):
        for d in dossiers:
            f = os.path.join(d, n + '.wav')
            if os.path.exists(f): return f
        sys.exit(f'phrase introuvable : {n}')
    plan = {}
    for m in spec['morceaux']:
        t = lead; dec = {}
        for n in m.get('sequence', []): dec[n] = round(t, 3); t += probe(wav(n)) + pause
        longueur = (t - pause if m.get('sequence') else lead) + m.get('queue', queue_def)
        plan[m['nom']] = {'longueur': round(longueur, 2), 'decalages': dec}
    json.dump(plan, open('plan.json', 'w'), indent=1)
    if plan_seul:
        for k, v in plan.items(): print(f"{k:10s} longueur {v['longueur']:6.2f} s  décalages {v['decalages']}")
        return
    W, H = (1080, 1920) if spec.get('format') == '9x16' else (1920, 1080)
    t = 0.0; fichiers = []; audio = []
    os.makedirs('pieces', exist_ok=True)
    for m in spec['morceaux']:
        out = f"pieces/{m['nom']}.mp4"
        if m['type'] == 'carte':
            n = plan[m['nom']]['longueur']
            vf = f'scale={W}:{H},format=yuv420p,fade=t=in:st=0:d=0.3:color=0xfff8f7,fade=t=out:st={n-0.3:.3f}:d=0.3:color=0xfff8f7'
            subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-framerate', '25', '-t', f'{n:.3f}', '-i', m['image'], '-vf', vf, '-r', '25', '-c:v', 'libx264', '-crf', '20', '-an', out])
        else:
            n = probe(m['fichier'])
            if n + 0.05 < plan[m['nom']]['longueur']: print(f"ATTENTION : {m['nom']} filmé {n:.2f} s < planifié {plan[m['nom']]['longueur']:.2f} s")
            vf = f'scale={W}:{H},setsar=1,format=yuv420p,fade=t=in:st=0:d=0.25:color=0xfff8f7,fade=t=out:st={n-0.25:.3f}:d=0.25:color=0xfff8f7'
            subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', m['fichier'], '-vf', vf, '-r', '25', '-c:v', 'libx264', '-crf', '20', '-an', out])
        n = probe(out)
        for nom, off in plan[m['nom']]['decalages'].items(): audio.append((nom, t + off))
        fichiers.append(out); print(f"{m['nom']:10s} début {t:6.2f} durée {n:5.2f}"); t += n
    fin = t; inp = []
    for f in fichiers: inp += ['-i', f]
    for nom, _ in audio: inp += ['-i', wav(nom)]
    n = len(fichiers)
    fc = ''.join(f'[{i}:v]' for i in range(n)) + f'concat=n={n}:v=1:a=0[v];'
    fc += ''.join(f'[{n+i}:a]adelay={int(p*1000)}|{int(p*1000)},apad[a{i}];' for i, (nom, p) in enumerate(audio))
    fc += ''.join(f'[a{i}]' for i in range(len(audio))) + f'amix=inputs={len(audio)}:normalize=0:duration=first,atrim=0:{fin:.2f},afade=t=out:st={fin-0.5:.2f}:d=0.5[a]'
    sortie = spec['sortie']; principal = 'principal_' + os.path.basename(sortie)
    subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error'] + inp + ['-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '23', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-t', f'{fin:.2f}', principal])
    if spec.get('jingle'):
        jv = f'scale={W}:-2,pad={W}:{H}:0:(oh-ih)/2:color=0xfff8f7' if W < H else f'scale={W}:{H}'   # jingle 16:9 posé au centre d'un fond crème en 9:16
        fj = (f'[0:v]fps=25,scale={W}:{H},format=yuv420p,setsar=1[v0];[1:v]fps=25,{jv},format=yuv420p,setsar=1[v1];'
              '[0:a]aformat=sample_rates=48000:channel_layouts=stereo[a0];[1:a]aformat=sample_rates=48000:channel_layouts=stereo[a1];[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]')
        subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-i', principal, '-i', spec['jingle'], '-filter_complex', fj, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '23', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', sortie])
    else:
        os.replace(principal, sortie)
    print('durée totale', round(probe(sortie), 2), 's ->', sortie)
    for nom, p in audio: print(f'   {nom:8s} {p:6.2f} -> {p+probe(wav(nom)):6.2f}')

main()
