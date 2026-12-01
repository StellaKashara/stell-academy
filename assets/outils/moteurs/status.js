// Stell’ A-cademy — moteur « Stell’ Status » (E2) : comparaison descriptive des formes d'entreprise.
// Aucune recommandation de forme, aucune décision d'éligibilité : information générale à valider par un juriste et un expert ITAA.

export const VERSION_MOTEUR = "status 1.0.0";
export const CONTENU = { version: "BE-CSA-2026.1", verifieLe: "2026-12-01", revueAvant: "2027-06-30", valide: false };

export const SOURCES = {
  business: { titre: "Belgium.be (business) — Choisir la forme de votre entreprise", url: "https://business.belgium.be/fr/9" },
  notaireSrl: { titre: "Notaire.be — La SRL", url: "https://www.notaire.be/entreprendre/les-differentes-formes-juridiques-de-societe/la-srl-societe-responsabilite-limitee" },
  notaireCapital: { titre: "Notaire.be — Puis-je constituer une entreprise sans apport de capital ?", url: "https://www.notaire.be/faq/entreprendre/puis-je-constituer-une-entreprise-sans-apport-de-capital" },
  inastiSoc: { titre: "INASTI — Cotisation à charge des sociétés", url: "https://www.inasti.be/fr/faq/quand-dois-je-payer-la-cotisation-charge-des-societes" },
};

export const CRITERES = {
  personnalite: "Personnalité juridique distincte",
  responsabilite: "Responsabilité pour les dettes",
  fondateurs: "Nombre minimum de fondateurs",
  apports: "Capital ou apports de départ",
  acte: "Acte de constitution",
  planFinancier: "Plan financier à la constitution",
  gouvernance: "Gestion",
  fiscalite: "Impôt sur les bénéfices (en général)",
  obligations: "Quelques obligations courantes",
};

/** Formes : texte descriptif par critère. Contenu juridique général, à faire valider. */
export const FORMES = {
  pp: { nom: "Personne physique (entreprise individuelle)", court: "Personne physique",
    personnalite: "Non : l’entreprise et la personne ne font qu’un.",
    responsabilite: "Illimitée : le patrimoine personnel répond des dettes professionnelles (certaines protections existent, par exemple pour l’habitation, sous conditions).",
    fondateurs: "1", apports: "Aucun capital requis.", acte: "Pas d’acte de société : inscription à la BCE via un guichet d’entreprises.",
    planFinancier: "Non exigé (recommandé pour soi-même).", gouvernance: "L’entrepreneur décide seul.",
    fiscalite: "Impôt des personnes physiques (barème progressif) sur les bénéfices ou profits.",
    obligations: "Affiliation à une caisse d’assurances sociales, TVA le cas échéant, comptabilité adaptée à la taille." },
  srl: { nom: "Société à responsabilité limitée (SRL)", court: "SRL",
    personnalite: "Oui.", responsabilite: "Limitée à l’apport, sauf cas de responsabilité des fondateurs ou dirigeants (par exemple en cas de faute, ou de plan financier insuffisant en cas de faillite rapide).",
    fondateurs: "1", apports: "Pas de capital minimum, mais des capitaux propres de départ suffisants pour l’activité prévue.",
    acte: "Acte authentique chez un notaire.", planFinancier: "Oui, obligatoire.", gouvernance: "Un ou plusieurs administrateurs ; assemblée générale des actionnaires.",
    fiscalite: "Impôt des sociétés ; le dirigeant est imposé sur ce qu’il perçoit (rémunération, dividendes…).",
    obligations: "Comptes annuels déposés à la Banque nationale, registre UBO, cotisation annuelle des sociétés, statut social du dirigeant." },
  sa: { nom: "Société anonyme (SA)", court: "SA",
    personnalite: "Oui.", responsabilite: "Limitée à l’apport, sauf cas de responsabilité des fondateurs ou administrateurs.",
    fondateurs: "1", apports: "Capital minimum de 61 500 €.", acte: "Acte authentique chez un notaire.", planFinancier: "Oui, obligatoire.",
    gouvernance: "Administrateur unique ou conseil d’administration (ou autre modèle prévu par la loi) ; assemblée générale.",
    fiscalite: "Impôt des sociétés.", obligations: "Comme la SRL ; structure souvent choisie pour des projets de plus grande taille." },
  sc: { nom: "Société coopérative (SC)", court: "SC",
    personnalite: "Oui.", responsabilite: "Limitée à l’apport.",
    fondateurs: "3", apports: "Pas de capital minimum, mais des capitaux propres de départ suffisants.", acte: "Acte authentique chez un notaire.", planFinancier: "Oui, obligatoire.",
    gouvernance: "Selon les statuts ; finalité coopérative (besoins des actionnaires ou de tiers) exigée par la loi.",
    fiscalite: "Impôt des sociétés.", obligations: "Comme la SRL ; agrément possible sous conditions (coopérative agréée)." },
  snc: { nom: "Société en nom collectif (SNC)", court: "SNC",
    personnalite: "Oui.", responsabilite: "Illimitée et solidaire : chaque associé répond des dettes sur tout son patrimoine.",
    fondateurs: "2", apports: "Aucun capital minimum.", acte: "Acte sous signature privée possible (le notaire n’est pas obligatoire).", planFinancier: "Non exigé.",
    gouvernance: "Un ou plusieurs gérants, selon les statuts.", fiscalite: "Impôt des sociétés.",
    obligations: "Publication des statuts, registre UBO, obligations comptables selon la taille." },
  scomm: { nom: "Société en commandite (SComm)", court: "SComm",
    personnalite: "Oui.", responsabilite: "Associés commandités : illimitée et solidaire. Associés commanditaires : limitée à leur apport (s’ils ne gèrent pas).",
    fondateurs: "2 (au moins un commandité et un commanditaire)", apports: "Aucun capital minimum.", acte: "Acte sous signature privée possible.", planFinancier: "Non exigé.",
    gouvernance: "Géré par un ou plusieurs commandités.", fiscalite: "Impôt des sociétés.",
    obligations: "Publication des statuts, registre UBO, obligations comptables selon la taille." },
};

