// Stell’ A-cademy — Permis de conduire : calculateur de distance de RÉACTION (cahier des charges I4, I5).
// distance (m) = vitesse (km/h) ÷ 3,6 × temps de réaction (s).
// Ce n'est ni une distance minimale réglementaire, ni une distance d'arrêt complète (le freinage n'est pas inclus).

export const VERSION_MOTEUR = "permis-distance 1.0.0";
export const VITESSES = Array.from({ length: 12 }, (_, i) => (i + 1) * 10); // 10 à 120 km/h
export const TEMPS = [0.5, 1, 1.5, 2, 2.5, 3]; // secondes (temps de réaction supposé)

export const HYPOTHESES = [
  "Vitesse constante pendant le temps de réaction.",
  "Le temps de réaction est une hypothèse : il varie selon la personne, la fatigue, l'attention et la situation.",
  "La distance de freinage n'est pas comprise : la distance d'arrêt réelle est plus longue.",
];

export function distanceReaction(vitesseKmh, tempsS) {
  const erreurs = [];
  if (!VITESSES.includes(vitesseKmh)) erreurs.push({ champ: "vitesse", message: "Vitesse entre 10 et 120 km/h, par paliers de 10." });
  if (!TEMPS.includes(tempsS)) erreurs.push({ champ: "temps", message: "Temps de réaction entre 0,5 et 3 secondes, par paliers de 0,5." });
  if (erreurs.length) return { ok: false, erreurs };
  const ms = vitesseKmh / 3.6;
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: { metresParSeconde: ms, distance: ms * tempsS },
    assumptions: HYPOTHESES,
    formulaIds: ["I4-reaction"],
    etapes: [
      `${vitesseKmh} km/h ÷ 3,6 = ${ms.toFixed(1).replace(".", ",")} m par seconde`,
      `${ms.toFixed(1).replace(".", ",")} m/s × ${String(tempsS).replace(".", ",")} s = ${(ms * tempsS).toFixed(1).replace(".", ",")} m`,
    ],
  };
}

/** Tableau pour le graphique : distance de réaction pour chaque vitesse, à temps donné. */
export function serie(tempsS) {
  return VITESSES.map((v) => ({ vitesse: v, distance: (v / 3.6) * tempsS }));
}
