// Interface « Stell’ Saving ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_OBJECTIFS, FREQUENCES } from "./moteurs/saving.js";
import { lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, nombre, pourcent, esc, confirmerEffacement } from "./commun/ui.js";
import { graphiqueDroites } from "./commun/graphique.js";
import { brancherMonnaie } from "./commun/monnaie.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const resoudre = (c) => "err-" + c.replace(/\./g, "-");
const f = (x) => lireNombre(x);
const p100 = (x) => { const n = lireNombre(x); return n == null || Number.isNaN(n) ? n : n / 100; };

const objectifs = listeDynamique({
  conteneur: document.getElementById("objectifs"), boutonAjouter: document.getElementById("ajouter"), max: MAX_OBJECTIFS,
  titre: (i) => `Objectif ${i + 1}`, prefixeErreur: "err-objectifs", onChange: recalculer,
  champs: [
    { nom: "nom", libelle: "Nom de l’objectif", type: "texte" },
    { nom: "mode", libelle: "Je veux calculer", type: "select", options: [["effort", "combien verser"], ["capital", "le capital final"], ["reserve", "une réserve de sécurité"]] },
    { nom: "cible", libelle: "Montant à atteindre", type: "nombre", suffixe: "€", aide: "si « combien verser »" },
    { nom: "versement", libelle: "Versement prévu", type: "nombre", suffixe: "€", aide: "si « capital final »" },
    { nom: "depensesMensuelles", libelle: "Dépenses mensuelles", type: "nombre", suffixe: "€", aide: "si « réserve »" },
    { nom: "moisDepenses", libelle: "Nombre de mois", type: "nombre", aide: "si « réserve »" },
    { nom: "capitalInitial", libelle: "Capital de départ", type: "nombre", suffixe: "€" },
    { nom: "duree", libelle: "Durée", type: "nombre", suffixe: "mois" },
    { nom: "frequence", libelle: "Versements", type: "select", options: Object.entries(FREQUENCES).map(([k, v]) => [k, v.libelle]) },
    { nom: "rendement", libelle: "Rendement annuel supposé", type: "nombre", suffixe: "%" },
    { nom: "inflation", libelle: "Inflation annuelle supposée", type: "nombre", suffixe: "%" },
    { nom: "priorite", libelle: "Priorité (1 = la plus haute)", type: "nombre" },
  ],
});

function lire() {
  return {
    objectifs: objectifs.lire().map((o, i) => {
      const reserve = o.mode === "reserve";
      return {
        nom: o.nom, mode: reserve ? "effort" : o.mode,
        cible: reserve ? null : f(o.cible), versement: f(o.versement),
        moisDepenses: reserve ? f(o.moisDepenses) : null, depensesMensuelles: reserve ? f(o.depensesMensuelles) : null,
        capitalInitial: f(o.capitalInitial) ?? 0, duree: f(o.duree), frequence: o.frequence,
        rendement: p100(o.rendement) ?? 0, inflation: p100(o.inflation) ?? 0, priorite: f(o.priorite) ?? i + 1,
      };
    }),
  };
}

function recalculer() {
  const e = lire();
  if (e.objectifs.some((o) => o.duree == null || (o.mode === "effort" && o.cible == null && o.moisDepenses == null) || (o.mode === "capital" && o.versement == null))) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez pour chaque objectif la durée, et selon votre choix le montant à atteindre, le versement prévu ou vos dépenses mensuelles.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-objectifs"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const h = [];
  const p = o.objectifs[0];
  h.push(chiffres([
    chiffre(p.mode === "effort" ? `À verser · ${esc(p.nom)}` : `Capital final · ${esc(p.nom)}`,
      p.mode === "effort" ? (p.versement == null ? "—" : euros(p.versement)) : euros(p.capitalFinal),
      p.mode === "effort" ? FREQUENCES[p.frequence].libelle : `après ${p.n} versements`, "chiffre--principal"),
    chiffre("Effort mensuel total", euros(o.effortMensuelTotal), "tous objectifs, ramené au mois"),
    chiffre("Total versé", euros(p.totalVerse), esc(p.nom)),
    chiffre("Intérêts (hypothétiques)", euros(p.interets), esc(p.nom), p.interets < 0 ? "chiffre--negatif" : ""),
    chiffre("En valeur d’aujourd’hui", euros(p.valeurReelle), `inflation supposée ${pourcent(p.inflation)}`),
  ]));
  h.push(messages(r.warnings));
  h.push(tableau(["Priorité · objectif", "Cible", "Versement", "Capital final", "Atteint ?"],
    o.objectifs.map((x) => [`${x.priorite} · ${esc(x.nom)}`, x.cible == null ? "—" : euros(x.cible), x.versement == null ? "—" : `${euros(x.versement)} ${FREQUENCES[x.frequence].libelle}`, euros(x.capitalFinal), x.atteint == null ? "—" : x.atteint ? "Oui" : "Non"])));
  // Graphique : évolution du capital du premier objectif
  const ev = p.evolution;
  const m = FREQUENCES[p.frequence].parAn;
  const xMax = Math.max(1, ev[ev.length - 1].periode / m);
  const yMax = Math.max(1, ...ev.map((x) => Math.max(x.capital, x.verse)));
  h.push(`<figure class="figure"><figcaption>Évolution du capital · ${esc(p.nom)}</figcaption>`);
  h.push(graphiqueDroites({
    xMax, yMax,
    droites: [
      { id: "ca", libelle: "Capital", points: ev.map((x) => [x.periode / m, x.capital]) },
      { id: "fixes", libelle: "Sommes versées", points: ev.map((x) => [x.periode / m, x.verse]) },
    ],
    intersection: null, reperes: [],
  }, { titre: `Graphique : le capital passe de ${euros(ev[0].capital)} à ${euros(p.capitalFinal)} en ${nombre(xMax, 1)} ans.`, libelleX: "Années", formatX: (x) => nombre(x, 1), formatY: (y) => nombre(y, 0) }));
  h.push(`<ul class="legende"><li class="legende__ca">Capital</li><li class="legende__fixes">Sommes versées</li></ul>`);
  h.push(`<details class="details"><summary>Voir les données du graphique</summary>${tableau(["Année", "Sommes versées", "Capital"], ev.map((x) => [nombre(x.periode / m, 1), euros(x.verse), euros(x.capital)]))}</details></figure>`);
  h.push(blocCalcul(r, FORMULES, "outil pédagogique ; aucun rendement n’est garanti et aucun placement n’est recommandé. Frais et impôts non pris en compte.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = p.mode === "effort" ? `${p.nom} : verser ${euros(p.versement ?? 0)} ${FREQUENCES[p.frequence].libelle}.` : `${p.nom} : capital final ${euros(p.capitalFinal)}.`;
}

function exemple() {
  objectifs.remplir([
    { nom: "Voyage", mode: "effort", cible: "20000", capitalInitial: "2000", duree: "60", frequence: "mois", rendement: "0", inflation: "2", priorite: "2" },
    { nom: "Réserve de sécurité", mode: "reserve", depensesMensuelles: "1200", moisDepenses: "3", capitalInitial: "500", duree: "24", frequence: "mois", rendement: "1", inflation: "2", priorite: "1" },
  ]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; objectifs.remplir([{}]); recalculer(); });
brancherMonnaie({ outil: "saving", form: document.getElementById("form"), zone: document.querySelector(".outil"), onChange: recalculer });
brancherPDF(document.getElementById("pdf"), "Stell’ Saving", VERSION_MOTEUR);
exemple();
