// Stell’ A-cademy — moteur « Stell’ Credit » : simulation pédagogique de crédits. Spécification interne F2.
// Ce n'est pas une offre de crédit et aucune décision d'éligibilité n'est prise.
// Convention : taux mensuel = taux annuel nominal ÷ 12. TAEG INDICATIF = taux annuel effectif qui égalise
// le montant reçu (capital − frais initiaux) et les sommes payées (échéances + assurance + frais).

export const VERSION_MOTEUR = "credit 1.0.0";
export const MAX_CREDITS = 5;

export const FORMULES = {
  "CR-01": { nom: "Mensualité constante", formule: "M = C × i ÷ (1 − (1 + i)^−n), i = taux annuel ÷ 12", explication: "Même montant chaque mois ; la part d'intérêts diminue au fil du temps. Si i = 0 : M = C ÷ n." },
  "CR-02": { nom: "Amortissement constant", formule: "Capital remboursé = C ÷ n ; intérêts = capital restant × i", explication: "Le capital remboursé est le même chaque mois : les mensualités baissent." },
  "CR-03": { nom: "Remboursement in fine", formule: "Intérêts = C × i chaque mois ; capital remboursé en une fois à la fin", explication: "Mensualités faibles, mais tout le capital reste à rembourser au dernier mois." },
  "CR-04": { nom: "Coût total du crédit", formule: "Coût = intérêts + frais + assurance (+ indemnité éventuelle)", explication: "Tout ce que le crédit coûte en plus du capital emprunté." },
  "CR-05": { nom: "TAEG indicatif", formule: "Taux t tel que capital reçu net de frais = Σ paiements_k ÷ (1 + t)^(k/12)", explication: "Taux annuel effectif qui tient compte des frais et de l'assurance saisis. Calcul indicatif : le TAEG légal d'une offre réelle suit des règles précises et figure sur l'offre du prêteur." },
  "CR-06": { nom: "Budget mensuel disponible", formule: "Mensualité supportable = (revenus − charges) × part choisie", explication: "Repère personnel selon vos propres hypothèses : ce n'est pas une décision de banque." },
};

const HYPOTHESES = [
  "Taux mensuel = taux annuel nominal ÷ 12 (convention de l'outil).",
  "Les frais de dossier sont payés au départ ; l'assurance chaque mois.",
  "Un taux variable est simulé par une seule révision, à un mois choisi, avec recalcul de la mensualité sur la durée restante.",
  "Simulation pédagogique : ni offre de crédit, ni décision d'éligibilité.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * Crédit : { nom, montant, tauxAnnuel (fraction), dureeMois, type: 'constantes'|'capital'|'infine',
 *   fraisDossier?, assuranceMensuelle?, autresFrais?, revision?: { mois, tauxAnnuel }|null,
 *   anticipe?: { mois, montant, indemnite (fraction) }|null }
 */
export function validerCredit(c, i = 0) {
  const erreurs = [];
  const p = `credits.${i}.`;
  const err = (champ, message) => erreurs.push({ champ: p + champ, message });
  if (!ok(c.montant) || c.montant <= 0) err("montant", "Montant emprunté supérieur à zéro.");
  if (!ok(c.tauxAnnuel) || c.tauxAnnuel < 0 || c.tauxAnnuel > 1) err("tauxAnnuel", "Taux annuel entre 0 et 100 %.");
  if (!ok(c.dureeMois) || !Number.isInteger(c.dureeMois) || c.dureeMois < 1 || c.dureeMois > 480) err("dureeMois", "Durée entière entre 1 et 480 mois.");
  if (!["constantes", "capital", "infine"].includes(c.type)) err("type", "Choisissez le type de remboursement.");
  for (const k of ["fraisDossier", "assuranceMensuelle", "autresFrais"]) if (c[k] != null && (!ok(c[k]) || c[k] < 0)) err(k, "Montant positif (0 accepté).");
  if (c.revision) {
    if (!ok(c.revision.mois) || !Number.isInteger(c.revision.mois) || c.revision.mois < 2 || (ok(c.dureeMois) && c.revision.mois > c.dureeMois)) err("revision", "Mois de révision entre 2 et la durée.");
    if (!ok(c.revision.tauxAnnuel) || c.revision.tauxAnnuel < 0 || c.revision.tauxAnnuel > 1) err("revision", "Nouveau taux entre 0 et 100 %.");
  }
  if (c.anticipe) {
    if (!ok(c.anticipe.mois) || !Number.isInteger(c.anticipe.mois) || c.anticipe.mois < 1 || (ok(c.dureeMois) && c.anticipe.mois >= c.dureeMois)) err("anticipe", "Mois du remboursement anticipé avant la dernière échéance.");
    if (!ok(c.anticipe.montant) || c.anticipe.montant <= 0) err("anticipe", "Montant du remboursement anticipé supérieur à zéro.");
    if (c.anticipe.indemnite != null && (!ok(c.anticipe.indemnite) || c.anticipe.indemnite < 0 || c.anticipe.indemnite > 1)) err("anticipe", "Indemnité entre 0 et 100 %.");
  }
  return erreurs;
}

function mensualiteConstante(capital, i, n) {
  if (n <= 0) return 0;
  if (Math.abs(i) < 1e-12) return capital / n;
  return (capital * i) / (1 - (1 + i) ** -n);
}

