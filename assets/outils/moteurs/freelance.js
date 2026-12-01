// Stell’ A-cademy — moteur « Stell’ Freelance » (tarif d'indépendant). Spécification interne E6.
// Convention fiscale SIMPLIFIÉE : un seul taux de prélèvements, saisi par l'utilisateur.
// Ce n'est pas un calcul d'impôt ni de cotisations sociales.

export const VERSION_MOTEUR = "freelance 1.0.0";

export const FORMULES = {
  "FR-01": { nom: "Chiffre d'affaires cible", formule: "CA cible = charges + réserve + revenu net ÷ (1 − taux de prélèvements)", explication: "Ce qu'il faut facturer sur l'année pour payer les charges, constituer la réserve et garder le revenu net souhaité, selon le taux de prélèvements que vous estimez." },
  "FR-02": { nom: "Jours facturables", formule: "Jours facturables = jours travaillés × (1 − part non facturable) × taux d'occupation", explication: "Une partie du temps sert à l'administration, à la prospection et à la formation ; et tous les jours disponibles ne sont pas vendus." },
  "FR-03": { nom: "Tarif journalier", formule: "Tarif jour = CA cible ÷ jours facturables", explication: "Prix HT d'une journée pour atteindre le CA cible." },
  "FR-04": { nom: "Tarif horaire", formule: "Tarif heure = tarif jour ÷ heures facturées par jour", explication: "Prix HT d'une heure." },
  "FR-05": { nom: "Mission", formule: "Revenu mission = jours × tarif jour − coûts de la mission", explication: "Ce que rapporte une mission avant prélèvements." },
};

const HYPOTHESES = [
  "Montants hors TVA (HT).",
  "Le taux de prélèvements est une estimation globale que vous saisissez (impôts et cotisations confondus) : il ne remplace pas un calcul fait par votre comptable ou votre caisse sociale.",
  "Les jours travaillés = semaines travaillées × jours par semaine.",
  "La réserve est un montant annuel mis de côté pour les imprévus et les périodes sans activité.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * @param {{ revenuNet:number, charges:{libelle?:string, montant:number}[], tauxPrelevements:number,
 *   reserve:number, semaines:number, joursParSemaine:number, heuresParJour:number,
 *   partNonFacturable:number, occupations:number[], mission?: {jours:number, couts:number}|null }} e
 *   Taux en fractions (0,4 = 40 %). Montants annuels.
 */
export function valider(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  if (!ok(e.revenuNet) || e.revenuNet < 0) err("revenuNet", "Indiquez le revenu net annuel souhaité (0 accepté).");
  (e.charges || []).forEach((c, i) => { if (!ok(c.montant) || c.montant < 0) err(`charges.${i}.montant`, "Montant annuel positif (0 accepté)."); });
  if (!ok(e.tauxPrelevements) || e.tauxPrelevements < 0 || e.tauxPrelevements >= 1) err("tauxPrelevements", "Taux entre 0 et 100 % (100 % exclu).");
  if (!ok(e.reserve) || e.reserve < 0) err("reserve", "Réserve annuelle positive (0 accepté).");
  if (!ok(e.semaines) || e.semaines <= 0 || e.semaines > 52) err("semaines", "Entre 1 et 52 semaines.");
  if (!ok(e.joursParSemaine) || e.joursParSemaine <= 0 || e.joursParSemaine > 7) err("joursParSemaine", "Entre 1 et 7 jours.");
  if (!ok(e.heuresParJour) || e.heuresParJour <= 0 || e.heuresParJour > 24) err("heuresParJour", "Entre 1 et 24 heures.");
  if (!ok(e.partNonFacturable) || e.partNonFacturable < 0 || e.partNonFacturable >= 1) err("partNonFacturable", "Entre 0 et 100 % (100 % exclu).");
  const occ = e.occupations || [];
  if (!occ.length) err("occupations", "Indiquez au moins un taux d'occupation.");
  occ.forEach((o, i) => { if (!ok(o) || o <= 0 || o > 1) err(`occupations.${i}`, "Taux d'occupation entre 1 et 100 %."); });
  if (e.mission) {
    if (!ok(e.mission.jours) || e.mission.jours <= 0) err("mission.jours", "Durée de mission supérieure à zéro.");
    if (!ok(e.mission.couts) || e.mission.couts < 0) err("mission.couts", "Coûts de mission positifs (0 accepté).");
  }
  return erreurs;
}

export function calculer(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const totalCharges = (e.charges || []).reduce((s, c) => s + c.montant, 0);
  const brutAvantPrelevements = e.revenuNet / (1 - e.tauxPrelevements);
  const caCible = totalCharges + e.reserve + brutAvantPrelevements;
  const joursTravailles = e.semaines * e.joursParSemaine;
  const warnings = [];
  const scenarios = e.occupations.map((occ) => {
    const joursFacturables = joursTravailles * (1 - e.partNonFacturable) * occ;
    const tarifJour = joursFacturables > 0 ? caCible / joursFacturables : null;
    return {
      occupation: occ,
      joursFacturables,
      tarifJour,
      tarifHeure: tarifJour == null ? null : tarifJour / e.heuresParJour,
      caMensuel: caCible / 12,
      joursParMois: joursFacturables / 12,
    };
  });
  let mission = null;
  if (e.mission) {
    mission = scenarios.map((s) => {
      const ca = s.tarifJour == null ? null : e.mission.jours * s.tarifJour;
      return {
        occupation: s.occupation,
        prix: ca,
        revenu: ca == null ? null : ca - e.mission.couts,
        missionsNecessaires: ca && ca > 0 ? Math.ceil(caCible / ca - 1e-9) : null,
      };
    });
  }
  if (e.tauxPrelevements > 0.7) warnings.push("Taux de prélèvements très élevé : vérifiez votre hypothèse.");
  const s0 = scenarios[0];
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: { totalCharges, brutAvantPrelevements, prelevements: brutAvantPrelevements - e.revenuNet, caCible, joursTravailles, scenarios, mission },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["FR-01", "FR-02", "FR-03", "FR-04", ...(mission ? ["FR-05"] : [])],
    warnings,
    etapes: [
      { formule: "FR-01", calcul: `CA cible = ${r2(totalCharges)} + ${r2(e.reserve)} + ${r2(e.revenuNet)} ÷ (1 − ${r2(e.tauxPrelevements * 100)} %) = ${r2(caCible)}` },
      { formule: "FR-02", calcul: `Jours facturables = ${r2(joursTravailles)} × ${r2((1 - e.partNonFacturable) * 100)} % × ${r2(s0.occupation * 100)} % = ${r2(s0.joursFacturables)}` },
      { formule: "FR-03", calcul: `Tarif jour = ${r2(caCible)} ÷ ${r2(s0.joursFacturables)} = ${r2(s0.tarifJour)}` },
    ],
  };
}

/** Calcul direct utilisé par les tests de référence : CA cible ÷ jours facturables. */
export function tarifJournalier(caCible, joursFacturables) {
  if (!(joursFacturables > 0)) return null;
  return caCible / joursFacturables;
}

function r2(x) { return String(Math.round(x * 100) / 100).replace(".", ","); }
