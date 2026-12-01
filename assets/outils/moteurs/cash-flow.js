// Stell’ A-cademy — moteur « Stell’ Cash Flow » : trésorerie PRÉVISIONNELLE sur hypothèses saisies. Spécification interne F1.
// Ce n'est pas une comptabilité : on décale simplement les flux selon les délais de paiement indiqués.

export const VERSION_MOTEUR = "cash-flow 1.0.0";
export const HORIZONS = [3, 6, 12, 24, 36];
export const MAX_LIGNES = 40;

export const FORMULES = {
  "CF-01": { nom: "Solde du mois", formule: "Solde(t) = solde(t − 1) + encaissements(t) − décaissements(t)", explication: "La trésorerie de fin de mois, à partir du solde de départ." },
  "CF-02": { nom: "Décalage de paiement", formule: "Mois d'encaissement = mois de la vente + arrondi(délai en jours ÷ 30)", explication: "Un client qui paie à 60 jours fait entrer l'argent deux mois après la vente. Convention : 30 jours = 1 mois." },
  "CF-03": { nom: "Manque de trésorerie", formule: "Manque = max(0 ; seuil − solde le plus bas)", explication: "Montant qu'il faudrait trouver pour ne jamais descendre sous le seuil choisi." },
};

const HYPOTHESES = [
  "Les montants sont des prévisions que vous saisissez (TVA comprise ou non : restez cohérent).",
  "Les délais de paiement sont convertis en mois entiers (30 jours = 1 mois).",
  "Un flux décalé au-delà de l'horizon n'apparaît pas dans le tableau.",
  "Outil de prévision, pas de comptabilité.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * @param {{ horizon:number, soldeInitial:number, seuil:number, retardClients?:number,
 *   lignes:{ libelle?:string, sens:'recette'|'depense', frequence:'mensuelle'|'ponctuelle'|'trimestrielle'|'annuelle',
 *     montant:number, moisDebut:number, moisFin?:number|null, delaiJours?:number, variation?:number }[],
 *   scenarios?: { pessimiste:{recettes:number, depenses:number}, optimiste:{recettes:number, depenses:number} } }} e
 *   moisDebut : 1 = premier mois de l'horizon. variation : évolution mensuelle (fraction) pour les flux variables.
 */
export function valider(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  if (!HORIZONS.includes(e.horizon)) err("horizon", "Choisissez un horizon.");
  if (!ok(e.soldeInitial)) err("soldeInitial", "Indiquez la trésorerie de départ (0 accepté, négatif possible).");
  if (!ok(e.seuil)) err("seuil", "Indiquez un seuil d'alerte (0 accepté).");
  if (e.retardClients != null && (!ok(e.retardClients) || e.retardClients < 0)) err("retardClients", "Retard positif (0 accepté).");
  const l = e.lignes || [];
  if (l.length > MAX_LIGNES) err("lignes", `Maximum ${MAX_LIGNES} lignes.`);
  l.forEach((x, i) => {
    const p = `lignes.${i}.`;
    if (!["recette", "depense"].includes(x.sens)) err(p + "sens", "Recette ou dépense ?");
    if (!["mensuelle", "ponctuelle", "trimestrielle", "annuelle"].includes(x.frequence)) err(p + "frequence", "Choisissez une fréquence.");
    if (!ok(x.montant) || x.montant < 0) err(p + "montant", "Montant positif (le sens est donné par recette / dépense).");
    if (!ok(x.moisDebut) || x.moisDebut < 1 || !Number.isInteger(x.moisDebut)) err(p + "moisDebut", "Mois de départ entier, à partir de 1.");
    if (x.moisFin != null && (!ok(x.moisFin) || x.moisFin < x.moisDebut)) err(p + "moisFin", "Le mois de fin doit suivre le mois de début.");
    if (x.delaiJours != null && (!ok(x.delaiJours) || x.delaiJours < 0)) err(p + "delaiJours", "Délai positif (0 = paiement immédiat).");
    if (x.variation != null && (!ok(x.variation) || x.variation <= -1)) err(p + "variation", "Variation supérieure à −100 %.");
  });
  return erreurs;
}

