#!/usr/bin/env python3
"""Contrôle mécanique d'une fiche de composant (compétence fiche-composant).

Usage : python3 .claude/skills/fiche-composant/controle.py <fiche.json>
Affiche « OK » et sort en 0, ou la liste des erreurs et sort en 1. Les lignes
« À RELIRE » sont des avertissements : elles ne font pas échouer le contrôle.
"""
import json
import re
import sys

CLES = {'titre', 'auteur_origine', 'video_url', 'description', 'rendement', 'ustensiles',
        'etapes', 'astuces_recette', 'conseils_conservation'}
CLES_ETAPE = {'nom_etape', 'page', 'temps_preparation_minutes', 'temps_attente_minutes',
              'temps_cuisson_minutes', 'temperature_cuisson_celsius', 'anticipation_jours',
              'ingredients', 'instructions', 'conseils_etape'}
# Clés facultatives d'une étape (JEP-19) : omises quand l'étape n'est pas concernée.
CLES_ETAPE_FACULTATIVES = {'peut_preparer_avance', 'precisions_avance'}
NOMBRE = r'(\d+(?:[.,]\d+)?)'

# Chiffres qui dépendent de la quantité : l'application n'ajuste que la liste
# d'ingrédients, jamais les textes d'étape — ils deviendraient faux.
INTERDITS_TEXTE = [
    ('masse ou volume', re.compile(NOMBRE + r'\s*(?:g|kg|mg|ml|cl|dl|l|grammes?|kilos?|litres?)\b', re.I)),
    ('diamètre', re.compile(r'Ø|' + NOMBRE + r'\s*cm de diamètre', re.I)),
    ('format de moule', re.compile(NOMBRE + r'\s*(?:cm)?\s*[x×]\s*' + NOMBRE + r'\s*cm\b', re.I)),
    ('nombre de pièces', re.compile(r'\ben \d+ (?:pâtons?|boules?|pièces?|parts?|morceaux|disques?|portions?)\b', re.I)),
]
# Épaisseur ou espacement : permis. Dimension de moule : non. À relire à l'œil.
MESURE_CM = re.compile(NOMBRE + r'\s*cm\b', re.I)


def textes_etape(e):
    return [*e.get('instructions', []), e.get('conseils_etape') or '']


def avertissements(d):
    return [f'À RELIRE, étape {n} : « {m.group(0)} » (épaisseur ou espacement : permis ; dimension de moule ou de pièce : à retirer) — « {t[:70]}… »'
            for n, e in enumerate(d.get('etapes', []), 1) for t in textes_etape(e)
            for m in MESURE_CM.finditer(t)]


def nombre(s):
    return float(s.replace(',', '.'))


