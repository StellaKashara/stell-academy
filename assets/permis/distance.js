// Calculateur de distance de réaction (cahier des charges I4, I5). Rien n'est envoyé ni enregistré.
import { distanceReaction, serie, VITESSES, TEMPS, HYPOTHESES, VERSION_MOTEUR } from "./moteurs/distance.js";
import { chiffre, chiffres, tableau, messages, brancherPDF } from "../outils/commun/ui.js";
import { graphiqueDroites } from "../outils/commun/graphique.js";

const $ = (id) => document.getElementById(id);
const virgule = (x, d = 1) => x.toFixed(d).replace(".", ",");
$("vitesse").innerHTML = VITESSES.map((v) => `<option value="${v}"${v === 50 ? " selected" : ""}>${v} km/h</option>`).join("");
$("temps").innerHTML = TEMPS.map((t) => `<option value="${t}"${t === 1 ? " selected" : ""}>${virgule(t, 1)} seconde${t > 1 ? "s" : ""}</option>`).join("");

function calculer() {
  const v = Number($("vitesse").value);
  const t = Number($("temps").value);
  const r = distanceReaction(v, t);
  if (!r.ok) { $("res").innerHTML = messages(r.erreurs.map((e) => e.message)); return; }
  const s = serie(t);
  $("res").innerHTML = `${chiffres([
    chiffre("Distance parcourue en réagissant", `${virgule(r.output.distance)} m`, `à ${v} km/h pendant ${virgule(t, 1)} s`, "chiffre--principal"),
    chiffre("Chaque seconde", `${virgule(r.output.metresParSeconde)} m`, `à ${v} km/h`),
  ])}
  <h3>Comment c’est calculé</h3>
  <p class="formule">distance (m) = vitesse (km/h) ÷ 3,6 × temps de réaction (s)</p>
  <ol class="etapes">${r.etapes.map((e) => `<li>${e}</li>`).join("")}</ol>
  <h3>Selon la vitesse (temps de réaction : ${virgule(t, 1)} s)</h3>
  ${graphiqueDroites({ xMax: 120, yMax: Math.max(...s.map((x) => x.distance)), droites: [{ id: "ca", libelle: "Distance de réaction", points: [[0, 0], ...s.map((x) => [x.vitesse, x.distance])] }], intersection: null, reperes: [{ libelle: `${v} km/h`, x: v }] },
    { titre: "Distance de réaction selon la vitesse", libelleX: "Vitesse (km/h)", formatX: (x) => `${x}`, formatY: (y) => `${Math.round(y)} m` })}
  ${tableau(["Vitesse", "Distance de réaction"], s.map((x) => [`${x.vitesse} km/h`, `${virgule(x.distance)} m`]))}
  <h3>Hypothèses</h3>
  ${messages(HYPOTHESES, "info")}`;
  document.querySelector("[data-impression-date]").textContent = new Date().toLocaleDateString("fr-BE");
}
$("form-distance").addEventListener("change", calculer);
$("form-distance").addEventListener("submit", (e) => e.preventDefault());
calculer();
brancherPDF($("pdf"), "Distance de réaction", VERSION_MOTEUR);
