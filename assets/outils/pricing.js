// Interface « Stell’ Pricing ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_LIGNES, MAX_PALIERS } from "./moteurs/pricing.js";
import { val, num, pct, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, pourcent, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const resoudre = (c) => "err-" + c.replace(/\./g, "-");

const lignes = listeDynamique({
  conteneur: document.getElementById("lignes"), boutonAjouter: document.getElementById("ajouter-ligne"), max: MAX_LIGNES,
  titre: (i) => `Produit ${i + 1}`, prefixeErreur: "err-lignes", onChange: recalculer,
  champs: [
    { nom: "nom", libelle: "Nom", type: "texte" },
    { nom: "cout", libelle: "Coût HT", type: "nombre", suffixe: "€" },
    { nom: "methode", libelle: "Je connais", type: "select", options: [["prix", "mon prix de vente HT"], ["marque", "le taux de marque visé"], ["marge", "le taux de marge visé"]] },
    { nom: "valeur", libelle: "Prix (€) ou taux (%)", type: "nombre" },
    { nom: "tva", libelle: "Taux de TVA", type: "nombre", suffixe: "%", aide: "à vérifier" },
    { nom: "remise", libelle: "Remise", type: "nombre", suffixe: "%" },
    { nom: "quantite", libelle: "Quantité prévue", type: "nombre" },
  ],
});
const paliers = listeDynamique({
  conteneur: document.getElementById("paliers"), boutonAjouter: document.getElementById("ajouter-palier"), max: MAX_PALIERS, min: 0,
  titre: (i) => `Palier ${i + 1}`, prefixeErreur: "err-paliers", onChange: recalculer,
  champs: [
    { nom: "aPartirDe", libelle: "À partir de (quantité)", type: "nombre" },
    { nom: "remise", libelle: "Remise", type: "nombre", suffixe: "%" },
  ],
});

const EXEMPLE = {
  lignes: [
    { nom: "Coffret découverte", cout: "60", methode: "prix", valeur: "100", tva: "21", remise: "10", quantite: "40" },
    { nom: "Atelier d’une heure", cout: "15", methode: "marque", valeur: "70", tva: "21", remise: "", quantite: "20" },
  ],
  paliers: [{ aPartirDe: "10", remise: "5" }, { aPartirDe: "50", remise: "12" }],
  variationCout: "10",
};

const f = (x) => { const n = lireNombre(x); return n; };
const p100 = (x) => { const n = lireNombre(x); return n == null || Number.isNaN(n) ? n : n / 100; };

function lire() {
  return {
    lignes: lignes.lire().map((l) => ({
      nom: l.nom, cout: f(l.cout), methode: l.methode,
      valeur: l.methode === "prix" ? f(l.valeur) : p100(l.valeur),
      tva: p100(l.tva), remise: p100(l.remise), quantite: f(l.quantite),
    })),
    variationCout: pct(form, "variationCout"),
    paliers: paliers.lire().filter((x) => x.aPartirDe !== "" || x.remise !== "").map((x) => ({ aPartirDe: f(x.aPartirDe), remise: p100(x.remise) })),
  };
}

function incomplet(e) {
  return e.lignes.some((l) => l.cout == null || l.valeur == null || l.tva == null);
}

function recalculer() {
  const e = lire();
  if (incomplet(e)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez pour chaque produit son coût, son prix ou le taux visé, et le taux de TVA.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-lignes"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const h = [];
  const l0 = o.lignes[0];
  h.push(chiffres([
    chiffre(`Prix HT · ${esc(l0.nom)}`, euros(l0.prix), `soit ${euros(l0.prixTVAC)} TVAC`, "chiffre--principal"),
    chiffre("Marge unitaire", euros(l0.marge), l0.tauxMarque == null ? "" : `taux de marque ${pourcent(l0.tauxMarque)}`, l0.marge < 0 ? "chiffre--negatif" : ""),
    chiffre("Taux de marge", l0.tauxMarge == null ? "Non calculable" : pourcent(l0.tauxMarge), l0.tauxMarge == null ? "coût nul" : "marge ÷ coût"),
    chiffre("Chiffre d’affaires prévu", euros(o.totalCA), "HT, après remises"),
    chiffre("Marge totale prévue", euros(o.totalMarge), o.tauxMarqueGlobal == null ? "" : `taux de marque moyen ${pourcent(o.tauxMarqueGlobal)}`, o.totalMarge < 0 ? "chiffre--negatif" : ""),
  ]));
  h.push(messages(r.warnings));
  h.push(`<h3 class="resultats__titre">Détail par produit</h3>`);
  h.push(tableau(["Produit", "Coût HT", "Prix HT", "Prix TVAC", "Marge", "Taux de marge", "Taux de marque"],
    o.lignes.map((l) => [esc(l.nom), euros(l.cout), euros(l.prix), euros(l.prixTVAC), euros(l.marge), l.tauxMarge == null ? "—" : pourcent(l.tauxMarge), l.tauxMarque == null ? "—" : pourcent(l.tauxMarque)])));
  const avecRemise = o.lignes.filter((l) => l.remise > 0);
  if (avecRemise.length) {
    h.push(`<h3 class="resultats__titre">Effet des remises</h3>`);
    h.push(tableau(["Produit", "Remise", "Prix remisé HT", "Marge après remise", "Taux de marque après remise"],
      avecRemise.map((l) => [esc(l.nom), pourcent(l.remise), euros(l.prixRemise), euros(l.apresRemise.marge), l.apresRemise.tauxMarque == null ? "—" : pourcent(l.apresRemise.tauxMarque)])));
  }
  if (o.lignes.some((l) => l.variation)) {
    h.push(`<h3 class="resultats__titre">Si vos coûts changent de ${pourcent(e.variationCout)}</h3>`);
    h.push(tableau(["Produit", "Nouveau coût", "Marge au même prix", "Prix pour garder le même taux de marque"],
      o.lignes.map((l) => [esc(l.nom), euros(l.variation.nouveauCout), euros(l.variation.margeAMemePrix), l.variation.prixPourGarderLeTauxDeMarque == null ? "—" : euros(l.variation.prixPourGarderLeTauxDeMarque)])));
  }
  if (o.paliers.length) {
    h.push(`<h3 class="resultats__titre">Tarifs selon la quantité (prix HT unitaire)</h3>`);
    h.push(tableau(["Quantité", ...o.lignes.map((l) => esc(l.nom))],
      [["Tarif normal", ...o.lignes.map((l) => euros(l.prix))], ...o.paliers.map((pa) => [`À partir de ${pa.aPartirDe} (−${pourcent(pa.remise)})`, ...pa.lignes.map((x) => `${euros(x.prix)} <span class="note">(marge ${euros(x.marge)})</span>`)])]));
  }
  h.push(blocCalcul(r, FORMULES, "outil pédagogique ; il ne vérifie ni le taux de TVA applicable, ni les règles de prix de votre secteur. Les arrondis affichés sont des arrondis de présentation.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Prix HT de ${l0.nom} : ${euros(l0.prix)}, marge ${euros(l0.marge)}. Marge totale prévue : ${euros(o.totalMarge)}.`;
}

function exemple() {
  lignes.remplir(EXEMPLE.lignes);
  paliers.remplir(EXEMPLE.paliers);
  remplirChamps(form, { variationCout: EXEMPLE.variationCout });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => {
  if (!confirmerEffacement()) return;
  lignes.remplir([{}]); paliers.remplir([]); remplirChamps(form, { variationCout: "" }); recalculer();
});
brancherPDF(document.getElementById("pdf"), "Stell’ Pricing", VERSION_MOTEUR);
exemple();
