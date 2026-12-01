// Stell’ A-cademy — moteur « Stell’ Expenses » (D7) : coût réel hypothétique d'une dépense professionnelle.
// Tous les pourcentages sont saisis par l'utilisateur. Les repères par catégorie sont des exemples
// pédagogiques généraux, à valider par un professionnel ; aucun frais réel n'est validé par l'outil.

export const VERSION_MOTEUR = "expenses 1.0.0";

/** Repères généraux (à valider). deductible : part fiscalement déductible de la part professionnelle ; tvaRecuperable : null = suivre l'usage professionnel. */
export const REPERES = {
  version: "BE-FRAIS-2026.1", verifieLe: "2026-12-01", revueAvant: "2027-06-30", valide: false,
  source: { titre: "SPF Finances — Mémento fiscal (dépenses non admises ; édition 2018, à confirmer sur l’édition en vigueur)", url: "https://finances.belgium.be/sites/default/files/Statistieken_SD/FM_MF_TS_StM/MF2018_V01_complet.pdf" },
  categories: {
    materiel: { libelle: "Matériel, informatique", deductible: 1, tvaRecuperable: null, note: "Un investissement durable est en principe amorti sur plusieurs années : la déduction est alors étalée (voir Stell’ Amortissement)." },
    formation: { libelle: "Formation", deductible: 1, tvaRecuperable: null, note: "Déductible si elle sert l’activité professionnelle exercée." },
    bureau: { libelle: "Bureau, fournitures, logiciels", deductible: 1, tvaRecuperable: null, note: "Pour un bureau à domicile, seule la part professionnelle compte." },
    deplacements: { libelle: "Déplacements (hors voiture)", deductible: 1, tvaRecuperable: null, note: "Les frais de voiture suivent des règles particulières : voir Stell’ Auto Finance." },
    restaurant: { libelle: "Restaurant", deductible: 0.69, tvaRecuperable: 0, note: "Repère : 31 % des frais de restaurant ne sont pas déductibles ; la TVA sur la nourriture et les boissons n’est en principe pas déductible." },
    reception: { libelle: "Réception, cadeaux d’affaires", deductible: 0.5, tvaRecuperable: null, note: "Repère : 50 % des frais de réception et des cadeaux d’affaires ne sont pas déductibles. Règles TVA particulières pour les cadeaux." },
    vetements: { libelle: "Vêtements", deductible: 0, tvaRecuperable: 0, note: "Repère : les vêtements ordinaires ne sont pas déductibles, même portés au travail (exceptions : vêtements de travail spécifiques)." },
    autre: { libelle: "Autre", deductible: null, tvaRecuperable: null, note: "Saisissez vos propres hypothèses." },
  },
};

export const FORMULES = {
  "EX-01": { nom: "TVA récupérable (hypothèse)", formule: "TVA récupérable = TVA × part récupérable saisie", explication: "Seul un assujetti à la TVA (hors franchise) peut récupérer de la TVA, et seulement dans certaines limites." },
  "EX-02": { nom: "Coût après TVA", formule: "Base nette = prix TVA comprise − TVA récupérable", explication: "La TVA non récupérable fait partie du coût." },
  "EX-03": { nom: "Économie d’impôt hypothétique", formule: "Économie = base nette × usage professionnel × part déductible × taux d’impôt", explication: "Exemple : 121 € dont 21 € de TVA récupérable, usage 100 %, déductible à 50 %, impôt 20 % → 100 × 1 × 0,5 × 0,2 = 10 €." },
  "EX-04": { nom: "Coût final", formule: "Coût final = base nette − économie d’impôt", explication: "Exemple ci-dessus : 100 − 10 = 90 €." },
};

const HYPOTHESES = [
  "Tous les pourcentages (TVA récupérable, usage professionnel, part déductible, taux d’impôt) sont des hypothèses que vous saisissez.",
  "La part déductible s’applique à la part professionnelle, une seule fois (pas de double réduction).",
  "Le taux d’impôt est un taux marginal hypothétique ; l’effet sur les cotisations sociales n’est pas compté.",
  "Un étalement sur plusieurs années répartit l’économie de façon égale, sans prorata d’acquisition.",
];

const fini = (x) => typeof x === "number" && Number.isFinite(x);
const frac = (x) => fini(x) && x >= 0 && x <= 1;

export function reperesDisponibles(aujourdhui) { return !!aujourdhui && aujourdhui <= REPERES.revueAvant; }

/**
 * Dépense : { libelle, categorie, ttc, tauxTva, tvaRecuperable (fraction|null = usage pro), usagePro, deductible, annees }
 * e : { assujetti: bool, tauxImpot, depenses: [] }
 */
