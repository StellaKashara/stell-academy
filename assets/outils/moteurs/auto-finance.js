// Stell’ A-cademy — moteur « Stell’ Auto Finance » (D1) : coût total de possession de véhicules, sur hypothèses.
// Module économique uniquement. Les modules fiscaux (ATN, déductibilité, TVA, amortissement fiscal) restent
// bloqués tant que des règles datées n'ont pas été validées par un professionnel : rien n'est calculé ici à ce sujet.

export const VERSION_MOTEUR = "auto-finance 1.0.0";
export const MAX_VEHICULES = 5;
export const CATEGORIES = { neuf: "Neuf", occasion: "Occasion", utilitaire: "Utilitaire" };
export const MOTORISATIONS = { electrique: "Électrique", essence: "Essence", diesel: "Diesel", hybride: "Hybride", hydrogene: "Hydrogène" };
export const UNITES = { electrique: "kWh", essence: "L", diesel: "L", hybride: "L", hydrogene: "kg" };
export const FINANCEMENTS = { achat: "Achat comptant", credit: "Achat à crédit", leasing: "Leasing financier", renting: "Renting" };
export const MODULE_FISCAL = { disponible: false, raison: "ATN, déductibilité, TVA et amortissement fiscal : en attente de règles datées validées par un professionnel." };

export const SCENARIOS_DEFAUT = {
  pessimiste: { energie: 0.2, entretien: 0.15, revente: -0.2 },
  optimiste: { energie: -0.1, entretien: -0.1, revente: 0.1 },
};

export const FORMULES = {
  "AF-01": { nom: "Énergie annuelle", formule: "Énergie = km par an × consommation ÷ 100 × prix unitaire", explication: "Exemple : 15 000 km × 6 L/100 km × 1,80 €/L = 1 620 € par an." },
  "AF-02": { nom: "Coût total (TCO)", formule: "TCO = Σ décaissements − revente", explication: "Exemple : achat 20 000 + frais 5 000 − revente 8 000 = 17 000 €. Le prix n’est pas compté deux fois avec les mensualités du crédit." },
  "AF-03": { nom: "Mensualité de crédit", formule: "M = C × i ÷ (1 − (1 + i)^−n), i = taux annuel ÷ 12", explication: "Même convention que Stell’ Credit. Le capital restant dû à la fin de la période est remboursé à la revente." },
  "AF-04": { nom: "Coût par kilomètre", formule: "Coût/km = TCO ÷ (km par an × années)", explication: "Pour comparer des véhicules sur la même distance." },
  "AF-05": { nom: "Scénarios", formule: "Pessimiste / optimiste : prix de l’énergie, entretien et revente ajustés des % indiqués", explication: "Même horizon et mêmes kilomètres pour tous les scénarios." },
};

const HYPOTHESES = [
  "Montants tels que vous les payez (TVA comprise pour un particulier) ; restez cohérent d’un véhicule à l’autre.",
  "Même durée de détention et mêmes kilomètres pour tous les véhicules.",
  "Leasing et renting : contrat sur toute la durée ; sans levée d’option, le véhicule est restitué (pas de revente).",
  "Prix de l’énergie : constant, ou en hausse annuelle selon le taux saisi.",
  "Aucun effet fiscal (ATN, déductibilité, TVA récupérable) n’est calculé.",
];

const fini = (x) => typeof x === "number" && Number.isFinite(x);
const pos = (x) => fini(x) && x >= 0;
function mensualite(c, t, n) { const i = t / 12; return i === 0 ? c / n : c * i / (1 - (1 + i) ** -n); }
function restant(c, t, n, k) { if (k >= n) return 0; const i = t / 12, m = mensualite(c, t, n); return i === 0 ? c - m * k : c * (1 + i) ** k - m * ((1 + i) ** k - 1) / i; }

/**
 * Véhicule : { nom, categorie, motorisation, financement, prix, fraisInitiaux, apport, credit:{montant,taux,mois}|null,
 *   loyerMensuel, option:{montant, levee}|null, consommation, prixEnergie, entretienAn, assuranceAn, taxesAn, autresAn, revente }
 * e : { annees, kmAn, hausseEnergie, scenarios?, vehicules: [] }
 */
export function valider(e) {
  const erreurs = [];
  const vs = e.vehicules || [];
  if (!vs.length) erreurs.push({ champ: "vehicules", message: "Ajoutez au moins un véhicule." });
  if (vs.length > MAX_VEHICULES) erreurs.push({ champ: "vehicules", message: `${MAX_VEHICULES} véhicules maximum.` });
  if (!Number.isInteger(e.annees) || e.annees < 1 || e.annees > 10) erreurs.push({ champ: "annees", message: "Durée entière de 1 à 10 ans." });
  if (!fini(e.kmAn) || e.kmAn < 0 || e.kmAn > 200000) erreurs.push({ champ: "kmAn", message: "Kilomètres par an entre 0 et 200 000." });
  if (e.hausseEnergie != null && (!fini(e.hausseEnergie) || e.hausseEnergie < -0.5 || e.hausseEnergie > 0.5)) erreurs.push({ champ: "hausseEnergie", message: "Hausse annuelle entre −50 et 50 %." });
  vs.forEach((v, i) => {
    const err = (c, m) => erreurs.push({ champ: `vehicules.${i}.${c}`, message: m });
    if (!CATEGORIES[v.categorie]) err("categorie", "Choisissez la catégorie.");
    if (!MOTORISATIONS[v.motorisation]) err("motorisation", "Choisissez la motorisation.");
    if (!FINANCEMENTS[v.financement]) err("financement", "Choisissez le financement.");
    if (["achat", "credit"].includes(v.financement) && !(fini(v.prix) && v.prix > 0)) err("prix", "Indiquez le prix du véhicule.");
    if (["leasing", "renting"].includes(v.financement) && !pos(v.loyerMensuel)) err("loyerMensuel", "Indiquez le loyer mensuel.");
    for (const k of ["fraisInitiaux", "apport", "consommation", "prixEnergie", "entretienAn", "assuranceAn", "taxesAn", "autresAn", "revente"]) if (v[k] != null && !pos(v[k])) err(k, "Valeur positive (0 accepté).");
    if (v.financement === "credit") {
      if (!v.credit || !(fini(v.credit.montant) && v.credit.montant > 0)) err("credit", "Indiquez le montant emprunté.");
      else {
        if (v.credit.montant > v.prix) err("credit", "Le crédit ne peut pas dépasser le prix.");
        if (!fini(v.credit.taux) || v.credit.taux < 0 || v.credit.taux > 0.3) err("creditTaux", "Taux entre 0 et 30 %.");
        if (!Number.isInteger(v.credit.mois) || v.credit.mois < 1 || v.credit.mois > 120) err("creditMois", "Durée entière de 1 à 120 mois.");
      }
    }
    if (v.option && !pos(v.option.montant)) err("option", "Option d’achat positive.");
  });
  return erreurs;
}

