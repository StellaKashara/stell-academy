"""Génère sessions.sql à partir de _source/sessions.json (à coller dans Supabase > SQL Editor)."""
import json, pathlib

ICI = pathlib.Path(__file__).resolve().parent
donnees = json.loads((ICI.parent / "sessions.json").read_text(encoding="utf-8"))


def q(v):
    if v is None:
        return "null"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


lignes = [
    "-- Généré par generer_sessions.py depuis _source/sessions.json : ne pas modifier à la main.",
    "insert into public.sessions (id, pole, titre, format, lieu, jour, debut, fin, places, prix, prix_membre, prix_etudiant) values",
]
valeurs = [
    f"  ({q(s['id'])}, {s['pole']}, {q(s['titre'])}, {q(s['format'])}, {q(s['lieu'])}, {q(s['date'])}, "
    f"{q(s['debut'])}, {q(s['fin'])}, {s['places']}, {q(s['prix'])}, {q(s['prix_membre'])}, {q(s['prix_etudiant'])})"
    for s in donnees["sessions"]
]
lignes.append(",\n".join(valeurs))
lignes.append(
    "on conflict (id) do update set pole = excluded.pole, titre = excluded.titre, format = excluded.format, "
    "lieu = excluded.lieu, jour = excluded.jour, debut = excluded.debut, fin = excluded.fin, places = excluded.places, "
    "prix = excluded.prix, prix_membre = excluded.prix_membre, prix_etudiant = excluded.prix_etudiant;"
)
(ICI / "sessions.sql").write_text("\n".join(lignes) + "\n", encoding="utf-8")
print("écrit", ICI / "sessions.sql", "—", len(valeurs), "sessions")
