// Stell’ A-cademy — moteur « Stell’ Exam » (moyennes et note nécessaire). Spécification interne G2.
// Les règles de l'établissement (pondérations, seuils de réussite, compensations) priment toujours :
// l'outil ne prend aucune décision officielle de réussite.

export const VERSION_MOTEUR = "exam 1.0.0";
export const MAX_MATIERES = 20;
export const MAX_EVALUATIONS = 10;

export const FORMULES = {
  "EX-01": { nom: "Normalisation", formule: "Note sur B = note ÷ barème × B", explication: "Toutes les notes sont ramenées au même barème (par exemple sur 20) avant de faire des moyennes." },
  "EX-02": { nom: "Moyenne pondérée", formule: "Moyenne = Σ (note × poids) ÷ Σ poids", explication: "Chaque note compte selon son poids (pourcentage dans la matière, ou crédits entre matières)." },
  "EX-03": { nom: "Note nécessaire", formule: "Note nécessaire = (objectif × poids total − points acquis) ÷ poids restant", explication: "Moyenne à obtenir sur les évaluations restantes pour atteindre l'objectif." },
};

const HYPOTHESES = [
  "Les poids et barèmes sont ceux que vous saisissez : vérifiez-les dans le règlement de votre établissement.",
  "Une évaluation sans note est considérée comme « à venir ».",
  "Les éventuelles règles de compensation, de seuil minimal ou d'arrondi de votre établissement ne sont pas appliquées.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * @param {{ bareme:number, objectif:number, matieres:{ nom?:string, credits:number,
 *   evaluations:{ nom?:string, poids:number, note?:number|null, sur:number }[] }[],
 *   hypotheses?: {pessimiste:number, intermediaire:number, optimiste:number} }} e
 *   bareme : barème d'affichage (10, 20, 100…). objectif et hypothèses sur ce barème.
 */
export function valider(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  if (!ok(e.bareme) || e.bareme <= 0) err("bareme", "Choisissez un barème.");
  if (!ok(e.objectif) || e.objectif < 0 || (ok(e.bareme) && e.objectif > e.bareme)) err("objectif", "Objectif entre 0 et le barème.");
  const m = e.matieres || [];
  if (!m.length) err("matieres", "Ajoutez au moins une matière.");
  if (m.length > MAX_MATIERES) err("matieres", `Maximum ${MAX_MATIERES} matières.`);
  m.forEach((ma, i) => {
    if (!ok(ma.credits) || ma.credits <= 0) err(`matieres.${i}.credits`, "Poids ou crédits supérieurs à zéro.");
    const ev = ma.evaluations || [];
    if (!ev.length) err(`matieres.${i}.evaluations`, "Ajoutez au moins une évaluation.");
    if (ev.length > MAX_EVALUATIONS) err(`matieres.${i}.evaluations`, `Maximum ${MAX_EVALUATIONS} évaluations.`);
    ev.forEach((v, j) => {
      const p = `matieres.${i}.evaluations.${j}.`;
      if (!ok(v.poids) || v.poids <= 0) err(p + "poids", "Poids supérieur à zéro.");
      if (!ok(v.sur) || v.sur <= 0) err(p + "sur", "Barème de l'évaluation supérieur à zéro.");
      if (v.note != null && (!ok(v.note) || v.note < 0 || (ok(v.sur) && v.note > v.sur))) err(p + "note", "Note entre 0 et le barème de l'évaluation.");
    });
  });
  if (e.hypotheses) {
    for (const k of ["pessimiste", "intermediaire", "optimiste"]) {
      const h = e.hypotheses[k];
      if (!ok(h) || h < 0 || (ok(e.bareme) && h > e.bareme)) err(`hypotheses.${k}`, "Hypothèse entre 0 et le barème.");
    }
  }
  return erreurs;
}

/** Note nécessaire sur les évaluations restantes (sur le barème B), ou état. */
export function noteNecessaire(objectif, poidsTotal, pointsAcquis, poidsRestant, B) {
  if (poidsRestant <= 1e-12) return { etat: pointsAcquis / poidsTotal >= objectif - 1e-9 ? "atteint" : "impossible", note: null };
  const n = (objectif * poidsTotal - pointsAcquis) / poidsRestant;
  if (n <= 1e-12) return { etat: "atteint", note: Math.max(0, n) };
  if (n > B + 1e-9) return { etat: "impossible", note: n };
  return { etat: "possible", note: n };
}

