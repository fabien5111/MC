#!/usr/bin/env python3
"""Version « avec zooms » d'un tutoriel déjà monté.

Usage : python3 zoom.py <dossier_partie> [--analyse]
  - lit  <dossier>/spec.json  et  <dossier>/clips/*.mp4  (plans 1920×1080 filmés sur ordinateur) ;
  - détecte pour chaque plan la zone où l'écran bouge (hors bandeau du site et curseur) ;
  - écrit <dossier>/clips_zoom/*.mp4 (MÊME durée, image seule) et <dossier>/spec_zoom.json
    (sortie « <nom>-zoom.mp4 » à côté de la vidéo d'origine, qui n'est jamais modifiée).
  - `--analyse` : affiche seulement le cadrage retenu par plan, sans rien écrire.
  - <dossier>/zoom.json (facultatif) : { "ignorer": ["PA"], "zone": { "PB": [largeur, x, y] }, "tout_ignorer": false }
    « zone » force un cadrage (largeur de la zone visible en pixels, coin haut-gauche x, y, sur 1920×1080).
    « echelle » (défaut 1) : 1,5 pour un tutoriel filmé en vue 1280×720 (bandeau et rail 1,5 fois plus grands dans l'image).

Règles de goût (demande de l'utilisateur, 03/12/2026) : zoom UNIQUEMENT quand l'action se concentre sur une partie
de l'écran, jamais de changements fréquents :
  - un seul niveau de cadrage par plan, fixe pendant tout le plan ;
  - un plan dont l'action occupe plus de 66 % de la largeur n'est pas zoomé ;
  - un cadrage qui contient déjà la zone du plan suivant est GARDÉ (même scène = même zoom) ;
  - entre deux plans de cadrage différent qui se suivent, glissement doux de 1,2 s (jamais de saut) ;
  - jamais de zoom au-delà de ×1,6 (au-delà, le texte devient flou) ;
  - les plans téléphone (cadre 430 px centré) ne sont pas zoomés : passer `tout_ignorer` ou lister les plans.
La durée de chaque plan est inchangée, donc la voix reste calée.
"""
import json, os, shutil, subprocess, sys
import numpy as np

W0, H0 = 1920, 1080
GW, GH = 480, 270            # grille d'analyse (÷4)
CELL = 6
PARTIE_MAX = 0.66            # au-delà : pas de zoom
ZOOM_MAX = 1.6
PETITE_ZONE = 12000          # px² : en dessous, l'écran est considéré immobile
ECHELLE = 1.0                # rapport vidéo / fenêtre filmée (1,5 en vue 1280 × 720, voir zoom.json « echelle »)
GROUPE_MAX = 1344            # largeur max d'un cadrage partagé par plusieurs plans (≈ ×1,43)
MARGE = 60                   # px autour de la zone active (pleine définition)
GLISSE = 1.2


def lire(clip, fps=4):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', clip, '-vf', f'fps={fps},scale={GW}:{GH},format=gray',
                        '-f', 'rawvideo', '-'], capture_output=True, check=True)
    a = np.frombuffer(r.stdout, np.uint8)
    n = len(a) // (GW * GH)
    return a[:n * GW * GH].reshape(n, GH, GW).astype(np.int16)


def zone_active(clip):
    """Rectangle (x0,y0,x1,y1) en pleine définition où l'écran bouge, ou None."""
    f = lire(clip)
    if len(f) < 3:
        return None
    gy, gx = GH // CELL, GW // CELL
    cnt = np.zeros((gy, gx), int)
    for i in range(1, len(f)):
        d = np.abs(f[i] - f[i - 1]) > 24
        d[:round(22 * ECHELLE), :] = False      # bandeau du site (≈ 90 px, × échelle)
        cells = d[:gy * CELL, :gx * CELL].reshape(gy, CELL, gx, CELL).mean(axis=(1, 3))
        act = cells > 0.35                      # le curseur (≈ 8 px) ne remplit pas une cellule
        if act.mean() > 0.35:                   # changement de page / défilement : ignoré
            continue
        cnt += act
    cnt[:, :round(200 * ECHELLE) // (CELL * 4)] = 0   # rail et sommaire de gauche (icônes, feuille qui s'ouvre, × échelle)
    m = cnt >= 1
    p = np.pad(m, 1)
    voisins = sum(p[1 + dy:1 + dy + m.shape[0], 1 + dx:1 + dx + m.shape[1]].astype(int)
                  for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy, dx) != (0, 0))
    ys, xs = np.where(m & (voisins >= 2))       # cellules isolées (curseur, parasites) écartées
    if len(xs) < 6:
        return None
    k = CELL * 4
    return (int(np.percentile(xs, 3)) * k, int(np.percentile(ys, 3)) * k,
            (int(np.percentile(xs, 97)) + 1) * k, (int(np.percentile(ys, 97)) + 1) * k)


def cadre(z):
    """(largeur, x, y) du cadrage 16:9 qui contient la zone, ou None (pas de zoom)."""
    if z is None:
        return None
    x0, y0, x1, y1 = z
    x0, y0, x1, y1 = x0 - MARGE, y0 - MARGE, x1 + MARGE, y1 + MARGE
    w = max(x1 - x0, (y1 - y0) * 16 / 9)
    if w > PARTIE_MAX * W0:
        return None
    w = max(w, W0 / ZOOM_MAX)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    x = min(max(cx - w / 2, 0), W0 - w)
    y = min(max(cy - w * 9 / 32, 0), H0 - w * 9 / 16)
    return (round(w), round(x), round(y))


