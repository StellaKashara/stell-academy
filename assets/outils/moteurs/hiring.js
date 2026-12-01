// Stell’ A-cademy — moteur « Stell’ Hiring » (E7) : coût économique d'une embauche, sur hypothèses.
// Estimation pédagogique : ni calcul de paie, ni décision d'éligibilité à une aide, ni qualification d'un statut.

export const VERSION_MOTEUR = "hiring 1.0.0";
export const MAX_PROFILS = 5;
export const CONTRATS = { cdi: "CDI", cdd: "CDD", etudiant: "Étudiant (contrat d’occupation)" };

/** Repères de cotisations patronales (à valider). Le taux réel dépend du secteur, de la taille, des réductions… */
export const REPERES = {
  version: "BE-ONSS-2026.1", verifieLe: "2026-12-01", revueAvant: "2027-06-30", valide: false,
  contrats: {
    cdi: { tauxPatronal: 0.25, moisPayes: 13.92, note: "Repère : taux global d’environ 25 % pour un employé du secteur privé marchand (réductions non comprises). 13,92 mois = 12 mois + 13e mois (selon la commission paritaire) + double pécule de vacances d’environ 92 % d’un mois. Pour un ouvrier, le pécule passe par une caisse de vacances : le calcul diffère." },
    cdd: { tauxPatronal: 0.25, moisPayes: 13.92, note: "Mêmes repères qu’un CDI, au prorata de la durée du contrat." },
    etudiant: { tauxPatronal: 0.0542, moisPayes: 12, note: "Repère : cotisation de solidarité de 5,42 % à charge de l’employeur (2,71 % à charge de l’étudiant), dans la limite du contingent annuel de 650 heures ; au-delà, cotisations ordinaires." },
  },
  sources: [
    { titre: "ONSS — Quels sont les types de cotisations ?", url: "https://www.socialsecurity.be/site_fr/employer/infos/employers_nsso/which-contributions.htm" },
    { titre: "ONSS — Instructions administratives : étudiants (cotisation de solidarité)", url: "https://www.socialsecurity.be/employer/instructions/dmfa/fr/latest/instructions/special_contributions/students.html" },
    { titre: "Student@work — quota d’heures", url: "https://www.studentatwork.be/fr/quota-heures-et-impact.html" },
  ],
};

export const FORMULES = {
  "HI-01": { nom: "Salaire annuel", formule: "Salaire annuel = brut mensuel × mois payés par an", explication: "Les mois payés incluent, selon vos hypothèses, le 13e mois et le pécule de vacances." },
  "HI-02": { nom: "Coût total", formule: "Coût = salaire + charges patronales + autres coûts − aides hypothétiques", explication: "Charges = salaire × taux patronal saisi. Les aides ne sont jamais garanties." },
  "HI-03": { nom: "Chiffre d’affaires nécessaire", formule: "CA additionnel = coût ÷ taux de contribution", explication: "Exemple : 3 000 € de coût avec 60 % de marge sur coûts variables → 5 000 € de ventes en plus. Si le taux est nul, c’est impossible." },
  "HI-04": { nom: "Comparaison avec un prestataire", formule: "Écart = coût de l’embauche − coût de la prestation externe", explication: "Comparaison économique seulement : elle ne dit rien du statut juridique de la relation." },
};

const HYPOTHESES = [
  "Tous les montants et taux sont des hypothèses que vous saisissez ; les repères proposés sont généraux.",
  "Le brut mensuel saisi correspond au régime choisi (temps plein ou partiel).",
  "Les coûts uniques (recrutement, matériel de départ) sont comptés la première période.",
  "Les réductions de cotisations, le précompte professionnel et les avantages sont ignorés, sauf si vous les incluez vous-même.",
];

const fini = (x) => typeof x === "number" && Number.isFinite(x);
const pos = (x) => fini(x) && x >= 0;
export function reperesDisponibles(aujourdhui) { return !!aujourdhui && aujourdhui <= REPERES.revueAvant; }

/**
 * Profil : { nom, contrat, tempsPartiel (fraction 0–1 ou null), brutMensuel, moisPayes, tauxPatronal,
 *   autresMensuels, coutsUniques, aidesMensuelles, dureeMois, externe: { mensuel } | null }
 * e : { tauxContribution (fraction), profils: [] }
 */
