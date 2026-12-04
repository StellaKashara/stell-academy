// Espace membre : « point de situation » (orientation, emploi, activité, organisation) et
// « batterie » (niveau d’énergie du jour), adaptés à chaque profil. Règles pures, testées.

/** Une question par profil ; chaque réponse ouvre des suggestions concrètes. */
export const POINTS = {
  etudiant: {
    titre: "Où en êtes-vous dans vos études ?",
    rdv: "Faire le point sur mon orientation",
    reponses: {
      bien: { libelle: "Tout va bien, je suis à ma place", message: "Super ! Gardez ce cap : de bonnes méthodes et une préparation régulière font la différence aux examens.", outils: ["learning", "exam", "methods"] },
      hesite: { libelle: "J’hésite entre plusieurs options", message: "Hésiter, c’est normal et même sain. Comparez vos options pas à pas, puis parlons-en ensemble si vous le souhaitez.", outils: ["boussole", "decision"], pole: 1 },
      difficulte: { libelle: "J’ai du mal avec mon orientation actuelle", message: "Vous n’êtes pas seul·e : beaucoup d’étudiants passent par là, et ça se travaille. Un échange peut vous aider à y voir plus clair.", outils: ["boussole", "vide-tete"], pole: 1 },
      reorientation: { libelle: "Je pense à me réorienter", message: "Se réorienter est une vraie décision, pas un échec. Elle se prépare : vos envies, vos forces, les formations possibles.", outils: ["boussole", "decision"], pole: 1 },
      suite: { libelle: "Je prépare la suite (master, stage, premier emploi)", message: "Belle étape ! Apprenez à vous présenter en quelques phrases et activez votre réseau, dès maintenant.", outils: ["pitch", "mon-reseau"], pole: 2 },
    },
  },
  particulier: {
    titre: "Où en êtes-vous dans votre vie professionnelle ?",
    rdv: "Faire le point sur mon projet professionnel",
    reponses: {
      bien: { libelle: "Tout va bien, je suis à ma place", message: "Tant mieux ! Profitez-en pour prendre soin de votre budget et de vos projets.", outils: ["budget", "saving"] },
      questions: { libelle: "Je me pose des questions sur mon métier", message: "Se poser des questions, c’est déjà avancer. Faisons le point sur ce qui vous plaît, ce qui vous pèse, et vos pistes.", outils: ["boussole", "mon-reseau"], pole: 1 },
      recherche: { libelle: "Je cherche un emploi", message: "Courage : une bonne présentation et un réseau actif ouvrent beaucoup de portes. Et gardez un œil sur votre budget pendant cette période.", outils: ["pitch", "mon-reseau", "budget"], pole: 2 },
      reconversion: { libelle: "Je pense à une reconversion ou à une formation", message: "Une reconversion se prépare : vos envies, le coût, le temps de formation. Avançons pas à pas.", outils: ["boussole", "budget"], pole: 1 },
      projet: { libelle: "J’ai envie de me lancer à mon compte", message: "Bonne nouvelle ! Commencez par vérifier votre idée et vos chiffres, avant de vous lancer.", outils: ["start", "business-check"], pole: 3 },
    },
  },
  independant: {
    titre: "Où en est votre activité ?",
    rdv: "Faire le point sur mon activité",
    reponses: {
      bien: { libelle: "Tout roule", message: "Bravo ! C’est le bon moment pour gagner du temps et entretenir votre réseau.", outils: ["temps-gagne", "mon-reseau"] },
      clients: { libelle: "Je manque de clients", message: "Ça arrive à tous les indépendants. Travaillons votre présentation, votre marché et votre réseau.", outils: ["pitch", "market", "mon-reseau"], pole: 2 },
      deborde: { libelle: "Je suis débordé·e, je manque de temps", message: "Débordé·e, c’est le signe qu’il faut alléger : repérez ce qui peut être simplifié ou automatisé.", outils: ["vide-tete", "temps-gagne"], pole: 6 },
      tresorerie: { libelle: "J’ai des soucis de trésorerie ou d’organisation", message: "Mieux vaut le regarder tôt : vos entrées et sorties, votre seuil de rentabilité, vos prix.", outils: ["cash-flow", "break-even", "pricing"], pole: 3 },
      developper: { libelle: "Je veux développer ou changer d’activité", message: "Belle ambition ! Posez votre projet à plat avant de vous lancer.", outils: ["business-plan", "swot", "hiring"], pole: 3 },
    },
  },
  entreprise: {
    titre: "Où en est votre organisation ?",
    rdv: "Faire le point sur notre organisation",
    reponses: {
      bien: { libelle: "Tout va bien", message: "Parfait ! C’est le moment idéal pour faire le point sur vos outils et vos projets.", outils: ["maturite-numerique", "project"] },
      temps: { libelle: "Nous manquons de temps ou de méthode", message: "Des processus simples et quelques automatisations libèrent souvent plusieurs heures par semaine.", outils: ["temps-gagne", "methods", "project"], pole: 4 },
      equipe: { libelle: "Nous voulons recruter ou mieux organiser l’équipe", message: "Bonne idée de s’y prendre à l’avance : le coût réel d’une embauche et une décision bien posée.", outils: ["hiring", "decision"], pole: 4 },
      projet: { libelle: "Nous avons un projet (locaux, digitalisation, nouveau service)", message: "Un projet bien cadré dès le départ, c’est la moitié du chemin.", outils: ["locaux", "maturite-numerique", "project"], pole: 4 },
      difficile: { libelle: "Nous traversons une période difficile", message: "Prenez le temps de regarder vos chiffres à froid : trésorerie, seuil de rentabilité. Et n’hésitez pas à demander de l’aide.", outils: ["cash-flow", "vide-tete"], pole: 3 },
    },
  },
};

