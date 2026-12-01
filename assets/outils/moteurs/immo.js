// Stell’ A-cademy — moteur « Stell’ Immo » (F4) : achat immobilier, rendement locatif et flux, sur hypothèses.
// Aucune estimation officielle de valeur ni de droits : les droits régionaux sont des repères datés, à valider.

export const VERSION_MOTEUR = "immo 1.0.0";
export const MAX_BIENS = 5;
export const USAGES = { principale: "Résidence principale", secondaire: "Résidence secondaire", locatif: "Investissement locatif" };
export const TYPES = { residentiel: "Résidentiel", commercial: "Commercial", terrain: "Terrain", garage: "Garage" };
export const REGIONS = { bruxelles: "Bruxelles-Capitale", wallonie: "Wallonie", flandre: "Flandre" };

/** Droits d'enregistrement (vente de gré à gré) — repères à valider par un professionnel. */
export const DROITS = {
  version: "BE-DROITS-2026.1", verifieLe: "2026-12-01", revueAvant: "2027-03-31", valide: false,
  regions: {
    bruxelles: { taux: 0.125, abattement: 200000, plafondAbattement: 600000, libelleReduit: "abattement de 200 000 € (prix jusqu’à 600 000 €)",
      source: { titre: "Notaire.be — Droits d’enregistrement, réduction et abattement à Bruxelles", url: "https://www.notaire.be/immobilier/acheter-et-vendre-un-bien-immobilier/les-frais-lies-lachat/droits-denregistrement-reduction-et-abattement-bruxelles" } },
    wallonie: { taux: 0.125, tauxReduit: 0.03, libelleReduit: "taux réduit de 3 % (habitation propre et unique)",
      source: { titre: "Wallonie — Fiscalité immobilière", url: "https://www.wallonie.be/fr/vivre-en-wallonie/habitat-et-energie/fiscalite-immobiliere" } },
    flandre: { taux: 0.12, tauxReduit: 0.02, libelleReduit: "taux réduit de 2 % (enige eigen woning)",
      source: { titre: "Vlaanderen — Sales duty on real estate (en anglais)", url: "https://www.vlaanderen.be/en/authorities/flemish-taxes/registration-taxes/sales-duty-on-real-estate" } },
  },
  note: "Repères pour un achat de gré à gré par une personne physique ; conditions (résidence principale, aucun autre logement, délais d’inscription…) non vérifiées par l’outil. Bien neuf soumis à la TVA, terrain, apport en société, autres réductions : saisissez le montant indiqué par le notaire.",
};

export const FORMULES = {
  "IM-01": { nom: "Coût total initial", formule: "Coût = prix + droits d’enregistrement + frais de notaire et d’acte + travaux initiaux", explication: "C’est le dénominateur des rendements affichés." },
  "IM-02": { nom: "Rendement brut", formule: "Rendement brut = loyer annuel théorique ÷ coût total initial", explication: "Exemple : 12 000 € de loyer pour 200 000 € de coût → 6 %." },
  "IM-03": { nom: "Rendement net avant impôt", formule: "Rendement net = (loyers encaissés − charges) ÷ coût total initial", explication: "Exemple : (12 000 − 2 000) ÷ 200 000 = 5 %. Impôts non compris." },
  "IM-04": { nom: "Flux de trésorerie", formule: "Flux annuel = loyers encaissés − charges − mensualités du crédit", explication: "Les loyers encaissés tiennent compte de l’indexation et de la vacance locative saisies." },
  "IM-05": { nom: "Revente nette", formule: "Revente nette = prix de revente − frais de revente − capital restant dû", explication: "Prix de revente hypothétique : ce n’est pas une estimation de valeur." },
  "IM-06": { nom: "Mensualité du crédit", formule: "M = C × i ÷ (1 − (1 + i)^−n), i = taux annuel ÷ 12", explication: "Même convention que Stell’ Credit." },
};

const HYPOTHESES = [
  "Prix, loyers, charges, travaux, revente : hypothèses que vous saisissez.",
  "Indexation des loyers et hausse des charges : taux annuels constants, appliqués chaque année.",
  "Vacance locative : part de l’année sans loyer (0 à 100 %).",
  "Impôts sur les revenus (précompte immobilier mis à part, à inclure dans les charges) et plus-values non pris en compte.",
  "Crédit à mensualités constantes, taux fixe, taux mensuel = taux annuel ÷ 12.",
];

