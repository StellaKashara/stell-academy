// Interface « Stell’ TVA ». Calculs pédagogiques ; rien n'est enregistré ni envoyé.
import { calculer, exercice, corriger, FORMULES, VERSION_MOTEUR, TAUX_BELGES, tauxBelgesDisponibles } from "./moteurs/tva.js";
import { lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, pourcent, esc, confirmerEffacement } from "./commun/ui.js";
import { aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const f = (x) => lireNombre(x);
const jour = aujourdhui();
const belges = tauxBelgesDisponibles(jour);
// Menu des taux : taux belges (si le registre est à jour) puis « taux libre ».
const OPTIONS_TAUX = [...(belges ? TAUX_BELGES.taux.map((t) => [String(t.valeur), t.libelle.replace(/ \(.*\)/, "") + (TAUX_BELGES.valide ? "" : " (à valider)")]) : []), ["libre", "Taux libre (hypothèse)"]];
const SENS = [["ht", "Prix hors TVA"], ["ttc", "Prix TVA comprise"]];
const resoudre = (c) => "err-" + c.replace(/\./g, "-").replace(/-taux$/, "-tauxLibre");

const champsLigne = [
  { nom: "libelle", libelle: "Libellé", type: "texte" },
  { nom: "quantite", libelle: "Quantité", type: "nombre", defaut: "1" },
  { nom: "prix", libelle: "Prix unitaire", type: "nombre", suffixe: "€" },
  { nom: "sens", libelle: "Le prix saisi est", type: "select", options: SENS },
  { nom: "remise", libelle: "Remise", type: "nombre", suffixe: "%" },
  { nom: "taux", libelle: "Taux de TVA", type: "select", options: OPTIONS_TAUX },
  { nom: "tauxLibre", libelle: "Taux libre", type: "nombre", suffixe: "%", aide: "si « taux libre »" },
];
const lignes = listeDynamique({ conteneur: document.getElementById("lignes"), boutonAjouter: document.getElementById("ajouter-lignes"), max: 30, titre: (i) => `Ligne ${i + 1}`, prefixeErreur: "err-lignes", onChange: recalculer, champs: champsLigne });
const achats = listeDynamique({ conteneur: document.getElementById("achats"), boutonAjouter: document.getElementById("ajouter-achats"), max: 30, min: 0, titre: (i) => `Achat ${i + 1}`, prefixeErreur: "err-achats", onChange: recalculer,
  champs: [...champsLigne, { nom: "deductible", libelle: "Part de TVA déductible", type: "nombre", suffixe: "%", defaut: "100", aide: "hypothèse" }] });

function convertir(l, avecDeduction) {
  const libre = l.taux === "libre";
  const t = libre ? f(l.tauxLibre) : Number(l.taux);
  const o = { libelle: l.libelle, quantite: f(l.quantite), prix: f(l.prix), sens: l.sens, remise: (f(l.remise) ?? 0) / 100, taux: t == null ? NaN : libre ? t / 100 : t, tauxBelge: !libre };
  if (avecDeduction) o.deductible = (f(l.deductible) ?? NaN) / 100;
  return o;
}
const lire = () => ({ aujourdhui: jour, lignes: lignes.lire().map((l) => convertir(l, false)), achats: achats.lire().map((l) => convertir(l, true)) });

function recalculer() {
  const e = lire();
  if (e.lignes.some((l) => l.prix == null)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez le prix de chaque ligne.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-lignes"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const h = [];
  h.push(chiffres([
    chiffre("Total TVA comprise", euros(o.totaux.ttc), `dont TVA ${euros(o.totaux.tva)}`, "chiffre--principal"),
    chiffre("Total hors TVA", euros(o.totaux.ht), o.totaux.remise ? `après remise de ${euros(o.totaux.remise)}` : "sans remise"),
    ...(o.solde != null ? [chiffre("Solde de TVA (cas fictif)", euros(o.solde), o.solde >= 0 ? "à payer dans ce cas fictif" : "à récupérer dans ce cas fictif", o.solde < 0 ? "chiffre--negatif" : "")] : []),
  ]));
  h.push(messages(r.warnings));
  h.push(tableau(["Ligne", "Hors TVA avant remise", "Remise", "Hors TVA", "Taux", "TVA", "TVA comprise"],
    o.lignes.map((l) => [esc(l.libelle), euros(l.htAvantRemise), l.remise ? "−" + euros(l.remise) : "—", euros(l.ht), pourcent(l.taux), euros(l.tva), euros(l.ttc)]),
    { pied: ["Total", euros(o.totaux.htAvantRemise), o.totaux.remise ? "−" + euros(o.totaux.remise) : "—", euros(o.totaux.ht), "", euros(o.totaux.tva), euros(o.totaux.ttc)] }));
  if (o.parTaux.length > 1) {
    h.push('<h3 class="resultats__titre">Par taux</h3>');
    h.push(tableau(["Taux", "Hors TVA", "TVA", "TVA comprise"], o.parTaux.map((g) => [pourcent(g.taux), euros(g.ht), euros(g.tva), euros(g.ttc)])));
  }
  if (o.achats.length) {
    h.push('<h3 class="resultats__titre">Cas fictif : TVA collectée et déductible</h3>');
    h.push(tableau(["", "Montant"], [["TVA collectée sur les ventes", euros(o.totaux.tva)], ["TVA déductible sur les achats (hypothèse)", "−" + euros(o.tvaDeductible)]], { pied: [o.solde >= 0 ? "Solde à payer (cas fictif)" : "Solde à récupérer (cas fictif)", euros(Math.abs(o.solde))] }));
    h.push('<p class="note">Ce solde illustre le mécanisme : ce n’est pas une déclaration de TVA.</p>');
  }
  if (OPTIONS_TAUX.length > 1) h.push(`<p class="note">Taux belges : jeu ${esc(TAUX_BELGES.version)}, vérifié le ${TAUX_BELGES.verifieLe.split("-").reverse().join("/")} (<a href="${esc(TAUX_BELGES.source.url)}" rel="noopener" target="_blank">${esc(TAUX_BELGES.source.titre)}</a>). ${esc(TAUX_BELGES.note)}</p>`);
  h.push(blocCalcul(r, FORMULES, "calculs sur les montants et taux saisis ; l’outil ne détermine pas le taux applicable, ne remplace pas une facture et ne prépare aucune déclaration.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Total TVA comprise : ${euros(o.totaux.ttc)}.`;
}

function exemple() {
  const t = (v) => (belges ? v : "libre");
  lignes.remplir([
    { libelle: "Atelier de formation (fictif)", quantite: "2", prix: "100", sens: "ht", remise: "10", taux: t("0.21"), tauxLibre: belges ? "" : "21" },
    { libelle: "Livre (fictif)", quantite: "1", prix: "31,80", sens: "ttc", remise: "", taux: t("0.06"), tauxLibre: belges ? "" : "6" },
  ]);
  achats.remplir([{ libelle: "Matériel (fictif)", quantite: "1", prix: "50", sens: "ht", remise: "", taux: t("0.21"), tauxLibre: belges ? "" : "21", deductible: "100" }]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; lignes.remplir([{}]); achats.remplir([]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ TVA", VERSION_MOTEUR);
exemple();

// ---------- Exercices ----------
let ex = null, graine = Math.floor(Math.random() * 1e6), justes = 0, faits = 0;
const $ = (id) => document.getElementById(id);
function nouvelExercice() {
  ex = exercice(graine++);
  $("ex-enonce").textContent = ex.enonce;
  $("ex-reponse").value = "";
  $("ex-resultat").textContent = "";
}
$("ex-verifier").addEventListener("click", () => {
  const c = corriger(ex, lireNombre($("ex-reponse").value));
  if (c.message !== "Saisissez un nombre.") { faits++; if (c.juste) justes++; }
  $("ex-resultat").textContent = c.message;
  $("ex-score").textContent = faits ? `Score de la séance : ${justes} sur ${faits} (non enregistré).` : "";
});
$("ex-solution").addEventListener("click", () => { $("ex-resultat").textContent = `Correction : ${ex.correction}`; });
$("ex-nouveau").addEventListener("click", nouvelExercice);
$("ex-reponse").addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); $("ex-verifier").click(); } });
nouvelExercice();
