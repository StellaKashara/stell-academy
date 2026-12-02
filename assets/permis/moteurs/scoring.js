// Stell’ A-cademy — Permis de conduire : scores des exercices (F7) et des examens blancs (G3, G6).
// Les exercices et les examens ont des barèmes séparés (F7). Aucun résultat n'est officiel.

export const VERSION_MOTEUR = "permis-scoring 1.0.0";

const pct = (num, den) => (den > 0 ? (100 * num) / den : null); // null = « données insuffisantes »

/**
 * Statistiques d'une séance d'entraînement terminée (F6, F7).
 * @param {{ correctes:number, incorrectes:number, ignorees:number, tempsActifMs:number }} s
 *   tempsActifMs : temps de réponse hors pauses.
 */
export function statsSeance({ correctes, incorrectes, ignorees, tempsActifMs = 0 }) {
  for (const [k, v] of Object.entries({ correctes, incorrectes, ignorees, tempsActifMs })) {
    if (!Number.isFinite(v) || v < 0) return { ok: false, erreurs: [{ champ: k, message: "Nombre positif attendu." }] };
  }
  const N = correctes + incorrectes + ignorees;
  const repondues = correctes + incorrectes;
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: {
      N,
      reussite: pct(correctes, N),
      erreur: pct(incorrectes, N),
      ignorees: pct(ignorees, N),
      tempsMoyenMs: repondues > 0 ? tempsActifMs / repondues : null,
    },
    formulaIds: ["F7-N", "F7-pourcentages", "F7-temps-moyen"],
  };
}

/** Couverture d'un chapitre (F7) : questions uniques traitées / questions disponibles applicables. */
export function couverture(uniquesTraitees, disponibles) {
  return pct(Math.min(uniquesTraitees, disponibles), disponibles);
}

/**
 * Score d'un examen blanc (G3). Le profil vient de _source/permis/profils-examen.json.
 * Une question omise n'est jamais comptée aussi comme erreur (pas de double comptage).
 * @param {{ bonnes:number, ordinaires:number, aggravees:number, omises?:number }} r
 * @param {{ nombre_questions:number, seuil_reussite:number, penalite_ordinaire:number,
 *   penalite_aggravee:number, penalite_omission:number|null, score_plancher:number|null, verifie:boolean }} profil
 */
export function scoreExamen({ bonnes, ordinaires, aggravees, omises = 0 }, profil) {
  const erreurs = [];
  for (const [k, v] of Object.entries({ bonnes, ordinaires, aggravees, omises })) {
    if (!Number.isInteger(v) || v < 0) erreurs.push({ champ: k, message: "Nombre entier positif attendu." });
  }
  if (!erreurs.length && bonnes + ordinaires + aggravees + omises !== profil.nombre_questions) {
    erreurs.push({ champ: "total", message: `Le total doit faire ${profil.nombre_questions} questions.` });
  }
  if (erreurs.length) return { ok: false, erreurs };

  const warnings = [];
  let penaliteOmission = profil.penalite_omission;
  if (omises > 0 && (penaliteOmission === null || penaliteOmission === undefined)) {
    penaliteOmission = 0;
    warnings.push("Le traitement des questions sans réponse n'est pas encore vérifié pour cette région : elles ne sont pas pénalisées ici.");
  }
  if (!profil.verifie) warnings.push("Profil d'examen non vérifié : résultat d'entraînement, non comparable à l'examen officiel.");

  const N = profil.nombre_questions;
  const pointsPerdus = ordinaires * profil.penalite_ordinaire + aggravees * profil.penalite_aggravee + omises * (penaliteOmission || 0);
  const brut = N - pointsPerdus;
  const retenu = profil.score_plancher === null || profil.score_plancher === undefined ? brut : Math.max(brut, profil.score_plancher);
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: {
      scoreBrut: brut,
      score: retenu,
      sur: N,
      reussi: retenu >= profil.seuil_reussite,
      pointsPerdus,
      pourcentageScore: pct(retenu, N),
      pourcentageBonnes: pct(bonnes, N),
    },
    formulaIds: ["G3"],
    warnings,
  };
}