def controler(d):
    err = []
    if set(d) != CLES:
        err.append(f'Clés racine : en trop {set(d) - CLES}, manquantes {CLES - set(d)}')

    if re.search('feuilletine', json.dumps(d, ensure_ascii=False), re.I):
        err.append('« feuilletine » trouvé : écrire « feuillantine » partout')

    etapes = d.get('etapes', [])
    if not 1 <= len(etapes) <= 3:
        err.append(f'{len(etapes)} étapes (1 à 3 attendues)')
    # Une étape unique porte le nom de la recette.
    if len(etapes) == 1 and etapes[0].get('nom_etape') != d.get('titre'):
        err.append(f"Étape unique : nom_etape « {etapes[0].get('nom_etape')} » doit être égal au titre « {d.get('titre')} »")
    # Ustensiles : objets { nom, complement? }, sans dimension dans le nom.
    for u in d.get('ustensiles', []):
        if not isinstance(u, dict) or not u.get('nom') or set(u) - {'nom', 'complement'}:
            err.append(f'Ustensile mal formé (objet {{"nom", "complement"}} attendu) : {u}')
        elif re.search(r'\d', u['nom']):
            err.append(f"Ustensile « {u['nom']} » : les dimensions vont dans \"complement\", pas dans \"nom\"")

    total = 0.0
    for n, e in enumerate(etapes, 1):
        if not CLES_ETAPE <= set(e) or set(e) - CLES_ETAPE - CLES_ETAPE_FACULTATIVES:
            err.append(f'Étape {n} clés : en trop {set(e) - CLES_ETAPE - CLES_ETAPE_FACULTATIVES}, manquantes {CLES_ETAPE - set(e)}')
        if e.get('peut_preparer_avance') not in (None, True):
            err.append(f'Étape {n} : peut_preparer_avance vaut true ou est omis')
        if e.get('precisions_avance') and not e.get('peut_preparer_avance'):
            err.append(f'Étape {n} : precisions_avance sans peut_preparer_avance')
        if len(e.get('precisions_avance') or '') > 200:
            err.append(f'Étape {n} : precisions_avance dépasse 200 caractères')
        ni = len(e.get('instructions', []))
        if not 3 <= ni <= 8:
            err.append(f'Étape {n} : {ni} instructions (3 à 8)')
        # Les conseils de réussite vivent dans l'étape : jamais vide.
        if not (isinstance(e.get('conseils_etape'), str) and e['conseils_etape'].strip()):
            err.append(f'Étape {n} : conseils_etape vide (points critiques de réussite attendus)')
        for t in textes_etape(e):
            for quoi, motif in INTERDITS_TEXTE:
                m = motif.search(t)
                if m:
                    err.append(f'Étape {n} : {quoi} dans un texte (« {m.group(0)} »), faux après ajustement — « {t[:70]}… »')
        for i in e.get('ingredients', []):
            if not {'nom', 'quantite', 'unite'} <= set(i) or set(i) - {'nom', 'quantite', 'unite', 'commentaire'}:
                err.append(f'Ingrédient mal formé : {i}')
            nom_ing = str(i.get('nom') or '')
            if re.search(r'cr[èe]me liquide', nom_ing, re.I) and nom_ing != 'Crème liquide 30%':
                err.append(f"« {nom_ing} » : la crème liquide s'écrit « Crème liquide 30% » (jamais 35 %)")
            if re.search(r'\bà (chauffer|refroidir|fondre)\b|\bfroide?\b|\bfondu', nom_ing, re.I):
                err.append(f"« {nom_ing} » : l'état ou le geste va dans \"commentaire\", pas dans le nom")
            q = i.get('quantite')
            if q is None and i.get('unite') is not None:
                err.append(f"Sans quantité, \"unite\" vaut null : {i.get('nom')}")
            if q is not None and i.get('unite') != 'g':
                err.append(f"Unité non g : {i.get('nom')}")
            if q is not None and not isinstance(q, (int, float)):
                err.append(f"Quantité non numérique : {i.get('nom')}")
            total += q or 0

    # Rendement : « … — environ N g de <préparation> utilisable (S g d'ingrédients, perte ≈ P %) ».
    r = d.get('rendement') or ''
    m_util = re.search(NOMBRE + r'\s*g\b[^()—]*?utilisable', r, re.I)
    m_somme = re.search(NOMBRE + r"\s*g\s+d['’]ingrédients", r, re.I)
    m_perte = re.search(r'perte\s*≈?\s*' + NOMBRE + r'\s*%', r, re.I)
    if not (m_util and m_somme and m_perte):
        err.append("Rendement : attendu « … — environ N g de … utilisable (S g d'ingrédients, perte ≈ P %) »")
    else:
        util, somme, perte = nombre(m_util.group(1)), nombre(m_somme.group(1)), nombre(m_perte.group(1))
        if abs(somme - total) > max(0.01 * total, 5):
            err.append(f"Somme des ingrédients {total:g} g ≠ {somme:g} g d'ingrédients annoncés")
        if not 2 <= perte <= 40:
            err.append(f'Perte {perte:g} % hors de la plage plausible (2 à 40 %)')
        attendu = somme * (1 - perte / 100)
        if abs(util - attendu) > 0.02 * attendu:
            err.append(f'Masse utilisable {util:g} g ≠ {somme:g} g × (1 − {perte:g} %) = {attendu:.0f} g')

    # Astuces de la recette : utilisations et variantes seulement.
    astuces = d.get('astuces_recette', [])
    utilisations = [a for a in astuces if a.startswith('Utilisation — ')]
    variantes = [a for a in astuces if a.startswith('Variante — ')]
    if not 5 <= len(utilisations) <= 8:
        err.append(f'{len(utilisations)} entrées Utilisation (5 à 8)')
    if len(variantes) > 3:
        err.append(f'{len(variantes)} entrées Variante (3 au plus)')
    for a in astuces:
        if not (a.startswith('Utilisation — ') or a.startswith('Variante — ')):
            err.append(f'Astuce hors format (conseil de réussite → conseils_etape de l\'étape) : « {a[:60]}… »')

    return total, err


def main():
    try:
        d = json.load(open(sys.argv[1], encoding='utf-8'))
    except Exception as e:  # noqa: BLE001 — tout échec de lecture est une erreur de fiche
        print('JSON INVALIDE :', e)
        sys.exit(1)
    total, err = controler(d)
    print(f'Somme des ingrédients : {total:g} g')
    for a in avertissements(d):
        print(a)
    print('\n'.join(err) if err else 'OK')
    sys.exit(1 if err else 0)


if __name__ == '__main__':
    main()