/** Catégories de coûts hypothétiques (montants saisis par l'utilisateur). */
export const COUTS = {
  creation: "Création (notaire, guichet, publication…)",
  comptabilite: "Comptabilité et comptes annuels, par an",
  cotisation: "Cotisation annuelle des sociétés, par an",
  autres: "Autres coûts annuels",
};

export const PROFILS_FICTIFS = [
  { id: "lina", titre: "Lina, graphiste qui démarre seule", texte: "Peu d’investissements, peu de risques financiers, revenus encore incertains. Questions à examiner : faut-il protéger son patrimoine personnel ? Quels coûts annuels peut-elle supporter ?" },
  { id: "atelier", titre: "Marc et Sara ouvrent un atelier-boutique", texte: "Deux associés, un local, du stock et un crédit. Questions à examiner : comment répartir le pouvoir et les apports ? Que se passe-t-il si l’un d’eux veut partir ?" },
  { id: "collectif", titre: "Un collectif de cinq producteurs", texte: "Plusieurs membres qui veulent décider ensemble et accueillir de nouveaux membres. Questions à examiner : quelle gouvernance, quelle finalité, quelle entrée et sortie des membres ?" },
];

export const QUESTIONS = {
  notaire: ["Quelle forme correspond à ma situation, et pourquoi ?", "Quels apports et quels capitaux propres de départ prévoir ?", "Que doivent prévoir les statuts (gestion, entrée et sortie d’associés) ?", "Combien coûte la constitution, tout compris ?"],
  comptable: ["Quel est l’effet fiscal et social, dans mon cas, d’exercer en personne physique ou en société ?", "Qui prépare le plan financier, et sur quelles hypothèses ?", "Quels coûts annuels prévoir (comptabilité, comptes annuels, cotisations) ?", "À partir de quand une société pourrait-elle être examinée pour mon activité ?"],
  guichet: ["Mon activité est-elle réglementée ?", "Quelles inscriptions et quelles activations (TVA) faut-il prévoir ?", "Quels documents apporter ?"],
};

