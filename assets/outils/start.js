// Interface « Stell’ Start ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, CATEGORIES, SECTEURS, MAX_LIGNES } from "./moteurs/start.js";
import { val, num, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, barres, blocCalcul, brancherPDF, euros, pourcent, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const resoudre = (c) => "err-" + c.replace(/\./g, "-");
const TYPES = { propres: "Fonds propres", emprunt: "Emprunt", aide: "Aide (hypothétique)" };

const depenses = listeDynamique({
  conteneur: document.getElementById("depenses"), boutonAjouter: document.getElementById("ajouter-depense"), max: MAX_LIGNES,
  titre: (i) => `Dépense ${i + 1}`, prefixeErreur: "err-depenses", onChange: recalculer,
  champs: [
    { nom: "libelle", libelle: "Libellé", type: "texte" },
    { nom: "categorie", libelle: "Catégorie", type: "select", options: Object.entries(CATEGORIES) },
    { nom: "montant", libelle: "Montant", type: "nombre", suffixe: "€" },
    { nom: "moment", libelle: "Quand", type: "select", options: [["avant", "avant le lancement"], ["apres", "après le lancement"]] },
  ],
});
const financements = listeDynamique({
  conteneur: document.getElementById("financements"), boutonAjouter: document.getElementById("ajouter-financement"), max: 10, min: 0,
  titre: (i) => `Financement ${i + 1}`, prefixeErreur: "err-financements", onChange: recalculer,
  champs: [
    { nom: "libelle", libelle: "Libellé", type: "texte" },
    { nom: "type", libelle: "Type", type: "select", options: Object.entries(TYPES) },
    { nom: "montant", libelle: "Montant", type: "nombre", suffixe: "€" },
  ],
});

function lire() {
  return {
    secteur: val(form, "secteur"),
    depenses: depenses.lire().map((d) => ({ libelle: d.libelle, categorie: d.categorie, montant: lireNombre(d.montant), moment: d.moment })),
    chargesMensuelles: num(form, "chargesMensuelles"), moisReserve: num(form, "moisReserve"),
    financements: financements.lire().map((f) => ({ libelle: f.libelle, type: f.type, montant: lireNombre(f.montant) ?? 0 })),
    coefficients: { minimal: num(form, "c-minimal") ?? 0.8, intermediaire: num(form, "c-intermediaire") ?? 1, ambitieux: num(form, "c-ambitieux") ?? 1.3 },
  };
}

function recalculer() {
  const e = lire();
  if (e.chargesMensuelles == null || e.moisReserve == null || e.depenses.some((d) => d.montant == null)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez le montant de chaque dépense (0 accepté), vos charges mensuelles et le nombre de mois de réserve.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre);
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const h = [];
  h.push(chiffres([
    chiffre(o.ecart > 0 ? "Il manque" : "Financement couvert", euros(Math.abs(o.ecart)), o.ecart > 0 ? "écart à combler" : "marge par rapport au besoin", "chiffre--principal" + (o.ecart > 0 ? " chiffre--negatif" : "")),
    chiffre("Besoin total", euros(o.besoin), "dépenses + réserve"),
    chiffre("Dépenses de lancement", euros(o.lancement), `${euros(o.avant)} avant · ${euros(o.apres)} après`),
    chiffre("Réserve", euros(o.reserve), `${e.moisReserve} mois de charges`),
    chiffre("Financements prévus", euros(o.totalFinancements), ""),
  ]));
  h.push(messages(r.warnings));
  if (o.parCategorie.length) h.push(barres(o.parCategorie.map((c) => ({ libelle: c.libelle, valeur: c.montant })), euros, "Répartition des dépenses de lancement"));
  h.push(barres(o.parType.map((t, i) => ({ libelle: TYPES[t.type], valeur: t.montant, classe: ["", "barres__barre--b", "barres__barre--c"][i] })), euros, "Financements par type"));
  h.push(`<h3 class="resultats__titre">Trois scénarios</h3>`);
  h.push(tableau(["Scénario", "Coefficient", "Besoin", "Écart"], [["minimal", "Minimal"], ["intermediaire", "Intermédiaire"], ["ambitieux", "Ambitieux"]].map(([k, l]) => [l, `× ${o.scenarios[k].coefficient}`, euros(o.scenarios[k].besoin), euros(o.scenarios[k].ecart)])));
  h.push(`<h3 class="resultats__titre">Liste de préparation · ${esc(SECTEURS[o.secteur].libelle)}</h3><p class="note">Liste générale et non exhaustive, à adapter. Les cases cochées ne sont pas enregistrées.</p>`);
  h.push(`<ul class="liste-cases">${o.checklist.map((c, i) => `<li><label class="case"><input type="checkbox" name="check-${i}"> ${esc(c)}</label></li>`).join("")}</ul>`);
  h.push(blocCalcul(r, FORMULES, "outil de préparation ; ce n’est pas un plan financier légal et aucune aide n’est garantie.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = o.ecart > 0 ? `Besoin ${euros(o.besoin)}, il manque ${euros(o.ecart)}.` : `Besoin ${euros(o.besoin)}, couvert par les financements prévus.`;
}

function modele() {
  depenses.remplir(SECTEURS[val(form, "secteur")].categories.map((c) => ({ libelle: CATEGORIES[c], categorie: c, montant: "0", moment: "avant" })));
  recalculer();
}
function exemple() {
  remplirChamps(form, { secteur: "services", chargesMensuelles: "1000", moisReserve: "3", "c-minimal": "0,8", "c-intermediaire": "1", "c-ambitieux": "1,3" });
  depenses.remplir([
    { libelle: "Ordinateur et logiciels", categorie: "materiel", montant: "2500", moment: "avant" },
    { libelle: "Site internet et cartes de visite", categorie: "marketing", montant: "1500", moment: "avant" },
    { libelle: "Assurance professionnelle", categorie: "assurances", montant: "600", moment: "avant" },
    { libelle: "Formation complémentaire", categorie: "autres", montant: "400", moment: "apres" },
  ]);
  financements.remplir([{ libelle: "Épargne personnelle", type: "propres", montant: "6000" }]);
  recalculer();
}
// Les cases de la liste de préparation ne déclenchent pas de recalcul.
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("modele").addEventListener("click", modele);
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => {
  if (!confirmerEffacement()) return;
  remplirChamps(form, { chargesMensuelles: "", moisReserve: "" }); depenses.remplir([{}]); financements.remplir([]); recalculer();
});
brancherPDF(document.getElementById("pdf"), "Stell’ Start", VERSION_MOTEUR);
exemple();