const fini = (x) => typeof x === "number" && Number.isFinite(x);
const pos = (x) => fini(x) && x >= 0;
export function droitsDisponibles(aujourdhui) { return !!aujourdhui && aujourdhui <= DROITS.revueAvant; }

/** Droits régionaux (repère) : réduction seulement pour une résidence principale de type résidentiel déclarée « habitation propre ». */
export function droitsRegionaux(region, prix, { reduit = false } = {}) {
  const r = DROITS.regions[region];
  if (!r) return null;
  if (region === "bruxelles") {
    const abat = reduit && prix <= r.plafondAbattement ? Math.min(prix, r.abattement) : 0;
    return { montant: (prix - abat) * r.taux, detail: abat ? `12,5 % × (${prix} − ${abat})` : "12,5 % du prix", reduitApplique: abat > 0, reduitRefuse: reduit && !abat };
  }
  const t = reduit ? r.tauxReduit : r.taux;
  return { montant: prix * t, detail: `${String(t * 100).replace(".", ",")} % du prix`, reduitApplique: reduit, reduitRefuse: false };
}

export function mensualite(capital, tauxAnnuel, mois) {
  const i = tauxAnnuel / 12;
  return i === 0 ? capital / mois : capital * i / (1 - (1 + i) ** -mois);
}
function capitalRestant(capital, tauxAnnuel, mois, apres) {
  if (apres >= mois) return 0;
  const i = tauxAnnuel / 12, m = mensualite(capital, tauxAnnuel, mois);
  return i === 0 ? capital - m * apres : capital * (1 + i) ** apres - m * ((1 + i) ** apres - 1) / i;
}

/**
 * Bien : { nom, usage, type, region, prix, droits: { mode:'regional'|'manuel', montant?, habitationPropre? }, fraisNotaire, travaux,
 *   apport, credit: { montant, taux, annees } | null, loyerMensuel, indexation, vacance, charges, hausseCharges,
 *   revente: { prix, fraisPct } | null }
 * e : { horizon (années), biens: [], aujourdhui }
 */