export const ETAPES_PASSAGE = [
  "Faire le point avec un comptable : situation actuelle, projections, effets fiscaux et sociaux.",
  "Choisir la forme et rédiger le plan financier (si exigé) avec un professionnel.",
  "Ouvrir un compte au nom de la société et y verser les apports en numéraire, si nécessaire.",
  "Signer l’acte de constitution (notaire, ou acte sous signature privée selon la forme) et déposer les statuts.",
  "Inscription à la BCE, activation de la TVA, registre UBO, affiliation de la société à une caisse d’assurances sociales.",
  "Transférer l’activité (contrats, clients, matériel) selon les conseils reçus, et organiser la comptabilité de la société.",
];

export const FORMULES = {
  "ST-01": { nom: "Coût hypothétique sur la période", formule: "Coût = création + (coûts annuels × nombre d’années)", explication: "Montants que vous saisissez, par forme. Ils ne disent pas quelle forme choisir." },
};

const fini = (x) => typeof x === "number" && Number.isFinite(x);
export function contenuDisponible(aujourdhui) { return !!aujourdhui && aujourdhui <= CONTENU.revueAvant; }

/**
 * e : { formes: ['pp','srl',…], annees, couts: { forme: { creation, comptabilite, cotisation, autres } }, aujourdhui }
 */
export function comparer(e) {
  const erreurs = [];
  if (!contenuDisponible(e.aujourdhui)) return { ok: false, engineVersion: VERSION_MOTEUR, suspendu: true, erreurs: [{ champ: "contenu", message: "Le contenu de cet outil doit être revérifié : il est momentanément indisponible." }] };
  const formes = (e.formes && e.formes.length ? e.formes : Object.keys(FORMES)).filter((f) => FORMES[f]);
  if (!formes.length) erreurs.push({ champ: "formes", message: "Choisissez au moins une forme." });
  if (!Number.isInteger(e.annees) || e.annees < 1 || e.annees > 10) erreurs.push({ champ: "annees", message: "Nombre entier d’années, de 1 à 10." });
  for (const f of formes) for (const k of Object.keys(COUTS)) {
    const v = e.couts?.[f]?.[k];
    if (v != null && (!fini(v) || v < 0)) erreurs.push({ champ: `couts.${f}.${k}`, message: "Montant positif (0 accepté)." });
  }
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const couts = formes.map((f) => {
    const c = e.couts?.[f] || {};
    const saisi = Object.keys(COUTS).some((k) => c[k] != null);
    const annuel = (c.comptabilite || 0) + (c.cotisation || 0) + (c.autres || 0);
    return { forme: f, nom: FORMES[f].court, saisi, creation: c.creation || 0, annuel, total: (c.creation || 0) + annuel * e.annees };
  });
  return {
    ok: true, engineVersion: VERSION_MOTEUR, ruleVersion: CONTENU.version,
    output: { formes, tableau: Object.keys(CRITERES).map((k) => ({ critere: k, libelle: CRITERES[k], valeurs: formes.map((f) => FORMES[f][k]) })), couts, annees: e.annees },
    assumptions: [
      "Description générale des formes prévues par le Code des sociétés et des associations ; les statuts peuvent prévoir d’autres règles.",
      "Les coûts sont ceux que vous saisissez : l’outil n’en propose aucun.",
      "Aucune forme n’est « meilleure » qu’une autre en général : le choix dépend de votre situation et se prépare avec un professionnel.",
      `Contenu ${CONTENU.version}, vérifié le ${CONTENU.verifieLe.split("-").reverse().join("/")}.`,
    ],
    formulaIds: ["ST-01"], warnings: couts.some((c) => c.saisi) ? ["Un coût plus bas ne signifie pas une forme plus adaptée : responsabilité, fiscalité et protection comptent aussi."] : [], etapes: [],
  };
}
