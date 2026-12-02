// Stell’ A-cademy — Permis de conduire : progression (cahier des charges J3, J4, J5, J6, J7).
// Ces indicateurs sont des aides pédagogiques NON officielles et NON prédictives.
// Les seuils et pondérations sont des choix de conception configurables (registre Q).

export const VERSION_MOTEUR = "permis-progression 1.0.0";

export const REGLAGES = {
  minQuestionsNotion: 5,
  demiVieJours: 30,
  poidsIndice: { E: 0.35, M: 0.25, G: 0.2, C: 0.15, R: 0.05 },
  nbSimulations: 5,
  joursRegularite: 14,
};

export const NIVEAUX = [
  [90, "Maîtrisé"], [75, "Bien maîtrisé"], [60, "En progression"], [40, "En apprentissage"], [0, "Découverte"],
];

export function niveau(maitrise) {
  if (maitrise === null || maitrise === undefined) return "Données insuffisantes";
  return NIVEAUX.find(([s]) => maitrise >= s)[1];
}

const jours = (a, b) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000;

/**
 * Maîtrise d'une notion (J3) : dernière réponse par groupe de variantes, pondération de récence
 * (demi-vie 30 jours), au moins 5 questions distinctes ; sinon null (« données insuffisantes »).
 * @param {{ questionId:string, variantGroup?:string|null, correct:boolean, date:string }[]} reponses
 */
export function maitriseNotion(reponses, aujourdhui, r = REGLAGES) {
  const dernieres = new Map();
  for (const x of reponses) {
    const g = x.variantGroup || x.questionId;
    const avant = dernieres.get(g);
    if (!avant || x.date >= avant.date) dernieres.set(g, x);
  }
  if (dernieres.size < r.minQuestionsNotion) return null;
  let somme = 0;
  let bonnes = 0;
  for (const x of dernieres.values()) {
    const w = 0.5 ** (Math.max(0, jours(x.date, aujourdhui)) / r.demiVieJours);
    somme += w;
    if (x.correct) bonnes += w;
  }
  return somme > 0 ? (100 * bonnes) / somme : null;
}

/**
 * Indice de préparation P (J4) = 0,35E + 0,25M + 0,20G + 0,15C + 0,05R. Non calculé si une composante manque.
 * @param {{ simulations:{score:number, sur:number}[], maitrises:(number|null)[], reussiteAggravees:number|null,
 *   notionsEtudiees:number, notionsApplicables:number, joursRevision:number, objectifJours:number }} d
 *   simulations : simulations COMPLÈTES, de la plus ancienne à la plus récente.
 */
export function indicePreparation(d, r = REGLAGES) {
  const manquantes = [];
  const dernieres = d.simulations.slice(-r.nbSimulations);
  const E = dernieres.length ? dernieres.reduce((s, x) => s + (100 * x.score) / x.sur, 0) / dernieres.length : null;
  const evaluables = d.maitrises.filter((m) => m !== null && m !== undefined);
  const M = evaluables.length ? evaluables.reduce((s, x) => s + x, 0) / evaluables.length : null;
  const G = d.reussiteAggravees ?? null;
  const C = d.notionsApplicables > 0 ? (100 * d.notionsEtudiees) / d.notionsApplicables : null;
  const R = d.objectifJours > 0 ? Math.min(100, (100 * d.joursRevision) / d.objectifJours) : null;
  for (const [k, v] of Object.entries({ E, M, G, C, R })) if (v === null) manquantes.push(k);
  if (manquantes.length) return { ok: true, output: { indice: null, manquantes, composantes: { E, M, G, C, R } } };
  const p = r.poidsIndice;
  const indice = p.E * E + p.M * M + p.G * G + p.C * C + p.R * R;
  return { ok: true, engineVersion: VERSION_MOTEUR, output: { indice, palier: palier(indice), composantes: { E, M, G, C, R }, manquantes: [] }, formulaIds: ["J4"] };
}

export function palier(P) {
  if (P === null) return "Évaluation en cours";
  if (P >= 85) return "Très avancé (voir conditions)";
  if (P >= 70) return "Bonne progression";
  if (P >= 50) return "Intermédiaire";
  if (P >= 25) return "Apprentissage";
  return "Début";
}

/**
 * « Très bonne préparation » (J5) : toutes les conditions doivent être réunies.
 * @returns {{ atteint:boolean, conditions:{libelle:string, ok:boolean}[] }}
 */
