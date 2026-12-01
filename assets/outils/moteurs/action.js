// Stell’ A-cademy — moteur « Stell’ Action » (H7) : objectifs, tâches, OKR et matrice d'Eisenhower.
export const VERSION_MOTEUR = "action 1.0.0";

export const FORMULES = {
  "AC-01": { nom: "Progression des tâches", formule: "Progression = tâches terminées ÷ tâches", explication: "Exemple : 3 tâches terminées sur 4 → 75 %." },
  "AC-02": { nom: "Résultat clé (OKR)", formule: "Progression = (valeur actuelle − départ) ÷ (cible − départ)", explication: "Fonctionne aussi pour une cible plus basse que le départ (ex. réduire un délai). Si la cible est égale au départ, ce n’est pas calculable." },
  "AC-03": { nom: "Matrice d’Eisenhower", formule: "Urgent × important → 4 cases", explication: "Faire maintenant, planifier, déléguer ou simplifier, abandonner." },
};

export const CASES = {
  faire: { libelle: "Urgent et important : à faire maintenant" },
  planifier: { libelle: "Important, pas urgent : à planifier" },
  deleguer: { libelle: "Urgent, pas important : à déléguer ou simplifier" },
  abandonner: { libelle: "Ni urgent ni important : à abandonner" },
};

export const SMART = [
  ["specifique", "Spécifique", "L’objectif dit précisément ce que vous voulez obtenir."],
  ["mesurable", "Mesurable", "Vous saurez dire si c’est atteint (chiffre, livrable)."],
  ["atteignable", "Atteignable", "C’est ambitieux mais réaliste avec vos moyens."],
  ["realiste", "Pertinent", "C’est utile pour vos priorités du moment."],
  ["temporel", "Temporellement défini", "Il y a une date d’échéance."],
];

export function progressionTaches(taches) {
  const t = (taches || []).filter((x) => String(x.nom || "").trim());
  if (!t.length) return null;
  const faites = t.filter((x) => x.terminee).length;
  return { faites, total: t.length, part: faites / t.length };
}

export function okr({ depart, cible, actuel }) {
  const ok = (x) => typeof x === "number" && Number.isFinite(x);
  if (![depart, cible, actuel].every(ok)) return { calculable: false, raison: "Valeurs manquantes." };
  if (cible === depart) return { calculable: false, raison: "La cible est égale au départ : progression non calculable." };
  const brut = (actuel - depart) / (cible - depart);
  return { calculable: true, brut, part: Math.max(0, Math.min(1, brut)), decroissant: cible < depart, depasse: brut > 1 };
}

export function caseEisenhower(urgent, important) {
  return important ? (urgent ? "faire" : "planifier") : (urgent ? "deleguer" : "abandonner");
}

/** objectifs : [{ titre, methode:'smart'|'okr'|'libre', echeance, smart:{...}, resultats:[{nom,depart,cible,actuel}], taches:[{nom, terminee, urgent, important, echeance}] }] */
export function analyser(objectifs, aujourdhui) {
  const res = objectifs.filter((o) => String(o.titre || "").trim()).map((o) => {
    const p = progressionTaches(o.taches);
    const krs = (o.resultats || []).filter((k) => String(k.nom || "").trim()).map((k) => ({ ...k, ...okr(k) }));
    const calc = krs.filter((k) => k.calculable);
    const okrMoyen = calc.length ? calc.reduce((s, k) => s + k.part, 0) / calc.length : null;
    const smartCoches = SMART.filter(([k]) => o.smart?.[k]).length;
    const enRetard = (o.taches || []).filter((t) => String(t.nom || "").trim() && !t.terminee && t.echeance && aujourdhui && t.echeance < aujourdhui).map((t) => t.nom);
    return { titre: o.titre.trim(), methode: o.methode, echeance: o.echeance || null, taches: p, resultats: krs, okrMoyen, smartCoches, enRetard,
      progression: o.methode === "okr" && okrMoyen != null ? okrMoyen : p ? p.part : null };
  });
  const matrice = { faire: [], planifier: [], deleguer: [], abandonner: [] };
  objectifs.forEach((o) => (o.taches || []).forEach((t) => { if (String(t.nom || "").trim() && !t.terminee) matrice[caseEisenhower(!!t.urgent, !!t.important)].push({ tache: t.nom.trim(), objectif: o.titre }); }));
  return { ok: true, engineVersion: VERSION_MOTEUR, output: { objectifs: res, matrice }, formulaIds: ["AC-01", "AC-02", "AC-03"] };
}
