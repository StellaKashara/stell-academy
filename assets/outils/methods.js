// Interface « Stell’ Methods » : fiches et petits outils interactifs. Rien n'est enregistré ni envoyé.
import { METHODES, CATEGORIES, FORMULES, VERSION_MOTEUR, filtrer, pareto, minuteur, demarrer, pause, restant } from "./moteurs/methods.js";
import { okr, caseEisenhower, CASES, SMART } from "./moteurs/action.js";
import { val, lireNombre, brancherPDF, pourcent, nombre, esc, tableau } from "./commun/ui.js";
import { telecharger, word } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const zones = (id, champs) => `<div class="atelier" data-atelier="${id}">${champs.map(([k, l]) => `<label class="champ">${esc(l)}<textarea data-champ="${k}" rows="2"></textarea></label>`).join("")}<button type="button" class="bouton bouton--trait bouton--petit" data-word="${id}">Télécharger ma fiche (Word)</button></div>`;

const ATELIERS = {
  minuteur: () => `<div class="atelier minuteur" data-atelier="minuteur"><div class="actions"><label class="champ">Travail <span class="champ__unite"><input type="text" inputmode="numeric" data-min="travail" value="25"><span aria-hidden="true">min</span></span></label><label class="champ">Pause <span class="champ__unite"><input type="text" inputmode="numeric" data-min="pause" value="5"><span aria-hidden="true">min</span></span></label></div>
    <p class="minuteur__affichage" aria-live="off"><span data-affichage>25:00</span> <span class="note" data-phase>Travail · cycle 1</span></p>
    <div class="actions"><button type="button" class="bouton bouton--petit" data-action="demarrer">Démarrer</button><button type="button" class="bouton bouton--trait bouton--petit" data-action="pause">Pause</button><button type="button" class="bouton bouton--trait bouton--petit" data-action="reinitialiser">Réinitialiser</button></div><p class="note" role="status" data-statut></p></div>`,
  eisenhower: () => `<div class="atelier" data-atelier="eisenhower"><label class="champ">Vos tâches, une par ligne <span class="champ__aide">ajoutez « ! » pour urgent et « * » pour important, ex. « Devis client !* »</span><textarea data-champ="taches" rows="5">Répondre au devis client !*\nPréparer la formation *\nTrier les mails !\nRanger le bureau</textarea></label><div data-sortie></div></div>`,
  smart: () => `<div class="atelier" data-atelier="smart"><label class="champ">Mon objectif<textarea data-champ="objectif" rows="2"></textarea></label>${SMART.map(([k, l, a]) => `<label class="case"><input type="checkbox" data-smart="${k}"> <strong>${esc(l)}</strong> — ${esc(a)}</label>`).join("")}<p data-sortie class="note"></p><button type="button" class="bouton bouton--trait bouton--petit" data-word="smart">Télécharger ma fiche (Word)</button></div>`,
  pdca: () => zones("pdca", [["plan", "Plan : que voulez-vous améliorer, comment ?"], ["do", "Do : quel essai à petite échelle ?"], ["check", "Check : qu’avez-vous mesuré ?"], ["act", "Act : que gardez-vous, que changez-vous ?"]]),
  pareto: () => `<div class="atelier" data-atelier="pareto"><label class="champ">Éléments et valeurs, un par ligne <span class="champ__aide">ex. « Client A ; 6000 »</span><textarea data-champ="lignes" rows="5">Client A ; 6000\nClient B ; 3000\nClient C ; 1000</textarea></label><div data-sortie></div></div>`,
  feynman: () => zones("feynman", [["notion", "La notion à comprendre"], ["simple", "Mon explication avec des mots simples"], ["trous", "Ce que je n’arrive pas à expliquer"], ["mieux", "Mon explication améliorée"]]),
  pourquoi: () => zones("pourquoi", [["probleme", "Le problème"], ["p1", "Pourquoi ? (1)"], ["p2", "Pourquoi ? (2)"], ["p3", "Pourquoi ? (3)"], ["p4", "Pourquoi ? (4)"], ["p5", "Pourquoi ? (5)"], ["action", "Action sur la cause trouvée"]]),
  qqoqccp: () => zones("qqoqccp", [["qui", "Qui ?"], ["quoi", "Quoi ?"], ["ou", "Où ?"], ["quand", "Quand ?"], ["comment", "Comment ?"], ["combien", "Combien ?"], ["pourquoi", "Pourquoi ?"]]),
  gtd: () => zones("gtd", [["boite", "Tout ce que j’ai en tête"], ["jeter", "À jeter"], ["deux", "Moins de 2 minutes : à faire tout de suite"], ["deleguer", "À déléguer"], ["planifier", "À planifier"], ["unjour", "Un jour peut-être"]]),
  okr: () => `<div class="atelier" data-atelier="okr"><div class="actions">${[["depart", "Départ", "0"], ["cible", "Cible", "10"], ["actuel", "Actuel", "5"]].map(([k, l, v]) => `<label class="champ">${l}<input type="text" inputmode="decimal" data-okr="${k}" value="${v}"></label>`).join("")}</div><p data-sortie></p><p class="note">Pour suivre plusieurs objectifs : Stell’ Action.</p></div>`,
  "5s": () => `<div class="atelier" data-atelier="5s">${["Trier : j’ai retiré ce qui ne sert pas", "Ranger : chaque chose a sa place", "Nettoyer : l’espace est propre", "Standardiser : les règles sont écrites", "Maintenir : un rendez-vous de suivi est prévu"].map((t, i) => `<label class="case"><input type="checkbox" data-5s="${i}"> ${esc(t)}</label>`).join("")}<p data-sortie class="note"></p></div>`,
  design: () => zones("design", [["empathie", "Empathie : qu’avez-vous observé chez les usagers ?"], ["definir", "Définir : quel est le vrai problème ?"], ["idees", "Idéation : vos idées, sans filtre"], ["prototype", "Prototype : que pouvez-vous tester vite ?"], ["test", "Test : qu’avez-vous appris ?"]]),
};

