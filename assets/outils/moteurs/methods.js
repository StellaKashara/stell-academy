// Stell’ A-cademy — moteur « Stell’ Methods » (H12) : bibliothèque de méthodes et petits outils interactifs.
// Les noms de méthodes déposés comme marques sont cités avec leur titulaire ; aucune affiliation.
export const VERSION_MOTEUR = "methods 1.0.0";

export const CATEGORIES = { apprentissage: "Apprentissage", productivite: "Productivité", strategie: "Stratégie", organisation: "Organisation", entrepreneuriat: "Entrepreneuriat" };
export const NIVEAUX = ["Débutant", "Intermédiaire", "Avancé"];

export const METHODES = [
  { id: "cycles", nom: "Travail par cycles (25 + 5)", categorie: "productivite", niveau: "Débutant", duree: "25 min par cycle", objectif: "Se concentrer",
    principe: "Travailler sans interruption pendant un temps court (souvent 25 minutes), puis faire une courte pause ; une pause plus longue après quatre cycles.",
    avantages: ["Facile à démarrer", "Limite la procrastination", "Rend visible le temps passé"], limites: ["Peu adapté aux tâches qui demandent une longue immersion", "Les interruptions extérieures cassent le cycle"],
    contexte: "Révisions, rédaction, tâches administratives.", note: "Cette approche est connue sous le nom de technique Pomodoro®, marque déposée de Francesco Cirillo, sans lien avec Stell’ A-cademy.", outil: "minuteur" },
  { id: "eisenhower", nom: "Matrice d’Eisenhower", categorie: "productivite", niveau: "Débutant", duree: "10 min", objectif: "Prioriser",
    principe: "Classer chaque tâche selon deux questions : est-elle urgente ? est-elle importante ? On obtient quatre cases : faire, planifier, déléguer, abandonner.",
    avantages: ["Très visuel", "Aide à dire non"], limites: ["Le classement reste subjectif"], contexte: "Semaine chargée, liste de tâches trop longue.", outil: "eisenhower" },
  { id: "smart", nom: "Objectifs SMART", categorie: "organisation", niveau: "Débutant", duree: "15 min", objectif: "Fixer un objectif",
    principe: "Un objectif bien formulé est Spécifique, Mesurable, Atteignable, Pertinent et Temporellement défini.",
    avantages: ["Clarifie l’intention", "Facilite le suivi"], limites: ["Peut brider les objectifs très ambitieux ou exploratoires"], contexte: "Objectif d’études, de vente, de projet.", outil: "smart" },
  { id: "pdca", nom: "Roue de Deming (PDCA)", categorie: "organisation", niveau: "Intermédiaire", duree: "Cycle continu", objectif: "Améliorer en continu",
    principe: "Planifier (Plan), réaliser à petite échelle (Do), vérifier les résultats (Check), ajuster et généraliser (Act), puis recommencer.",
    avantages: ["Améliorations progressives et mesurées"], limites: ["Demande de la rigueur pour mesurer à l’étape Check"], contexte: "Processus qui se répète : accueil client, production, préparation.", outil: "pdca" },
  { id: "pareto", nom: "Loi de Pareto (80/20)", categorie: "strategie", niveau: "Intermédiaire", duree: "20 min", objectif: "Concentrer ses efforts",
    principe: "Souvent, une petite partie des causes produit la plus grande partie des effets. On trie par ordre décroissant et on regarde le cumul.",
    avantages: ["Montre où agir en premier"], limites: ["80/20 est un ordre de grandeur, pas une loi exacte"], contexte: "Clients, produits, causes de retards ou de réclamations.", outil: "pareto" },
  { id: "feynman", nom: "Méthode Feynman", categorie: "apprentissage", niveau: "Débutant", duree: "20 min", objectif: "Comprendre en profondeur",
    principe: "Expliquer une notion avec des mots simples, comme à un enfant ; repérer les trous ; revenir à la source ; simplifier encore.",
    avantages: ["Révèle ce qu’on n’a pas compris"], limites: ["Prend du temps sur des sujets très vastes"], contexte: "Révisions, préparation d’un exposé.", outil: "feynman" },
  { id: "pourquoi", nom: "Les 5 pourquoi", categorie: "strategie", niveau: "Débutant", duree: "15 min", objectif: "Trouver la cause d’un problème",
    principe: "Partir d’un problème et demander « pourquoi ? » environ cinq fois, jusqu’à une cause sur laquelle on peut agir.",
    avantages: ["Simple", "Évite de traiter seulement les symptômes"], limites: ["Une seule chaîne de causes alors qu’il y en a souvent plusieurs"], contexte: "Retard, erreur, client mécontent.", outil: "pourquoi" },
  { id: "qqoqccp", nom: "QQOQCCP", categorie: "organisation", niveau: "Débutant", duree: "15 min", objectif: "Faire le tour d’une situation",
    principe: "Répondre à sept questions : Qui ? Quoi ? Où ? Quand ? Comment ? Combien ? Pourquoi ?",
    avantages: ["Rien n’est oublié"], limites: ["Descriptif : ne donne pas de solution à lui seul"], contexte: "Cadrer un projet, préparer un événement, analyser un incident.", outil: "qqoqccp" },
  { id: "gtd", nom: "Vider sa tête (inspiré de GTD®)", categorie: "productivite", niveau: "Intermédiaire", duree: "30 min par semaine", objectif: "S’organiser",
    principe: "Tout noter dans une seule boîte d’entrée, puis trier : à jeter, à faire tout de suite si moins de 2 minutes, à déléguer, à planifier, ou à garder « un jour peut-être ».",
    avantages: ["Libère l’esprit", "Rien ne se perd"], limites: ["Demande une revue régulière"], contexte: "Charge mentale élevée, beaucoup de sollicitations.", note: "Getting Things Done® et GTD® sont des marques de David Allen & Co., sans lien avec Stell’ A-cademy ; nous en présentons seulement l’idée générale.", outil: "gtd" },
  { id: "okr", nom: "OKR (objectifs et résultats clés)", categorie: "entrepreneuriat", niveau: "Avancé", duree: "Trimestre", objectif: "Aligner et mesurer",
    principe: "Un objectif qualitatif inspirant, accompagné de 2 à 5 résultats clés chiffrés. On mesure la progression de chaque résultat clé.",
    avantages: ["Ambition et mesure à la fois"], limites: ["Trop d’OKR tue les OKR"], contexte: "Équipe, activité qui grandit.", outil: "okr" },
  { id: "5s", nom: "Méthode 5S", categorie: "organisation", niveau: "Débutant", duree: "1 à 2 h", objectif: "Ranger son espace de travail",
    principe: "Trier, ranger, nettoyer, standardiser, maintenir (à l’origine : seiri, seiton, seiso, seiketsu, shitsuke).",
    avantages: ["Gain de temps", "Moins d’erreurs"], limites: ["L’effet s’estompe sans discipline"], contexte: "Bureau, atelier, dossiers numériques.", outil: "5s" },
  { id: "design", nom: "Design thinking", categorie: "entrepreneuriat", niveau: "Avancé", duree: "1 jour à quelques semaines", objectif: "Innover à partir des usagers",
    principe: "Comprendre les usagers (empathie), définir le problème, imaginer des idées, prototyper rapidement, tester et recommencer.",
    avantages: ["Part des besoins réels", "Encourage les essais rapides"], limites: ["Demande du temps de terrain"], contexte: "Nouveau service, nouvelle offre.", outil: "design" },
];

