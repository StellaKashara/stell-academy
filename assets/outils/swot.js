// Interface « Stell’ SWOT ». Rien n'est enregistré ni envoyé.
import { analyser, QUADRANTS, MODELES, FORMULES, VERSION_MOTEUR, MAX_FACTEURS } from "./moteurs/swot.js";
import { listeDynamique, afficherErreurs, messages, brancherPDF, esc, confirmerEffacement, remplirChamps } from "./commun/ui.js";
import { telecharger, word, brancherBrouillon, texte, liste } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const NOTES = [["", "—"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"]];
const listes = {};
for (const [q, d] of Object.entries(QUADRANTS)) {
  const fs = document.getElementById(q).closest("fieldset");
  fs.insertAdjacentHTML("afterbegin", "");
  fs.querySelector("legend").insertAdjacentHTML("afterend", `<details class="details"><summary>Questions pour vous aider</summary><ul>${d.questions.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>`);
  listes[q] = listeDynamique({ conteneur: document.getElementById(q), boutonAjouter: document.getElementById(`ajouter-${q}`), max: MAX_FACTEURS, min: 0,
    titre: (i) => `${d.libelle.slice(0, -1)} ${i + 1}`, prefixeErreur: `err-${q}`, onChange: recalculer,
    champs: [{ nom: "texte", libelle: "Facteur", type: "texte" }, { nom: "importance", libelle: "Importance", type: "select", options: NOTES }, { nom: "impact", libelle: "Impact", type: "select", options: NOTES }] });
}
const STRAT = ["SO", "ST", "WO", "WT"];

function lire() {
  const d = { sujet: form.elements.sujet.value, strategies: Object.fromEntries(STRAT.map((k) => [k, form.elements[k].value])) };
  for (const q of Object.keys(QUADRANTS)) d[q] = listes[q].lire().map((f) => ({ texte: f.texte, importance: f.importance ? Number(f.importance) : null, impact: f.impact ? Number(f.impact) : null }));
  return d;
}
function ecrire(d) {
  form.elements.sujet.value = d.sujet || "";
  for (const k of STRAT) form.elements[k].value = d.strategies?.[k] || "";
  for (const q of Object.keys(QUADRANTS)) listes[q].remplir((d[q] || []).map((f) => ({ texte: f.texte, importance: f.importance ?? "", impact: f.impact ?? "" })));
}
const prio = (f) => (f.priorite == null ? "" : ` <span class="pastille" title="Priorité = importance × impact">${f.priorite}</span>`);

function documentHTML(d, o) {
  return `<h3>${esc(d.sujet.trim() || "Analyse SWOT")}</h3>
  <div class="matrice-swot">${Object.entries(QUADRANTS).map(([q, x]) => `<section class="matrice-swot__case matrice-swot__case--${q}"><h4>${x.libelle} <span class="note">${x.origine}</span></h4>${o.quadrants[q].length ? `<ol>${o.quadrants[q].map((f) => `<li>${esc(f.texte)}${prio(f)}</li>`).join("")}</ol>` : '<p class="note">À compléter</p>'}</section>`).join("")}</div>
  ${STRAT.some((k) => d.strategies[k].trim()) ? `<h4>Stratégies retenues</h4><dl class="liste-def">${STRAT.filter((k) => d.strategies[k].trim()).map((k) => `<dt>${k}</dt><dd>${esc(d.strategies[k]).replace(/\n/g, "<br>")}</dd>`).join("")}</dl>` : ""}`;
}

function recalculer() {
  const d = lire();
  const r = analyser(d);
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => "err-" + c.replace(/\./g, "-"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés.</p>'; return; }
  const o = r.output;
  if (!o.total) { res.innerHTML = '<p class="note">Ajoutez vos premiers facteurs, ou chargez un modèle.</p>'; annonce.textContent = ""; return; }
  const h = [`<article class="document" id="document">${documentHTML(d, o)}</article>`, messages(r.warnings)];
  const pistes = STRAT.filter((k) => o.tows[k].length);
  if (pistes.length) {
    h.push(`<h3 class="resultats__titre">Pistes de croisement (TOWS)</h3><p class="note">À partir de vos deux facteurs les plus prioritaires de chaque case. Ce sont des questions à vous poser, pas des recommandations.</p>`);
    const q = { SO: (a, b) => `Comment « ${a} » peut-il vous aider à profiter de « ${b} » ?`, ST: (a, b) => `Comment « ${a} » peut-il vous protéger de « ${b} » ?`, WO: (a, b) => `« ${b} » peut-il vous aider à corriger « ${a} » ?`, WT: (a, b) => `Comment éviter que « ${a} » vous expose à « ${b} » ?` };
    h.push(`<dl class="liste-def">${pistes.map((k) => `<dt>${k}</dt><dd><ul>${o.tows[k].map(([a, b]) => `<li>${esc(q[k](a, b))}</li>`).join("")}</ul></dd>`).join("")}</dl>`);
  }
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><dl class="formules">${r.formulaIds.map((id) => `<div><dt><span class="formule">${esc(FORMULES[id].formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl><p><strong>Limites :</strong> outil de réflexion fondé sur vos propres notes ; ce n’est pas un audit.</p><p class="note">Moteur ${VERSION_MOTEUR}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `${o.total} facteurs dans votre SWOT.`;
}

const nettoyer = (x) => {
  const d = { sujet: texte(x.sujet, 200), strategies: Object.fromEntries(STRAT.map((k) => [k, texte(x.strategies?.[k])])) };
  const n = (v) => (Number.isInteger(v) && v >= 1 && v <= 5 ? v : null);
  for (const q of Object.keys(QUADRANTS)) d[q] = liste(x[q], MAX_FACTEURS).map((f) => ({ texte: texte(f?.texte, 300), importance: n(f?.importance), impact: n(f?.impact) }));
  return d;
};
brancherBrouillon({ format: "stell-swot", version: 1, nomFichier: "swot", lire, ecrire, nettoyer, apres: recalculer });
document.getElementById("word").addEventListener("click", () => { const d = lire(); const r = analyser(d); if (r.ok) telecharger("swot.doc", word("Analyse SWOT", documentHTML(d, r.output).replace(/<span class="pastille"[^>]*>(\d+)<\/span>/g, " (priorité $1)")), "application/msword"); });
document.getElementById("charger-modele").addEventListener("click", () => {
  const m = MODELES[form.elements.modele.value];
  const d = lire();
  if (Object.keys(QUADRANTS).some((q) => d[q].some((f) => f.texte.trim())) && !window.confirm("Remplacer vos facteurs actuels par ce modèle ?")) return;
  for (const q of Object.keys(QUADRANTS)) listes[q].remplir((m.facteurs[q] || []).map((t) => ({ texte: t })));
  recalculer();
});
function exemple() {
  ecrire({ sujet: "Atelier Lumière, bougies artisanales (exemple fictif)",
    forces: [{ texte: "Savoir-faire artisanal", importance: 5, impact: 4 }, { texte: "Produits naturels", importance: 4, impact: 4 }],
    faiblesses: [{ texte: "Production limitée", importance: 4, impact: 3 }, { texte: "Peu connue en ligne", importance: 3, impact: 4 }],
    opportunites: [{ texte: "Intérêt pour le fait-main local", importance: 4, impact: 5 }, { texte: "Marchés de Noël", importance: 3, impact: 3 }],
    menaces: [{ texte: "Hausse du prix de la cire", importance: 4, impact: 3 }],
    strategies: { SO: "Mettre en avant le fait-main local sur les marchés et en ligne.", ST: "", WO: "", WT: "" } });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { if (confirmerEffacement()) exemple(); });
document.getElementById("effacer").addEventListener("click", () => { if (confirmerEffacement()) { ecrire({ strategies: {} }); recalculer(); } });
brancherPDF(document.getElementById("pdf"), "Stell’ SWOT", VERSION_MOTEUR);
remplirChamps(form, { modele: "vierge" });
exemple();
