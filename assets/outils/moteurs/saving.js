// Stell’ A-cademy — moteur « Stell’ Saving » (objectifs d'épargne). Spécification interne F6.
// Rendement hypothétique saisi par l'utilisateur (positif, nul ou négatif) : aucun rendement n'est garanti.

export const VERSION_MOTEUR = "saving 1.0.0";
export const MAX_OBJECTIFS = 5;

export const FREQUENCES = {
  semaine: { libelle: "par semaine", parAn: 52 },
  mois: { libelle: "par mois", parAn: 12 },
  annee: { libelle: "par an", parAn: 1 },
};

export const FORMULES = {
  "SA-01": { nom: "Taux par période", formule: "i = (1 + r)^(1/m) − 1", explication: "Le rendement annuel r est converti en taux par période (m périodes par an), en taux effectif." },
  "SA-02": { nom: "Capital final", formule: "VF = P(1+i)^n + A × ((1+i)^n − 1) ÷ i", explication: "Capital initial P et versements A en fin de période pendant n périodes. Si i = 0 : VF = P + n × A." },
  "SA-03": { nom: "Effort d'épargne", formule: "A = (C − P(1+i)^n) × i ÷ ((1+i)^n − 1)", explication: "Versement nécessaire pour atteindre le montant cible C. Si i = 0 : A = (C − P) ÷ n." },
  "SA-04": { nom: "Pouvoir d'achat futur", formule: "Valeur réelle = VF ÷ (1 + inflation)^années", explication: "Ce que le capital final représente en valeur d'aujourd'hui, selon l'inflation supposée." },
  "SA-05": { nom: "Réserve de sécurité", formule: "Cible = dépenses mensuelles × nombre de mois", explication: "Montant d'une réserve couvrant le nombre de mois de dépenses choisi." },
};

const HYPOTHESES = [
  "Les versements sont faits en fin de période, au même montant chaque fois.",
  "Le rendement et l'inflation sont des hypothèses : ils ne sont pas garantis.",
  "Les éventuels frais et impôts ne sont pas pris en compte.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * Objectif : { nom, mode: 'capital'|'effort', cible?, capitalInitial, duree (mois), frequence,
 *   versement?, rendement (fraction annuelle), inflation?, priorite?, moisDepenses?, depensesMensuelles? }
 */
export function validerObjectif(o, i = 0) {
  const erreurs = [];
  const p = `objectifs.${i}.`;
  const err = (champ, message) => erreurs.push({ champ: p + champ, message });
  if (!["capital", "effort"].includes(o.mode)) err("mode", "Choisissez ce que vous voulez calculer.");
  if (!ok(o.capitalInitial) || o.capitalInitial < 0) err("capitalInitial", "Indiquez le capital de départ (0 accepté).");
  if (!ok(o.duree) || o.duree <= 0 || o.duree > 600) err("duree", "Durée entre 1 et 600 mois.");
  if (!FREQUENCES[o.frequence]) err("frequence", "Choisissez la fréquence des versements.");
  if (!ok(o.rendement) || o.rendement <= -1) err("rendement", "Rendement annuel supérieur à −100 % (0 accepté).");
  if (o.inflation != null && (!ok(o.inflation) || o.inflation <= -1)) err("inflation", "Inflation supérieure à −100 %.");
  const reserve = o.moisDepenses != null || o.depensesMensuelles != null;
  if (reserve) {
    if (!ok(o.moisDepenses) || o.moisDepenses <= 0) err("moisDepenses", "Indiquez un nombre de mois.");
    if (!ok(o.depensesMensuelles) || o.depensesMensuelles < 0) err("depensesMensuelles", "Indiquez vos dépenses mensuelles.");
  }
  if (o.mode === "effort" && !reserve && (!ok(o.cible) || o.cible <= 0)) err("cible", "Indiquez le montant à atteindre.");
  if (o.mode === "capital" && (!ok(o.versement) || o.versement < 0)) err("versement", "Indiquez le versement (0 accepté).");
  return erreurs;
}

/** Nombre de versements sur la durée (arrondi à l'entier inférieur). */
function nbPeriodes(dureeMois, frequence) {
  return Math.floor((dureeMois / 12) * FREQUENCES[frequence].parAn + 1e-9);
}

export function tauxPeriode(rendementAnnuel, parAn) {
  return (1 + rendementAnnuel) ** (1 / parAn) - 1;
}

