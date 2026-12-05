// Stell’ A-cademy — interface « Stell’ Respiration ». Rien n'est enregistré ni envoyé.
import { plan, phaseA, RYTHMES } from "./moteurs/respiration.js";

const zone = document.getElementById("respiration");
const cercle = document.getElementById("cercle");
const consigne = document.getElementById("consigne");
const compte = document.getElementById("compte");
const etat = document.getElementById("etat");
const bouton = document.getElementById("demarrer");
const form = document.getElementById("form");
const MOTS = { inspire: "Inspirez", retenue: "Gardez l’air", expire: "Expirez", pause: "Restez à vide" };
let minuteur = null;
let debut = 0;
let p = null;

function arreter(fin = false) {
  clearInterval(minuteur);
  minuteur = null;
  zone.dataset.phase = "";
  bouton.textContent = "Commencer";
  form.querySelectorAll("input").forEach((i) => { i.disabled = false; });
  consigne.textContent = fin ? "C’est terminé." : "Prêt·e ?";
  compte.textContent = "";
  etat.textContent = fin ? "Prenez un instant pour remarquer comment vous vous sentez. Vous pouvez recommencer quand vous voulez." : "Installez-vous, épaules relâchées.";
}

function tic() {
  const t = (performance.now() - debut) / 1000;
  const ph = phaseA(p, t);
  if (ph.fini) { arreter(true); return; }
  zone.dataset.phase = ph.phase;
  consigne.textContent = MOTS[ph.phase];
  compte.textContent = String(ph.restant);
  etat.textContent = `Cycle ${ph.cycle} sur ${p.cycles}`;
  const echelle = ph.phase === "inspire" ? 0.6 + 0.4 * ph.progression : ph.phase === "expire" ? 1 - 0.4 * ph.progression : ph.phase === "retenue" ? 1 : 0.6;
  cercle.style.setProperty("--echelle", echelle.toFixed(3));
}

bouton.addEventListener("click", () => {
  if (minuteur) { arreter(); return; }
  const d = new FormData(form);
  p = plan(d.get("rythme"), d.get("duree"));
  form.querySelectorAll("input").forEach((i) => { i.disabled = true; });
  bouton.textContent = "Arrêter";
  debut = performance.now();
  tic();
  minuteur = setInterval(tic, 100);
});
form.addEventListener("submit", (e) => e.preventDefault());
document.addEventListener("visibilitychange", () => { if (document.hidden && minuteur) arreter(); });
etat.textContent = `Rythmes proposés : ${Object.values(RYTHMES).map((r) => r.nom).join(", ")}.`;
arreter();