export function tresBonnePreparation({ indice, simulations, couvertureNotions, maitriseAggravees, maitrisesChapitres }) {
  const cinq = simulations.slice(-5);
  const trois = simulations.slice(-3);
  const conditions = [
    { libelle: "Indice de préparation d'au moins 85", ok: indice !== null && indice >= 85 },
    { libelle: "5 dernières simulations complètes réussies", ok: cinq.length === 5 && cinq.every((s) => s.reussi) },
    { libelle: "Moyenne des 5 dernières simulations d'au moins 45/50", ok: cinq.length === 5 && cinq.reduce((s, x) => s + (50 * x.score) / x.sur, 0) / 5 >= 45 },
    { libelle: "Au moins 90 % des notions étudiées", ok: couvertureNotions !== null && couvertureNotions >= 90 },
    { libelle: "Au moins 95 % de maîtrise des questions à barème aggravé", ok: maitriseAggravees !== null && maitriseAggravees >= 95 },
    { libelle: "Aucune erreur aggravée sur les 3 dernières simulations", ok: trois.length === 3 && trois.every((s) => s.aggravees === 0) },
    { libelle: "Chaque chapitre maîtrisé à au moins 75 %", ok: maitrisesChapitres.length > 0 && maitrisesChapitres.every((m) => m !== null && m >= 75) },
  ];
  return { atteint: conditions.every((c) => c.ok), conditions };
}

/** Récompenses (J6) : aucune comparaison entre élèves, aucune pénalité d'absence. */
export function recompenses(s) {
  const liste = [
    ["premier-pas", "Premier pas", s.seances >= 1],
    ["explorateur", "Explorateur", s.chapitresEtudies >= 5],
    ["expert-panneaux", "Expert panneaux", (s.maitriseChapitre?.signalisation ?? 0) >= 90],
    ["maitre-priorites", "Maître des priorités", (s.maitriseChapitre?.priorites ?? 0) >= 90],
    ["conducteur-vigilant", "Conducteur vigilant", (s.maitriseAggravees ?? 0) >= 95],
    ["perseverant", "Persévérant", s.joursConsecutifs >= 7],
    ["precision", "Précision", s.meilleureSerie >= 20],
    ["sans-faute", "Sans faute", s.examenParfait === true],
    ["objectif-permis", "Objectif permis", s.simulationsReussies >= 5],
  ];
  return liste.map(([id, nom, obtenue]) => ({ id, nom, obtenue: Boolean(obtenue) }));
}

export const DUREES_PLAN = [3, 7, 14, 30];
export const MINUTES_JOUR = [15, 30, 45, 60, 90, 120];
export const REPARTITIONS = {
  debutant: { cours: 40, exercices: 30, erreurs: 20, simulations: 10 },
  intermediaire: { cours: 20, exercices: 35, erreurs: 25, simulations: 20 },
  avance: { cours: 10, exercices: 20, erreurs: 30, simulations: 40 },
};

/**
 * Programme de révision (J7). Temps total = jours × minutes ; répartition arrondie en conservant le total.
 * dureeSimulation : bloc continu nécessaire pour une simulation (durée indicative du profil, 30 min par défaut).
 */
export function planRevision({ jours, minutesParJour, niveau: niv, dureeSimulation = 30 }) {
  const erreurs = [];
  if (!Number.isInteger(jours) || jours < 1 || jours > 365) erreurs.push({ champ: "jours", message: "Entre 1 et 365 jours." });
  if (!MINUTES_JOUR.includes(minutesParJour)) erreurs.push({ champ: "minutes", message: "15, 30, 45, 60, 90 ou 120 minutes par jour." });
  if (!REPARTITIONS[niv]) erreurs.push({ champ: "niveau", message: "Niveau inconnu." });
  if (erreurs.length) return { ok: false, erreurs };
  const total = jours * minutesParJour;
  const part = REPARTITIONS[niv];
  const minutes = {};
  const restes = [];
  let somme = 0;
  for (const [k, p] of Object.entries(part)) {
    const x = (total * p) / 100;
    minutes[k] = Math.floor(x);
    somme += minutes[k];
    restes.push([k, x - Math.floor(x)]);
  }
  restes.sort((a, b) => b[1] - a[1]);
  for (let i = 0; somme < total; i++, somme++) minutes[restes[i % restes.length][0]] += 1;
  const warnings = [];
  const simulationsPossibles = Math.floor(minutes.simulations / dureeSimulation);
  if (minutesParJour < dureeSimulation) warnings.push(`Une simulation demande un bloc continu d'environ ${dureeSimulation} minutes : prévoyez quelques jours plus longs.`);
  if (simulationsPossibles === 0) warnings.push("Le temps prévu ne permet pas une simulation complète : augmentez la durée ou le nombre de jours.");
  return { ok: true, engineVersion: VERSION_MOTEUR, output: { total, minutes, simulationsPossibles }, warnings, formulaIds: ["J7"] };
}
