// Stell’ A-cademy — moteur « Stell’ Social » (D6) : cotisations sociales des indépendants, simulation pédagogique.
// Ni calcul officiel, ni avis : le montant réel est fixé par la caisse d'assurances sociales.

export const VERSION_MOTEUR = "social 1.0.0";
export const PROFILS = { principal: "Indépendant à titre principal", complementaire: "Indépendant à titre complémentaire", etudiant: "Étudiant-indépendant" };

/** Barème INASTI 2026 (repère à valider). Revenus = revenus professionnels nets de l'année de cotisation. */
export const BAREME_2026 = {
  version: "BE-INASTI-2026.1", annee: 2026, verifieLe: "2026-12-01", revueAvant: "2027-03-31", valide: false,
  taux1: 0.205, plafond1: 75024.54, taux2: 0.1416, plafond2: 110562.42,
  revenuMinimumPrincipal: 17374.08, seuilComplementaire: 1922.16, seuilEtudiant: 8687.04, plafondEtudiant: 17374.08,
  sources: [
    { titre: "INASTI — Chiffres : montants et limites", url: "https://www.rsvz-inasti.fgov.be/fr/chiffres-montants-et-limites" },
    { titre: "INASTI — Combien de cotisations sociales dois-je payer ?", url: "https://www.inasti.be/fr/faq/combien-de-cotisations-sociales-dois-je-payer" },
    { titre: "INASTI — Cotisations sociales en tant qu’étudiant-indépendant", url: "https://www.inasti.be/fr/cotisations-sociales-en-tant-quetudiant-independant" },
    { titre: "INASTI — Indépendant à titre complémentaire", url: "https://www.inasti.be/fr/independant-titre-complementaire" },
  ],
};

export const ORGANISMES = [
  { nom: "INASTI — statut social des indépendants", url: "https://www.inasti.be/fr" },
  { nom: "INASTI — s’affilier à une caisse d’assurances sociales", url: "https://www.inasti.be/fr/faq/saffilier-une-caisse-dassurances-sociales" },
  { nom: "INASTI — obligations légales des indépendants", url: "https://www.inasti.be/fr/obligations-legales-pour-les-independants" },
  { nom: "Sécurité sociale — s’installer comme indépendant", url: "https://www.socialsecurity.be/citizen/fr/travail-chomage/s-installer-comme-independant" },
];

export const FORMULES = {
  "SO-01": { nom: "Cotisation annuelle (principal)", formule: "Cotisation = taux 1 × min(revenu, plafond 1) + taux 2 × (part entre plafond 1 et plafond 2), avec un revenu minimum de calcul", explication: "Au-delà du plafond 2, plus de cotisation. Sous le revenu minimum, on paie la cotisation minimale." },
  "SO-02": { nom: "Complémentaire et étudiant", formule: "Complémentaire : 0 sous le seuil. Étudiant : 0 sous le seuil, puis taux 1 × (revenu − seuil) jusqu’au plafond étudiant", explication: "Au-delà, mêmes règles qu’un indépendant à titre principal." },
  "SO-03": { nom: "Par trimestre", formule: "Cotisation trimestrielle = cotisation annuelle ÷ 4", explication: "Exemple : 4 000 € par an → 1 000 € par trimestre." },
  "SO-04": { nom: "Régularisation", formule: "Régularisation = cotisation définitive − cotisations provisoires payées", explication: "Exemple : 4 000 € définitifs, 3 200 € payés → 800 € à payer plus tard. Négatif : remboursement." },
  "SO-05": { nom: "Frais de gestion", formule: "Frais = cotisations × taux de frais de la caisse saisi", explication: "Chaque caisse applique ses propres frais." },
};

const fini = (x) => typeof x === "number" && Number.isFinite(x);
export function baremeDisponible(aujourdhui) { return !!aujourdhui && aujourdhui <= BAREME_2026.revueAvant; }

/** Cotisation annuelle hors frais selon le profil et un barème. */
export function cotisationAnnuelle(revenu, profil, b) {
  const tranche = (base) => b.taux1 * Math.min(base, b.plafond1) + b.taux2 * Math.max(0, Math.min(base, b.plafond2) - b.plafond1);
  if (profil === "complementaire") {
    if (revenu < b.seuilComplementaire) return { montant: 0, regle: "sous le seuil : pas de cotisation" };
    return revenu < b.revenuMinimumPrincipal ? { montant: b.taux1 * revenu, regle: "cotisation réduite" } : { montant: tranche(revenu), regle: "barème normal" };
  }
  if (profil === "etudiant") {
    if (revenu < b.seuilEtudiant) return { montant: 0, regle: "sous le seuil : pas de cotisation" };
    if (revenu <= b.plafondEtudiant) return { montant: b.taux1 * (revenu - b.seuilEtudiant), regle: "cotisation réduite sur la part au-dessus du seuil" };
    return { montant: tranche(revenu), regle: "comme un indépendant à titre principal" };
  }
  const base = Math.max(revenu, b.revenuMinimumPrincipal);
  return { montant: tranche(base), regle: revenu < b.revenuMinimumPrincipal ? "cotisation minimale" : revenu > b.plafond2 ? "plafonnée" : "barème normal" };
}

