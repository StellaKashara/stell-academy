// Interface « Stell’ Expenses ». Hypothèses saisies ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, REPERES, reperesDisponibles } from "./moteurs/expenses.js";
import { num, val, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, pourcent, esc, barres, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const f = (x) => lireNombre(x);
const pc = (x) => { const n = f(x); return n == null ? null : n / 100; };
const avecReperes = reperesDisponibles(aujourdhui());
const resoudre = (c) => "err-" + c.replace(/\./g, "-");

const depenses = listeDynamique({
  conteneur: document.getElementById("depenses"), boutonAjouter: document.getElementById("ajouter"), max: 30,
  titre: (i) => `Dépense ${i + 1}`, prefixeErreur: "err-depenses", onChange: recalculer,
  champs: [
    { nom: "libelle", libelle: "Libellé", type: "texte" },
    { nom: "categorie", libelle: "Catégorie", type: "select", options: Object.entries(REPERES.categories).map(([k, c]) => [k, c.libelle]) },
    { nom: "ttc", libelle: "Prix TVA comprise", type: "nombre", suffixe: "€" },
    { nom: "tauxTva", libelle: "Taux de TVA", type: "nombre", suffixe: "%", defaut: "21" },
    { nom: "usagePro", libelle: "Usage professionnel", type: "nombre", suffixe: "%", defaut: "100" },
    { nom: "deductible", libelle: "Part déductible", type: "nombre", suffixe: "%", aide: "de la part professionnelle" },
    { nom: "tvaRecuperable", libelle: "TVA récupérable", type: "nombre", suffixe: "%", aide: "vide : = usage professionnel" },
    { nom: "annees", libelle: "Étalement", type: "nombre", suffixe: "ans", defaut: "1" },
  ],
});

/** Quand la catégorie change, on propose le repère (modifiable) dans les champs de la ligne. */
function appliquerRepere(ligne) {
  const c = REPERES.categories[ligne.querySelector('[name="categorie"]').value];
  if (!c || !avecReperes) return;
  if (c.deductible != null) ligne.querySelector('[name="deductible"]').value = String(c.deductible * 100).replace(".", ",");
  ligne.querySelector('[name="tvaRecuperable"]').value = c.tvaRecuperable == null ? "" : String(c.tvaRecuperable * 100);
}
form.addEventListener("change", (ev) => {
  if (ev.target.name === "categorie") appliquerRepere(ev.target.closest(".produit"));
  recalculer();
});

function lire() {
  return {
    assujetti: val(form, "assujetti"), tauxImpot: (num(form, "tauxImpot") ?? NaN) / 100,
    depenses: depenses.lire().map((d) => ({ libelle: d.libelle, categorie: d.categorie, ttc: f(d.ttc), tauxTva: pc(d.tauxTva) ?? 0, usagePro: pc(d.usagePro), deductible: pc(d.deductible), tvaRecuperable: pc(d.tvaRecuperable), annees: f(d.annees) ?? 1 })),
  };
}

function recalculer() {
  const e = lire();
  if (e.depenses.some((d) => d.ttc == null || d.deductible == null)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez au moins le prix et la part déductible de chaque dépense.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-depenses"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output, t = o.totaux;
  const h = [];
  h.push(chiffres([
    chiffre("Coût final hypothétique", euros(t.coutFinal), `pour ${euros(t.ttc)} payés`, "chiffre--principal"),
    chiffre("TVA récupérée (hypothèse)", euros(t.tvaRecuperable), `sur ${euros(t.tva)} de TVA`),
    chiffre("Économie d’impôt (hypothèse)", euros(t.economie), "au taux que vous avez indiqué"),
  ]));
  h.push(messages(r.warnings));
  h.push(barres([
    { libelle: "Coût final", valeur: t.coutFinal },
    { libelle: "Économie d’impôt", valeur: t.economie, classe: "barres__barre--b" },
    { libelle: "TVA récupérée", valeur: t.tvaRecuperable, classe: "barres__barre--c" },
  ], euros, `Que deviennent les ${euros(t.ttc)} payés ?`));
  h.push(tableau(["Dépense", "Payé", "TVA récupérée", "Base nette", "Économie", "Coût final", "Par an"],
    o.lignes.map((l) => [esc(l.libelle), euros(l.ttc), euros(l.tvaRecuperable), euros(l.baseNette), euros(l.economie), euros(l.coutFinal), l.annees > 1 ? `${euros(l.economieParAn)} × ${l.annees} ans` : "—"]),
    { pied: ["Total", euros(t.ttc), euros(t.tvaRecuperable), euros(t.baseNette), euros(t.economie), euros(t.coutFinal), ""] }));
  const cats = [...new Set(o.lignes.map((l) => l.categorie))];
  h.push(`<h3 class="resultats__titre">Repères par catégorie${REPERES.valide ? "" : " (à valider par un professionnel)"}</h3><ul>${cats.map((c) => `<li><strong>${esc(REPERES.categories[c].libelle)}</strong> : ${esc(REPERES.categories[c].note)}</li>`).join("")}</ul>
    <p class="note">Repères généraux ${esc(REPERES.version)}, vérifiés le ${REPERES.verifieLe.split("-").reverse().join("/")} (<a href="${esc(REPERES.source.url)}" rel="noopener" target="_blank">${esc(REPERES.source.titre)}</a>). Ils ne disent pas si votre dépense est déductible.</p>`);
  h.push(blocCalcul(r, FORMULES, "calcul sur vos hypothèses ; l’outil ne vérifie pas qu’une dépense est professionnelle ni déductible, et ne remplace pas l’avis de votre comptable.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Coût final hypothétique : ${euros(t.coutFinal)}.`;
}

function exemple() {
  remplirChamps(form, { assujetti: true, tauxImpot: "40" });
  depenses.remplir([
    { libelle: "Ordinateur portable (fictif)", categorie: "materiel", ttc: "1210", tauxTva: "21", usagePro: "80", deductible: "100", tvaRecuperable: "", annees: "3" },
    { libelle: "Repas avec un client (fictif)", categorie: "restaurant", ttc: "90", tauxTva: "12", usagePro: "100", deductible: avecReperes ? "69" : "", tvaRecuperable: avecReperes ? "0" : "", annees: "1" },
    { libelle: "Formation en ligne (fictive)", categorie: "formation", ttc: "242", tauxTva: "21", usagePro: "100", deductible: "100", tvaRecuperable: "", annees: "1" },
  ]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; depenses.remplir([{}]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Expenses", VERSION_MOTEUR);
exemple();
