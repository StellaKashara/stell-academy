#!/usr/bin/env python3
"""Crée les fichiers audio de Stell’ Méditation avec des voix libres (Piper, licence CC BY 4.0).

- Textes : consignes des séances guidées et méditations du jour (liste fournie par textes.mjs).
- Voix : « feminine » = fr_FR-siwis-medium ; « masculine » = fr_FR-mls-medium, locuteur 0.
- Sortie : assets/audio/meditation/<voix>/<empreinte>.mp3 et assets/outils/moteurs/audio-manifeste.js.
  Seuls les textes nouveaux ou modifiés sont créés ; les fichiers qui ne servent plus sont supprimés.

Usage : python3 _source/audio/generer.py   (demande : pip install piper-tts, ffmpeg, accès à huggingface.co)
"""
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import urllib.request

RACINE = pathlib.Path(__file__).resolve().parents[2]
SORTIE = RACINE / "assets/audio/meditation"
MANIFESTE = RACINE / "assets/outils/moteurs/audio-manifeste.js"
MODELES = pathlib.Path.home() / ".cache/stell-voix"
HF = "https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR"
VOIX = {
    "feminine": {"modele": "siwis/medium/fr_FR-siwis-medium", "locuteur": None, "lenteur": "1.15"},
    "masculine": {"modele": "mls/medium/fr_FR-mls-medium", "locuteur": "0", "lenteur": "1.12"},
}


def empreinte(texte: str) -> str:
    """FNV-1a 32 bits sur l’UTF-8, en hexadécimal (identique à assets/outils/audio.js)."""
    h = 0x811C9DC5
    for o in texte.encode("utf-8"):
        h ^= o
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def accorder(texte: str, voix: str) -> str:
    """« seul/e » : « seule » pour la voix féminine, « seul » pour la voix masculine (la barre ne se lit pas)."""
    def feminin(m):
        base, fin = m.group(1), m.group(2)
        if voix != "feminine":
            return base
        if fin == "se" and base.endswith("x"):
            return base[:-1] + "se"
        if fin == "ve" and base.endswith("f"):
            return base[:-1] + "ve"
        return base + fin
    return re.sub(r"(\w+)/(\w+)", feminin, texte)


def modele(voix: str) -> pathlib.Path:
    chemin = VOIX[voix]["modele"]
    MODELES.mkdir(parents=True, exist_ok=True)
    onnx = MODELES / (pathlib.Path(chemin).name + ".onnx")
    for fichier, url in ((onnx, f"{HF}/{chemin}.onnx"), (onnx.with_suffix(".onnx.json"), f"{HF}/{chemin}.onnx.json")):
        if not fichier.exists():
            print(f"téléchargement {url}")
            urllib.request.urlretrieve(url, fichier)
    return onnx


def main() -> int:
    textes = json.loads(subprocess.run(["node", str(RACINE / "_source/audio/textes.mjs")], check=True, capture_output=True, text=True).stdout)
    disponibles = {}
    for voix, reglages in VOIX.items():
        dossier = SORTIE / voix
        dossier.mkdir(parents=True, exist_ok=True)
        onnx = modele(voix)
        voulus = set()
        for t in textes:
            assert t["id"] == empreinte(t["texte"]), "empreinte différente entre JavaScript et Python"
            voulus.add(t["id"])
            mp3 = dossier / f"{t['id']}.mp3"
            if mp3.exists():
                continue
            with tempfile.TemporaryDirectory() as tmp:
                entree, wav = pathlib.Path(tmp, "texte.txt"), pathlib.Path(tmp, "voix.wav")
                entree.write_text(accorder(t["texte"], voix), encoding="utf-8")
                commande = [sys.executable, "-m", "piper", "-m", str(onnx), "-i", str(entree), "-f", str(wav),
                            "--length-scale", reglages["lenteur"], "--sentence-silence", "0.6"]
                if reglages["locuteur"] is not None:
                    commande += ["-s", reglages["locuteur"]]
                subprocess.run(commande, check=True, capture_output=True)
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav), "-ac", "1", "-b:a", "40k", str(mp3)], check=True)
            print(f"{voix} {mp3.name}")
        for ancien in dossier.glob("*.mp3"):
            if ancien.stem not in voulus:
                ancien.unlink()
                print(f"supprimé {voix}/{ancien.name}")
        disponibles[voix] = sorted(voulus)
    MANIFESTE.write_text(
        "// Fichier créé par _source/audio/generer.py : textes de Stell’ Méditation qui ont une version audio, par voix.\n"
        f"export const AUDIO_DISPONIBLE = {json.dumps(disponibles, ensure_ascii=False)};\n", encoding="utf-8")
    print(f"{sum(len(v) for v in disponibles.values())} fichiers audio, manifeste à jour")
    return 0


if __name__ == "__main__":
    sys.exit(main())