def contient(c, z):
    if c is None or z is None:
        return False
    w, x, y = c
    h = w * 9 / 16
    return x <= z[0] - 20 and y <= z[1] - 20 and x + w >= z[2] + 20 and y + h >= z[3] + 20


def encoder(src, dst, a, b, d_glisse):
    """a = cadrage de départ, b = cadrage final (tuples (w,x,y), None = plein écran)."""
    pl = (W0, 0, 0)
    a, b = a or pl, b or pl
    if a == b == pl:
        shutil.copyfile(src, dst)               # plan non zoomé : copie telle quelle
        return
    s = f"clip(t/{d_glisse},0,1)"
    sm = f"(({s})*({s})*(3-2*({s})))"
    # largeur visible, coin (x, y) interpolés ; facteur z = 1920 / largeur
    w = f"({a[0]}+({b[0]}-{a[0]})*{sm})"
    x = f"({a[1]}+({b[1]}-{a[1]})*{sm})"
    y = f"({a[2]}+({b[2]}-{a[2]})*{sm})"
    z = f"({W0}/{w})"
    vf = (f"scale=w='{W0}*{z}':h='{H0}*{z}':eval=frame:flags=bicubic,"
          f"crop={W0}:{H0}:x='{x}*{z}':y='{y}*{z}',setsar=1")
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-vf', vf, '-an', '-c:v', 'libx264', '-crf', '18',
                    '-pix_fmt', 'yuv420p', dst], check=True)


def main():
    dossier = sys.argv[1]
    seul = '--analyse' in sys.argv
    spec = json.load(open(f'{dossier}/spec.json'))
    cfg = json.load(open(f'{dossier}/zoom.json')) if os.path.exists(f'{dossier}/zoom.json') else {}
    global ECHELLE
    ECHELLE = float(cfg.get('echelle', 1))      # 1,5 pour un tutoriel filmé en vue 1280 × 720 (TUTO_VUE par défaut)
    ignorer = set(cfg.get('ignorer', []))
    zones, cadres, neutres = {}, {}, set()
    tous = [m for m in spec['morceaux'] if m['type'] == 'clip']
    clips = tous
    for m in clips:
        n = m['nom']
        zones[n] = None if (cfg.get('tout_ignorer') or n in ignorer) else zone_active(f"{dossier}/{m['fichier']}")
        z = zones[n]
        if z is not None and (z[2] - z[0]) * (z[3] - z[1]) < PETITE_ZONE * ECHELLE ** 2:
            zones[n] = None
            neutres.add(n)                  # écran quasi immobile (résultat qui reste à l'écran) : garde le cadrage d'avant
        elif z is None and not (cfg.get('tout_ignorer') or n in ignorer):
            neutres.add(n)
    clips = [m for m in tous if m['nom'] not in neutres]
    # plans consécutifs dont les zones tiennent dans un même cadrage : un seul cadrage pour tout le groupe
    i = 0
    while i < len(clips):
        n = clips[i]['nom']
        if zones[n] is None or cadre(zones[n]) is None:
            cadres[n] = None
            i += 1
            continue
        groupe, union = [n], zones[n]
        j = i + 1
        while j < len(clips) and zones[clips[j]['nom']] is not None:
            z = zones[clips[j]['nom']]
            u = (min(union[0], z[0]), min(union[1], z[1]), max(union[2], z[2]), max(union[3], z[3]))
            c = cadre(u)
            if c is None or c[0] > GROUPE_MAX:
                break
            groupe.append(clips[j]['nom']); union = u
            j += 1
        c = cadre(union)
        for g in groupe:
            cadres[g] = c
        i = j
    prec = None
    for m in tous:                          # plans quasi immobiles : cadrage du plan précédent
        if m['nom'] in neutres:
            cadres[m['nom']] = prec
        prec = cadres.get(m['nom'])
    for n, c in cfg.get('zone', {}).items():
        cadres[n] = tuple(c)
    for m in tous:
        n = m['nom']
        print(f"{n:5s} zone={zones[n]} cadrage={cadres[n]}")
    if seul:
        return
    os.makedirs(f'{dossier}/clips_zoom', exist_ok=True)
    morceaux = spec['morceaux']
    ABSENT = 'absent'          # pas de plan juste avant (carte, début) : pas de glissement
    avant = ABSENT
    for m in morceaux:
        if m['type'] != 'clip':
            avant = ABSENT
            continue
        n = m['nom']
        c = cadres[n]
        src, dst = f"{dossier}/{m['fichier']}", f"{dossier}/clips_zoom/{n}.mp4"
        encoder(src, dst, c if avant == ABSENT else avant, c, GLISSE)
        m['fichier'] = f"clips_zoom/{n}.mp4"
        avant = c
    base, ext = os.path.splitext(spec['sortie'])
    spec['sortie'] = f'{base}-zoom{ext}'
    json.dump(spec, open(f'{dossier}/spec_zoom.json', 'w'), indent=1, ensure_ascii=False)
    print('→', f'{dossier}/spec_zoom.json')


if __name__ == '__main__':
    main()
