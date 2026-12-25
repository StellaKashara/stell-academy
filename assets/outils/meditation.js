// Stell’ A-cademy — interface « Stell’ Méditation ». Rien n’est enregistré ni envoyé.
import { THEMES, seance, etapeA, minutesSecondes } from "./moteurs/meditation.js";
import { FONDS, contexte, cloche, volume, jouerFond, arreterFond, fondEnCours } from "./meditation-sons.js";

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

// Sons : cloche douce et fond sonore continu (voir meditation-sons.js)
const choixFond = document.getElementById("fond");
const curseurVolume = document.getElementById("volume");
const boutonEssai = document.getElementById("essayer-fond");
choixFond.innerHTML = Object.entries(FONDS).map(([id, nom]) => `<option value="${id}"${id === "pluie" ? " selected" : ""}>${nom}</option>`).join("");
const sonner = () => { if (form.querySelector("[name=cloche]").checked) { try { cloche(); } catch { /* sans son */ } } };
const majEssai = () => { boutonEssai.textContent = fondEnCours() && !minuteur ? "Arrêter l’écoute" : "Écouter le fond sonore"; };
function appliquerVolume() { try { contexte(); volume(Number(curseurVolume.value) / 100); } catch { /* sans son */ } }
curseurVolume.addEventListener("input", appliquerVolume);
choixFond.addEventListener("change", () => {
  if (minuteur || fondEnCours()) { appliquerVolume(); try { jouerFond(choixFond.value); } catch { /* sans son */ } }
  majEssai();
});
boutonEssai.addEventListener("click", () => {
  if (minuteur) return;
  appliquerVolume();
  try { fondEnCours() ? arreterFond() : jouerFond(choixFond.value); } catch { /* sans son */ }
  majEssai();
});
document.getElementById("tester-cloche").addEventListener("click", () => { try { cloche(); } catch { /* sans son */ } });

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
  if (fin) sonner();
  arreterFond();
  majEssai();
  afficherRepos(fin);
}

function tic() {
  const t = (performance.now() - debut) / 1000;
  const e = etapeA(s, t);
  if (e.fini) { arreter(true); return; }
  temps.textContent = minutesSecondes(e.restant);
  barre.style.width = `${(e.progression * 100).toFixed(1)}%`;
  if (e.index !== indexCourant) {
    if (indexCourant !== -1) sonner();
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
  // la cloche, le fond sonore et le volume restent réglables pendant la séance
  ["cloche", "fond", "volume"].forEach((n) => { form.querySelector(`[name=${n}]`).disabled = false; });
  bouton.textContent = "Arrêter";
  cercle.classList.add("meditation__cercle--actif");
  garderEcran();
  appliquerVolume();
  sonner();
  try { arreterFond(); jouerFond(choixFond.value); } catch { /* sans son */ }
  majEssai();
  debut = performance.now();
  tic();
  minuteur = setInterval(tic, 250);
});
form.addEventListener("submit", (e) => e.preventDefault());
// Retour sur l’onglet : on redemande que l’écran reste allumé.
document.addEventListener("visibilitychange", () => { if (!document.hidden && minuteur) garderEcran(); });
afficherRepos();
