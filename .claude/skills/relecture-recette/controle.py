#!/usr/bin/env python3
"""Contrôle mécanique d'une recette complète (compétence relecture-recette).

Usage : python3 .claude/skills/relecture-recette/controle.py <recette.json>
Affiche « OK » et sort en 0, ou la liste des erreurs et sort en 1.

Pendant de fiche-composant/controle.py, pour une RECETTE (dessert complet)
et non un composant : pas de limite à 3 étapes, pas d'entrées « Utilisation — »
(elles feraient traiter la recette comme une fiche de composant à l'import,
cf. `rendementComposant`, lib/import-jira.ts), pas de rendement « utilisable ».
"""
import json
import re
import sys

CLES = {'titre', 'auteur_origine', 'video_url', 'description', 'rendement', 'ustensiles',
        'etapes', 'astuces_recette', 'conseils_conservation'}
CLES_ETAPE = {'nom_etape', 'page', 'temps_preparation_minutes', 'temps_attente_minutes',
              'temps_cuisson_minutes', 'temperature_cuisson_celsius', 'anticipation_jours',
              'ingredients', 'instructions', 'conseils_etape'}
CLES_ETAPE_FACULTATIVES = {'peut_preparer_avance', 'precisions_avance'}
TEMPS = ('temps_preparation_minutes', 'temps_attente_minutes', 'temps_cuisson_minutes',
         'temperature_cuisson_celsius')
# Unités admises : le gramme d'abord ; le reste seulement quand peser n'a pas de sens.
UNITES = {'g', 'kg', 'ml', 'cl', 'l', 'unité(s)', 'pièce'}


def controler(d):
    err, avert = [], []
    if set(d) != CLES:
        err.append(f'Clés racine : en trop {set(d) - CLES}, manquantes {CLES - set(d)}')
    for cle in ('titre', 'description', 'rendement', 'conseils_conservation'):
        if not (isinstance(d.get(cle), str) and d[cle].strip()):
            err.append(f'« {cle} » vide')

    for u in d.get('ustensiles', []):
        if not isinstance(u, dict) or not u.get('nom') or set(u) - {'nom', 'complement'}:
            err.append(f'Ustensile mal formé (objet {{"nom", "complement"}} attendu) : {u}')
        elif re.search(r'\d', u['nom']):
            err.append(f"Ustensile « {u['nom']} » : les dimensions vont dans \"complement\"")

    etapes = d.get('etapes', [])
    if not etapes:
        err.append('Aucune étape')
    noms = [e.get('nom_etape') for e in etapes]
    if len(set(noms)) != len(noms):
        err.append(f'Deux étapes portent le même nom : {noms}')

    for n, e in enumerate(etapes, 1):
        if not CLES_ETAPE <= set(e) or set(e) - CLES_ETAPE - CLES_ETAPE_FACULTATIVES:
            err.append(f'Étape {n} clés : en trop {set(e) - CLES_ETAPE - CLES_ETAPE_FACULTATIVES}, '
                       f'manquantes {CLES_ETAPE - set(e)}')
        for t in TEMPS:
            v = e.get(t)
            if v is not None and (not isinstance(v, (int, float)) or v <= 0):
                err.append(f'Étape {n} : {t} = {v!r} (nombre > 0, ou null si sans objet)')
        if not isinstance(e.get('anticipation_jours'), int) or e['anticipation_jours'] < 0:
            err.append(f'Étape {n} : anticipation_jours entier ≥ 0 attendu')
        if e.get('peut_preparer_avance') not in (None, True):
            err.append(f'Étape {n} : peut_preparer_avance vaut true ou est omis')
        if e.get('precisions_avance') and not e.get('peut_preparer_avance'):
            err.append(f'Étape {n} : precisions_avance sans peut_preparer_avance')
        if e.get('peut_preparer_avance') and not (e.get('precisions_avance') or '').strip():
            err.append(f'Étape {n} : peut_preparer_avance sans precisions_avance')
        if len(e.get('precisions_avance') or '') > 200:
            err.append(f'Étape {n} : precisions_avance dépasse 200 caractères')
        ni = len(e.get('instructions', []))
        if not 1 <= ni <= 15:
            err.append(f'Étape {n} : {ni} instructions (1 à 15)')
        elif ni > 10:
            avert.append(f'Étape {n} : {ni} instructions — envisager de scinder l\'étape')
        if not (isinstance(e.get('conseils_etape'), str) and e['conseils_etape'].strip()):
            err.append(f'Étape {n} : conseils_etape vide')
        for i in e.get('ingredients', []):
            if not {'nom', 'quantite', 'unite'} <= set(i) or set(i) - {'nom', 'quantite', 'unite', 'commentaire'}:
                err.append(f'Ingrédient mal formé : {i}')
                continue
            nom = str(i.get('nom') or '')
            if re.search(r'cr[èe]me liquide', nom, re.I) and nom != 'Crème liquide 30%':
                err.append(f"« {nom} » : la crème liquide s'écrit « Crème liquide 30% »")
            if re.search(r'\bà (chauffer|refroidir|fondre)\b|\bfroide?\b|\bfondu|\bpommade\b|'
                         r'\btempéré|\btamisée?\b|\(pour |\bmou\b', nom, re.I):
                err.append(f"« {nom} » : l'état ou l'usage va dans \"commentaire\", pas dans le nom")
            # « Farine T45 », « Crème liquide 30% » sont des noms ; « 200 g de… » n'en est pas un.
            if re.search(r'^\d|\b\d+(?:[.,]\d+)?\s*(?:g|kg|ml|cl|l)\b', nom):
                err.append(f"« {nom} » : pas de quantité dans le nom")
            q, u = i.get('quantite'), i.get('unite')
            if q is None:
                if not (i.get('commentaire') or '').strip():
                    err.append(f"« {nom} » sans quantité : préciser l'usage en commentaire (q.s., pour le moule…)")
            elif not isinstance(q, (int, float)) or q <= 0:
                err.append(f'« {nom} » : quantité non numérique ou nulle')
            if q is not None and u not in UNITES:
                err.append(f'« {nom} » : unité « {u} » hors de {sorted(UNITES)}')
            if q is not None and u != 'g':
                avert.append(f'« {nom} » en {u} : vérifier qu\'une pesée en g n\'est pas possible')

    for a in d.get('astuces_recette', []):
        if re.match(r'^Utilisation\s*[—–-]', a):
            err.append("Entrée « Utilisation — » : réservée aux fiches de composant (l'import changerait le rendement)")

    return err, avert


def main():
    try:
        d = json.load(open(sys.argv[1], encoding='utf-8'))
    except Exception as e:  # noqa: BLE001 — tout échec de lecture est une erreur
        print('JSON INVALIDE :', e)
        sys.exit(1)
    err, avert = controler(d)
    for a in avert:
        print('Avertissement :', a)
    print('\n'.join(err) if err else 'OK')
    sys.exit(1 if err else 0)


if __name__ == '__main__':
    main()
