// Stell’ A-cademy — interface « Stell’ Méditation ». Rien n’est enregistré ni envoyé.
import { THEMES, seance, etapeA, minutesSecondes } from "./moteurs/meditation.js";

const form = document.getElementById("form");
const blocThemes = document.getElementById("themes");
const cercle = document.getElementById("cercle");
const temps = document.getElementById("temps");
const numero = document.getElementById("etape-num");
const titre = document.getElementById("titre-etape");
const texte = document.getElementById("texte-etape");
const barre = document.getElementById("barre");
const bouton = document.getElementById("demarrer");

// Choix de la méditation
blocThemes.innerHTML = Object.entries(THEMES).map(([id, t], i) =>
  `<label class="choix"><input type="radio" name="theme" value="${id}"${i === 0 ? " checked" : ""}><span><strong>${t.nom}</strong><small>${t.resume}</small></span></label>`).join("");

// Cloche douce, fabriquée par le navigateur (aucun fichier son)
let audio = null;
function cloche() {
  if (!form.querySelector("[name=cloche]").checked) return;
  try {
    // iPhone et iPad : jouer le son même quand le bouton « silencieux » est activé (Safari 17 et plus).
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* ancien Safari */ }
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const maintenant = audio.currentTime;
    [[528, 0.32], [1056, 0.12], [1584, 0.06]].forEach(([frequence, volume]) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = "sine";
      o.frequency.value = frequence;
      g.gain.setValueAtTime(0.0001, maintenant);
      g.gain.exponentialRampToValueAtTime(volume, maintenant + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, maintenant + 4);
      o.connect(g).connect(audio.destination);
      o.start(maintenant);
      o.stop(maintenant + 4.1);
    });
  } catch { /* sans son */ }
}

// Écran allumé pendant la séance (si l’appareil le permet)
let verrouEcran = null;
async function garderEcran() {
  try { verrouEcran = await navigator.wakeLock?.request("screen"); } catch { verrouEcran = null; }
}
function libererEcran() {
  verrouEcran?.release().catch(() => {});
  verrouEcran = null;
}

let minuteur = null;
let debut = 0;
let s = null;
let indexCourant = -1;

function afficherRepos(fin = false) {
  numero.textContent = "";
  titre.textContent = fin ? "C’est terminé." : "Prêt·e ?";
  texte.textContent = fin
    ? "Prenez un instant pour remarquer comment vous vous sentez. Vous pouvez recommencer quand vous voulez."
    : "Choisissez votre séance, installez-vous, puis touchez « Commencer ».";
  temps.textContent = "";
  barre.style.width = fin ? "100%" : "0%";
  cercle.classList.remove("meditation__cercle--actif");
}

function arreter(fin = false) {
  clearInterval(minuteur);
  minuteur = null;
  indexCourant = -1;
  libererEcran();
  bouton.textContent = "Commencer";
  form.querySelectorAll("input, select").forEach((i) => { i.disabled = false; });
  if (fin) cloche();
  afficherRepos(fin);
}

function tic() {
  const t = (performance.now() - debut) / 1000;
  const e = etapeA(s, t);
  if (e.fini) { arreter(true); return; }
  temps.textContent = minutesSecondes(e.restant);
  barre.style.width = `${(e.progression * 100).toFixed(1)}%`;
  if (e.index !== indexCourant) {
    if (indexCourant !== -1) cloche();
    indexCourant = e.index;
    const total = s.etapes.length;
    numero.textContent = total > 1 ? `Étape ${e.index + 1} sur ${total}` : "";
    titre.textContent = e.etape.titre;
    texte.textContent = e.etape.texte;
  }
}

bouton.addEventListener("click", () => {
  if (minuteur) { arreter(); return; }
  const d = new FormData(form);
  s = seance(d.get("theme"), d.get("duree"));
  form.querySelectorAll("input, select").forEach((i) => { i.disabled = true; });
  form.querySelector("[name=cloche]").disabled = false; // la cloche peut être coupée pendant la séance
  bouton.textContent = "Arrêter";
  cercle.classList.add("meditation__cercle--actif");
  garderEcran();
  cloche();
  debut = performance.now();
  tic();
  minuteur = setInterval(tic, 250);
});
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("tester-cloche").addEventListener("click", () => {
  const caseCloche = form.querySelector("[name=cloche]");
  const avant = caseCloche.checked;
  caseCloche.checked = true;
  cloche();
  caseCloche.checked = avant;
});
// Retour sur l’onglet : on redemande que l’écran reste allumé.
document.addEventListener("visibilitychange", () => { if (!document.hidden && minuteur) garderEcran(); });
afficherRepos();
