// Stell’ A-cademy — interface « Stell’ Partage ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_PERSONNES, MODES } from "./moteurs/partage.js";
import { listeDynamique, afficherErreurs, chiffre, chiffres, tableau, brancherPDF, euros, pourcent, esc, confirmerEffacement } from "./commun/ui.js";
import { brancherMonnaie } from "./commun/monnaie.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");

const liste = listeDynamique({
  conteneur: document.getElementById("personnes"),
  boutonAjouter: document.getElementById("ajouter"),
  max: MAX_PERSONNES, min: 2, prefixeErreur: "err-personne",
  titre: (i) => `Personne ${i + 1}`,
  champs: [
    { nom: "nom", libelle: "Prénom", type: "texte" },
    { nom: "paye", libelle: "A déjà payé", type: "nombre", suffixe: "€", aide: "(total de ses dépenses)" },
    { nom: "part", libelle: "Parts ou revenu", type: "nombre", aide: "(seulement si vous ne partagez pas à parts égales)" },
  ],
  onChange: () => recalculer(),
});

const EXEMPLE = {
  mode: "egal",
  personnes: [
    { nom: "Awa", paye: "420", part: "1" },
    { nom: "Ben", paye: "85,50", part: "1" },
    { nom: "Chloé", paye: "160", part: "1" },
    { nom: "David", paye: "0", part: "1" },
  ],
};

const lire = () => ({ mode: form.querySelector("input[name=mode]:checked")?.value, personnes: liste.lire() });
function ecrire(d) {
  form.querySelectorAll("input[name=mode]").forEach((r) => { r.checked = r.value === d.mode; });
  liste.remplir(d.personnes);
  majChampsPart();
}
function majChampsPart() {
  const mode = form.querySelector("input[name=mode]:checked")?.value || "egal";
  document.querySelectorAll('#personnes input[name="part"]').forEach((el) => {
    el.closest(".champ").hidden = mode === "egal";
  });
  const aide = document.getElementById("aide-mode");
  aide.textContent = mode === "parts" ? "Indiquez le nombre de parts de chacun : par exemple 2 pour un couple, 0,5 pour un enfant."
    : mode === "revenus" ? "Indiquez le revenu mensuel net de chacun : chacun paie en proportion de ce qu’il gagne."
      : "Chacun paie la même part du total.";
}

function recalculer() {
  majChampsPart();
  const r = calculer(lire());
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => {
    const m = /^personnes\.(\d+)\.(\w+)$/.exec(c);
    return m ? `err-personne-${m[1]}-${m[2]}` : null;
  }, document.getElementById("erreurs"));
  if (!r.ok) { res.innerHTML = '<p class="note">Indiquez au moins deux personnes et ce que chacune a payé.</p>'; annonce.textContent = ""; return; }
  const o = r.output;
  const h = [];
  h.push(chiffres([
    chiffre("Dépenses communes", euros(o.total), MODES[o.mode], "chiffre--principal"),
    chiffre("Virements à faire", String(o.virements.length), o.quittes ? "vous êtes déjà quittes" : "le minimum possible"),
  ]));
  if (o.quittes) {
    h.push('<p class="message message--ok">Tout le monde a payé sa part : aucun virement à faire.</p>');
  } else {
    h.push(`<h3 class="resultats__titre">Les virements pour être quittes</h3>`);
    h.push(`<ul class="virements">${o.virements.map((v) => `<li><strong>${esc(v.de)}</strong> verse <strong>${euros(v.montant)}</strong> à <strong>${esc(v.vers)}</strong></li>`).join("")}</ul>`);
  }
  h.push(`<h3 class="resultats__titre">Le détail par personne</h3>`);
  h.push(tableau(["Personne", "A payé", "Sa part", "Solde"], o.personnes.map((p) => [
    esc(p.nom), euros(p.paye), `${euros(p.due)} (${pourcent(p.pourcent)})`,
    p.solde > 0 ? `reçoit ${euros(p.solde)}` : p.solde < 0 ? `doit ${euros(-p.solde)}` : "quitte",
  ])));
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><dl class="formules">${r.formulaIds.map((id) => `<div><dt><span class="formule">${esc(FORMULES[id].formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl>
    <p><strong>Bon à savoir :</strong> les montants sont arrondis au centime ; le centime restant éventuel est attribué automatiquement pour que le total tombe juste.</p><p class="note">Moteur ${VERSION_MOTEUR} · calcul du ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = o.quittes ? "Vous êtes quittes." : `${o.virements.length} virement${o.virements.length > 1 ? "s" : ""} à faire.`;
}

form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { ecrire(EXEMPLE); recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; ecrire({ mode: "egal", personnes: [{}, {}] }); recalculer(); });
brancherMonnaie({ outil: "partage", form: document.getElementById("form"), zone: document.querySelector(".outil"), onChange: recalculer });
brancherPDF(document.getElementById("pdf"), "Stell’ Partage", VERSION_MOTEUR);
ecrire(EXEMPLE);
recalculer();