export function calculer(e) {
  const erreurs = [];
  const biens = e.biens || [];
  if (!biens.length) erreurs.push({ champ: "biens", message: "Ajoutez au moins un bien." });
  if (biens.length > MAX_BIENS) erreurs.push({ champ: "biens", message: `${MAX_BIENS} biens maximum.` });
  if (!Number.isInteger(e.horizon) || e.horizon < 1 || e.horizon > 30) erreurs.push({ champ: "horizon", message: "Horizon entier de 1 à 30 ans." });
  const regionaux = droitsDisponibles(e.aujourdhui);
  biens.forEach((b, i) => {
    const err = (c, m) => erreurs.push({ champ: `biens.${i}.${c}`, message: m });
    if (!USAGES[b.usage]) err("usage", "Choisissez l’usage.");
    if (!TYPES[b.type]) err("type", "Choisissez le type de bien.");
    if (!REGIONS[b.region]) err("region", "Choisissez la région.");
    if (!fini(b.prix) || b.prix <= 0) err("prix", "Prix supérieur à 0.");
    if (b.droits?.mode === "regional" && !regionaux) err("droits", "Les repères de droits ne sont plus à jour : saisissez le montant indiqué par le notaire.");
    if (b.droits?.mode === "manuel" && !pos(b.droits.montant)) err("droits", "Montant des droits positif (0 accepté).");
    if (!["regional", "manuel"].includes(b.droits?.mode)) err("droits", "Choisissez le mode de calcul des droits.");
    for (const k of ["fraisNotaire", "travaux", "apport", "loyerMensuel", "charges"]) if (b[k] != null && !pos(b[k])) err(k, "Montant positif (0 accepté).");
    for (const k of ["indexation", "hausseCharges"]) if (b[k] != null && (!fini(b[k]) || b[k] < -0.5 || b[k] > 0.5)) err(k, "Taux annuel entre −50 et 50 %.");
    if (b.vacance != null && (!fini(b.vacance) || b.vacance < 0 || b.vacance > 1)) err("vacance", "Vacance entre 0 et 100 %.");
    if (b.credit) {
      if (!fini(b.credit.montant) || b.credit.montant <= 0) err("credit", "Montant du crédit supérieur à 0.");
      if (!fini(b.credit.taux) || b.credit.taux < 0 || b.credit.taux > 0.3) err("creditTaux", "Taux entre 0 et 30 %.");
      if (!Number.isInteger(b.credit.annees) || b.credit.annees < 1 || b.credit.annees > 40) err("creditAnnees", "Durée entière de 1 à 40 ans.");
    }
    if (b.revente && (!pos(b.revente.prix) || !fini(b.revente.fraisPct) || b.revente.fraisPct < 0 || b.revente.fraisPct > 0.5)) err("revente", "Prix de revente positif et frais entre 0 et 50 %.");
  });
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };

  const res = biens.map((b, k) => {
    const reduit = !!b.droits.habitationPropre && b.usage === "principale" && b.type === "residentiel";
    const dr = b.droits.mode === "regional" ? droitsRegionaux(b.region, b.prix, { reduit }) : { montant: b.droits.montant, detail: "montant saisi", reduitApplique: false, reduitRefuse: false };
    const coutTotal = b.prix + dr.montant + (b.fraisNotaire || 0) + (b.travaux || 0);
    const credit = b.credit ? b.credit.montant : 0;
    const miseInitiale = coutTotal - credit;
    const m = b.credit ? mensualite(b.credit.montant, b.credit.taux, b.credit.annees * 12) : 0;
    const loyerAnnuel = (b.loyerMensuel || 0) * 12;
    const vac = b.vacance || 0;
    const annees = [];
    let cumul = -miseInitiale;
    for (let t = 1; t <= e.horizon; t++) {
      const loyers = loyerAnnuel * (1 + (b.indexation || 0)) ** (t - 1) * (1 - vac);
      const charges = (b.charges || 0) * (1 + (b.hausseCharges || 0)) ** (t - 1);
      const moisCredit = b.credit ? Math.max(0, Math.min(12, b.credit.annees * 12 - (t - 1) * 12)) : 0;
      const dette = m * moisCredit;
      const flux = loyers - charges - dette;
      cumul += flux;
      annees.push({ annee: t, loyers, charges, dette, flux, cumul });
    }
    const solde = b.credit ? capitalRestant(b.credit.montant, b.credit.taux, b.credit.annees * 12, e.horizon * 12) : 0;
    const revente = b.revente ? { prix: b.revente.prix, frais: b.revente.prix * b.revente.fraisPct, solde, nette: b.revente.prix * (1 - b.revente.fraisPct) - solde } : null;
    const chargesAn1 = annees[0].charges;
    return {
      nom: (b.nom && String(b.nom).trim()) || `Bien ${k + 1}`, usage: b.usage, region: b.region,
      droits: dr.montant, droitsDetail: dr.detail, reduitApplique: dr.reduitApplique, reduitRefuse: dr.reduitRefuse, droitsMode: b.droits.mode,
      coutTotal, credit, miseInitiale, mensualite: m,
      loyerAnnuel, rendementBrut: loyerAnnuel ? loyerAnnuel / coutTotal : null,
      rendementNet: loyerAnnuel ? (annees[0].loyers - chargesAn1) / coutTotal : null,
      fluxAn1: annees[0].flux, annees, revente,
      resultatHorizon: annees[annees.length - 1].cumul + (revente ? revente.nette : 0),
    };
  });
  const warnings = [];
  if (res.some((r) => r.droitsMode === "regional")) warnings.push(`Droits d’enregistrement : repères ${DROITS.valide ? "" : "en cours de validation, "}sans vérification des conditions. Le notaire calcule le montant exact.`);
  if (res.some((r) => r.reduitRefuse)) warnings.push("À Bruxelles, l’abattement n’est pas appliqué au-delà du plafond de prix.");
  if (res.some((r) => r.annees.some((a) => a.flux < 0))) warnings.push("Certaines années ont un flux de trésorerie négatif : il faut alors compléter de votre poche.");
  if (biens.some((b) => b.vacance === 1)) warnings.push("Vacance de 100 % : aucun loyer n’est encaissé.");
  return {
    ok: true, engineVersion: VERSION_MOTEUR, ruleVersion: DROITS.version,
    output: { biens: res, horizon: e.horizon },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["IM-01", "IM-02", "IM-03", "IM-04", ...(biens.some((b) => b.revente) ? ["IM-05"] : []), ...(biens.some((b) => b.credit) ? ["IM-06"] : [])],
    warnings, etapes: [],
  };
}