function fiche(m) {
  return `<details class="details methode" id="m-${m.id}"><summary><strong>${esc(m.nom)}</strong> <span class="note">· ${esc(CATEGORIES[m.categorie])} · ${esc(m.niveau)} · ${esc(m.duree)}</span></summary>
    <p><strong>Pour :</strong> ${esc(m.objectif)}. ${esc(m.principe)}</p>
    ${tableau(["", "Points"], [["Avantages", m.avantages.map(esc).join(" ; ")], ["Limites", m.limites.map(esc).join(" ; ")], ["Quand l’utiliser", esc(m.contexte)]])}
    ${m.note ? `<p class="note">${esc(m.note)}</p>` : ""}
    <h4>Essayer</h4>${ATELIERS[m.outil]()}</details>`;
}

function afficher() {
  const l = filtrer(val(form, "recherche"), { categorie: val(form, "categorie"), niveau: val(form, "niveau") });
  arreter();
  res.innerHTML = l.length ? `<p class="note">${l.length} méthode(s). Ouvrez une fiche pour essayer.</p>${l.map(fiche).join("")}
    <details class="details"><summary>Calculs utilisés</summary><dl class="formules">${Object.entries(FORMULES).map(([id, f]) => `<div><dt><span class="formule">${esc(f.formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(f.explication)}</dd></div>`).join("")}</dl><p class="note">Bibliothèque ${VERSION_MOTEUR}</p></details>` : '<p class="note">Aucune méthode ne correspond.</p>';
  res.querySelectorAll("[data-atelier]").forEach(majAtelier);
  annonce.textContent = `${l.length} méthode(s) trouvée(s).`;
}

function majAtelier(a) {
  const id = a.dataset.atelier, s = a.querySelector("[data-sortie]");
  if (id === "eisenhower") {
    const m = { faire: [], planifier: [], deleguer: [], abandonner: [] };
    a.querySelector("textarea").value.split("\n").map((x) => x.trim()).filter(Boolean).forEach((x) => m[caseEisenhower(/!/.test(x), /\*/.test(x))].push(x.replace(/[!*]/g, "").trim()));
    s.innerHTML = `<div class="matrice-swot">${Object.entries(CASES).map(([k, c]) => `<section class="matrice-swot__case"><h4>${esc(c.libelle)}</h4>${m[k].length ? `<ul>${m[k].map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : '<p class="note">—</p>'}</section>`).join("")}</div>`;
  }
  if (id === "pareto") {
    const p = pareto(a.querySelector("textarea").value.split("\n").map((x) => x.split(/[;\t]/)).map(([l, v]) => ({ libelle: (l || "").trim(), valeur: lireNombre(v) })));
    s.innerHTML = p ? tableau(["Élément", "Valeur", "Part", "Cumul"], p.lignes.map((l, i) => [`${esc(l.libelle)}${i < p.nb80 ? " ★" : ""}`, nombre(l.valeur, 2), pourcent(l.part), pourcent(l.cumul)])) + `<p class="note">★ : les ${p.nb80} premier(s) élément(s) atteignent 80 % du total.</p>` : '<p class="note">Saisissez « élément ; valeur » sur chaque ligne.</p>';
  }
  if (id === "okr") {
    const v = Object.fromEntries([...a.querySelectorAll("[data-okr]")].map((i) => [i.dataset.okr, lireNombre(i.value)]));
    const r = okr(v);
    s.innerHTML = r.calculable ? `<progress max="1" value="${r.part}" aria-hidden="true"></progress> <strong>${pourcent(r.part)}</strong>${r.decroissant ? " (cible décroissante)" : ""}${r.depasse ? " — cible dépassée" : ""}` : esc(r.raison);
  }
  if (id === "smart") { const n = a.querySelectorAll("[data-smart]:checked").length; s.textContent = n === 5 ? "Votre objectif coche les cinq critères." : `${n}/5 critères vérifiés.`; }
  if (id === "5s") { const n = a.querySelectorAll("[data-5s]:checked").length; s.textContent = `${n}/5 étapes réalisées.`; }
}

// Minuteur (un seul à la fois)
let etat = null, intervalle = null;
function arreter() { clearInterval(intervalle); intervalle = null; etat = null; }
function minuteurDe(a) {
  const minutes = (k) => Math.min(180, Math.max(1, lireNombre(a.querySelector(`[data-min="${k}"]`).value) || 1));
  return { travail: minutes("travail") * 60000, pause: minutes("pause") * 60000 };
}
function afficherMinuteur(a) {
  const ms = etat ? restant(etat.m, Date.now()) : minuteurDe(a).travail;
  const t = Math.ceil(ms / 1000);
  a.querySelector("[data-affichage]").textContent = `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  if (etat) a.querySelector("[data-phase]").textContent = `${etat.phase === "travail" ? "Travail" : "Pause"} · cycle ${etat.cycle}`;
  if (etat && ms === 0) {
    const d = minuteurDe(a);
    const fin = etat.phase === "travail";
    etat = { phase: fin ? "pause" : "travail", cycle: fin ? etat.cycle : etat.cycle + 1, m: demarrer(minuteur(fin ? (etat.cycle % 4 === 0 ? d.pause * 3 : d.pause) : d.travail), Date.now()) };
    a.querySelector("[data-statut]").textContent = fin ? "Temps de travail terminé : faites une pause." : "Pause terminée : on reprend.";
  }
}
res.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-action], [data-word]");
  if (!b) return;
  const a = b.closest("[data-atelier]");
  if (b.dataset.word) {
    const m = METHODES.find((x) => x.outil === b.dataset.word);
    const corps = [...a.querySelectorAll("[data-champ]")].map((z) => `<h2>${esc(z.closest("label").childNodes[0].textContent)}</h2><p>${esc(z.value).replace(/\n/g, "<br>")}</p>`).join("") + [...a.querySelectorAll("[data-smart]")].map((c) => `<p>${c.checked ? "☑" : "☐"} ${esc(c.parentElement.textContent.trim())}</p>`).join("");
    telecharger(`fiche-${m.id}.doc`, word(m.nom, `<h1>${esc(m.nom)}</h1>${corps}<p><em>Fiche Stell’ Methods.</em></p>`), "application/msword");
    return;
  }
  const st = a.querySelector("[data-statut]");
  if (b.dataset.action === "demarrer") {
    if (!etat) etat = { phase: "travail", cycle: 1, m: minuteur(minuteurDe(a).travail) };
    etat.m = demarrer(etat.m, Date.now());
    clearInterval(intervalle); intervalle = setInterval(() => afficherMinuteur(a), 250);
    st.textContent = "C’est parti.";
  }
  if (b.dataset.action === "pause" && etat) { etat.m = pause(etat.m, Date.now()); clearInterval(intervalle); intervalle = null; st.textContent = "En pause."; }
  if (b.dataset.action === "reinitialiser") { arreter(); afficherMinuteur(a); a.querySelector("[data-phase]").textContent = "Travail · cycle 1"; st.textContent = "Réinitialisé."; }
  afficherMinuteur(a);
});
res.addEventListener("input", (ev) => { const a = ev.target.closest("[data-atelier]"); if (a) { if (a.dataset.atelier === "minuteur" && !etat) afficherMinuteur(a); else majAtelier(a); } });
res.addEventListener("change", (ev) => { const a = ev.target.closest("[data-atelier]"); if (a) majAtelier(a); });
form.addEventListener("input", afficher);
form.addEventListener("change", afficher);
form.addEventListener("submit", (ev) => ev.preventDefault());
brancherPDF(document.getElementById("pdf"), "Stell’ Methods", VERSION_MOTEUR);
afficher();
if (location.hash.startsWith("#m-")) { const d = document.getElementById(location.hash.slice(1)); if (d) d.open = true; }