function validerBareme(b) {
  const ok = fini(b.taux1) && fini(b.taux2) && b.taux1 >= 0 && b.taux1 <= 1 && b.taux2 >= 0 && b.taux2 <= 1
    && [b.plafond1, b.plafond2, b.revenuMinimumPrincipal, b.seuilComplementaire, b.seuilEtudiant, b.plafondEtudiant].every((x) => fini(x) && x >= 0)
    && b.plafond2 >= b.plafond1;
  return ok ? [] : [{ champ: "bareme", message: "Barème incomplet ou incohérent (taux entre 0 et 100 %, plafond 2 ≥ plafond 1)." }];
}

/**
 * e : { profil, revenu, provisoiresPayes (annuel, facultatif), fraisGestion (fraction), bareme: 'officiel'|objet, aujourdhui, comparer: bool }
 */
export function calculer(e) {
  const erreurs = [];
  if (!PROFILS[e.profil]) erreurs.push({ champ: "profil", message: "Choisissez un profil." });
  if (!fini(e.revenu) || e.revenu < 0) erreurs.push({ champ: "revenu", message: "Revenu positif (0 accepté)." });
  if (e.provisoiresPayes != null && (!fini(e.provisoiresPayes) || e.provisoiresPayes < 0)) erreurs.push({ champ: "provisoiresPayes", message: "Montant positif (0 accepté)." });
  if (e.fraisGestion != null && (!fini(e.fraisGestion) || e.fraisGestion < 0 || e.fraisGestion > 0.1)) erreurs.push({ champ: "fraisGestion", message: "Frais entre 0 et 10 %." });
  let b = null;
  if (e.bareme === "officiel") {
    if (!baremeDisponible(e.aujourdhui)) erreurs.push({ champ: "bareme", message: "Le barème enregistré n’est plus à jour : saisissez un barème personnalisé." });
    else b = BAREME_2026;
  } else if (e.bareme && typeof e.bareme === "object") { erreurs.push(...validerBareme(e.bareme)); b = e.bareme; }
  else erreurs.push({ champ: "bareme", message: "Choisissez un barème." });
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };

  const frais = e.fraisGestion || 0;
  const calc = (profil) => {
    const c = cotisationAnnuelle(e.revenu, profil, b);
    const totalAnnuel = c.montant * (1 + frais);
    return { profil, libelle: PROFILS[profil], hors: c.montant, frais: c.montant * frais, annuel: totalAnnuel, trimestre: totalAnnuel / 4, regle: c.regle, tauxEffectif: e.revenu > 0 ? totalAnnuel / e.revenu : null };
  };
  const principal = calc(e.profil);
  const regul = e.provisoiresPayes != null ? principal.annuel - e.provisoiresPayes : null;
  const warnings = [];
  if (e.bareme === "officiel" && !BAREME_2026.valide) warnings.push("Barème INASTI 2026 en cours de validation par un professionnel (aperçu privé).");
  if (regul != null && regul > 0) warnings.push(`Selon vos hypothèses, environ ${Math.round(regul)} € de régularisation seraient à payer plus tard : prévoyez une réserve.`);
  if (e.profil === "complementaire") warnings.push("Le statut complémentaire suppose une activité principale (salariée, par exemple) répondant à des conditions : à vérifier avec votre caisse.");
  return {
    ok: true, engineVersion: VERSION_MOTEUR, ruleVersion: e.bareme === "officiel" ? BAREME_2026.version : "barème personnalisé",
    output: {
      resultat: principal, regularisation: regul, reserve: regul != null ? Math.max(0, regul) : null,
      comparaison: e.comparer ? Object.keys(PROFILS).map(calc) : null,
      bareme: b, revenu: e.revenu,
    },
    assumptions: [
      "Revenu : revenu professionnel net de l’année de cotisation, tel que vous l’estimez (le montant définitif est communiqué plus tard par l’administration).",
      "Cotisations provisoires : montant que vous indiquez avoir payé pour l’année.",
      "Les cas particuliers (début d’activité, conjoint aidant, pensionné, dispense, réductions) ne sont pas simulés.",
      `Barème : ${e.bareme === "officiel" ? `INASTI ${BAREME_2026.annee}, vérifié le ${BAREME_2026.verifieLe.split("-").reverse().join("/")}` : "personnalisé (hypothèse)"}.`,
    ],
    formulaIds: ["SO-01", ...(e.profil !== "principal" || e.comparer ? ["SO-02"] : []), "SO-03", ...(regul != null ? ["SO-04"] : []), ...(frais ? ["SO-05"] : [])],
    warnings, etapes: [],
  };
}
