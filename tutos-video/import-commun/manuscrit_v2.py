#!/usr/bin/env python3
"""Cahier de recettes manuscrit, version « écriture irrégulière » : chaque lettre a sa hauteur, son angle et sa taille,
les lignes dérivent, avec ratures corrigées, note en marge, pli, bavure d'encre. → sources/manuscrit2-{1,2}.png"""
import random, re, html
random.seed(23)
LH = 60
P1 = [
 ('t', "Tarte au citron meringuée"), ('a', "d'après mamie Jeanne"), ('n', "pour 1 cercle de 22 cm"), ('n', "prép. 45 min - repos 1 h - cuisson 30 min"), ('b', ''),
 ('h', "Pâte sucrée"), ('n', "75 g de beurre pommade"), ('n', "50 g de sucre glace"), ('n', "15 g de poudre d'amande"), ('n', "1 pincée de sel"),
 ('n', "30 g d'œuf (½ œuf)"), ('n', "125 g de farine"), ('b', ''),
 ('n', "1. Crémer le beurre avec le sucre glace."), ('n', "2. Ajouter la poudre d'amande, le sel, puis l'œuf."),
 ('n', "3. Incorporer la farine sans trop travailler."), ('n', "4. Filmer et laisser reposer 1 h au frigo."),
 ('n', "5. Étaler sur 3 mm, foncer le cercle, piquer."), ('n', "6. Cuire à blanc 20 min à ~~180~~ 170 °C."), ('b', ''),
 ('h', "Lemon curd"), ('n', "2 citrons jaunes (100 g de jus + les zestes)"), ('n', "3 œufs (150 g)"), ('n', "120 g de ~~sucre glace~~ sucre en poudre"),
 ('n', "15 g de maïzena"), ('n', "90 g de beurre"),
]
P2 = [
 ('h', "Lemon curd (suite)"), ('n', "1. Zester et presser les citrons."), ('n', "2. Fouetter les œufs, le sucre et la maïzena."),
 ('n', "3. Ajouter le jus et les zestes, cuire environ 10 min"), ('n', "    en fouettant, jusqu'à épaississement."),
 ('n', "4. Hors du feu, ajouter le beurre en morceaux."), ('n', "5. Couler sur le fond de tarte refroidi et lisser."),
 ('r', "Astuce : passer la crème au chinois avant le beurre !"), ('b', ''),
 ('h', "Meringue"), ('n', "3 blancs d'œufs (90 g)"), ('n', "120 g de sucre en poudre"), ('n', "1 pincée de sel"), ('b', ''),
 ('n', "1. Monter les blancs en neige avec le sel."), ('n', "2. Ajouter le sucre en 3 fois, serrer (bec d'oiseau)."),
 ('n', "3. Pocher sur la tarte (douille cannelée)."), ('n', "4. Dorer au chalumeau juste avant de servir."), ('b', ''),
 ('n', "À servir bien frais, se garde 2 jours au frigo."), ('n', "(la meringue est meilleure le jour même)"),
]
def lettres(txt, base_sz, famille, col):
    out = []; derive = 0.0
    for ch in txt:
        derive = max(-9, min(9, derive + random.uniform(-.9, .9)))
        if ch == ' ':
            out.append(f'<span style="display:inline-block;width:{random.uniform(.18,.42):.2f}em"></span>'); continue
        dy = derive + random.uniform(-2.6, 2.6); rot = random.uniform(-4.5, 4.5) + derive * .25; sc = random.uniform(.9, 1.1)
        op = random.uniform(.78, 1.0); dx = random.uniform(-1.2, 1.5)
        out.append(f'<span style="display:inline-block;transform:translate({dx:.1f}px,{dy:.1f}px) rotate({rot:.1f}deg) scale({sc:.2f});opacity:{op:.2f}">{html.escape(ch)}</span>')
    return ''.join(out)
