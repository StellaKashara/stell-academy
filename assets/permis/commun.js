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


// ---------- Accessibilité (cahier des charges C3.2, C3.3, C3.4) ----------
/** Lecture à voix haute avec la voix de l'appareil (aucun service externe). */
export function lireAVoixHaute(texte, vitesse = 1) {
  if (!("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = "fr-BE";
  u.rate = vitesse;
  window.speechSynthesis.speak(u);
  return true;
}
export const voixDisponible = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Réglages d'affichage gardés sur l'appareil : texte agrandi, police plus lisible. */
const CLE_AFFICHAGE = "stell-permis-affichage";
export function appliquerAffichage() {
  let r = {};
  try { r = JSON.parse(localStorage.getItem(CLE_AFFICHAGE) || "{}"); } catch { r = {}; }
  document.documentElement.classList.toggle("permis-grand-texte", !!r.grand);
  document.documentElement.classList.toggle("permis-lisible", !!r.lisible);
  return r;
}
export function brancherAffichage(conteneur) {
  if (!conteneur) return;
  const r = appliquerAffichage();
  conteneur.innerHTML = `<label class="case"><input type="checkbox" data-aff="grand"${r.grand ? " checked" : ""}> Texte agrandi</label>
    <label class="case"><input type="checkbox" data-aff="lisible"${r.lisible ? " checked" : ""}> Lecture facilitée (espacement, police simple)</label>`;
  conteneur.addEventListener("change", (ev) => {
    const cle = ev.target.dataset.aff;
    if (!cle) return;
    let x = {};
    try { x = JSON.parse(localStorage.getItem(CLE_AFFICHAGE) || "{}"); } catch { x = {}; }
    x[cle] = ev.target.checked;
    try { localStorage.setItem(CLE_AFFICHAGE, JSON.stringify(x)); } catch { /* sans mémoire */ }
    appliquerAffichage();
  });
}

/** Image du sujet de la question (pictogramme, ou plaque neutre pour un signal sans image officielle vérifiée).
 *  Choisie à la construction du site sur l'énoncé seul : elle ne donne jamais la réponse. */
export function imageSujet(q, racine = "../../") {
  if (q.picto) return `<img class="permis-panneau-img permis-picto-img" src="${racine}assets/permis/pictos/${esc(q.picto)}.svg" alt="" width="140" height="140" loading="lazy">`;
  if (q.plaque) {
    const t = String(q.plaque), taille = t.length <= 3 ? 26 : t.length <= 4 ? 22 : 15;
    return `<svg class="permis-panneau-img" viewBox="0 0 96 96" role="img" aria-label="${t === "?" ? "Signal" : "Signal " + esc(t)} (illustration neutre)"><rect x="1" y="1" width="94" height="94" rx="14" fill="#F4EFE8"/><rect x="44" y="54" width="8" height="34" fill="#8A8F96"/><rect x="14" y="14" width="68" height="44" rx="8" fill="#fff" stroke="#2E211A" stroke-width="3"/><text x="48" y="${Math.round(36 + taille * 0.36)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${taille}" fill="#2E211A">${esc(t)}</text></svg>`;
  }
  return "";
}

/** Image officielle du panneau cité dans la question (« signal X »), seulement si elle correspond à la période de la question. */
export function imagePanneau(q, carte, racine = "../../") {
  const m = /\bsignal ([A-F]\d{1,2}[a-d]?)\b/.exec(q.question || "");
  if (!m || !carte) return "";
  const fichier = carte[q.effectiveFrom === "2027-06-01" ? "cvp" : "1975"]?.[m[1]];
  return fichier ? `<img class="permis-panneau-img" src="${racine}assets/permis/panneaux/${fichier}.svg" alt="Signal ${esc(m[1])}" width="140" height="140" loading="lazy">` : "";
}
