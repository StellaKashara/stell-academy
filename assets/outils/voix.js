// Stell’ A-cademy — lecture à voix haute avec les voix françaises de l’appareil (synthèse vocale du navigateur, aucun envoi).
// La voix choisie est gardée sur l’appareil (clé « stell-voix ») ; sinon, la plus naturelle disponible est prise.
export const voixDisponible = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
const CLE = "stell-voix";

/** Note de « naturel » d’une voix, d’après son nom (les voix améliorées ou neuronales sonnent bien mieux). */
function note(v) {
  let n = 0;
  if (/premium|enhanced|améliorée|amelioree|natural|neural|online/i.test(v.name)) n += 10;
  if (/google/i.test(v.name)) n += 4;
  if (/amélie|amelie|thomas|audrey|aurélie|aurelie|marie|denise|henri|eloise|vivienne|remy|brigitte|claude|jacqueline/i.test(v.name)) n += 2;
  if (/compact|eloquence|grandma|grandpa|bad news|bells|boing|bubbles|jester|organ|superstar|whisper|zarvox|trinoids|wobble|cellos|albert|fred|junior|kathy|ralph/i.test(v.name)) n -= 20;
  if (v.lang === "fr-BE") n += 1;
  if (v.lang === "fr-FR") n += 1;
  return n;
}

/** Voix françaises de l’appareil, les plus naturelles d’abord. */
export function listeVoix() {
  if (!voixDisponible) return [];
  return speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang) && note(v) > -10).sort((a, b) => note(b) - note(a) || a.name.localeCompare(b.name));
}

export function voixChoisie() {
  const liste = listeVoix();
  let nom = null;
  try { nom = localStorage.getItem(CLE); } catch { /* sans stockage */ }
  return liste.find((v) => v.name === nom) || liste[0] || null;
}

export function choisirVoix(nom) {
  try { if (nom) localStorage.setItem(CLE, nom); else localStorage.removeItem(CLE); } catch { /* sans stockage */ }
}

/** « seul/e » est lu « seul » : la barre ne se prononce pas. */
const pourLaVoix = (texte) => texte.replace(/(\p{L})\/(\p{L}+)/gu, "$1");

/** Découpe en phrases : chaque phrase est dite séparément, avec une petite respiration entre elles. */
function phrases(texte) {
  return pourLaVoix(texte).match(/[^.!?…]+[.!?…]+[»\s]*|[^.!?…]+$/g)?.map((p) => p.trim()).filter(Boolean) || [];
}

/** Lit des morceaux de texte l’un après l’autre ; `fin` est appelé à la fin de la lecture. */
export function lire(morceaux, { fin, vitesse = 0.95 } = {}) {
  if (!voixDisponible) return;
  speechSynthesis.cancel();
  const v = voixChoisie();
  const liste = morceaux.filter(Boolean).flatMap(phrases);
  liste.forEach((m, i) => {
    const u = new SpeechSynthesisUtterance(m);
    u.lang = v?.lang || "fr-FR";
    if (v) u.voice = v;
    u.rate = vitesse;
    u.pitch = 1;
    if (i === liste.length - 1 && fin) u.onend = fin;
    speechSynthesis.speak(u);
  });
}

export function arreterVoix() {
  if (voixDisponible) speechSynthesis.cancel();
}

/** Appelle `rappel` dès que la liste des voix est prête (elle arrive parfois après le chargement de la page). */
export function quandVoixPretes(rappel) {
  if (!voixDisponible) return;
  if (speechSynthesis.getVoices().length) rappel();
  speechSynthesis.addEventListener?.("voiceschanged", rappel);
}

if (voixDisponible) speechSynthesis.getVoices(); // déclenche le chargement de la liste des voix