export const FORMULES = {
  "MT-01": { nom: "Pareto", formule: "Cumul % = Σ des valeurs triées par ordre décroissant ÷ total", explication: "Exemple : 60, 30, 10 → 60 %, 90 %, 100 %." },
  "MT-02": { nom: "OKR", formule: "Progression = (actuel − départ) ÷ (cible − départ)", explication: "Voir aussi Stell’ Action." },
};

export function filtrer(recherche, { categorie, niveau } = {}) {
  const q = String(recherche || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
  return METHODES.filter((m) => (!categorie || m.categorie === categorie) && (!niveau || m.niveau === niveau) &&
    (!q || [m.nom, m.objectif, m.principe, m.contexte].join(" ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(q)));
}

/** Pareto : elements [{ libelle, valeur }] → trié, part et cumul. */
export function pareto(elements) {
  const e = elements.filter((x) => Number.isFinite(x.valeur) && x.valeur >= 0 && String(x.libelle || "").trim());
  const total = e.reduce((s, x) => s + x.valeur, 0);
  if (!(total > 0)) return null;
  let cumul = 0;
  const lignes = e.slice().sort((a, b) => b.valeur - a.valeur).map((x) => { cumul += x.valeur; return { ...x, part: x.valeur / total, cumul: cumul / total }; });
  const seuil = lignes.findIndex((l) => l.cumul >= 0.8 - 1e-9);
  return { total, lignes, nb80: seuil + 1 };
}

/** Minuteur pur (les temps sont en millisecondes, fournis de l'extérieur). */
export function minuteur(dureeMs) { return { duree: dureeMs, ecoule: 0, depuis: null }; }
export function demarrer(m, t) { return m.depuis == null ? { ...m, depuis: t } : m; }
export function pause(m, t) { return m.depuis == null ? m : { ...m, ecoule: m.ecoule + (t - m.depuis), depuis: null }; }
export function restant(m, t) { return Math.max(0, m.duree - m.ecoule - (m.depuis == null ? 0 : t - m.depuis)); }