function analyserMatiere(ma, B, objectif, idx) {
  const evals = ma.evaluations.map((v, j) => ({
    nom: (v.nom && String(v.nom).trim()) || `Évaluation ${j + 1}`,
    poids: v.poids, sur: v.sur, note: v.note ?? null,
    noteNormalisee: v.note == null ? null : (v.note / v.sur) * B,
  }));
  const poidsTotal = evals.reduce((s, v) => s + v.poids, 0);
  const faites = evals.filter((v) => v.note != null);
  const poidsFait = faites.reduce((s, v) => s + v.poids, 0);
  const points = faites.reduce((s, v) => s + v.noteNormalisee * v.poids, 0);
  return {
    nom: (ma.nom && String(ma.nom).trim()) || `Matière ${idx + 1}`,
    credits: ma.credits,
    evaluations: evals,
    poidsTotal, poidsFait, poidsRestant: poidsTotal - poidsFait,
    pointsAcquis: points,
    moyenneActuelle: poidsFait > 0 ? points / poidsFait : null,
    avancement: poidsTotal > 0 ? poidsFait / poidsTotal : 0,
    necessaire: noteNecessaire(objectif, poidsTotal, points, poidsTotal - poidsFait, B),
    projection: (h) => (points + h * (poidsTotal - poidsFait)) / poidsTotal,
  };
}

export function calculer(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const B = e.bareme;
  const matieres = e.matieres.map((m, i) => analyserMatiere(m, B, e.objectif, i));
  const creditsTotal = matieres.reduce((s, m) => s + m.credits, 0);

  // Moyenne générale actuelle : uniquement sur les matières qui ont au moins une note
  const avecNotes = matieres.filter((m) => m.moyenneActuelle != null);
  const creditsNotes = avecNotes.reduce((s, m) => s + m.credits, 0);
  const moyenneActuelle = creditsNotes > 0 ? avecNotes.reduce((s, m) => s + m.moyenneActuelle * m.credits, 0) / creditsNotes : null;

  // Note nécessaire globale : chaque évaluation pèse (poids/poidsTotal matière) × crédits
  let acquis = 0, restant = 0;
  for (const m of matieres) {
    for (const v of m.evaluations) {
      const w = (v.poids / m.poidsTotal) * m.credits;
      if (v.note != null) acquis += v.noteNormalisee * w; else restant += w;
    }
  }
  const necessaireGlobal = noteNecessaire(e.objectif, creditsTotal, acquis, restant, B);

  const h = e.hypotheses || null;
  const scenarios = h ? Object.fromEntries(["pessimiste", "intermediaire", "optimiste"].map((k) => [k, {
    hypothese: h[k],
    moyenneGenerale: matieres.reduce((s, m) => s + m.projection(h[k]) * m.credits, 0) / creditsTotal,
    matieres: matieres.map((m) => ({ nom: m.nom, moyenne: m.projection(h[k]) })),
  }])) : null;

  const warnings = [];
  if (necessaireGlobal.etat === "impossible") warnings.push("Avec les notes déjà obtenues, l'objectif général n'est plus atteignable sur le barème choisi.");
  matieres.filter((m) => m.necessaire.etat === "impossible" && m.poidsRestant > 0).forEach((m) => warnings.push(`${m.nom} : objectif hors d'atteinte sur les évaluations restantes.`));

  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: {
      bareme: B, objectif: e.objectif, creditsTotal, moyenneActuelle, necessaireGlobal, scenarios,
      matieres: matieres.map(({ projection, ...m }) => m),
    },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["EX-01", "EX-02", "EX-03"],
    warnings,
    etapes: necessaireGlobal.note != null ? [{ formule: "EX-03", calcul: `(${r2(e.objectif)} × ${r2(creditsTotal)} − ${r2(acquis)}) ÷ ${r2(restant)} = ${r2(necessaireGlobal.note)}` }] : [],
  };
}

function r2(x) { return String(Math.round(x * 10000) / 10000).replace(".", ","); }