export function pointPour(profil) {
  return POINTS[profil] || POINTS.particulier;
}

const JOUR = 24 * 60 * 60 * 1000;

/** On redemande « Est-ce toujours le cas ? » au plus une fois par semaine. */
export function confirmationDue(dernier, maintenant = new Date()) {
  if (!dernier?.cree_le) return false;
  return maintenant - new Date(dernier.cree_le) >= 7 * JOUR;
}

/** La batterie se renseigne au plus une fois par jour (jour calendaire local). */
export function batterieDuJour(historique, maintenant = new Date()) {
  const jour = (d) => new Date(d).toLocaleDateString("fr-BE");
  return (historique || []).find((b) => jour(b.cree_le) === jour(maintenant)) || null;
}

export const NIVEAUX = {
  1: { libelle: "Vide", message: "Votre batterie est vide. Ce n’est pas un échec : c’est un signal. Ralentissez si vous le pouvez, et parlez-en à quelqu’un." },
  2: { libelle: "Faible", message: "Batterie faible. Accordez-vous une vraie pause aujourd’hui, et n’hésitez pas à en parler à quelqu’un de confiance." },
  3: { libelle: "Moyenne", message: "Une journée en demi-teinte. Une seule priorité aujourd’hui, et le reste peut attendre." },
  4: { libelle: "Bonne", message: "Belle énergie ! C’est le bon moment pour avancer sur ce qui compte pour vous." },
  5: { libelle: "Pleine", message: "Batterie pleine ! Profitez-en, et notez ce qui vous fait du bien pour les jours plus difficiles." },
};

/** Petits outils proposés selon le niveau de la batterie (rubrique Bien-être). */
export const OUTILS_BATTERIE = {
  1: ["respiration", "vide-tete", "trousse"],
  2: ["respiration", "vide-tete"],
  3: ["vide-tete", "respiration"],
  4: ["trousse", "action"],
  5: ["trousse", "action"],
};

/** Un conseil en plus, propre au profil, quand l’énergie est basse. */
export const CONSEIL_BAS = {
  etudiant: "Le service d’aide aux étudiants de votre école peut aussi vous écouter et vous orienter.",
  particulier: "Parler à un proche ou à votre médecin traitant peut déjà alléger les choses.",
  independant: "Être indépendant·e peut être lourd à porter seul·e : un échange avec un expert peut aider à alléger la charge.",
  entreprise: "Diriger, c’est aussi prendre soin de soi : déléguer ou se faire accompagner n’est pas un luxe.",
};

/**
 * Niveau d’aide à proposer :
 * - « soutien » : batterie vide aujourd’hui, ou faible (≤ 2) sur les 3 dernières réponses ;
 * - « douce » : batterie faible aujourd’hui ;
 * - « aucune » sinon.
 */
export function niveauAide(historique) {
  const tries = [...(historique || [])].sort((a, b) => new Date(b.cree_le) - new Date(a.cree_le));
  if (!tries.length) return "aucune";
  if (Number(tries[0].niveau) <= 1) return "soutien";
  const trois = tries.slice(0, 3);
  if (trois.length === 3 && trois.every((b) => Number(b.niveau) <= 2)) return "soutien";
  if (Number(tries[0].niveau) <= 2) return "douce";
  return "aucune";
}

/** Lignes d’écoute (Belgique francophone), vérifiées le 04/12/2026. */
export const AIDE = [
  { nom: "Télé-Accueil", tel: "107", detail: "écoute gratuite et anonyme, 24 h/24" },
  { nom: "Centre de Prévention du Suicide", tel: "0800 32 123", detail: "gratuit, anonyme, 24 h/24" },
  { nom: "Urgence", tel: "112", detail: "si une vie est en danger" },
];
