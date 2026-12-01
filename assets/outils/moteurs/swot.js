// Stell’ A-cademy — moteur « Stell’ SWOT » (H1). Réflexion stratégique ; ce n'est pas un audit.
export const VERSION_MOTEUR = "swot 1.0.0";
export const MAX_FACTEURS = 12;

export const QUADRANTS = {
  forces: { libelle: "Forces", origine: "interne", sens: "positif", questions: ["Qu’est-ce que vous faites particulièrement bien ?", "Quelles ressources ou compétences rares avez-vous ?", "Pourquoi vos clients vous choisissent-ils ?"] },
  faiblesses: { libelle: "Faiblesses", origine: "interne", sens: "négatif", questions: ["Qu’est-ce qui vous freine aujourd’hui ?", "Quelles compétences ou ressources vous manquent ?", "Que vous reprochent vos clients ?"] },
  opportunites: { libelle: "Opportunités", origine: "externe", sens: "positif", questions: ["Quelles tendances pourraient vous aider ?", "Quels besoins sont mal couverts sur votre marché ?", "Quels partenariats seraient possibles ?"] },
  menaces: { libelle: "Menaces", origine: "externe", sens: "négatif", questions: ["Que font vos concurrents ?", "Quels changements (prix, règles, habitudes) pourraient vous gêner ?", "De qui ou de quoi dépendez-vous trop ?"] },
};

/** Modèles de départ : pistes de réflexion, à adapter. */
export const MODELES = {
  vierge: { libelle: "Vierge", facteurs: {} },
  commerce: { libelle: "Commerce de proximité (exemple fictif)", facteurs: { forces: ["Accueil personnalisé", "Emplacement passant"], faiblesses: ["Horaires limités", "Peu de visibilité en ligne"], opportunites: ["Achats locaux en hausse", "Retrait en magasin"], menaces: ["Vente en ligne à bas prix", "Hausse des loyers commerciaux"] } },
  service: { libelle: "Indépendant·e de services (exemple fictif)", facteurs: { forces: ["Expertise reconnue", "Souplesse"], faiblesses: ["Temps limité", "Dépendance à quelques clients"], opportunites: ["Demande de formations courtes", "Réseaux professionnels"], menaces: ["Plateformes à bas prix", "Ralentissement économique"] } },
  formation: { libelle: "Projet d’études ou de carrière (exemple fictif)", facteurs: { forces: ["Motivation", "Bonnes bases en gestion"], faiblesses: ["Peu d’expérience pratique"], opportunites: ["Stages proposés", "Formations en ligne"], menaces: ["Concurrence pour les places", "Manque de temps"] } },
};

export const FORMULES = {
  "SW-01": { nom: "Priorité", formule: "Priorité = importance × impact (chacun de 1 à 5)", explication: "Vos propres notes : 25 = très important et très fort impact." },
  "SW-02": { nom: "Croisement TOWS", formule: "SO, ST, WO, WT = paires facteur interne × facteur externe", explication: "SO : s’appuyer sur une force pour saisir une opportunité ; ST : une force contre une menace ; WO : corriger une faiblesse grâce à une opportunité ; WT : limiter une faiblesse face à une menace." },
};

const note = (x) => (Number.isInteger(x) && x >= 1 && x <= 5 ? x : null);

/** donnees : { forces:[{texte, importance, impact}], ... , strategies:{SO,ST,WO,WT} } */
export function analyser(donnees) {
  const erreurs = [];
  const quadrants = {};
  for (const [q] of Object.entries(QUADRANTS)) {
    const fs = (donnees[q] || []).filter((f) => String(f.texte || "").trim());
    if (fs.length > MAX_FACTEURS) erreurs.push({ champ: q, message: `Maximum ${MAX_FACTEURS} facteurs.` });
    fs.forEach((f, i) => {
      if (f.importance != null && note(f.importance) == null) erreurs.push({ champ: `${q}.${i}.importance`, message: "Note de 1 à 5." });
      if (f.impact != null && note(f.impact) == null) erreurs.push({ champ: `${q}.${i}.impact`, message: "Note de 1 à 5." });
    });
    quadrants[q] = fs.map((f) => ({ texte: String(f.texte).trim(), importance: note(f.importance), impact: note(f.impact), priorite: note(f.importance) && note(f.impact) ? f.importance * f.impact : null }))
      .sort((a, b) => (b.priorite ?? -1) - (a.priorite ?? -1));
  }
  if (erreurs.length) return { ok: false, erreurs };
  const top = (q) => quadrants[q].slice(0, 2);
  const paires = (a, b) => top(a).flatMap((x) => top(b).map((y) => [x.texte, y.texte]));
  const tows = { SO: paires("forces", "opportunites"), ST: paires("forces", "menaces"), WO: paires("faiblesses", "opportunites"), WT: paires("faiblesses", "menaces") };
  const vides = Object.keys(QUADRANTS).filter((q) => !quadrants[q].length);
  const total = Object.values(quadrants).reduce((s, l) => s + l.length, 0);
  return {
    ok: true, engineVersion: VERSION_MOTEUR,
    output: { quadrants, tows, vides, total },
    warnings: vides.length && total ? [`Quadrant(s) encore vide(s) : ${vides.map((q) => QUADRANTS[q].libelle).join(", ")}.`] : [],
    formulaIds: ["SW-01", "SW-02"],
  };
}
