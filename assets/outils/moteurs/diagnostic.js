// Stell’ A-cademy — moteur « Stell’ Diagnostic » : auto-évaluation des connaissances. Spécification interne G1.
// Questions générales sur des cas FICTIFS. Contenu à faire relire par un professionnel avant publication.

export const VERSION_MOTEUR = "diagnostic 1.0.0";

export const DOMAINES = {
  comptabilite: "Comptabilité",
  finance: "Finance",
  fiscalite: "Fiscalité (notions générales)",
  gestion: "Gestion",
  economie: "Économie",
  entrepreneuriat: "Entrepreneuriat",
};

export const NIVEAUX = { secondaire: "Secondaire", bachelier: "Bachelier", master: "Master", pro: "Formation professionnelle" };

/**
 * Banque de questions. type : 'qcm' | 'vf' | 'calcul'. difficulte : 1 (facile) à 3 (difficile).
 * niveaux : publics pour lesquels la question convient.
 */
export const QUESTIONS = [
  // Comptabilité
  { id: "c1", domaine: "comptabilite", difficulte: 1, niveaux: ["secondaire", "bachelier", "pro"], type: "vf", question: "En partie double, le total des débits d'une écriture est toujours égal au total des crédits.", reponse: true, explication: "C'est le principe de la partie double : chaque écriture est équilibrée." },
  { id: "c2", domaine: "comptabilite", difficulte: 1, niveaux: ["secondaire", "bachelier", "pro"], type: "qcm", question: "Dans le plan comptable belge (PCMN), à quelle classe appartiennent les charges ?", choix: ["Classe 2", "Classe 5", "Classe 6", "Classe 7"], reponse: 2, explication: "La classe 6 regroupe les charges, la classe 7 les produits." },
  { id: "c3", domaine: "comptabilite", difficulte: 2, niveaux: ["bachelier", "pro"], type: "qcm", question: "Un achat de marchandises à crédit augmente…", choix: ["une dette envers le fournisseur", "une créance sur le client", "le capital", "la trésorerie"], reponse: 0, explication: "On doit payer le fournisseur plus tard : c'est une dette." },
  { id: "c4", domaine: "comptabilite", difficulte: 2, niveaux: ["bachelier", "master", "pro"], type: "calcul", question: "Une machine fictive coûte 1 000 €, valeur résiduelle 100 €, amortie linéairement sur 3 ans. Quelle est l'annuité (en €) ?", reponse: 300, tolerance: 0.01, explication: "(1 000 − 100) ÷ 3 = 300 €." },
  { id: "c5", domaine: "comptabilite", difficulte: 3, niveaux: ["bachelier", "master"], type: "vf", question: "Une dotation aux amortissements diminue la trésorerie de l'entreprise le jour où elle est actée.", reponse: false, explication: "La dotation est une charge sans sortie d'argent : la trésorerie a bougé lors de l'achat du bien." },
  // Finance
  { id: "f1", domaine: "finance", difficulte: 1, niveaux: ["secondaire", "bachelier", "pro"], type: "calcul", question: "1 000 € placés à 5 % par an, intérêts composés, pendant 2 ans. Quel est le capital final (en €) ?", reponse: 1102.5, tolerance: 0.01, explication: "1 000 × 1,05² = 1 102,50 €." },
  { id: "f2", domaine: "finance", difficulte: 2, niveaux: ["bachelier", "master", "pro"], type: "vf", question: "Une VAN positive signifie que le projet rapporte plus que le taux d'actualisation choisi.", reponse: true, explication: "Au taux retenu, les flux actualisés dépassent l'investissement." },
  { id: "f3", domaine: "finance", difficulte: 2, niveaux: ["bachelier", "master"], type: "qcm", question: "Le ratio de liquidité se calcule comme…", choix: ["actif courant ÷ passif courant", "résultat ÷ chiffre d'affaires", "dettes ÷ capitaux propres", "chiffre d'affaires ÷ actif total"], reponse: 0, explication: "Il compare ce qui sera vite disponible à ce qui sera vite exigible." },
  { id: "f4", domaine: "finance", difficulte: 3, niveaux: ["master"], type: "calcul", question: "Projet fictif : −1 000 € aujourd'hui, +1 100 € dans un an. Quel est son TRI (en %) ?", reponse: 10, tolerance: 0.01, explication: "1 000 × (1 + TRI) = 1 100, donc TRI = 10 %." },
  // Fiscalité (notions générales)
  { id: "x1", domaine: "fiscalite", difficulte: 1, niveaux: ["secondaire", "bachelier", "pro"], type: "vf", question: "La TVA est un impôt sur la consommation, supporté en principe par le consommateur final.", reponse: true, explication: "Les entreprises collectent la TVA et récupèrent en principe celle qu'elles paient, selon les règles applicables." },
  { id: "x2", domaine: "fiscalite", difficulte: 2, niveaux: ["bachelier", "pro"], type: "calcul", question: "Un prix hors TVA de 100 € avec un taux hypothétique de 21 % donne quel prix TVAC (en €) ?", reponse: 121, tolerance: 0.01, explication: "100 × 1,21 = 121 €." },
  { id: "x3", domaine: "fiscalite", difficulte: 2, niveaux: ["bachelier", "master", "pro"], type: "qcm", question: "Dans un impôt progressif par tranches, le taux marginal est…", choix: ["le taux appliqué au dernier euro gagné", "l'impôt total divisé par le revenu", "toujours égal au taux moyen", "le taux de la première tranche"], reponse: 0, explication: "Le taux moyen, lui, est l'impôt total divisé par la base." },
  // Gestion
  { id: "g1", domaine: "gestion", difficulte: 1, niveaux: ["secondaire", "bachelier", "pro"], type: "qcm", question: "Le seuil de rentabilité est le niveau d'activité où…", choix: ["le résultat est nul", "le chiffre d'affaires double", "les charges fixes sont nulles", "la TVA est payée"], reponse: 0, explication: "Les ventes couvrent exactement toutes les charges." },
  { id: "g2", domaine: "gestion", difficulte: 2, niveaux: ["bachelier", "pro"], type: "calcul", question: "Charges fixes 2 500 €, prix 100 €, coût variable 30 € par unité. Combien d'unités faut-il vendre au minimum pour couvrir les charges ?", reponse: 36, tolerance: 0, explication: "2 500 ÷ 70 = 35,7 : il faut vendre 36 unités." },
  { id: "g3", domaine: "gestion", difficulte: 2, niveaux: ["bachelier", "master", "pro"], type: "calcul", question: "Coût 60 €, prix de vente HT 100 €. Quel est le taux de marque (en %) ?", reponse: 40, tolerance: 0.01, explication: "Marge 40 ÷ prix 100 = 40 %." },
  { id: "g4", domaine: "gestion", difficulte: 3, niveaux: ["master", "pro"], type: "vf", question: "Une remise de 10 % sur le prix réduit la marge de 10 %.", reponse: false, explication: "Elle réduit la marge du même MONTANT que le prix : souvent bien plus de 10 % de la marge." },
  // Économie
  { id: "e1", domaine: "economie", difficulte: 1, niveaux: ["secondaire", "bachelier", "pro"], type: "vf", question: "L'inflation désigne une hausse générale et durable des prix.", reponse: true, explication: "Elle réduit le pouvoir d'achat d'une même somme d'argent." },
  { id: "e2", domaine: "economie", difficulte: 2, niveaux: ["secondaire", "bachelier"], type: "qcm", question: "Quand le prix d'un bien augmente, toutes choses égales par ailleurs, la quantité demandée…", choix: ["diminue en général", "augmente toujours", "ne change jamais", "double"], reponse: 0, explication: "C'est la loi de la demande, avec des exceptions." },
  { id: "e3", domaine: "economie", difficulte: 3, niveaux: ["bachelier", "master"], type: "calcul", question: "Rendement nominal 5 %, inflation 2 %. Quel est le rendement réel (en %, arrondi à 2 décimales) ?", reponse: 2.94, tolerance: 0.01, explication: "(1,05 ÷ 1,02) − 1 ≈ 2,94 %." },
  // Entrepreneuriat
  { id: "n1", domaine: "entrepreneuriat", difficulte: 1, niveaux: ["secondaire", "bachelier", "pro"], type: "qcm", question: "Une analyse SWOT présente…", choix: ["forces, faiblesses, opportunités, menaces", "ventes, achats, stocks, trésorerie", "quatre formes de société", "quatre taux de TVA"], reponse: 0, explication: "Forces et faiblesses sont internes ; opportunités et menaces externes." },
  { id: "n2", domaine: "entrepreneuriat", difficulte: 2, niveaux: ["bachelier", "pro"], type: "calcul", question: "Dépenses de lancement 5 000 €, réserve de 3 mois à 1 000 €, fonds propres 6 000 €. Combien manque-t-il (en €) ?", reponse: 2000, tolerance: 0.01, explication: "5 000 + 3 × 1 000 − 6 000 = 2 000 €." },
  { id: "n3", domaine: "entrepreneuriat", difficulte: 2, niveaux: ["bachelier", "master", "pro"], type: "vf", question: "Le Business Model Canvas compte neuf blocs.", reponse: true, explication: "Segments, proposition de valeur, canaux, relations, revenus, ressources, activités, partenaires, coûts." },
];

