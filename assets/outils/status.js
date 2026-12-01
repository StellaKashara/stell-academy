// Interface « Stell’ Status ». Comparaison descriptive ; aucune recommandation, rien n'est enregistré ni envoyé.
import { comparer, FORMULES, VERSION_MOTEUR, FORMES, COUTS, PROFILS_FICTIFS, QUESTIONS, ETAPES_PASSAGE, SOURCES, CONTENU } from "./moteurs/status.js";
import { num, lireNombre, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, esc, barres, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");

document.getElementById("formes").innerHTML = Object.entries(FORMES).map(([k, f]) => `<label class="case"><input type="checkbox" name="forme" value="${k}" checked> ${esc(f.nom)}</label>`).join("");
document.getElementById("couts").innerHTML = `<div class="tableau-defile"><table class="tableau-saisie"><thead><tr><th scope="col">Forme</th>${Object.values(COUTS).map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${
  Object.entries(FORMES).map(([k, f]) => `<tr data-forme="${k}"><th scope="row">${esc(f.court)}</th>${Object.keys(COUTS).map((c) => `<td><span class="champ__unite"><input type="text" inputmode="decimal" name="cout-${k}-${c}" aria-label="${esc(f.court)} : ${esc(COUTS[c])}" aria-describedby="err-couts-${k}-${c}" autocomplete="off"><span aria-hidden="true">€</span></span><span class="champ__erreur" id="err-couts-${k}-${c}" hidden></span></td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

function lire() {
  const formes = [...form.querySelectorAll('input[name="forme"]:checked')].map((i) => i.value);
  const couts = {};
  for (const f of Object.keys(FORMES)) {
    couts[f] = {};
    for (const c of Object.keys(COUTS)) { const v = lireNombre(form.elements[`cout-${f}-${c}`].value); if (v != null) couts[f][c] = v; }
  }
  return { formes, annees: num(form, "annees") ?? 3, couts, aujourdhui: aujourdhui() };
}

function recalculer() {
  const e = lire();
  form.querySelectorAll("tr[data-forme]").forEach((tr) => { tr.hidden = !e.formes.includes(tr.dataset.forme); });
  const r = comparer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => "err-" + c.replace(/\./g, "-"));
  if (!r.ok) {
    res.innerHTML = `<p class="message message--alerte">${esc(r.suspendu ? r.erreurs[0].message : "Vérifiez les champs signalés.")}</p>`;
    annonce.textContent = "Résultat indisponible.";
    return;
  }
  const o = r.output;
  const noms = o.formes.map((f) => FORMES[f].court);
  const h = [];
  h.push(`<p class="message message--alerte">Comparaison descriptive et générale${CONTENU.valide ? "" : ", en cours de validation par un juriste et un expert-comptable"}. Elle ne dit pas quelle forme choisir.</p>`);
  h.push('<h3 class="resultats__titre">Les formes côte à côte</h3>');
  h.push(`<div class="status-tableau">${tableau(["Critère", ...noms.map(esc)], o.tableau.map((l) => [esc(l.libelle), ...l.valeurs.map(esc)]))}</div>`);
  // Sur téléphone : une fiche dépliable par forme, plus lisible qu'un tableau large.
  h.push(`<div class="status-fiches">${o.formes.map((f, j) => `<details class="details"><summary>${esc(FORMES[f].nom)}</summary><dl class="status-fiche">${o.tableau.map((l) => `<div><dt>${esc(l.libelle)}</dt><dd>${esc(l.valeurs[j])}</dd></div>`).join("")}</dl></details>`).join("")}</div>`);
  const saisis = o.couts.filter((c) => c.saisi);
  if (saisis.length) {
    h.push(`<h3 class="resultats__titre">Vos coûts hypothétiques sur ${o.annees} an${o.annees > 1 ? "s" : ""}</h3>`);
    h.push(chiffres(saisis.slice(0, 3).map((c) => chiffre(esc(c.nom), euros(c.total), `création ${euros(c.creation)} + ${euros(c.annuel)} par an`))));
    h.push(messages(r.warnings));
    h.push(barres(saisis.map((c) => ({ libelle: c.nom, valeur: c.total })), euros, "Coûts saisis, par forme"));
  } else {
    h.push('<p class="note">Saisissez, si vous le souhaitez, les coûts que vos professionnels vous ont indiqués pour chaque forme : l’outil les additionne sur la période choisie.</p>');
  }
  h.push('<h3 class="resultats__titre">Trois profils fictifs pour réfléchir</h3>');
  h.push(`<ul>${PROFILS_FICTIFS.map((p) => `<li><strong>${esc(p.titre)}</strong> : ${esc(p.texte)}</li>`).join("")}</ul>`);
  h.push('<h3 class="resultats__titre">Questions à poser</h3>');
  h.push(`<p><strong>Au notaire</strong></p><ul>${QUESTIONS.notaire.map((q) => `<li>${esc(q)}</li>`).join("")}</ul><p><strong>Au comptable (expert-comptable ou conseiller fiscal certifié ITAA)</strong></p><ul>${QUESTIONS.comptable.map((q) => `<li>${esc(q)}</li>`).join("")}</ul><p><strong>Au guichet d’entreprises</strong></p><ul>${QUESTIONS.guichet.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>`);
  h.push('<h3 class="resultats__titre">Passer en société : les grandes étapes</h3>');
  h.push(`<ol>${ETAPES_PASSAGE.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`);
  h.push(`<p class="note">Sources : ${Object.values(SOURCES).map((s) => `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.titre)}</a>`).join(" · ")}. Contenu ${esc(CONTENU.version)}, vérifié le ${CONTENU.verifieLe.split("-").reverse().join("/")}.</p>`);
  h.push(blocCalcul(r, FORMULES, "information générale sur les formes d’entreprise ; aucune recommandation, aucun avis juridique ou fiscal personnalisé.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `${o.formes.length} formes comparées.`;
}

function exemple() {
  form.querySelectorAll('input[name="forme"]').forEach((i) => { i.checked = true; });
  form.querySelectorAll('[name^="cout-"]').forEach((i) => { i.value = ""; });
  remplirChamps(form, { annees: "3" });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; exemple(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Status", VERSION_MOTEUR);
exemple();
