// Offres payantes des Simulateurs & Outils (grille choisie par la fondatrice le 24/12/2026, en euros).
// Prix sans TVA (régime de la franchise). Paiement unique par Stripe : aucun renouvellement automatique.
// La fonction Supabase « creer-paiement » contient les mêmes prix et la même liste
// (tests/offres-outils.test.js vérifie qu’ils restent identiques) ; « stripe-webhook » contient les durées.

/** Niveaux de prix d’un simulateur (accès à ce seul simulateur pendant 30 jours). */
export const NIVEAUX = {
  gratuit: { nom: "Gratuit", prix: 0 },
  petit: { nom: "Petit outil", prix: 2.99 },
  essentiel: { nom: "Essentiel", prix: 4.99 },
  avance: { nom: "Avancé", prix: 9.99 },
  fiscal: { nom: "Fiscal et social", prix: 9.99 },
  document: { nom: "Document complet", prix: 29.99 },
};

/** Simulateurs de chaque niveau (identifiant = dossier dans /outils/). */
export const OUTILS_PAR_NIVEAU = {
  gratuit: ["boussole", "respiration", "vide-tete", "trousse", "panorama-ia", "meditation"],
  petit: ["partage", "exam", "decision", "methods", "pitch", "mon-reseau", "prompt", "niveau-ia",
    "maturite-numerique", "entrepreneur", "business-check", "diagnostic", "finance-lab", "accounting-lab"],
  essentiel: ["budget", "saving", "pricing", "freelance", "break-even", "start", "formation", "learning", "temps-gagne",
    "contacts", "swot", "canvas", "action", "templates", "demenagement", "locaux", "maintenance", "contrats", "dettes",
    "amortissement"],
  avance: ["cash-flow", "credit", "invest", "leasing", "project", "market", "quote", "launch", "immo"],
  fiscal: ["tva", "tax", "salary", "social", "dividend", "expenses", "hiring", "auto-finance", "status", "calendar"],
  document: ["business-plan"],
};

/** Accès à tous les simulateurs. */
export const PASS = [
  { id: "pass7", nom: "Pass 7 jours", detail: "tous les simulateurs", prix: 14.99, jours: 7 },
  { id: "mensuel", nom: "Accès 1 mois", detail: "tous les simulateurs", prix: 19.99, jours: 31 },
  { id: "annuel", nom: "Accès 12 mois", detail: "tous les simulateurs, environ 12,50 € par mois", prix: 149.99, jours: 366 },
  { id: "etudiant", nom: "Accès 1 mois étudiant", detail: "tous les simulateurs, réservé aux comptes « étudiant »", prix: 7.99, jours: 31, reserve: "etudiant" },
];

/** Durée de l’accès à un seul simulateur. */
export const JOURS_OUTIL = 30;

export function niveauDe(slug) {
  return Object.keys(OUTILS_PAR_NIVEAU).find((n) => OUTILS_PAR_NIVEAU[n].includes(slug)) || null;
}

/** Prix d’un simulateur ; null si l’outil est inconnu, 0 s’il est gratuit. */
export function prixOutil(slug) {
  const n = niveauDe(slug);
  return n ? NIVEAUX[n].prix : null;
}

export function euros(x) {
  return Number(x).toLocaleString("fr-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "\u00a0€";
}
