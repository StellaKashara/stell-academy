// Interface « Stell’ Freelance ». Convention simplifiée ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR } from "./moteurs/freelance.js";
import { val, num, pct, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, nombre, pourcent, remplirChamps, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const resoudre = (c) => "err-" + c.replace(/\./g, "-");

const charges = listeDynamique({
  conteneur: document.getElementById("charges"), boutonAjouter: document.getElementById("ajouter"), max: 20,
  titre: (i) => `Charge ${i + 1}`, prefixeErreur: "err-charges", onChange: recalculer,
  champs: [{ nom: "libelle", libelle: "Libellé", type: "texte" }, { nom: "montant", libelle: "Montant annuel", type: "nombre", suffixe: "€" }],
});

function lire() {
  const occ = String(val(form, "occupations")).split(/[;|]/).map((x) => x.trim()).filter(Boolean).slice(0, 3).map((x) => { const n = lireNombre(x); return n == null || Number.isNaN(n) ? NaN : n / 100; });
  const mj = num(form, "missionJours"), mc = num(form, "missionCouts");
  return {
    revenuNet: num(form, "revenuNet"), tauxPrelevements: pct(form, "tauxPrelevements"), reserve: num(form, "reserve") ?? 0,
    charges: charges.lire().filter((c) => c.montant !== "" || c.libelle !== "").map((c) => ({ libelle: c.libelle, montant: lireNombre(c.montant) ?? 0 })),
    semaines: num(form, "semaines"), joursParSemaine: num(form, "joursParSemaine"), heuresParJour: num(form, "heuresParJour"),
    partNonFacturable: pct(form, "partNonFacturable") ?? 0, occupations: occ,
    mission: mj == null && mc == null ? null : { jours: mj, couts: mc ?? 0 },
  };
}

function recalculer() {
  const e = lire();
  if ([e.revenuNet, e.tauxPrelevements, e.semaines, e.joursParSemaine, e.heuresParJour].some((x) => x == null) || !e.occupations.length) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez le revenu souhaité, le taux de prélèvements estimé, votre temps de travail et au moins un taux d’occupation.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs.map((x) => ({ ...x, champ: x.champ.startsWith("occupations") ? "occupations" : x.champ })), resoudre);
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const s = o.scenarios[0];
  const h = [];
  h.push(chiffres([
    chiffre("Tarif journalier HT", s.tarifJour == null ? "—" : euros(s.tarifJour), `avec ${pourcent(s.occupation)} d’occupation`, "chiffre--principal"),
    chiffre("Tarif horaire HT", s.tarifHeure == null ? "—" : euros(s.tarifHeure), `${nombre(e.heuresParJour)} h facturées par jour`),
    chiffre("Chiffre d’affaires annuel à viser", euros(o.caCible), `soit ${euros(o.caCible / 12)} par mois`),
    chiffre("Jours facturables par an", nombre(s.joursFacturables, 1), `soit ${nombre(s.joursParMois, 1)} par mois`),
    chiffre("Prélèvements estimés", euros(o.prelevements), "selon votre taux"),
  ]));
  h.push(messages(r.warnings));
  h.push(`<h3 class="resultats__titre">Selon votre taux d’occupation</h3>`);
  h.push(tableau(["Occupation", "Jours facturables / an", "Tarif jour HT", "Tarif heure HT"], o.scenarios.map((x) => [pourcent(x.occupation), nombre(x.joursFacturables, 1), euros(x.tarifJour), euros(x.tarifHeure)])));
  h.push(tableau(["Décomposition du CA cible", "Montant annuel"], [
    ["Charges professionnelles", euros(o.totalCharges)], ["Réserve", euros(e.reserve)], ["Revenu net souhaité", euros(e.revenuNet)], ["Prélèvements estimés", euros(o.prelevements)],
  ], { pied: ["Chiffre d’affaires cible", euros(o.caCible)] }));
  if (o.mission) {
    h.push(`<h3 class="resultats__titre">Votre mission de ${nombre(e.mission.jours)} jours</h3>`);
    h.push(tableau(["Occupation", "Prix de la mission HT", "Après coûts de mission", "Missions nécessaires par an"], o.mission.map((m) => [pourcent(m.occupation), euros(m.prix), euros(m.revenu), m.missionsNecessaires ?? "—"])));
  }
  h.push(blocCalcul(r, FORMULES, "convention simplifiée avec un taux de prélèvements que vous saisissez ; ce n’est ni un calcul d’impôt, ni un calcul de cotisations sociales. Montants HT.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Tarif journalier : ${euros(s.tarifJour)} HT, tarif horaire ${euros(s.tarifHeure)} HT.`;
}

function exemple() {
  remplirChamps(form, { revenuNet: "30000", tauxPrelevements: "40", reserve: "5000", semaines: "50", joursParSemaine: "5", heuresParJour: "7", partNonFacturable: "40", occupations: "75 ; 90 ; 100", missionJours: "5", missionCouts: "300" });
  charges.remplir([{ libelle: "Logiciels et matériel", montant: "2000" }, { libelle: "Assurances", montant: "1200" }, { libelle: "Bureau et déplacements", montant: "1800" }]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => {
  if (!confirmerEffacement()) return;
  form.querySelectorAll('input[type="text"]').forEach((i) => { i.value = ""; }); charges.remplir([{}]); recalculer();
});
brancherPDF(document.getElementById("pdf"), "Stell’ Freelance", VERSION_MOTEUR);
exemple();