/** Prépare un test : domaines, niveau, nombre de questions. Ordre déterministe (par difficulté puis domaine). */
export function selectionner({ domaines, niveau, nombre }) {
  const pool = QUESTIONS.filter((q) => (!domaines || !domaines.length || domaines.includes(q.domaine)) && (!niveau || q.niveaux.includes(niveau)));
  return pool.slice(0, nombre > 0 ? nombre : pool.length);
}

/**
 * Choix adaptatif de la prochaine question : difficulté +1 après une bonne réponse, −1 après une erreur,
 * parmi les questions restantes (la plus proche de la difficulté visée, en alternant les domaines).
 */
export function prochaine(restantes, difficulteVisee, dernierDomaine) {
  if (!restantes.length) return null;
  const tri = restantes.slice().sort((a, b) => {
    const da = Math.abs(a.difficulte - difficulteVisee), db = Math.abs(b.difficulte - difficulteVisee);
    if (da !== db) return da - db;
    const ma = a.domaine === dernierDomaine ? 1 : 0, mb = b.domaine === dernierDomaine ? 1 : 0;
    if (ma !== mb) return ma - mb;
    return a.id.localeCompare(b.id);
  });
  return tri[0];
}

export function corriger(q, reponse) {
  if (q.type === "calcul") {
    if (typeof reponse !== "number" || !Number.isFinite(reponse)) return false;
    return Math.abs(reponse - q.reponse) <= (q.tolerance ?? 0) + 1e-9;
  }
  return reponse === q.reponse;
}