export function calculer(e) {
  const erreurs = [];
  const deps = e.depenses || [];
  if (!deps.length) erreurs.push({ champ: "depenses", message: "Ajoutez au moins une dépense." });
  if (deps.length > 30) erreurs.push({ champ: "depenses", message: "30 dépenses maximum." });
  if (!frac(e.tauxImpot)) erreurs.push({ champ: "tauxImpot", message: "Taux d’impôt entre 0 et 100 %." });
  deps.forEach((d, i) => {
    const err = (c, m) => erreurs.push({ champ: `depenses.${i}.${c}`, message: m });
    if (!REPERES.categories[d.categorie]) err("categorie", "Choisissez une catégorie.");
    if (!fini(d.ttc) || d.ttc < 0) err("ttc", "Montant positif (0 accepté).");
    if (!fini(d.tauxTva) || d.tauxTva < 0 || d.tauxTva > 1) err("tauxTva", "Taux de TVA entre 0 et 100 %.");
    if (!frac(d.usagePro)) err("usagePro", "Usage professionnel entre 0 et 100 %.");
    if (!frac(d.deductible)) err("deductible", "Part déductible entre 0 et 100 %.");
    if (d.tvaRecuperable != null && !frac(d.tvaRecuperable)) err("tvaRecuperable", "Part récupérable entre 0 et 100 %.");
    if (d.annees != null && (!Number.isInteger(d.annees) || d.annees < 1 || d.annees > 30)) err("annees", "Nombre entier d’années, de 1 à 30.");
  });
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };

  const lignes = deps.map((d, i) => {
    const tva = d.ttc - d.ttc / (1 + d.tauxTva);
    const partRecup = e.assujetti ? (d.tvaRecuperable == null ? d.usagePro : d.tvaRecuperable) : 0;
    const tvaRecuperable = tva * partRecup;
    const baseNette = d.ttc - tvaRecuperable;
    const economie = baseNette * d.usagePro * d.deductible * e.tauxImpot;
    const annees = d.annees || 1;
    return {
      libelle: (d.libelle && String(d.libelle).trim()) || `Dépense ${i + 1}`, categorie: d.categorie,
      ttc: d.ttc, tva, partRecup, tvaRecuperable, baseNette, economie, coutFinal: baseNette - economie,
      annees, economieParAn: economie / annees, partCoutReel: d.ttc > 0 ? (baseNette - economie) / d.ttc : null,
    };
  });
  const s = (k) => lignes.reduce((a, l) => a + l[k], 0);
  const totaux = { ttc: s("ttc"), tva: s("tva"), tvaRecuperable: s("tvaRecuperable"), baseNette: s("baseNette"), economie: s("economie"), coutFinal: s("coutFinal") };
  const parCategorie = Object.keys(REPERES.categories).map((c) => {
    const g = lignes.filter((l) => l.categorie === c);
    return { categorie: c, libelle: REPERES.categories[c].libelle, ttc: g.reduce((a, l) => a + l.ttc, 0), coutFinal: g.reduce((a, l) => a + l.coutFinal, 0) };
  }).filter((g) => g.ttc > 0);
  const warnings = [];
  if (!e.assujetti) warnings.push("Non assujetti (ou franchise) : aucune TVA n’est récupérée dans ce calcul.");
  if (lignes.some((l) => l.annees > 1)) warnings.push("Pour les dépenses étalées, l’économie est répartie sur plusieurs années : elle n’arrive pas en une fois.");
  const e1 = lignes[0];
  return {
    ok: true, engineVersion: VERSION_MOTEUR, ruleVersion: REPERES.version,
    output: { lignes, totaux, parCategorie },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["EX-01", "EX-02", "EX-03", "EX-04"],
    warnings,
    etapes: e1 ? [
      { formule: "EX-01", calcul: `${e1.libelle} : TVA ${arr(e1.tva)} × ${arr(e1.partRecup * 100)} % = ${arr(e1.tvaRecuperable)}` },
      { formule: "EX-02", calcul: `${arr(e1.ttc)} − ${arr(e1.tvaRecuperable)} = ${arr(e1.baseNette)}` },
      { formule: "EX-03", calcul: `${arr(e1.baseNette)} × usage × part déductible × taux d’impôt = ${arr(e1.economie)}` },
      { formule: "EX-04", calcul: `${arr(e1.baseNette)} − ${arr(e1.economie)} = ${arr(e1.coutFinal)}` },
    ] : [],
  };
}
const arr = (x) => String(Math.round(x * 100) / 100).replace(".", ",");
