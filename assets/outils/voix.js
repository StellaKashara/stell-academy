// Stell’ A-cademy — lecture à voix haute avec la voix française de l’appareil (synthèse vocale du navigateur, aucun envoi).
export const voixDisponible = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

function choisirVoix() {
  const toutes = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang));
  const preferees = ["fr-BE", "fr-FR", "fr-CA", "fr-CH"];
  return toutes.find((v) => /premium|enhanced|natural|neural/i.test(v.name) && preferees.includes(v.lang))
    || preferees.map((l) => toutes.find((v) => v.lang === l)).find(Boolean) || toutes[0] || null;
}

/** « seul/e » est lu « seul » : la barre ne se prononce pas. */
const pourLaVoix = (texte) => texte.replace(/(\p{L})\/(\p{L}+)/gu, "$1");

/** Lit des morceaux de texte l’un après l’autre ; `fin` est appelé à la fin de la lecture. */
export function lire(morceaux, { fin, vitesse = 0.9 } = {}) {
  if (!voixDisponible) return;
  speechSynthesis.cancel();
  const v = choisirVoix();
  const liste = morceaux.filter(Boolean).map(pourLaVoix);
  liste.forEach((m, i) => {
    const u = new SpeechSynthesisUtterance(m);
    u.lang = v?.lang || "fr-FR";
    if (v) u.voice = v;
    u.rate = vitesse;
    if (i === liste.length - 1 && fin) u.onend = fin;
    speechSynthesis.speak(u);
  });
}

export function arreterVoix() {
  if (voixDisponible) speechSynthesis.cancel();
}

if (voixDisponible) speechSynthesis.getVoices(); // charge la liste des voix
