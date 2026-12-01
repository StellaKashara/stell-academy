// Stell’ A-cademy — moteur « Stell’ Start » (budget de lancement). Spécification interne E1.
// Hypothèses saisies par l'utilisateur ; aucune aide n'est garantie ; ce n'est pas un plan financier légal.

export const VERSION_MOTEUR = "start 1.0.0";
export const MAX_LIGNES = 30;

export const CATEGORIES = {
  materiel: "Matériel et équipement",
  stock: "Stock de départ",
  locaux: "Locaux (garantie, aménagement…)",
  marketing: "Marketing et communication",
  assurances: "Assurances",
  formalites: "Formalités et conseils",
  autres: "Autres dépenses",
};

export const SECTEURS = {
  commerce: { libelle: "Commerce", categories: ["stock", "locaux", "materiel", "marketing", "assurances", "formalites"] },
  services: { libelle: "Services", categories: ["materiel", "marketing", "assurances", "formalites"] },
  horeca: { libelle: "Horeca", categories: ["materiel", "stock", "locaux", "assurances", "formalites", "marketing"] },
  ecommerce: { libelle: "E-commerce", categories: ["stock", "marketing", "materiel", "formalites", "assurances"] },
  artisanat: { libelle: "Artisanat", categories: ["materiel", "stock", "locaux", "assurances", "marketing", "formalites"] },
  autre: { libelle: "Autre", categories: ["materiel", "marketing", "assurances", "formalites", "autres"] },
};

/** Liste de préparation générale, non exhaustive, sans valeur juridique. */
export const CHECKLIST = {
  commun: [
    "Lister précisément le matériel et les dépenses nécessaires",
    "Demander plusieurs devis pour les grosses dépenses",
    "Estimer les charges mensuelles des premiers mois",
    "Se renseigner auprès d'un guichet d'entreprises sur les démarches",
    "Faire le point sur les assurances utiles avec un professionnel",
    "Préparer les questions à poser à un comptable",
  ],
  commerce: ["Estimer le stock minimal pour ouvrir", "Comparer plusieurs emplacements"],
  services: ["Définir l'offre et les premiers tarifs", "Préparer un support de présentation"],
  horeca: ["Lister l'équipement de cuisine et de salle", "Se renseigner sur les règles d'hygiène applicables"],
  ecommerce: ["Choisir la solution de boutique en ligne", "Estimer les frais d'envoi et de retour"],
  artisanat: ["Lister l'outillage et les matières premières", "Prévoir un espace de travail adapté"],
  autre: [],
};

export const FORMULES = {
  "ST-01": { nom: "Réserve", formule: "Réserve = charges mensuelles × nombre de mois", explication: "Montant mis de côté pour tenir les premiers mois, le temps que l'activité démarre." },
  "ST-02": { nom: "Besoin total", formule: "Besoin = dépenses de lancement + réserve", explication: "Somme à réunir pour lancer l'activité sereinement. Les charges mensuelles ne sont comptées que dans la réserve (pas deux fois)." },
  "ST-03": { nom: "Écart de financement", formule: "Écart = besoin − financements prévus", explication: "Positif : il manque ce montant. Négatif : les financements prévus dépassent le besoin." },
};

const HYPOTHESES = [
  "Les montants sont des estimations que vous saisissez.",
  "Les aides indiquées sont hypothétiques : leur obtention n'est jamais garantie.",
  "Les charges mensuelles servent uniquement à calculer la réserve.",
  "Ce budget est un outil de préparation, pas un plan financier légal.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * @param {{ secteur:string, depenses:{libelle?:string, categorie:string, montant:number, moment:'avant'|'apres'}[],
 *   chargesMensuelles:number, moisReserve:number,
 *   financements:{libelle?:string, type:'propres'|'emprunt'|'aide', montant:number}[],
 *   coefficients?: {minimal:number, intermediaire:number, ambitieux:number} }} e
 */
