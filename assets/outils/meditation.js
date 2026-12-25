// Stell’ A-cademy — interface « Stell’ Méditation ». Rien n’est enregistré ni envoyé.
import { THEMES, seance, etapeA, minutesSecondes } from "./moteurs/meditation.js";
import { voixDisponible, lire, arreterVoix, listeVoix, voixChoisie, choisirVoix, quandVoixPretes } from "./voix.js";
import { texteEtape } from "./audio.js";
import { MELODIES, GROUPES, NATURES, contexte, cloche, volumeMelodie, volumeNature, jouerMelodie, jouerNature, toutArreter, sonEnCours } from "./meditation-sons.js";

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

// Sons : mélodie, nature en fond léger, cloche douce (voir meditation-sons.js)
const choixMelodie = document.getElementById("melodie");
const choixNature = document.getElementById("nature");
const volMelodie = document.getElementById("volume-melodie");
const volNature = document.getElementById("volume-nature");
const boutonEssai = document.getElementById("essayer-son");
choixMelodie.innerHTML = `<option value="aucune">Aucune</option>` + GROUPES.map(([groupe, ids]) =>
  `<optgroup label="${groupe}">${ids.map((id) => `<option value="${id}"${id === "ensemble" ? " selected" : ""}>${MELODIES[id].nom}</option>`).join("")}</optgroup>`).join("");
choixNature.innerHTML = Object.entries(NATURES).map(([id, nom]) => `<option value="${id}">${nom}</option>`).join("");
const sonner = () => { if (form.querySelector("[name=cloche]").checked) { try { cloche(); } catch { /* sans son */ } } };
const majEssai = () => { boutonEssai.textContent = sonEnCours() && !minuteur ? "Arrêter l’écoute" : "Écouter"; };
function appliquerVolumes() {
  try { contexte(); volumeMelodie(Number(volMelodie.value) / 100); volumeNature(Number(volNature.value) / 100); } catch { /* sans son */ }
}
function lancerSons() {
  appliquerVolumes();
  try { jouerMelodie(choixMelodie.value); jouerNature(choixNature.value); } catch { /* sans son */ }
}
volMelodie.addEventListener("input", appliquerVolumes);
volNature.addEventListener("input", appliquerVolumes);
[choixMelodie, choixNature].forEach((c) => c.addEventListener("change", () => {
  if (minuteur || sonEnCours()) lancerSons();
  majEssai();
}));
boutonEssai.addEventListener("click", () => {
  if (minuteur) return;
  if (sonEnCours()) toutArreter(); else lancerSons();
  majEssai();
});
// Lecture des consignes : masquée si l’appareil n’a pas de voix ; coupée tout de suite si on la décoche.
const caseVoix = form.querySelector("[name=voix]");
if (!voixDisponible) caseVoix.closest("label").style.display = "none";
caseVoix.addEventListener("change", () => { if (!caseVoix.checked) arreterVoix(); });
// Choix de la voix (la plus naturelle est proposée en premier)
const blocVoix = document.getElementById("bloc-voix");
const choixVoix = document.getElementById("choix-voix");
quandVoixPretes(() => {
  const liste = listeVoix();
  const actuelle = voixChoisie();
  choixVoix.innerHTML = liste.map((v) => `<option value="${v.id.replace(/"/g, "&quot;")}"${v.id === actuelle ? " selected" : ""}>${v.nom.replace(/</g, "&lt;")}</option>`).join("");
  blocVoix.hidden = false;
});
choixVoix.addEventListener("change", () => choisirVoix(choixVoix.value));
document.getElementById("essayer-voix").addEventListener("click", () =>
  { const e = seance("ancrage", 5).etapes[0]; lire([e.titre + ".", e.texte], { texteAudio: texteEtape(e) }); });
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
  titre.textContent = fin ? "C’est terminé." : "Prêt/e ?";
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
  toutArreter();
  arreterVoix();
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
    if (form.querySelector("[name=voix]")?.checked) {
      document.dispatchEvent(new CustomEvent("stell-voix", { detail: "seance" }));
      lire([e.etape.titre + ".", e.etape.texte], { vitesse: 0.92, texteAudio: texteEtape(e.etape) });
    }
  }
}

bouton.addEventListener("click", () => {
  if (minuteur) { arreter(); return; }
  const d = new FormData(form);
  s = seance(d.get("theme"), d.get("duree"));
  form.querySelectorAll("input, select").forEach((i) => { i.disabled = true; });
  // la cloche, la mélodie, la nature et les volumes restent réglables pendant la séance
  ["cloche", "voix", "choix-voix", "melodie", "nature", "volume-melodie", "volume-nature"].forEach((n) => { form.querySelector(`[name=${n}]`).disabled = false; });
  bouton.textContent = "Arrêter";
  cercle.classList.add("meditation__cercle--actif");
  garderEcran();
  sonner();
  toutArreter();
  lancerSons();
  majEssai();
  debut = performance.now();
  tic();
  minuteur = setInterval(tic, 250);
});
form.addEventListener("submit", (e) => e.preventDefault());
// Retour sur l’onglet : on redemande que l’écran reste allumé.
document.addEventListener("visibilitychange", () => { if (!document.hidden && minuteur) garderEcran(); });
afficherRepos();
