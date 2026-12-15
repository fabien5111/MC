#!/usr/bin/env python3
"""Liste mécaniquement les écarts entre deux versions d'une recette au format
d'import (RecetteIA), par exemple la transcription fidèle d'un ticket Jira et
la version qui intègre les ajustements retenus après la revue du chef.

Usage : python3 ecarts.py <origine.json> <finale.json>

Accepte l'objet RecetteIA nu ou enveloppé ({ "ticket": …, "recette": … }).
Les étapes sont appariées par leur "nom_etape" (puis par position), les
ingrédients par nom + commentaire, pour qu'un ajout ou un retrait ne décale
pas toute la suite. Sortie : une ligne par écart, rien d'autre ; « Aucun
écart » si les deux versions sont identiques. Code de sortie 0 dans les deux
cas, 2 si un fichier est illisible.
"""
import json
import sys


def charger(chemin):
    try:
        with open(chemin, encoding="utf-8") as f:
            donnees = json.load(f)
    except (OSError, json.JSONDecodeError) as e:
        print(f"Fichier illisible : {chemin} ({e})")
        sys.exit(2)
    return donnees.get("recette", donnees) if isinstance(donnees, dict) else donnees


def cle_ingredient(ing):
    if not isinstance(ing, dict):
        return json.dumps(ing, ensure_ascii=False)
    return f"{ing.get('nom')}|{ing.get('commentaire') or ''}"


def cle_ustensile(u):
    return u.get("nom") if isinstance(u, dict) else u


def apparier(avant, apres, cle):
    """Rend une liste de couples (a, b), None d'un côté pour un ajout ou un retrait."""
    restants = list(apres)
    couples = []
    for a in avant:
        trouve = next((b for b in restants if cle(b) == cle(a)), None)
        if trouve is not None:
            restants.remove(trouve)
        couples.append((a, trouve))
    couples.extend((None, b) for b in restants)
    return couples


def court(v):
    return json.dumps(v, ensure_ascii=False)


def comparer(chemin, a, b, ecarts):
    if a == b:
        return
    if isinstance(a, dict) and isinstance(b, dict):
        for k in list(a) + [k for k in b if k not in a]:
            comparer(f"{chemin}.{k}" if chemin else k, a.get(k), b.get(k), ecarts)
        return
    if isinstance(a, list) and isinstance(b, list):
        dernier = chemin.rsplit(".", 1)[-1]
        if dernier == "ingredients":
            couples = apparier(a, b, cle_ingredient)
            libelle = lambda x: x.get("nom") if isinstance(x, dict) else court(x)
        elif dernier == "ustensiles":
            couples = apparier(a, b, cle_ustensile)
            libelle = lambda x: cle_ustensile(x)
        elif dernier == "etapes":
            couples = apparier(a, b, lambda e: e.get("nom_etape"))
            # Une étape renommée : apparier ce qui reste par position.
            seuls_a = [x for x, y in couples if y is None]
            seuls_b = [y for x, y in couples if x is None]
            couples = [(x, y) for x, y in couples if x is not None and y is not None]
            n = min(len(seuls_a), len(seuls_b))
            couples += list(zip(seuls_a[:n], seuls_b[:n]))
            couples += [(x, None) for x in seuls_a[n:]] + [(None, y) for y in seuls_b[n:]]
            libelle = lambda e: e.get("nom_etape")
        else:
            for i in range(max(len(a), len(b))):
                x = a[i] if i < len(a) else None
                y = b[i] if i < len(b) else None
                comparer(f"{chemin}[{i + 1}]", x, y, ecarts)
            return
        for x, y in couples:
            nom = libelle(x if x is not None else y)
            if x is None:
                ecarts.append(f"{chemin} — AJOUT : {court(y)}")
            elif y is None:
                ecarts.append(f"{chemin} — RETRAIT : {court(x)}")
            else:
                comparer(f"{chemin}[{nom}]", x, y, ecarts)
        return
    if a is None:
        ecarts.append(f"{chemin} — AJOUT : {court(b)}")
    elif b is None:
        ecarts.append(f"{chemin} — RETRAIT : {court(a)}")
    else:
        ecarts.append(f"{chemin} : {court(a)} → {court(b)}")


def main():
    if len(sys.argv) != 3:
        print("Usage : python3 ecarts.py <origine.json> <finale.json>")
        sys.exit(2)
    ecarts = []
    comparer("", charger(sys.argv[1]), charger(sys.argv[2]), ecarts)
    print("\n".join(ecarts) if ecarts else "Aucun écart")


if __name__ == "__main__":
    main()