function scenario(v, e, k) {
  const n = e.annees, km = e.kmAn;
  const ke = 1 + (k.energie || 0), kt = 1 + (k.entretien || 0), kr = 1 + (k.revente || 0);
  const proprietaire = v.financement === "achat" || v.financement === "credit" || (v.financement === "leasing" && v.option && v.option.levee);
  const flux = [];
  // Année 0 : sortie de départ (sans double comptage du prix et du crédit)
  let a0 = v.fraisInitiaux || 0;
  if (v.financement === "achat") a0 += v.prix;
  else if (v.financement === "credit") a0 += v.prix - v.credit.montant;
  else a0 += v.apport || 0;
  const m = v.financement === "credit" ? mensualite(v.credit.montant, v.credit.taux, v.credit.mois) : 0;
  let energieTotale = 0, financementTotal = 0, entretienTotal = 0, autresTotal = 0;
  flux.push({ annee: 0, energie: 0, financement: a0, usage: 0, total: a0 });
  for (let t = 1; t <= n; t++) {
    const energie = km * (v.consommation || 0) / 100 * (v.prixEnergie || 0) * (1 + (e.hausseEnergie || 0)) ** (t - 1) * ke;
    let fin = 0;
    if (v.financement === "credit") fin = m * Math.max(0, Math.min(12, v.credit.mois - (t - 1) * 12));
    if (v.financement === "leasing" || v.financement === "renting") fin = (v.loyerMensuel || 0) * 12;
    if (t === n && v.financement === "leasing" && v.option && v.option.levee) fin += v.option.montant;
    const entretien = (v.entretienAn || 0) * kt;
    const autres = (v.assuranceAn || 0) + (v.taxesAn || 0) + (v.autresAn || 0);
    energieTotale += energie; financementTotal += fin; entretienTotal += entretien; autresTotal += autres;
    flux.push({ annee: t, energie, financement: fin, usage: entretien + autres, total: energie + fin + entretien + autres });
  }
  const solde = v.financement === "credit" ? restant(v.credit.montant, v.credit.taux, v.credit.mois, n * 12) : 0;
  const revente = proprietaire ? (v.revente || 0) * kr : 0;
  const decaissements = flux.reduce((s, x) => s + x.total, 0) + solde;
  const tco = decaissements - revente;
  let cumul = 0;
  return {
    proprietaire, mensualite: m, soldeFinal: solde, revente, decaissements, tco,
    parAn: tco / n, parMois: tco / (12 * n), parKm: km > 0 ? tco / (km * n) : null,
    repartition: { depart: a0, energie: energieTotale, financement: financementTotal + solde, entretien: entretienTotal, autres: autresTotal, revente: -revente },
    cumul: flux.map((x, idx) => ({ annee: x.annee, cumul: (cumul += x.total) - (idx === n ? revente - solde : 0) })),
    flux,
  };
}

export function calculer(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const sc = e.scenarios || SCENARIOS_DEFAUT;
  const res = e.vehicules.map((v, i) => {
    const base = scenario(v, e, {});
    return {
      nom: (v.nom && String(v.nom).trim()) || `Véhicule ${i + 1}`, categorie: v.categorie, motorisation: v.motorisation, financement: v.financement,
      energieAn1: base.flux[1] ? base.flux[1].energie : 0, unite: UNITES[v.motorisation],
      ...base,
      scenarios: { pessimiste: scenario(v, e, sc.pessimiste).tco, intermediaire: base.tco, optimiste: scenario(v, e, sc.optimiste).tco },
    };
  });
  const min = Math.min(...res.map((r) => r.tco));
  res.forEach((r) => { r.moinsCher = Math.abs(r.tco - min) < 0.005; });
  const warnings = [];
  if (res.some((r) => !r.proprietaire)) warnings.push("Sans achat ni levée d’option, le véhicule est restitué à la fin : vous ne possédez rien au terme.");
  if (res.some((r) => r.soldeFinal > 0.005)) warnings.push("Un crédit dure plus longtemps que la détention : le capital restant dû est compté comme remboursé à la revente.");
  return {
    ok: true, engineVersion: VERSION_MOTEUR,
    output: { vehicules: res, annees: e.annees, kmAn: e.kmAn, scenarios: sc, moduleFiscal: MODULE_FISCAL },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["AF-01", "AF-02", ...(e.vehicules.some((v) => v.financement === "credit") ? ["AF-03"] : []), "AF-04", "AF-05"],
    warnings, etapes: [],
  };
}
