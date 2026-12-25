// Stell’ A-cademy — lecture à voix haute avec les voix françaises de l’appareil (synthèse vocale du navigateur, aucun envoi).
// Deux voix enregistrées (fichiers MP3 créés avec des voix libres) sont proposées en premier ; les voix de l’appareil
// restent disponibles, et servent de secours quand un texte n’a pas encore d’audio.
// La voix choisie est gardée sur l’appareil (clé « stell-voix »).
import { VOIX_ENREGISTREES, fichierAudio } from "./audio.js";
const syntheseDisponible = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
export const voixDisponible = typeof window !== "undefined"; // les voix enregistrées marchent partout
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
function voixAppareil() {
  if (!syntheseDisponible) return [];
  return speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang) && note(v) > -10).sort((a, b) => note(b) - note(a) || a.name.localeCompare(b.name));
}

/** Voix proposées (décision de la fondatrice du 25/12/2026) : la voix enregistrée de Stell’ A-cademy (féminine)
 *  et « Thomas », la voix masculine des appareils Apple, quand l’appareil l’a. */
function thomas() {
  return voixAppareil().filter((v) => /thomas/i.test(v.name))[0] || null; // la plus naturelle d’abord (version améliorée)
}
export function listeVoix() {
  const t = thomas();
  return [
    ...Object.entries(VOIX_ENREGISTREES).map(([id, v]) => ({ id: `enreg:${id}`, nom: v.nom })),
    ...(t ? [{ id: t.name, nom: "Thomas (voix masculine de votre appareil)" }] : []),
  ];
}

function choixMemorise() {
  let choix = null;
  try { choix = localStorage.getItem(CLE); } catch { /* sans stockage */ }
  // Une voix enregistrée qui n’existe plus (ex. l’ancienne voix masculine) redevient la voix de Stell’ A-cademy.
  if (!choix || (choix.startsWith("enreg:") && !VOIX_ENREGISTREES[choix.slice(6)])) return "enreg:feminine";
  return choix;
}
export const voixChoisie = () => choixMemorise();
const voixAppareilChoisie = () => {
  const liste = voixAppareil();
  return liste.find((v) => v.name === choixMemorise()) || liste[0] || null;
};

export function choisirVoix(nom) {
  try { if (nom) localStorage.setItem(CLE, nom); else localStorage.removeItem(CLE); } catch { /* sans stockage */ }
}

/** « seul/e » est lu « seul » : la barre ne se prononce pas. */
const pourLaVoix = (texte) => texte.replace(/(\p{L})\/(\p{L}+)/gu, "$1");

/** Découpe en phrases : chaque phrase est dite séparément, avec une petite respiration entre elles. */
function phrases(texte) {
  return pourLaVoix(texte).match(/[^.!?…]+[.!?…]+[»\s]*|[^.!?…]+$/g)?.map((p) => p.trim()).filter(Boolean) || [];
}

// Lecteur des voix enregistrées : un seul élément audio, réutilisé (sur iPhone, il reste autorisé après le premier geste).
let lecteur = null;
function lecteurAudio() {
  if (!lecteur) { lecteur = new Audio(); lecteur.preload = "auto"; }
  return lecteur;
}

/** Lit un texte : avec la voix enregistrée choisie si son fichier existe, sinon avec la voix de l’appareil.
 *  `texteAudio` est le texte exact qui a servi à créer le fichier ; `morceaux` sert à la voix de l’appareil. */
export function lire(morceaux, { fin, vitesse = 0.95, texteAudio = null } = {}) {
  arreterVoix();
  const choix = choixMemorise();
  if (choix.startsWith("enreg:") && texteAudio) {
    const url = fichierAudio(choix.slice(6), texteAudio);
    if (url) {
      const a = lecteurAudio();
      a.onended = fin || null;
      a.src = url;
      a.play().catch(() => fin?.());
      return;
    }
  }
  if (!syntheseDisponible) { fin?.(); return; }
  const v = voixAppareilChoisie();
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
  if (lecteur) { lecteur.onended = null; lecteur.pause(); }
  if (syntheseDisponible) speechSynthesis.cancel();
}

/** Appelle `rappel` dès que la liste des voix est prête (elle arrive parfois après le chargement de la page). */
export function quandVoixPretes(rappel) {
  rappel();
  if (!syntheseDisponible) return;
  speechSynthesis.addEventListener?.("voiceschanged", rappel);
}

if (syntheseDisponible) speechSynthesis.getVoices(); // déclenche le chargement de la liste des voix
