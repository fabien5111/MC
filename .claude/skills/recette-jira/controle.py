#!/usr/bin/env python3
"""Contrôle mécanique d'une recette structurée depuis un ticket Jira
(compétence recette-jira), au format RecetteIA (`lib/ai/import-pivot.ts`).

Usage : python3 .claude/skills/recette-jira/controle.py <recette.json>
Affiche les erreurs (bloquantes) et les alertes (à relire), puis « OK » s'il
n'y a aucune erreur. Sort en 1 s'il y a au moins une erreur.

Ne remplace pas le test de corpus (`lib/import-jira.test.ts`), joué par
import-recette : il attrape plus tôt, avant la revue, ce qui ferait perdre une
information à l'import (clé inconnue ignorée) ou échouer le brouillon.
"""
import json
import re
import sys

CLES = {'titre', 'auteur_origine', 'video_url', 'description', 'rendement', 'ustensiles',
        'etapes', 'astuces_recette', 'conseils_conservation'}
CLES_ETAPE = {'nom_etape', 'page', 'temps_preparation_minutes', 'temps_attente_minutes',
              'temps_cuisson_minutes', 'temperature_cuisson_celsius', 'anticipation_jours',
              'peut_preparer_avance', 'precisions_avance', 'ingredients', 'instructions',
              'conseils_etape'}
CLES_INGREDIENT = {'nom', 'quantite', 'unite', 'commentaire'}
TEMPS = ('temps_preparation_minutes', 'temps_attente_minutes', 'temps_cuisson_minutes',
         'temperature_cuisson_celsius', 'anticipation_jours')
# Quantité avec unité écrite dans le nom (« 30% » ou « T55 » ne comptent pas).
QTE_DANS_NOM = re.compile(r'\d+(?:[.,]\d+)?\s*(g|kg|mg|ml|cl|dl|l)\b', re.I)
COURRIEL = re.compile(r'[\w.+-]+@[\w-]+\.[\w.-]+')
# État ou geste écrit dans le nom au lieu du commentaire.
ETATS = re.compile(r'\b(fondu|fondue|mou|molle|tamisée?s?|ramolli|tempéré|froide?s?|tiède|'
                   r'à température ambiante|à chauffer|battus?|fouettée?s?)\b', re.I)


def controler(d):
    err, alerte = [], []
    if not isinstance(d, dict):
        return ['Objet JSON attendu à la racine.'], alerte
    if set(d) - CLES:
        err.append(f'Clés racine inconnues (ignorées à l\'import) : {sorted(set(d) - CLES)}')
    if not str(d.get('titre') or '').strip():
        err.append('Titre manquant.')
    if not str(d.get('rendement') or '').strip():
        alerte.append('Rendement absent : à renseigner en relecture.')

    for u in d.get('ustensiles') or []:
        if isinstance(u, str):
            alerte.append(f'Ustensile en texte (ancien format) : « {u} » → objet {{"nom", "complement"}}')
        elif not isinstance(u, dict) or not u.get('nom') or set(u) - {'nom', 'complement'}:
            err.append(f'Ustensile mal formé : {u}')

    etapes = d.get('etapes') or []
    if not etapes:
        err.append('Aucune étape.')
    for n, e in enumerate(etapes, 1):
        nom = e.get('nom_etape') or f'étape {n}'
        if set(e) - CLES_ETAPE:
            err.append(f'« {nom} » : clés inconnues {sorted(set(e) - CLES_ETAPE)}')
        for k in TEMPS:
            v = e.get(k)
            if v is not None and not isinstance(v, (int, float)):
                err.append(f'« {nom} » : {k} non numérique ({v!r})')
        if ('peut_preparer_avance' in e) != ('precisions_avance' in e):
            alerte.append(f'« {nom} » : peut_preparer_avance et precisions_avance vont ensemble')
        if len(str(e.get('precisions_avance') or '')) > 200:
            err.append(f'« {nom} » : precisions_avance dépasse 200 caractères')
        ings, instr = e.get('ingredients') or [], e.get('instructions') or []
        if not ings and not instr:
            err.append(f'« {nom} » : ni ingrédient ni instruction')
        elif not ings:
            alerte.append(f'« {nom} » : aucun ingrédient (montage ?)')
        elif not instr:
            alerte.append(f'« {nom} » : aucune instruction')
        for i in ings:
            if not isinstance(i, dict) or not i.get('nom') or set(i) - CLES_INGREDIENT:
                err.append(f'« {nom} » : ingrédient mal formé {i}')
                continue
            q = i.get('quantite')
            if q is not None and (not isinstance(q, (int, float)) or q <= 0):
                err.append(f"« {nom} » / {i['nom']} : quantité invalide ({q!r})")
            if QTE_DANS_NOM.search(i['nom']):
                alerte.append(f"« {nom} » / {i['nom']} : quantité dans le nom")
            if ETATS.search(i['nom']):
                alerte.append(f"« {nom} » / {i['nom']} : état dans le nom → commentaire")
            if i.get('unite') in (None, '') and q is not None:
                alerte.append(f"« {nom} » / {i['nom']} : quantité sans unité")

    if COURRIEL.search(json.dumps(d, ensure_ascii=False)):
        err.append('Adresse e-mail présente dans le fichier (refusée par le test de corpus).')
    return err, alerte


def main():
    try:
        d = json.load(open(sys.argv[1], encoding='utf-8'))
    except Exception as e:  # noqa: BLE001
        print('JSON INVALIDE :', e)
        sys.exit(1)
    err, alerte = controler(d)
    for a in alerte:
        print('ALERTE —', a)
    for e in err:
        print('ERREUR —', e)
    print('OK' if not err else f'{len(err)} erreur(s)')
    sys.exit(1 if err else 0)


if __name__ == '__main__':
    main()