/**
 * Résultats par compétence. Points : difficulté de la question (1 à 3).
 * Une compétence sans question n'a pas de score (null).
 */
export function resultats(reponses) {
  const parDomaine = Object.keys(DOMAINES).map((d) => {
    const rs = reponses.filter((r) => r.question.domaine === d);
    const possibles = rs.reduce((s, r) => s + r.question.difficulte, 0);
    const obtenus = rs.reduce((s, r) => s + (r.juste ? r.question.difficulte : 0), 0);
    return { domaine: d, libelle: DOMAINES[d], questions: rs.length, bonnes: rs.filter((r) => r.juste).length, obtenus, possibles, score: possibles > 0 ? obtenus / possibles : null };
  });
  const evalues = parDomaine.filter((d) => d.score != null);
  const total = reponses.length;
  const bonnes = reponses.filter((r) => r.juste).length;
  return {
    total, bonnes, taux: total ? bonnes / total : null,
    parDomaine,
    pointsForts: evalues.filter((d) => d.score >= 0.75).map((d) => d.libelle),
    aApprofondir: evalues.filter((d) => d.score < 0.5).map((d) => d.libelle),
    difficulteMoyenne: total ? reponses.reduce((s, r) => s + r.question.difficulte, 0) / total : null,
  };
}