export function calculer(e) {
  const erreurs = [];
  const profils = e.profils || [];
  if (!profils.length) erreurs.push({ champ: "profils", message: "Ajoutez au moins un profil." });
  if (profils.length > MAX_PROFILS) erreurs.push({ champ: "profils", message: `${MAX_PROFILS} profils maximum.` });
  if (e.tauxContribution != null && (!fini(e.tauxContribution) || e.tauxContribution < 0 || e.tauxContribution > 1)) erreurs.push({ champ: "tauxContribution", message: "Taux de contribution entre 0 et 100 %." });
  profils.forEach((p, i) => {
    const err = (c, m) => erreurs.push({ champ: `profils.${i}.${c}`, message: m });
    if (!CONTRATS[p.contrat]) err("contrat", "Choisissez un type de contrat.");
    if (!fini(p.brutMensuel) || p.brutMensuel <= 0) err("brutMensuel", "Brut mensuel supérieur à 0.");
    if (!fini(p.moisPayes) || p.moisPayes < 1 || p.moisPayes > 16) err("moisPayes", "Entre 1 et 16 mois payés par an.");
    if (!fini(p.tauxPatronal) || p.tauxPatronal < 0 || p.tauxPatronal > 1) err("tauxPatronal", "Taux entre 0 et 100 %.");
    for (const k of ["autresMensuels", "coutsUniques", "aidesMensuelles"]) if (p[k] != null && !pos(p[k])) err(k, "Montant positif (0 accepté).");
    if (!Number.isInteger(p.dureeMois) || p.dureeMois < 1 || p.dureeMois > 120) err("dureeMois", "Durée entière de 1 à 120 mois.");
    if (p.externe && !pos(p.externe.mensuel)) err("externe", "Tarif externe positif.");
  });
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };

  const res = profils.map((p, i) => {
    const n = p.dureeMois;
    const salaireAnnuel = p.brutMensuel * p.moisPayes;
    const salaire = salaireAnnuel * n / 12;               // sur la durée choisie
    const charges = salaire * p.tauxPatronal;
    const autres = (p.autresMensuels || 0) * n + (p.coutsUniques || 0);
    const aides = (p.aidesMensuelles || 0) * n;
    const brutTotal = salaire + charges + autres;
    const cout = brutTotal - aides;
    const coutMensuel = cout / n;
    const ca = e.tauxContribution > 0 ? cout / e.tauxContribution : null;
    const externe = p.externe ? p.externe.mensuel * n : null;
    return {
      nom: (p.nom && String(p.nom).trim()) || `Profil ${i + 1}`, contrat: p.contrat, dureeMois: n,
      salaire, charges, autres, aides, cout, coutMensuel, coutAnnuel: coutMensuel * 12,
      aidesDepassent: aides > brutTotal, caNecessaire: ca, caMensuel: ca == null ? null : ca / n,
      externe, ecartExterne: externe == null ? null : cout - externe,
    };
  });
  const total = res.reduce((s, r) => s + r.cout, 0);
  const warnings = [];
  if (e.tauxContribution === 0) warnings.push("Avec un taux de contribution nul, aucun chiffre d’affaires supplémentaire ne peut couvrir l’embauche.");
  if (res.some((r) => r.aidesDepassent)) warnings.push("Les aides saisies dépassent le coût : vérifiez vos hypothèses (une aide n’est jamais garantie).");
  if (profils.some((p) => p.contrat === "etudiant")) warnings.push("Étudiant : le taux réduit ne vaut que dans la limite du contingent d’heures annuel ; au-delà, les cotisations ordinaires s’appliquent.");
  if (res.some((r) => r.externe != null)) warnings.push("La comparaison avec un prestataire est économique : elle ne qualifie pas la relation de travail (risque de faux indépendant à examiner avec un professionnel).");
  return {
    ok: true, engineVersion: VERSION_MOTEUR, ruleVersion: REPERES.version,
    output: { profils: res, total, tauxContribution: e.tauxContribution },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["HI-01", "HI-02", ...(e.tauxContribution != null ? ["HI-03"] : []), ...(res.some((r) => r.externe != null) ? ["HI-04"] : [])],
    warnings, etapes: [],
  };
}