def ligne(k, txt):
    if k == 'b': return f'<div class="l"></div>'
    sz = {'t': 70, 'h': 54, 'a': 40}.get(k, 45) * random.uniform(.94, 1.07)
    col = {'r': '#8a1f2d', 'a': '#3a3a5e'}.get(k, random.choice(['#1a2552', '#222c5e', '#141c44', '#2a3566', '#1d2a58']))
    fam = "Belle,Cav,cursive" if k in 't a' else "Cav,cursive"; w = 700 if k in 't h' else 500
    rot = random.uniform(-1.3, 1.3); dx = random.uniform(-12, 24) + (38 if txt.startswith('    ') else 0); dy = random.uniform(-5, 5)
    morceaux = re.split(r'(~~.*?~~)', txt.strip()); html_l = ''
    for m in morceaux:
        if m.startswith('~~'):
            html_l += f'<span style="position:relative;display:inline-block">{lettres(m[2:-2], sz, fam, col)}<span style="position:absolute;left:-4px;right:-6px;top:52%;height:{random.choice([4,5])}px;background:{col};transform:rotate({random.uniform(-3,3):.1f}deg);border-radius:3px;opacity:.9"></span></span>'
        else: html_l += lettres(m, sz, fam, col)
    deco = f'<span style="position:absolute;left:0;bottom:2px;width:{random.randint(55,92)}%;border-bottom:{random.choice([3,4])}px solid {col};transform:rotate({random.uniform(-1.2,.6):.1f}deg);opacity:.85"></span>' if k in 't h' else ''
    return f'<div class="l" style="font-family:{fam};font-size:{sz:.0f}px;font-weight:{w};color:{col};transform:translate({dx:.1f}px,{dy:.1f}px) rotate({rot:.2f}deg);letter-spacing:{random.uniform(-.5,1.4):.2f}px"><span style="position:relative;display:inline-block">{html_l}{deco}</span></div>'
def page(lignes, num, marge=None):
    corps = ''.join(ligne(k, t) for k, t in lignes)
    bavure = '<div style="position:absolute;left:%dpx;top:%dpx;width:150px;height:44px;border-radius:50%%;background:radial-gradient(ellipse,rgba(25,35,90,.28),transparent 70%%);transform:rotate(-12deg);filter:blur(3px)"></div>' % (random.randint(520, 900), random.randint(500, 1300))
    note = f'<div style="position:absolute;left:{marge[0]}px;top:{marge[1]}px;font-family:Cav;font-size:36px;color:#8a1f2d;transform:rotate(-7deg);opacity:.9">{html.escape(marge[2])}</div>' if marge else ''
    return f'''<!doctype html><html lang="fr"><meta charset="utf-8"><style>
@font-face{{font-family:Cav;font-weight:500;src:url('polices/caveat-500.woff2')}}
@font-face{{font-family:Cav;font-weight:700;src:url('polices/caveat-700.woff2')}}
@font-face{{font-family:Belle;src:url('polices/belle-aurore.woff2')}}
html,body{{margin:0}}
.page{{width:1240px;height:1754px;box-sizing:border-box;padding:158px 70px 0 185px;position:relative;overflow:hidden;font-family:Cav,cursive;
 background:linear-gradient(90deg,rgba(0,0,0,0) 0,rgba(0,0,0,0) 48%,rgba(80,60,20,.10) 50%,rgba(255,255,255,.12) 51%,rgba(0,0,0,0) 54%),
 #f6f1de repeating-linear-gradient(to bottom,transparent 0,transparent {LH-2}px,#aab9d8 {LH-2}px,#aab9d8 {LH}px);background-position:0 {158-LH+8}px}}
.page:before{{content:"";position:absolute;left:148px;top:0;bottom:0;width:2px;background:#cf5b52;opacity:.8}}
.page:after{{content:"";position:absolute;left:0;right:0;top:880px;height:34px;background:linear-gradient(180deg,rgba(0,0,0,0),rgba(70,50,20,.16) 45%,rgba(255,255,255,.18) 55%,rgba(0,0,0,0))}}
.l{{height:{LH}px;line-height:{LH}px;white-space:pre;transform-origin:left center}}
.num{{position:absolute;bottom:45px;right:90px;font-size:34px;color:#556;opacity:.75;font-family:Cav}}
</style><body><div class="page">{corps}{bavure}{note}<div class="num">{num}</div></div></body></html>'''
open('sources/manuscrit2-1.html', 'w').write(page(P1, 12, (880, 590, "← pâte de mamie !")))
open('sources/manuscrit2-2.html', 'w').write(page(P2, 13))
