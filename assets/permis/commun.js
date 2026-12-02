// Stell’ A-cademy — Permis de conduire : affichage commun aux entraînements et aux examens blancs.
import { esc } from "../outils/commun/ui.js";

/** Réponses proposées (une question à la fois, grandes zones tactiles, touches 1 à 9). */
export function optionsHTML(q, ordre) {
  const multi = q.type === "multiple_choice";
  return `<fieldset class="groupe"><legend class="visuellement-cache">${multi ? "Choisis une ou plusieurs réponses" : "Choisis une réponse"}</legend>${multi ? '<p class="note">Plusieurs réponses possibles.</p>' : ""}<div class="permis-options">${
    ordre.map((o, k) => `<label class="choix permis-option"><input type="${multi ? "checkbox" : "radio"}" name="rep" value="${esc(o.id)}"><span><b aria-hidden="true">${k + 1}</b> ${esc(o.text)}</span></label>`).join("")
  }</div></fieldset>`;
}

/** Correction détaillée (E6). */
export function correction(q, c, reponse) {
  const donnees = new Set(Array.isArray(reponse) ? reponse : reponse ? [reponse] : []);
  const titre = { correcte: "Bonne réponse", incorrecte: "Ce n’est pas la bonne réponse", ignoree: "Question passée" }[c.etat];
  const attendues = q.options.filter((o) => o.isCorrect).map((o) => esc(o.text)).join(" · ");
  const options = q.options.map((o) => `<li class="permis-justif${o.isCorrect ? " permis-justif--ok" : donnees.has(o.id) ? " permis-justif--ko" : ""}"><strong>${o.isCorrect ? "✓" : "✗"} ${esc(o.text)}</strong>${donnees.has(o.id) ? " <em>(ta réponse)</em>" : ""}<br>${esc(o.explanation)}</li>`).join("");
  const sources = (q.sources || []).map((s) => `<li>${esc(s.reference)}${s.url ? ` — <a href="${esc(s.url)}" target="_blank" rel="noopener">source<span class="visuellement-cache"> (nouvel onglet)</span></a>` : ""} · vérifiée le ${esc(s.consulteLe)}</li>`).join("");
  return `<div class="permis-correction permis-correction--${c.etat}">
    <p class="permis-correction__titre">${titre}</p>
    <p><strong>Réponse attendue :</strong> ${attendues}</p>
    <p>${esc(q.explanation)}</p>
    <ul class="permis-justifs">${options}</ul>
    ${q.tip ? `<details><summary>Je n’ai pas compris</summary><p>${esc(q.tip)}</p></details>` : ""}
    ${sources ? `<p class="note"><strong>Sources</strong></p><ul class="note">${sources}</ul>` : ""}
    <p class="note">Une erreur dans cette question&nbsp;? <a href="../../contact/?pole=1">Signale-la</a> en indiquant la référence ${esc(q.id)} (version ${q.version}).</p>
  </div>`;
}

