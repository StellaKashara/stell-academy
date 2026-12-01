// Interface « Stell’ Cash Flow ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_LIGNES } from "./moteurs/cash-flow.js";
import { val, num, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, nombre, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { graphiqueDroites } from "./commun/graphique.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const resoudre = (c) => "err-" + c.replace(/\./g, "-");
const f = (x) => lireNombre(x);
const p100 = (x) => { const n = lireNombre(x); return n == null || Number.isNaN(n) ? 0 : n / 100; };

const lignes = listeDynamique({
  conteneur: document.getElementById("lignes"), boutonAjouter: document.getElementById("ajouter"), max: MAX_LIGNES,
  titre: (i) => `Ligne ${i + 1}`, prefixeErreur: "err-lignes", onChange: recalculer,
  champs: [
    { nom: "libelle", libelle: "Libellé", type: "texte" },
    { nom: "sens", libelle: "Type", type: "select", options: [["recette", "Recette"], ["depense", "Dépense"]] },
    { nom: "frequence", libelle: "Fréquence", type: "select", options: [["mensuelle", "chaque mois"], ["trimestrielle", "chaque trimestre"], ["annuelle", "chaque année"], ["ponctuelle", "une seule fois"]] },
    { nom: "montant", libelle: "Montant", type: "nombre", suffixe: "€" },
    { nom: "moisDebut", libelle: "Mois de départ", type: "nombre", defaut: "1" },
    { nom: "moisFin", libelle: "Mois de fin", type: "nombre", aide: "facultatif" },
    { nom: "delaiJours", libelle: "Délai de paiement", type: "nombre", suffixe: "jours" },
    { nom: "variation", libelle: "Évolution par période", type: "nombre", suffixe: "%", aide: "facultatif" },
  ],
});

function lire() {
  return {
    horizon: Number(val(form, "horizon")), soldeInitial: num(form, "soldeInitial"), seuil: num(form, "seuil") ?? 0, retardClients: num(form, "retardClients") ?? 0,
    lignes: lignes.lire().map((l) => ({ libelle: l.libelle, sens: l.sens, frequence: l.frequence, montant: f(l.montant), moisDebut: f(l.moisDebut), moisFin: f(l.moisFin), delaiJours: f(l.delaiJours) ?? 0, variation: p100(l.variation) })),
    scenarios: { pessimiste: { recettes: p100(val(form, "pess-rec")), depenses: p100(val(form, "pess-dep")) }, optimiste: { recettes: p100(val(form, "opt-rec")), depenses: p100(val(form, "opt-dep")) } },
  };
}

function recalculer() {
  const e = lire();
  if (e.soldeInitial == null || e.lignes.some((l) => l.montant == null || l.moisDebut == null)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez la trésorerie de départ, puis pour chaque ligne un montant et un mois de départ.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-lignes"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const h = [];
  h.push(chiffres([
    chiffre(o.manque > 0 ? "Manque de trésorerie estimé" : "Aucun manque", euros(o.manque), `par rapport au seuil de ${euros(o.seuil)}`, "chiffre--principal" + (o.manque > 0 ? " chiffre--negatif" : "")),
    chiffre("Solde le plus bas", euros(o.minimum), `au mois ${o.moisMinimum}`, o.minimum < 0 ? "chiffre--negatif" : ""),
    chiffre("Solde en fin de période", euros(o.soldeFinal), `après ${o.horizon} mois`),
    chiffre("Mois sous le seuil", String(o.moisSousSeuil.length), o.moisSousSeuil.length ? `mois ${o.moisSousSeuil.join(", ")}` : ""),
  ]));
  h.push(messages(r.warnings));
  const sc = o.scenarios;
  const pts = (s) => [[0, o.soldeInitial], ...s.mois.map((m) => [m.mois, m.solde])];
  const tous = [sc.pessimiste, sc.intermediaire, sc.optimiste].flatMap((s) => s.mois.map((m) => m.solde)).concat([o.soldeInitial, o.seuil]);
  h.push(`<figure class="figure"><figcaption>Solde de trésorerie en fin de mois</figcaption>`);
  h.push(graphiqueDroites({
    xMax: o.horizon, yMax: Math.max(1, ...tous), yMin: Math.min(0, ...tous),
    droites: [
      { id: "ca", libelle: "Intermédiaire", points: pts(sc.intermediaire) },
      { id: "couts", libelle: "Optimiste", points: pts(sc.optimiste) },
      { id: "fixes", libelle: "Pessimiste", points: pts(sc.pessimiste) },
      { id: "seuil", libelle: "Seuil", points: [[0, o.seuil], [o.horizon, o.seuil]] },
    ], intersection: null, reperes: [],
  }, { titre: `Graphique : le solde intermédiaire va de ${euros(o.soldeInitial)} à ${euros(o.soldeFinal)}, avec un minimum de ${euros(o.minimum)} au mois ${o.moisMinimum}.`, libelleX: "Mois", formatX: (x) => nombre(x, 0), formatY: (y) => nombre(y, 0) }));
  h.push(`<ul class="legende"><li class="legende__ca">Intermédiaire</li><li class="legende__couts">Optimiste</li><li class="legende__fixes">Pessimiste</li><li class="legende__seuil">Seuil d’alerte</li></ul></figure>`);
  h.push(`<h3 class="resultats__titre">Tableau mensuel (scénario intermédiaire)</h3>`);
  h.push(tableau(["Mois", "Encaissements", "Décaissements", "Solde du mois", "Trésorerie"], o.mois.map((m) => [String(m.mois), euros(m.encaissements), euros(m.decaissements), euros(m.net), m.solde < o.seuil ? `<strong>${euros(m.solde)}</strong>` : euros(m.solde)])));
  h.push(tableau(["Scénario", "Solde le plus bas", "Solde final", "Manque"], [["Pessimiste", sc.pessimiste], ["Intermédiaire", sc.intermediaire], ["Optimiste", sc.optimiste]].map(([n, s]) => [n, euros(s.minimum), euros(s.soldeFinal), euros(s.manque)])));
  h.push(blocCalcul(r, FORMULES, "prévision fondée sur vos hypothèses ; ce n’est ni une comptabilité, ni un plan financier, ni un avis de financement.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = o.manque > 0 ? `Manque de trésorerie estimé : ${euros(o.manque)}.` : "Pas de manque de trésorerie sur la période.";
}

function exemple() {
  remplirChamps(form, { horizon: "12", soldeInitial: "1000", seuil: "0", retardClients: "0", "pess-rec": "-15", "pess-dep": "5", "opt-rec": "10", "opt-dep": "0" });
  lignes.remplir([
    { libelle: "Ventes", sens: "recette", frequence: "mensuelle", montant: "2500", moisDebut: "2", moisFin: "", delaiJours: "30", variation: "2" },
    { libelle: "Loyer", sens: "depense", frequence: "mensuelle", montant: "800", moisDebut: "1", moisFin: "", delaiJours: "0", variation: "" },
    { libelle: "Rémunération", sens: "depense", frequence: "mensuelle", montant: "1200", moisDebut: "1", moisFin: "", delaiJours: "0", variation: "" },
    { libelle: "Matériel", sens: "depense", frequence: "ponctuelle", montant: "1500", moisDebut: "1", moisFin: "", delaiJours: "0", variation: "" },
    { libelle: "Assurance", sens: "depense", frequence: "annuelle", montant: "600", moisDebut: "3", moisFin: "", delaiJours: "0", variation: "" },
  ]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; form.querySelectorAll('input[type="text"]').forEach((i) => { i.value = ""; }); lignes.remplir([{}]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Cash Flow", VERSION_MOTEUR);
exemple();
