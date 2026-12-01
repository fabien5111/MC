#!/usr/bin/env python3
"""Fabrique 2 pages de cahier de recettes manuscrit (HTML puis PNG) : écriture à la main (Caveat, licence OFL),
papier ligné, marge rouge, légères irrégularités. Usage : python3 manuscrit.py  → sources/manuscrit-{1,2}.png"""
import random, html
random.seed(7)
LH = 58  # interligne
P1 = [
 ('t', "Tarte au citron meringuée"), ('n', "pour 1 cercle de 22 cm"), ('n', "prép. 45 min  -  repos 1 h  -  cuisson 30 min"), ('b', ''),
 ('h', "Pâte sucrée"), ('n', "75 g de beurre pommade"), ('n', "50 g de sucre glace"), ('n', "15 g de poudre d'amande"), ('n', "1 pincée de sel"),
 ('n', "30 g d'œuf (½ œuf)"), ('n', "125 g de farine"), ('b', ''),
 ('n', "1. Crémer le beurre avec le sucre glace."), ('n', "2. Ajouter la poudre d'amande, le sel, puis l'œuf."),
 ('n', "3. Incorporer la farine sans trop travailler."), ('n', "4. Filmer et laisser reposer 1 h au frigo."),
 ('n', "5. Étaler sur 3 mm, foncer le cercle, piquer."), ('n', "6. Cuire à blanc 20 min à 170 °C."), ('b', ''),
 ('h', "Lemon curd"), ('n', "2 citrons jaunes (100 g de jus + les zestes)"), ('n', "3 œufs (150 g)"), ('n', "120 g de sucre en poudre"),
 ('n', "15 g de maïzena"), ('n', "90 g de beurre"),
]
P2 = [
 ('h', "Lemon curd (suite)"), ('n', "1. Zester et presser les citrons."), ('n', "2. Fouetter les œufs, le sucre et la maïzena."),
 ('n', "3. Ajouter le jus et les zestes, cuire environ 10 min"), ('n', "    en fouettant, jusqu'à épaississement."),
 ('n', "4. Hors du feu, ajouter le beurre en morceaux."), ('n', "5. Couler sur le fond de tarte refroidi et lisser."),
 ('a', "Astuce : passer la crème au chinois avant le beurre !"), ('b', ''),
 ('h', "Meringue"), ('n', "3 blancs d'œufs (90 g)"), ('n', "120 g de sucre en poudre"), ('n', "1 pincée de sel"), ('b', ''),
 ('n', "1. Monter les blancs en neige avec le sel."), ('n', "2. Ajouter le sucre en 3 fois, serrer (bec d'oiseau)."),
 ('n', "3. Pocher sur la tarte (douille cannelée)."), ('n', "4. Dorer au chalumeau juste avant de servir."), ('b', ''),
 ('n', "À servir bien frais, se garde 2 jours au frigo."), ('n', "(la meringue est meilleure le jour même)"),
]
def page(lignes, num):
    out = []
    for i, (k, txt) in enumerate(lignes):
        rot = random.uniform(-.55, .55); dy = random.uniform(-3, 3); dx = random.uniform(-4, 8) + (28 if txt.startswith('    ') else 0)
        sz = {'t': 66, 'h': 52, 'a': 42}.get(k, 44)
        deco = 'border-bottom:3px solid #1b2a5a;display:inline-block;padding-bottom:0;' if k in 't h' else ''
        col = random.choice(['#1b2a5a','#1f2f63','#18264f','#232f5c']) if k != 'a' else '#7a1f2b'
        w = 700 if k in 't h' else 500
        out.append(f'<div class="l" style="transform:translate({dx:.1f}px,{dy:.1f}px) rotate({rot:.2f}deg);font-size:{sz}px;font-weight:{w};color:{col};letter-spacing:{random.uniform(-.4,.9):.2f}px;word-spacing:{random.uniform(-2,5):.1f}px"><span style="{deco}">{html.escape(txt.strip()) if k!="n" or not txt.startswith("    ") else html.escape(txt.strip())}</span></div>')
    return f'''<!doctype html><html lang="fr"><meta charset="utf-8"><style>
@font-face{{font-family:Cav;font-weight:500;src:url('polices/caveat-500.woff2')}}
@font-face{{font-family:Cav;font-weight:700;src:url('polices/caveat-700.woff2')}}
html,body{{margin:0}}
.page{{width:1240px;height:1754px;box-sizing:border-box;padding:158px 70px 0 190px;position:relative;font-family:Cav,cursive;
 background:#fdfcf6 repeating-linear-gradient(to bottom,transparent 0,transparent {LH-2}px,#b9c9e2 {LH-2}px,#b9c9e2 {LH}px);background-position:0 {150-LH+10}px}}
.page:before{{content:"";position:absolute;left:150px;top:0;bottom:0;width:2px;background:#d9695f;opacity:.85}}
.page:after{{content:"";position:absolute;left:0;top:0;bottom:0;width:60px;background:radial-gradient(circle at 30px 60px,#ddd 0,#ddd 9px,transparent 10px) 0 0/60px 120px repeat-y;opacity:.0}}
.l{{height:{LH}px;line-height:{LH}px;white-space:pre;transform-origin:left center}}
.num{{position:absolute;bottom:45px;right:90px;font-size:34px;color:#556;opacity:.8}}
</style><body><div class="page">{''.join(out)}<div class="num">{num}</div></div></body></html>'''
open('sources/manuscrit-1.html', 'w').write(page(P1, 12)); open('sources/manuscrit-2.html', 'w').write(page(P2, 13))