export function capitalFinal(P, A, i, n) {
  if (Math.abs(i) < 1e-12) return P + n * A;
  const f = (1 + i) ** n;
  return P * f + (A * (f - 1)) / i;
}

export function effort(C, P, i, n) {
  if (n <= 0) return null;
  if (Math.abs(i) < 1e-12) return Math.max(0, (C - P) / n);
  const f = (1 + i) ** n;
  const a = ((C - P * f) * i) / (f - 1);
  return Math.max(0, a);
}

export function calculerObjectif(o, idx = 0) {
  const erreurs = validerObjectif(o, idx);
  if (erreurs.length) return { ok: false, erreurs };
  const m = FREQUENCES[o.frequence].parAn;
  const i = tauxPeriode(o.rendement, m);
  const n = nbPeriodes(o.duree, o.frequence);
  const annees = o.duree / 12;
  const warnings = [];
  if (n === 0) warnings.push("La durée est trop courte pour un seul versement à cette fréquence.");
  const cible = o.moisDepenses != null ? o.moisDepenses * o.depensesMensuelles : (o.cible ?? null);
  let versement = o.versement ?? 0;
  let dejaAtteint = false;
  if (o.mode === "effort") {
    if (capitalFinal(o.capitalInitial, 0, i, n) >= cible - 1e-9) { dejaAtteint = true; versement = 0; }
    else versement = n > 0 ? effort(cible, o.capitalInitial, i, n) : null;
    if (versement == null) warnings.push("Impossible de calculer un versement sans période de versement.");
  }
  const vf = capitalFinal(o.capitalInitial, versement ?? 0, i, n);
  const verse = o.capitalInitial + (versement ?? 0) * n;
  const inflation = o.inflation ?? 0;
  const reel = vf / (1 + inflation) ** annees;
  if (o.rendement < 0) warnings.push("Rendement négatif : le capital final est inférieur aux sommes versées.");
  if (dejaAtteint) warnings.push("Le capital de départ suffit déjà à atteindre la cible avec ces hypothèses.");
  // Évolution (un point par année et à la fin)
  const evolution = [];
  for (let k = 0; k <= n; k++) {
    if (k === n || k % m === 0) evolution.push({ periode: k, capital: capitalFinal(o.capitalInitial, versement ?? 0, i, k), verse: o.capitalInitial + (versement ?? 0) * k });
  }
  return {
    ok: true,
    nom: (o.nom && String(o.nom).trim()) || `Objectif ${idx + 1}`,
    priorite: o.priorite ?? idx + 1,
    mode: o.mode, cible, versement, frequence: o.frequence, n, tauxPeriode: i,
    capitalFinal: vf, totalVerse: verse, interets: vf - verse, valeurReelle: reel, inflation,
    atteint: cible == null ? null : vf >= cible - 0.005,
    evolution, warnings, dejaAtteint,
  };
}

export function calculer(e) {
  const objectifs = Array.isArray(e.objectifs) ? e.objectifs : [];
  const erreurs = [];
  if (!objectifs.length) erreurs.push({ champ: "objectifs", message: "Ajoutez au moins un objectif." });
  if (objectifs.length > MAX_OBJECTIFS) erreurs.push({ champ: "objectifs", message: `Maximum ${MAX_OBJECTIFS} objectifs.` });
  objectifs.forEach((o, i) => erreurs.push(...validerObjectif(o, i)));
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const res = objectifs.map(calculerObjectif).sort((a, b) => a.priorite - b.priorite);
  const effortMensuelTotal = res.reduce((s, r) => s + ((r.versement ?? 0) * FREQUENCES[r.frequence].parAn) / 12, 0);
  const ids = ["SA-01", "SA-02", "SA-04"];
  if (res.some((r) => r.mode === "effort")) ids.push("SA-03");
  if (objectifs.some((o) => o.moisDepenses != null)) ids.push("SA-05");
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: { objectifs: res, effortMensuelTotal },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ids,
    warnings: res.flatMap((r) => r.warnings.map((w) => `${r.nom} : ${w}`)),
    etapes: res.map((r) => ({ formule: r.mode === "effort" ? "SA-03" : "SA-02", calcul: `${r.nom} : ${r.n} versements de ${r2(r.versement ?? 0)} → capital final ${r2(r.capitalFinal)}` })),
  };
}

function r2(x) { return String(Math.round(x * 100) / 100).replace(".", ","); }
