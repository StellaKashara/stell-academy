// Interface « Stell’ Leasing ». Comparaison économique ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_OFFRES, TYPES } from "./moteurs/leasing.js";
import { num, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, nombre, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { graphiqueDroites } from "./commun/graphique.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const f = (x) => lireNombre(x);
const resoudre = (c) => "err-" + c.replace(/\./g, "-").replace(/-option$/, "-optMontant");

const offres = listeDynamique({
  conteneur: document.getElementById("offres"), boutonAjouter: document.getElementById("ajouter"), max: MAX_OFFRES,
  titre: (i) => `Offre ${i + 1}`, prefixeErreur: "err-offres", onChange: recalculer,
  champs: [
    { nom: "nom", libelle: "Nom", type: "texte" },
    { nom: "type", libelle: "Type", type: "select", options: Object.entries(TYPES) },
    { nom: "dureeMois", libelle: "Durée", type: "nombre", suffixe: "mois" },
    { nom: "prix", libelle: "Prix de l’équipement", type: "nombre", suffixe: "€" },
    { nom: "apport", libelle: "Apport ou 1er loyer majoré", type: "nombre", suffixe: "€" },
    { nom: "mensualite", libelle: "Mensualité ou loyer", type: "nombre", suffixe: "€" },
    { nom: "fraisMensuels", libelle: "Frais par mois (maintenance, assurance…)", type: "nombre", suffixe: "€" },
    { nom: "fraisInitiaux", libelle: "Frais au départ (installation…)", type: "nombre", suffixe: "€" },
    { nom: "optMontant", libelle: "Option d’achat", type: "nombre", suffixe: "€" },
    { nom: "optPct", libelle: "ou option en % du prix", type: "nombre", suffixe: "%" },
    { nom: "leverOption", libelle: "Je lève l’option d’achat", type: "case" },
    { nom: "revente", libelle: "Valeur de revente à la fin", type: "nombre", suffixe: "€", aide: "si l’équipement est à vous" },
  ],
});

function lire() {
  return {
    tauxActualisation: (num(form, "tauxActualisation") ?? 0) / 100,
    offres: offres.lire().map((o) => {
      const om = f(o.optMontant), op = f(o.optPct);
      return { nom: o.nom, type: o.type, dureeMois: f(o.dureeMois), prix: f(o.prix) ?? 0, apport: f(o.apport) ?? 0, mensualite: f(o.mensualite) ?? 0, fraisMensuels: f(o.fraisMensuels) ?? 0, fraisInitiaux: f(o.fraisInitiaux) ?? 0,
        option: om != null ? { montant: om } : op != null ? { pourcentage: op / 100 } : null, leverOption: o.leverOption, revente: f(o.revente) ?? 0 };
    }),
  };
}

function recalculer() {
  const e = lire();
  if (e.offres.some((o) => o.dureeMois == null)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez au moins la durée de chaque offre, puis ses montants.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-offres"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const best = o.offres.filter((x) => x.moinsCher);
  const h = [];
  h.push(chiffres([
    chiffre("Coût le plus faible (valeur actuelle)", esc(best.map((b) => b.nom).join(" = ")), euros(best[0].valeurActuelle), "chiffre--principal"),
    ...o.offres.slice(0, 3).map((x) => chiffre(esc(x.nom), euros(x.coutTotal), `${TYPES[x.type]} · ${euros(x.coutMensuel)} par mois en moyenne`)),
  ]));
  h.push(messages(r.warnings));
  h.push(tableau(["Offre", "Coût total", "Coût mensuel moyen", "Valeur actuelle", "Option payée", "Revente", "Équipement à vous à la fin"],
    o.offres.map((x) => [esc(x.nom), euros(x.coutTotal), euros(x.coutMensuel), euros(x.valeurActuelle), x.option ? euros(x.option) : "—", x.revente ? euros(x.revente) : "—", x.proprietaire ? "Oui" : "Non"])));
  const ids = ["ca", "couts", "fixes", "l4", "l5"];
  const n = Math.max(...o.offres.map((x) => x.dureeMois));
  const tous = o.offres.flatMap((x) => x.cumul.map((c) => c.cumul));
  h.push(`<figure class="figure"><figcaption>Sommes décaissées cumulées</figcaption>`);
  h.push(graphiqueDroites({ xMax: n, yMax: Math.max(1, ...tous), yMin: Math.min(0, ...tous),
    droites: o.offres.map((x, k) => ({ id: ids[k], libelle: x.nom, points: x.cumul.map((c) => [c.mois, c.cumul]) })), intersection: null, reperes: [] },
    { titre: `Graphique des sommes cumulées : ${o.offres.map((x) => `${x.nom} ${euros(x.coutTotal)}`).join(", ")}.`, libelleX: "Mois", formatX: (x) => nombre(x, 0), formatY: (y) => nombre(y, 0) }));
  h.push(`<ul class="legende">${o.offres.map((x, k) => `<li class="legende__${ids[k]}">${esc(x.nom)}</li>`).join("")}</ul></figure>`);
  h.push(blocCalcul(r, FORMULES, "comparaison des montants saisis ; aucune qualification comptable ou fiscale des contrats, aucune recommandation.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Coût le plus faible en valeur actuelle : ${best.map((b) => b.nom).join(" et ")}.`;
}
// Lignes « legende » supplémentaires
const style = document.createElement("style");
style.textContent = ".legende li.legende__l4::before{border-color:var(--lien)} .legende li.legende__l5::before{border-color:var(--erreur)}";
document.head.appendChild(style);

function exemple() {
  remplirChamps(form, { tauxActualisation: "4" });
  offres.remplir([
    { nom: "Achat comptant", type: "achat", dureeMois: "24", prix: "3000", apport: "", mensualite: "", fraisMensuels: "15", fraisInitiaux: "100", optMontant: "", optPct: "", leverOption: false, revente: "900" },
    { nom: "Leasing", type: "leasing", dureeMois: "24", prix: "3000", apport: "300", mensualite: "110", fraisMensuels: "15", fraisInitiaux: "100", optMontant: "", optPct: "5", leverOption: true, revente: "900" },
    { nom: "Renting tout compris", type: "renting", dureeMois: "24", prix: "", apport: "", mensualite: "145", fraisMensuels: "", fraisInitiaux: "", optMontant: "", optPct: "", leverOption: false, revente: "" },
  ]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; offres.remplir([{}]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Leasing", VERSION_MOTEUR);
exemple();
