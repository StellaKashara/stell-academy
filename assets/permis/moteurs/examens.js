// Stell’ A-cademy — Permis de conduire : composition des examens blancs (cahier des charges G1, G4).
// 10 séries fixes (reproductibles) et un générateur dynamique ; thèmes équilibrés entre chapitres,
// sans prétendre reproduire une répartition officielle non publiée ; jamais de doublon ni de variante proche.

import { serieSimple } from "./adaptatif.js";

export const VERSION_MOTEUR = "permis-examens 1.0.0";
export const NB_SERIES_FIXES = 10;

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function graine(n) {
  let a = n >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Compose un examen blanc.
 * @param {object[]} questions  questions applicables (déjà filtrées par région, date, statut)
 * @param {object} profil       profil d'examen de la région
 * @param {{ serie?:number|null, mode?:"accompagne"|"progressif"|"strict", rng?:()=>number }} o
 *   serie : 1 à 10 pour une série fixe ; null pour une série dynamique.
 */
export function composerExamen(questions, profil, { serie = null, mode = "accompagne", rng } = {}) {
  if (mode === "strict" && !profil.verifie) {
    return { ok: false, erreurs: [{ champ: "mode", message: "Le mode strict n'est pas disponible : les règles officielles de l'examen pour cette région doivent encore être vérifiées." }] };
  }
  if (serie !== null && (!Number.isInteger(serie) || serie < 1 || serie > NB_SERIES_FIXES)) {
    return { ok: false, erreurs: [{ champ: "serie", message: "Série fixe de 1 à 10." }] };
  }
  const N = profil.nombre_questions;
  // Série fixe : l'ordre des questions dépend seulement du numéro de série et des identifiants.
  const base = [...questions].sort((x, y) => (x.id < y.id ? -1 : 1));
  const tirage = serie !== null ? graine(1000 + serie) : rng || Math.random;
  let liste = serieSimple(base, N, () => true, { rng: tirage }).output.questions;
  if (liste.length < N) {
    return { ok: false, erreurs: [{ champ: "stock", message: `Pas encore assez de questions validées pour un examen blanc complet (${liste.length} sur ${N}).` }], disponibles: liste.length };
  }
  if (mode === "progressif") liste = [...liste].sort((x, y) => x.difficulty - y.difficulty);
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: {
      questions: liste,
      // Instantané : identifiants et versions des questions + profil utilisé (G4)
      instantane: { profil: profil.id, profilVersion: profil.version, questions: liste.map((q) => `${q.id}@${q.version}`), serie, mode },
    },
  };
}

/** Classe les réponses d'un examen pour le calcul du score (G3). */
export function bilanReponses(journal) {
  const b = { bonnes: 0, ordinaires: 0, aggravees: 0, omises: 0 };
  for (const { q, etat } of journal) {
    if (etat === "correcte") b.bonnes += 1;
    else if (etat === "ignoree") b.omises += 1;
    else if (q.severity === "aggravated") b.aggravees += 1;
    else b.ordinaires += 1;
  }
  return b;
}

/**
 * Ordre des réponses à l'examen : mélangé, mais toujours le même pour une question donnée
 * (les séries restent comparables). Vrai / Faux garde son ordre naturel.
 */
export function ordreReponses(q) {
  if (q.type === "true_false") return [...q.options];
  let h = 0;
  for (const c of `${q.id}@${q.version}`) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  const rng = graine(h);
  const t = [...q.options];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}