/** Mois (1 à n) où une ligne génère un flux, avant décalage. */
function moisDeFlux(l, n) {
  const fin = Math.min(l.moisFin ?? n, n);
  const pas = { mensuelle: 1, trimestrielle: 3, annuelle: 12 }[l.frequence];
  if (l.frequence === "ponctuelle") return l.moisDebut <= n ? [l.moisDebut] : [];
  const r = [];
  for (let m = l.moisDebut; m <= fin; m += pas) r.push(m);
  return r;
}

function simuler(e, coefRecettes = 1, coefDepenses = 1) {
  const n = e.horizon;
  const enc = Array(n).fill(0), dec = Array(n).fill(0);
  const horsHorizon = [];
  for (const l of e.lignes) {
    const decalage = Math.round((l.delaiJours || 0) / 30) + (l.sens === "recette" ? Math.round(e.retardClients || 0) : 0);
    const coef = l.sens === "recette" ? coefRecettes : coefDepenses;
    moisDeFlux(l, n).forEach((m, k) => {
      const montant = l.montant * (1 + (l.variation || 0)) ** k * coef;
      const cible = m + decalage;
      if (cible > n) { horsHorizon.push({ libelle: l.libelle, mois: cible, montant, sens: l.sens }); return; }
      if (l.sens === "recette") enc[cible - 1] += montant; else dec[cible - 1] += montant;
    });
  }
  const mois = [];
  let solde = e.soldeInitial;
  for (let t = 0; t < n; t++) {
    solde += enc[t] - dec[t];
    mois.push({ mois: t + 1, encaissements: enc[t], decaissements: dec[t], net: enc[t] - dec[t], solde });
  }
  const minimum = Math.min(...mois.map((m) => m.solde));
  return {
    mois,
    soldeFinal: solde,
    minimum,
    moisMinimum: mois.find((m) => m.solde === minimum).mois,
    moisSousSeuil: mois.filter((m) => m.solde < e.seuil - 1e-9).map((m) => m.mois),
    manque: Math.max(0, e.seuil - minimum),
    horsHorizon,
  };
}

export function calculer(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const lignes = e.lignes.map((l, i) => ({ ...l, libelle: (l.libelle && String(l.libelle).trim()) || `${l.sens === "recette" ? "Recette" : "Dépense"} ${i + 1}` }));
  const base = { ...e, lignes };
  const sc = e.scenarios || { pessimiste: { recettes: -0.15, depenses: 0.05 }, optimiste: { recettes: 0.1, depenses: 0 } };
  const inter = simuler(base);
  const scenarios = {
    pessimiste: simuler(base, 1 + sc.pessimiste.recettes, 1 + sc.pessimiste.depenses),
    intermediaire: inter,
    optimiste: simuler(base, 1 + sc.optimiste.recettes, 1 + sc.optimiste.depenses),
  };
  const warnings = [];
  if (inter.moisSousSeuil.length) warnings.push(`La trésorerie passe sous le seuil de ${e.seuil} € au(x) mois ${inter.moisSousSeuil.join(", ")}.`);
  if (inter.horsHorizon.length) warnings.push(`${inter.horsHorizon.length} flux tombent après l'horizon choisi à cause des délais de paiement.`);
  if (scenarios.pessimiste.manque > inter.manque) warnings.push("Dans le scénario pessimiste, le manque de trésorerie est plus important : prévoyez une marge.");
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: { ...inter, scenarios, seuil: e.seuil, soldeInitial: e.soldeInitial, horizon: e.horizon },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["CF-01", "CF-02", "CF-03"],
    warnings,
    etapes: [{ formule: "CF-03", calcul: `Manque = max(0 ; ${e.seuil} − ${Math.round(inter.minimum * 100) / 100}) = ${Math.round(inter.manque * 100) / 100}` }],
  };
}
