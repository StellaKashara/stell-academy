// Stell’ A-cademy — interface « Stell’ Vide-tête ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_ELEMENTS, CASES } from "./moteurs/vide-tete.js";
import { listeDynamique, afficherErreurs, brancherPDF, esc, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const selectPriorite = form.elements.priorite;
const racine = document.querySelector("[data-sauvegarde]")?.dataset.racine || "../../";

const liste = listeDynamique({
  conteneur: document.getElementById("elements"),
  boutonAjouter: document.getElementById("ajouter"),
  max: MAX_ELEMENTS, min: 1, prefixeErreur: "err-element",
  titre: (i) => `Pensée ${i + 1}`,
  champs: [
    { nom: "texte", libelle: "Ce qui m’occupe l’esprit", type: "texte" },
    { nom: "case", libelle: "Dans quelle case ?", type: "select", options: [["", "Choisir…"], ...Object.entries(CASES)] },
  ],
  onChange: () => recalculer(),
});

const EXEMPLE = {
  elements: [
    { texte: "Le travail de groupe à rendre vendredi", case: "agir" },
    { texte: "La réunion de lundi qui m’inquiète", case: "lacher" },
    { texte: "Mon loyer en retard", case: "aide" },
    { texte: "Rappeler le garage", case: "agir" },
    { texte: "Ce que les autres pensent de moi", case: "lacher" },
  ],
  priorite: "0", pas: "Ouvrir le document et écrire le plan en 3 parties",
};

function majPriorites(garder) {
  const valeur = garder ?? selectPriorite.value;
  const agir = liste.lire().map((x, i) => ({ ...x, i })).filter((x) => x.case === "agir" && String(x.texte).trim());
  selectPriorite.replaceChildren(new Option(agir.length ? "Choisir…" : "Rangez d’abord une pensée dans « je peux agir »", ""),
    ...agir.map((x) => new Option(x.texte.slice(0, 80), String(x.i))));
  selectPriorite.value = agir.some((x) => String(x.i) === String(valeur)) ? String(valeur) : "";
}
const lire = () => ({ elements: liste.lire(), priorite: selectPriorite.value, pas: form.elements.pas.value });
function ecrire(d) { liste.remplir(d.elements); majPriorites(d.priorite); form.elements.pas.value = d.pas || ""; }

function recalculer() {
  majPriorites();
  const r = calculer(lire());
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => {
    const m = /^elements\.(\d+)\.(\w+)$/.exec(c);
    return m ? `err-element-${m[1]}-${m[2]}` : null;
  }, document.getElementById("erreurs"));
  if (!r.ok) { res.innerHTML = '<p class="note">Écrivez ce qui vous occupe l’esprit : le tri apparaît ici.</p>'; annonce.textContent = ""; return; }
  const o = r.output;
  const h = [];
  if (o.priorite) {
    h.push(`<div class="priorite"><p class="statut statut--ok">Ma seule priorité aujourd’hui</p><p class="priorite__texte">${esc(o.priorite.texte)}</p>
      ${o.priorite.pas ? `<p><strong>Premier pas (10 minutes) :</strong> ${esc(o.priorite.pas)}</p>` : '<p class="note">Ajoutez un tout premier pas, faisable en 10 minutes.</p>'}</div>`);
  } else if (o.aChoisir) {
    h.push('<p class="message message--alerte">Choisissez une seule priorité parmi ce sur quoi vous pouvez agir. Le reste peut attendre.</p>');
  }
  h.push('<div class="trois-cases">');
  for (const [c, nom] of Object.entries(CASES)) {
    h.push(`<div class="trois-cases__case trois-cases__case--${c}"><h3>${esc(nom)}</h3>${o.parCase[c].length ? `<ul>${o.parCase[c].map((x) => `<li>${esc(x.texte)}</li>`).join("")}</ul>` : '<p class="note">Rien ici pour l’instant.</p>'}</div>`);
  }
  h.push("</div>");
  if (o.parCase.lacher.length) h.push('<p class="note">Ce sur quoi vous ne pouvez pas agir : notez-le, puis autorisez-vous à le laisser de côté pour aujourd’hui.</p>');
  if (o.demanderAide) {
    h.push(`<p class="message message--ok">Pour ce qui demande de l’aide : un proche, le service social de votre école ou de votre commune, ou nous. <a href="${racine}contact/?pole=1&sujet=${encodeURIComponent("Faire le point avec quelqu’un")}#rendez-vous">Demander un rendez-vous</a>.</p>`);
  }
  h.push(`<details class="details"><summary>Pourquoi ça aide</summary><dl class="formules">${r.formulaIds.map((id) => `<div><dt>${esc(FORMULES[id].nom)}</dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl><p class="note">Outil ${VERSION_MOTEUR} · ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = o.priorite ? `Priorité : ${o.priorite.texte}.` : `${o.total} pensée(s) triée(s).`;
}

form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { ecrire(EXEMPLE); recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; ecrire({ elements: [], priorite: "", pas: "" }); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Vide-tête", VERSION_MOTEUR);
ecrire({ elements: [], priorite: "", pas: "" });
recalculer();
