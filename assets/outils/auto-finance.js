// Interface « Stell’ Auto Finance ». Coût total sur hypothèses ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_VEHICULES, CATEGORIES, MOTORISATIONS, FINANCEMENTS, MODULE_FISCAL } from "./moteurs/auto-finance.js";
import { num, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, nombre, esc, barres, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { graphiqueDroites } from "./commun/graphique.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const f = (x) => lireNombre(x);
const pc = (x) => { const n = f(x); return n == null ? null : n / 100; };
const CORR = { credit: "creditMontant", option: "optionMontant" };
const resoudre = (c) => { const m = c.match(/^vehicules\.(\d+)\.(\w+)$/); return m ? `err-vehicules-${m[1]}-${CORR[m[2]] || m[2]}` : "err-" + c; };

const vehicules = listeDynamique({
  conteneur: document.getElementById("vehicules"), boutonAjouter: document.getElementById("ajouter"), max: MAX_VEHICULES,
  titre: (i) => `Véhicule ${i + 1}`, prefixeErreur: "err-vehicules", onChange: recalculer,
  champs: [
    { nom: "nom", libelle: "Nom", type: "texte" },
    { nom: "categorie", libelle: "Catégorie", type: "select", options: Object.entries(CATEGORIES) },
    { nom: "motorisation", libelle: "Motorisation", type: "select", options: Object.entries(MOTORISATIONS) },
    { nom: "financement", libelle: "Financement", type: "select", options: Object.entries(FINANCEMENTS) },
    { nom: "prix", libelle: "Prix du véhicule", type: "nombre", suffixe: "€" },
    { nom: "fraisInitiaux", libelle: "Frais de départ", type: "nombre", suffixe: "€", aide: "immatriculation, taxe de mise en circulation…" },
    { nom: "apport", libelle: "Acompte ou 1er loyer majoré", type: "nombre", suffixe: "€", aide: "leasing, renting" },
    { nom: "creditMontant", libelle: "Montant emprunté", type: "nombre", suffixe: "€" },
    { nom: "creditTaux", libelle: "Taux du crédit", type: "nombre", suffixe: "%" },
    { nom: "creditMois", libelle: "Durée du crédit", type: "nombre", suffixe: "mois" },
    { nom: "loyerMensuel", libelle: "Loyer mensuel", type: "nombre", suffixe: "€", aide: "leasing, renting" },
    { nom: "optionMontant", libelle: "Option d’achat", type: "nombre", suffixe: "€" },
    { nom: "optionLevee", libelle: "Je lève l’option à la fin", type: "case" },
    { nom: "consommation", libelle: "Consommation /100 km", type: "nombre", aide: "L, kWh ou kg selon la motorisation" },
    { nom: "prixEnergie", libelle: "Prix de l’énergie", type: "nombre", suffixe: "€", aide: "par litre, kWh ou kg" },
    { nom: "entretienAn", libelle: "Entretien et pneus par an", type: "nombre", suffixe: "€" },
    { nom: "assuranceAn", libelle: "Assurance par an", type: "nombre", suffixe: "€" },
    { nom: "taxesAn", libelle: "Taxes par an", type: "nombre", suffixe: "€", aide: "taxe de circulation…" },
    { nom: "autresAn", libelle: "Autres frais par an", type: "nombre", suffixe: "€", aide: "parking, contrôle…" },
    { nom: "revente", libelle: "Valeur de revente à la fin", type: "nombre", suffixe: "€", aide: "si le véhicule est à vous" },
  ],
});

function lire() {
  return {
    annees: num(form, "annees"), kmAn: num(form, "kmAn"), hausseEnergie: (num(form, "hausseEnergie") ?? 0) / 100,
    scenarios: {
      pessimiste: { energie: (num(form, "pEnergie") ?? 20) / 100, entretien: (num(form, "pEntretien") ?? 15) / 100, revente: -(num(form, "pRevente") ?? 20) / 100 },
      optimiste: { energie: -(num(form, "oEnergie") ?? 10) / 100, entretien: -(num(form, "oEntretien") ?? 10) / 100, revente: (num(form, "oRevente") ?? 10) / 100 },
    },
    vehicules: vehicules.lire().map((v) => {
      const cm = f(v.creditMontant), om = f(v.optionMontant);
      return {
        nom: v.nom, categorie: v.categorie, motorisation: v.motorisation, financement: v.financement,
        prix: f(v.prix), fraisInitiaux: f(v.fraisInitiaux) ?? 0, apport: f(v.apport) ?? 0,
        credit: v.financement === "credit" ? { montant: cm, taux: pc(v.creditTaux) ?? 0, mois: f(v.creditMois) } : null,
        loyerMensuel: f(v.loyerMensuel), option: om != null ? { montant: om, levee: v.optionLevee } : null,
        consommation: f(v.consommation) ?? 0, prixEnergie: f(v.prixEnergie) ?? 0,
        entretienAn: f(v.entretienAn) ?? 0, assuranceAn: f(v.assuranceAn) ?? 0, taxesAn: f(v.taxesAn) ?? 0, autresAn: f(v.autresAn) ?? 0, revente: f(v.revente) ?? 0,
      };
    }),
  };
}

function recalculer() {
  const e = lire();
  if (e.annees == null || e.kmAn == null) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez la durée de détention et les kilomètres par an.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-vehicules"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output, best = o.vehicules.filter((v) => v.moinsCher), v0 = o.vehicules[0];
  const h = [];
  h.push(chiffres([
    chiffre(`Coût total le plus bas sur ${o.annees} an${o.annees > 1 ? "s" : ""}`, euros(best[0].tco), esc(best.map((b) => b.nom).join(" = ")), "chiffre--principal"),
    ...o.vehicules.slice(0, 3).map((v) => chiffre(esc(v.nom), euros(v.tco), `${euros(v.parMois)} par mois${v.parKm != null ? ` · ${nombre(v.parKm, 3)} € par km` : ""}`)),
  ]));
  h.push(messages(r.warnings));
  h.push(tableau(["Véhicule", "Financement", "Coût total", "Par mois", "Par km", "Énergie an 1", "Pessimiste", "Optimiste", "À vous à la fin"],
    o.vehicules.map((v) => [esc(v.nom), esc(FINANCEMENTS[v.financement]), euros(v.tco), euros(v.parMois), v.parKm == null ? "—" : `${nombre(v.parKm, 3)} €`, euros(v.energieAn1), euros(v.scenarios.pessimiste), euros(v.scenarios.optimiste), v.proprietaire ? "Oui" : "Non"])));
  const rp = v0.repartition;
  h.push(barres([
    { libelle: "Départ (prix, apport, frais)", valeur: rp.depart },
    { libelle: "Crédit, loyers, option", valeur: rp.financement, classe: "barres__barre--b" },
    { libelle: "Énergie", valeur: rp.energie, classe: "barres__barre--c" },
    { libelle: "Entretien", valeur: rp.entretien },
    { libelle: "Assurance, taxes, autres", valeur: rp.autres, classe: "barres__barre--b" },
    { libelle: "Revente", valeur: rp.revente },
  ], euros, `Composition du coût total — ${v0.nom}`));
  const ids = ["ca", "couts", "fixes", "l4", "l5"];
  const tous = o.vehicules.flatMap((v) => v.cumul.map((c) => c.cumul));
  h.push(`<figure class="figure"><figcaption>Sommes dépensées cumulées (revente déduite la dernière année)</figcaption>`);
  h.push(graphiqueDroites({ xMax: o.annees, yMax: Math.max(1, ...tous), yMin: Math.min(0, ...tous), droites: o.vehicules.map((v, k) => ({ id: ids[k], libelle: v.nom, points: v.cumul.map((c) => [c.annee, c.cumul]) })), intersection: null, reperes: [] },
    { titre: `Coûts cumulés : ${o.vehicules.map((v) => `${v.nom} ${euros(v.tco)}`).join(", ")}.`, libelleX: "Années", formatX: (x) => nombre(x, 0), formatY: (y) => nombre(y, 0) }));
  h.push(`<ul class="legende">${o.vehicules.map((v, k) => `<li class="legende__${ids[k]}">${esc(v.nom)}</li>`).join("")}</ul></figure>`);
  h.push(`<h3 class="resultats__titre">Année par année — ${esc(v0.nom)}</h3>`);
  h.push(tableau(["Année", "Énergie", "Financement", "Entretien et frais", "Total"], v0.flux.map((x) => [String(x.annee), euros(x.energie), euros(x.financement), euros(x.usage), euros(x.total)])));
  h.push(`<p class="message message--alerte">Fiscalité (avantage de toute nature, déductibilité, TVA) : non calculée. ${esc(MODULE_FISCAL.raison)} Votre comptable peut vous renseigner.</p>`);
  h.push(blocCalcul(r, FORMULES, "comparaison économique sur vos hypothèses ; aucune fiscalité, aucune offre, aucune recommandation de véhicule ou de financement.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Coût total le plus bas : ${best.map((b) => b.nom).join(" et ")}, ${euros(best[0].tco)}.`;
}
const style = document.createElement("style");
style.textContent = ".legende li.legende__l4::before{border-color:var(--lien)} .legende li.legende__l5::before{border-color:var(--erreur)}";
document.head.appendChild(style);

function exemple() {
  remplirChamps(form, { annees: "5", kmAn: "15000", hausseEnergie: "2", pEnergie: "20", pEntretien: "15", pRevente: "20", oEnergie: "10", oEntretien: "10", oRevente: "10" });
  vehicules.remplir([
    { nom: "Citadine essence (fictive)", categorie: "neuf", motorisation: "essence", financement: "achat", prix: "20000", fraisInitiaux: "600", consommation: "6", prixEnergie: "1,80", entretienAn: "500", assuranceAn: "700", taxesAn: "250", autresAn: "", revente: "8000" },
    { nom: "Citadine électrique en crédit (fictive)", categorie: "neuf", motorisation: "electrique", financement: "credit", prix: "28000", fraisInitiaux: "300", creditMontant: "20000", creditTaux: "4", creditMois: "60", consommation: "16", prixEnergie: "0,35", entretienAn: "300", assuranceAn: "800", taxesAn: "100", autresAn: "", revente: "11000" },
    { nom: "Renting tout compris (fictif)", categorie: "neuf", motorisation: "hybride", financement: "renting", apport: "1000", loyerMensuel: "450", consommation: "5", prixEnergie: "1,80", entretienAn: "", assuranceAn: "", taxesAn: "", autresAn: "", revente: "" },
  ]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; vehicules.remplir([{}]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Auto Finance", VERSION_MOTEUR);
exemple();
