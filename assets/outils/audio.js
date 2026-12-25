// Stell’ A-cademy — voix enregistrées de Stell’ Méditation (fichiers MP3 créés à l’avance avec des voix libres,
// voir _source/audio/). Le même texte donne toujours le même fichier : son nom est l’empreinte du texte.
import { AUDIO_DISPONIBLE } from "./moteurs/audio-manifeste.js";

export const VOIX_ENREGISTREES = {
  feminine: { nom: "Voix féminine de Stell’ A-cademy" },
  masculine: { nom: "Voix masculine de Stell’ A-cademy" },
};

/** Empreinte FNV-1a 32 bits, en hexadécimal (identique à celle de _source/audio/generer.py). */
export function empreinte(texte) {
  let h = 0x811c9dc5;
  const octets = new TextEncoder().encode(texte);
  for (const o of octets) { h ^= o; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

/** Ce que dit la voix pour une étape de séance, et pour une méditation du jour. */
export const texteEtape = (e) => `${e.titre}. ${e.texte}`;
export const texteMeditation = (m) => `${m.theme}. ${m.titre}. ${m.situation} Un autre regard. ${m.regard} À retenir. ${m.lecon}`;

/** Adresse du fichier audio d’un texte pour une voix enregistrée, ou null s’il n’existe pas encore. */
export function fichierAudio(voix, texte) {
  const id = empreinte(texte);
  return AUDIO_DISPONIBLE[voix]?.includes(id) ? new URL(`../audio/meditation/${voix}/${id}.mp3`, import.meta.url).href : null;
}