export function valider(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  if (!SECTEURS[e.secteur]) err("secteur", "Choisissez un secteur.");
  const d = e.depenses || [];
  if (d.length > MAX_LIGNES) err("depenses", `Maximum ${MAX_LIGNES} lignes.`);
  d.forEach((x, i) => {
    if (!ok(x.montant) || x.montant < 0) err(`depenses.${i}.montant`, "Montant positif (0 accepté).");
    if (!CATEGORIES[x.categorie]) err(`depenses.${i}.categorie`, "Choisissez une catégorie.");
  });
  if (!ok(e.chargesMensuelles) || e.chargesMensuelles < 0) err("chargesMensuelles", "Charges mensuelles positives (0 accepté).");
  if (!ok(e.moisReserve) || e.moisReserve < 0 || e.moisReserve > 36) err("moisReserve", "Entre 0 et 36 mois.");
  (e.financements || []).forEach((f, i) => {
    if (!ok(f.montant) || f.montant < 0) err(`financements.${i}.montant`, "Montant positif (0 accepté).");
    if (!["propres", "emprunt", "aide"].includes(f.type)) err(`financements.${i}.type`, "Choisissez un type.");
  });
  if (e.coefficients) {
    for (const k of ["minimal", "intermediaire", "ambitieux"]) {
      if (!ok(e.coefficients[k]) || e.coefficients[k] <= 0) err(`coefficients.${k}`, "Coefficient supérieur à zéro.");
    }
  }
  return erreurs;
}

function bilan(depenses, chargesMensuelles, moisReserve, totalFinancements, coef = 1) {
  const lancement = depenses.reduce((s, d) => s + d.montant, 0) * coef;
  const reserve = chargesMensuelles * moisReserve * coef;
  const besoin = lancement + reserve;
  return { lancement, reserve, besoin, ecart: besoin - totalFinancements };
}

export function calculer(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const depenses = (e.depenses || []).map((d, i) => ({ ...d, libelle: (d.libelle && String(d.libelle).trim()) || CATEGORIES[d.categorie] || `Dépense ${i + 1}` }));
  const financements = (e.financements || []).map((f, i) => ({ ...f, libelle: (f.libelle && String(f.libelle).trim()) || `Financement ${i + 1}` }));
  const totalFinancements = financements.reduce((s, f) => s + f.montant, 0);
  const base = bilan(depenses, e.chargesMensuelles, e.moisReserve, totalFinancements);
  const parCategorie = Object.keys(CATEGORIES).map((c) => ({
    categorie: c, libelle: CATEGORIES[c], montant: depenses.filter((d) => d.categorie === c).reduce((s, d) => s + d.montant, 0),
  })).filter((c) => c.montant > 0);
  const avant = depenses.filter((d) => d.moment !== "apres").reduce((s, d) => s + d.montant, 0);
  const apres = depenses.filter((d) => d.moment === "apres").reduce((s, d) => s + d.montant, 0);
  const parType = ["propres", "emprunt", "aide"].map((t) => ({ type: t, montant: financements.filter((f) => f.type === t).reduce((s, f) => s + f.montant, 0) }));
  const coefs = e.coefficients || { minimal: 0.8, intermediaire: 1, ambitieux: 1.3 };
  const scenarios = Object.fromEntries(Object.entries(coefs).map(([k, c]) => [k, { coefficient: c, ...bilan(depenses, e.chargesMensuelles, e.moisReserve, totalFinancements, c) }]));
  const warnings = [];
  if (base.ecart > 0) warnings.push("Les financements prévus ne couvrent pas le besoin total.");
  if (parType[2].montant > 0) warnings.push("Les aides sont hypothétiques : prévoyez une solution si elles ne sont pas obtenues.");
  if (e.moisReserve === 0) warnings.push("Aucune réserve prévue : les premiers mois peuvent être difficiles.");
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: {
      secteur: e.secteur, ...base, totalFinancements, parCategorie, avant, apres, parType, scenarios, depenses, financements,
      checklist: [...CHECKLIST.commun, ...(CHECKLIST[e.secteur] || [])],
    },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["ST-01", "ST-02", "ST-03"],
    warnings,
    etapes: [
      { formule: "ST-01", calcul: `Réserve = ${r2(e.chargesMensuelles)} × ${r2(e.moisReserve)} = ${r2(base.reserve)}` },
      { formule: "ST-02", calcul: `Besoin = ${r2(base.lancement)} + ${r2(base.reserve)} = ${r2(base.besoin)}` },
      { formule: "ST-03", calcul: `Écart = ${r2(base.besoin)} − ${r2(totalFinancements)} = ${r2(base.ecart)}` },
    ],
  };
}

function r2(x) { return String(Math.round(x * 100) / 100).replace(".", ","); }
