// Interface « Stell’ Salary ». Estimation pédagogique ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_HYPOTHESES, PROFILS, REPERES, reperesDisponibles } from "./moteurs/salary.js";
import { lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, pourcent, esc, barres, confirmerEffacement } from "./commun/ui.js";
import { aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const f = (x) => lireNombre(x);
const avecReperes = reperesDisponibles(aujourdhui());
const fr = (x) => String(Math.round(x * 10000) / 100).replace(".", ",");
const resoudre = (c) => "err-" + c.replace(/\./g, "-");

const hypotheses = listeDynamique({
  conteneur: document.getElementById("hypotheses"), boutonAjouter: document.getElementById("ajouter"), max: MAX_HYPOTHESES,
  titre: (i) => `Hypothèse ${i + 1}`, prefixeErreur: "err-hypotheses", onChange: recalculer,
  champs: [
    { nom: "nom", libelle: "Nom", type: "texte" },
    { nom: "profil", libelle: "Profil", type: "select", options: Object.entries(PROFILS) },
    { nom: "sens", libelle: "Je pars du", type: "select", options: [["brut", "Brut mensuel (temps plein)"], ["net", "Net mensuel visé"]] },
    { nom: "montant", libelle: "Montant", type: "nombre", suffixe: "€" },
    { nom: "fraction", libelle: "Temps de travail", type: "nombre", suffixe: "%", defaut: "100", aide: "pour un brut temps plein" },
    { nom: "onss", libelle: "Cotisations personnelles", type: "nombre", suffixe: "%" },
    { nom: "precompte", libelle: "Précompte (taux hypothétique)", type: "nombre", suffixe: "%" },
    { nom: "avantagesImposables", libelle: "Avantages imposables par mois", type: "nombre", suffixe: "€", aide: "ex. voiture : montant indiqué par l’employeur" },
    { nom: "autresRetenues", libelle: "Autres retenues par mois", type: "nombre", suffixe: "€", aide: "part personnelle des chèques-repas…" },
    { nom: "elementsNets", libelle: "Éléments nets par mois", type: "nombre", suffixe: "€", aide: "frais propres, transport…" },
    { nom: "patronal", libelle: "Charges patronales", type: "nombre", suffixe: "%" },
    { nom: "avantagesEmployeur", libelle: "Avantages payés par l’employeur", type: "nombre", suffixe: "€", aide: "par mois : chèques-repas, assurances…" },
  ],
});

function appliquerRepere(ligne) {
  const r = REPERES.profils[ligne.querySelector('[name="profil"]').value];
  if (!r || !avecReperes) return;
  ligne.querySelector('[name="onss"]').value = fr(r.onssPersonnel);
  ligne.querySelector('[name="patronal"]').value = fr(r.patronal);
}
form.addEventListener("change", (ev) => { if (ev.target.name === "profil") appliquerRepere(ev.target.closest(".produit")); recalculer(); });

const pc = (x) => (f(x) ?? NaN) / 100;
function lire() {
  return { hypotheses: hypotheses.lire().map((h) => ({ nom: h.nom, profil: h.profil, sens: h.sens, montant: f(h.montant), fraction: (f(h.fraction) ?? 100) / 100, onss: pc(h.onss), precompte: pc(h.precompte), patronal: pc(h.patronal),
    avantagesImposables: f(h.avantagesImposables) ?? 0, autresRetenues: f(h.autresRetenues) ?? 0, elementsNets: f(h.elementsNets) ?? 0, avantagesEmployeur: f(h.avantagesEmployeur) ?? 0 })) };
}

function recalculer() {
  const e = lire();
  if (e.hypotheses.some((h) => h.montant == null)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez le montant de chaque hypothèse.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-hypotheses"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const hs = r.output.hypotheses.filter((x) => !x.impossible);
  const h0 = hs[0];
  const h = [];
  if (h0) {
    h.push(chiffres([
      chiffre(`Net mensuel estimé — ${esc(h0.nom)}`, euros(h0.net), `pour ${euros(h0.brut)} brut`, "chiffre--principal"),
      chiffre("Coût employeur estimé", euros(h0.coutEmployeur), `par mois · ${euros(h0.annuel.coutEmployeur)} par an (× 12)`),
      chiffre("Part du coût qui arrive en net", pourcent(h0.partNet), "net ÷ coût employeur"),
    ]));
  }
  h.push(messages(r.warnings));
  if (h0) {
    h.push(barres([
      { libelle: "Net", valeur: h0.net },
      { libelle: "Précompte (hypothèse)", valeur: h0.precompte, classe: "barres__barre--b" },
      { libelle: "Cotisations personnelles", valeur: h0.onss, classe: "barres__barre--c" },
      { libelle: "Charges patronales", valeur: h0.charges, classe: "barres__barre--b" },
    ], euros, `Où vont les ${euros(h0.coutEmployeur)} de « ${h0.nom} » ?`));
  }
  h.push(tableau(["Hypothèse", "Profil", "Brut", "Cotisations perso.", "Précompte", "Net", "Coût employeur", "Net par an"],
    r.output.hypotheses.map((x) => x.impossible ? [esc(x.nom), esc(PROFILS[x.profil]), "—", "—", "—", "non atteignable", "—", "—"] :
      [esc(x.nom), esc(PROFILS[x.profil]), euros(x.brut), euros(x.onss), euros(x.precompte), euros(x.net), euros(x.coutEmployeur), euros(x.annuel.net)])));
  const profils = [...new Set(r.output.hypotheses.map((x) => x.profil))];
  h.push(`<h3 class="resultats__titre">Repères${REPERES.valide ? "" : " (à valider par un professionnel)"}</h3><ul>${profils.map((p) => `<li><strong>${esc(PROFILS[p])}</strong> : ${esc(REPERES.profils[p].note)}</li>`).join("")}</ul>
    <p class="note">Pour un calcul exact : votre secrétariat social ou votre employeur. Sources : ${REPERES.sources.map((s) => `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.titre)}</a>`).join(" · ")}.</p>`);
  h.push(blocCalcul(r, FORMULES, "estimation pédagogique sur vos hypothèses ; ce n’est pas une fiche de paie et le précompte réel suit un barème officiel.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = h0 ? `Net mensuel estimé : ${euros(h0.net)}.` : "Aucun résultat atteignable.";
}

function exemple() {
  const rep = (p, k, d) => (avecReperes ? fr(REPERES.profils[p][k]) : d);
  hypotheses.remplir([
    { nom: "Employé à temps plein (fictif)", profil: "employe", sens: "brut", montant: "3200", fraction: "100", onss: rep("employe", "onssPersonnel", "13"), precompte: "22", avantagesImposables: "", autresRetenues: "22", elementsNets: "60", patronal: rep("employe", "patronal", "25"), avantagesEmployeur: "150" },
    { nom: "Le même à 4/5 (fictif)", profil: "employe", sens: "brut", montant: "3200", fraction: "80", onss: rep("employe", "onssPersonnel", "13"), precompte: "19", avantagesImposables: "", autresRetenues: "18", elementsNets: "48", patronal: rep("employe", "patronal", "25"), avantagesEmployeur: "120" },
    { nom: "Net visé 2 500 € (fictif)", profil: "employe", sens: "net", montant: "2500", fraction: "100", onss: rep("employe", "onssPersonnel", "13"), precompte: "24", avantagesImposables: "", autresRetenues: "", elementsNets: "", patronal: rep("employe", "patronal", "25"), avantagesEmployeur: "" },
  ]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; hypotheses.remplir([{}]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Salary", VERSION_MOTEUR);
exemple();
