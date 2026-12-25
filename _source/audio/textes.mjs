// Liste tous les textes à mettre en audio (consignes des séances guidées et méditations du jour), en JSON.
// Utilisé par _source/audio/generer.py. Identifiant d’un texte = empreinte de son contenu (voir assets/outils/audio.js).
import { THEMES, seance } from "../../assets/outils/moteurs/meditation.js";
import { TEXTES } from "../../assets/outils/moteurs/meditations-du-jour.js";
import { empreinte, texteEtape, texteMeditation } from "../../assets/outils/audio.js";

const morceaux = new Map();
for (const id of Object.keys(THEMES)) {
  for (const e of seance(id, 10).etapes) { const t = texteEtape(e); morceaux.set(empreinte(t), t); }
}
for (const m of TEXTES) { const t = texteMeditation(m); morceaux.set(empreinte(t), t); }
process.stdout.write(JSON.stringify([...morceaux].map(([id, texte]) => ({ id, texte })), null, 1));