/** Échéancier mois par mois. */
export function echeancier(c) {
  const n = c.dureeMois;
  let i = c.tauxAnnuel / 12;
  let solde = c.montant;
  let mens = c.type === "constantes" ? mensualiteConstante(solde, i, n) : null;
  const capitalConstant = c.montant / n;
  const lignes = [];
  let indemnite = 0;
  for (let k = 1; k <= n && solde > 1e-7; k++) {
    if (c.revision && k === c.revision.mois) {
      i = c.revision.tauxAnnuel / 12;
      if (c.type === "constantes") mens = mensualiteConstante(solde, i, n - k + 1);
    }
    const interet = solde * i;
    let capital;
    if (c.type === "constantes") capital = mens - interet;
    else if (c.type === "capital") capital = Math.min(capitalConstant, solde);
    else capital = k === n ? solde : 0;
    if (k === n) capital = solde;
    let anticipe = 0;
    solde -= capital;
    if (c.anticipe && k === c.anticipe.mois && solde > 0) {
      anticipe = Math.min(c.anticipe.montant, solde);
      indemnite = anticipe * (c.anticipe.indemnite || 0);
      solde -= anticipe;
      if (c.type === "constantes" && solde > 1e-7) mens = mensualiteConstante(solde, i, n - k);
    }
    const assurance = c.assuranceMensuelle || 0;
    lignes.push({ mois: k, interet, capital, anticipe, echeance: interet + capital, assurance, paiement: interet + capital + anticipe + assurance + (anticipe ? indemnite : 0), solde: Math.abs(solde) < 1e-7 ? 0 : solde });
  }
  return { lignes, indemnite };
}

/** TAEG indicatif par dichotomie sur le taux mensuel effectif. */
export function taegIndicatif(recuNet, paiements) {
  const va = (m) => paiements.reduce((s, p, k) => s + p / (1 + m) ** (k + 1), 0);
  if (!(recuNet > 0) || paiements.reduce((s, p) => s + p, 0) < recuNet - 1e-9) return null;
  let a = 0, b = 1;
  if (va(a) < recuNet) return null;
  for (let k = 0; k < 200; k++) {
    const m = (a + b) / 2;
    if (va(m) > recuNet) a = m; else b = m;
  }
  const mensuel = (a + b) / 2;
  return (1 + mensuel) ** 12 - 1;
}

export function calculerCredit(c, idx = 0) {
  const erreurs = validerCredit(c, idx);
  if (erreurs.length) return { ok: false, erreurs };
  const { lignes, indemnite } = echeancier(c);
  const interets = lignes.reduce((s, l) => s + l.interet, 0);
  const assurance = lignes.reduce((s, l) => s + l.assurance, 0);
  const frais = (c.fraisDossier || 0) + (c.autresFrais || 0);
  const coutTotal = interets + assurance + frais + indemnite;
  const paiements = lignes.map((l) => l.paiement);
  paiements[paiements.length - 1] += 0;
  const taeg = taegIndicatif(c.montant - frais, paiements);
  return {
    ok: true,
    nom: (c.nom && String(c.nom).trim()) || `Crédit ${idx + 1}`,
    type: c.type, montant: c.montant, tauxAnnuel: c.tauxAnnuel, dureeMois: c.dureeMois,
    premiereEcheance: lignes[0].echeance, derniereEcheance: lignes[lignes.length - 1].echeance,
    interets, assurance, frais, indemnite, coutTotal, totalRembourse: c.montant + coutTotal,
    taeg, lignes, moisReels: lignes.length,
  };
}

/** Mensualité supportable selon le budget saisi, et capital correspondant (crédit à mensualités constantes). */
export function budgetDisponible({ revenus, charges, part, tauxAnnuel, dureeMois }) {
  if (![revenus, charges, part, tauxAnnuel, dureeMois].every(ok) || part <= 0 || part > 1 || dureeMois < 1) return null;
  const mensualite = Math.max(0, (revenus - charges) * part);
  const i = tauxAnnuel / 12;
  const capital = Math.abs(i) < 1e-12 ? mensualite * dureeMois : (mensualite * (1 - (1 + i) ** -dureeMois)) / i;
  return { mensualite, capital };
}

export function calculer(e) {
  const credits = e.credits || [];
  const erreurs = [];
  if (!credits.length) erreurs.push({ champ: "credits", message: "Ajoutez au moins un crédit." });
  if (credits.length > MAX_CREDITS) erreurs.push({ champ: "credits", message: `Maximum ${MAX_CREDITS} crédits.` });
  credits.forEach((c, i) => erreurs.push(...validerCredit(c, i)));
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const res = credits.map(calculerCredit);
  const budget = e.budget ? budgetDisponible(e.budget) : null;
  const warnings = [];
  if (res.some((r) => r.type === "infine")) warnings.push("Remboursement in fine : tout le capital reste dû au dernier mois.");
  if (budget) res.forEach((r) => { if (r.premiereEcheance + (r.lignes[0].assurance || 0) > budget.mensualite + 1e-9) warnings.push(`${r.nom} : la première mensualité dépasse le budget mensuel que vous avez indiqué.`); });
  const ids = ["CR-01", "CR-04", "CR-05"];
  if (res.some((r) => r.type === "capital")) ids.push("CR-02");
  if (res.some((r) => r.type === "infine")) ids.push("CR-03");
  if (budget) ids.push("CR-06");
  return {
    ok: true, engineVersion: VERSION_MOTEUR,
    output: { credits: res, budget },
    assumptions: HYPOTHESES.slice(), formulaIds: ids, warnings,
    etapes: res.map((r) => ({ formule: r.type === "constantes" ? "CR-01" : r.type === "capital" ? "CR-02" : "CR-03", calcul: `${r.nom} : 1re échéance ${Math.round(r.premiereEcheance * 100) / 100} ; coût total ${Math.round(r.coutTotal * 100) / 100}` })),
  };
}
