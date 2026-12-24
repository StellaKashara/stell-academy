// Espace membre : règles pures (sans navigateur ni réseau), testées par tests/compte.test.js.
// Les mêmes règles de prix sont appliquées côté base (fonction s_inscrire) : la base fait foi.

const JOURS = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
  "septembre", "octobre", "novembre", "décembre"];
const NB = " ";

/** Nom d’outil sans le préfixe « Stell’ » (dans les listes, « Stell’ » s’affiche en petit au-dessus). */
export const nomCourt = (nom) => String(nom || "").replace(/^Stell[’'] /, "");

export const PROFILS = {
  etudiant: "Étudiant·e",
  particulier: "Particulier",
  independant: "Indépendant·e",
  entreprise: "Entreprise ou organisation",
};

export const FORMULES = {
  etudiant: { nom: "Membre Étudiant", mensuel: 5, annuel: 50 },
  professionnel: { nom: "Membre Professionnel", mensuel: 15, annuel: 150 },
  entreprise: { nom: "Membre Entreprise", mensuel: null, annuel: 450 },
};

function heure(h) {
  if (!h) return "";
  const [hh, mm] = h.split(":");
  return `${Number(hh)}${NB}h${mm && mm !== "00" ? NB + mm : ""}`;
}

/** « Sam. 6 février 2027 · 10 h – 13 h » ou « … · sur rendez-vous ». */
export function libelleDate(session) {
  const [a, m, j] = session.date.split("-").map(Number);
  const jour = new Date(Date.UTC(a, m - 1, j)).getUTCDay();
  const date = `${JOURS[jour]} ${j === 1 ? "1er" : j}${NB}${MOIS[m - 1]} ${a}`;
  const horaire = session.debut ? `${heure(session.debut)} – ${heure(session.fin)}` : "sur rendez-vous";
  return `${date} · ${horaire}`;
}

/** Prix appliqué selon le profil et l’adhésion (le plus avantageux). */
export function prixPour(session, { profil = null, membre = false } = {}) {
  let prix = Number(session.prix) || 0;
  if (membre && session.prix_membre != null) prix = Math.min(prix, Number(session.prix_membre));
  if (profil === "etudiant" && session.prix_etudiant != null) prix = Math.min(prix, Number(session.prix_etudiant));
  return prix;
}

export function libellePrix(prix) {
  if (!Number.isFinite(prix)) return "—";
  if (prix === 0) return "Gratuit";
  const texte = Number.isInteger(prix) ? String(prix) : prix.toFixed(2).replace(".", ",");
  return `${texte}${NB}€`;
}

export function libellePlaces(restantes) {
  if (restantes == null || !Number.isFinite(restantes)) return "";
  if (restantes <= 0) return "Complet";
  if (restantes === 1) return "Dernière place";
  if (restantes <= 3) return `Plus que ${restantes}${NB}places`;
  return `${restantes}${NB}places disponibles`;
}

/** Annulation possible jusqu’à la veille de la session (même règle que la base). */
export function peutAnnuler(session, aujourdhui = new Date()) {
  const jour = aujourdhui.toISOString().slice(0, 10);
  return session.date > jour;
}

export function estPassee(session, aujourdhui = new Date()) {
  return session.date < aujourdhui.toISOString().slice(0, 10);
}

export function emailValide(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export const MDP_MIN = 8;

/** Mot de passe : 8 caractères au minimum, sans espace au début ni à la fin. */
export function erreurMotDePasse(mdp) {
  if (typeof mdp !== "string" || mdp.length === 0) return "Indiquez votre mot de passe.";
  if (mdp.length < MDP_MIN) return `${MDP_MIN}${NB}caractères au minimum.`;
  if (mdp.trim() !== mdp) return "Pas d’espace au début ni à la fin.";
  return "";
}

/** Vérifie le formulaire de profil ; renvoie { champ: message } (vide si tout va bien). */
export function erreursProfil({ prenom = "", nom = "", profil = "", domaine = "", metier = "", telephone = "", accord = false } = {}) {
  const erreurs = {};
  if (!prenom.trim()) erreurs.prenom = "Indiquez votre prénom.";
  else if (prenom.trim().length > 80) erreurs.prenom = "80 caractères au maximum.";
  if (!nom.trim()) erreurs.nom = "Indiquez votre nom.";
  else if (nom.trim().length > 80) erreurs.nom = "80 caractères au maximum.";
  if (!PROFILS[profil]) erreurs.profil = "Choisissez ce qui vous correspond le mieux.";
  else if (!(domaine in domainesPour(profil).choix)) erreurs.domaine = profil === "etudiant"
    ? "Choisissez votre domaine d’études (ou « à découvrir »)."
    : "Choisissez votre secteur (ou « Autre »).";
  if (metier && metier.trim().length > 120) erreurs.metier = "120 caractères au maximum.";
  if (telephone && !/^[+0-9 ()./-]{6,30}$/.test(telephone.trim())) erreurs.telephone = "Ce numéro ne semble pas valide.";
  if (!accord) erreurs.accord = "Votre accord est nécessaire pour créer votre compte.";
  return erreurs;
}

const MESSAGES = {
  connexion_requise: "Connectez-vous pour continuer.",
  profil_incomplet: "Complétez d’abord votre profil.",
  session_inconnue: "Cette session n’existe plus ou n’est pas encore ouverte aux inscriptions.",
  session_passee: "Cette session est déjà passée.",
  complet: "Désolé, cette session est complète. Écrivez-nous pour connaître les prochaines dates.",
  trop_tard: "L’annulation n’est plus possible en ligne la veille ou le jour même : écrivez-nous.",
  inscription_inconnue: "Inscription introuvable.",
  adhesion_existante: "Vous avez déjà une adhésion en cours ou en attente.",
  rythme_invalide: "La formule Entreprise se règle à l’année.",
  accord_requis: "Activez d’abord votre batterie en donnant votre accord.",
  contrat_inconnu: "Ce contrat est introuvable ou a déjà été annulé.",
  delai_depasse: "Le délai de 14 jours est dépassé : écrivez-nous si vous souhaitez annuler (voir nos conditions générales).",
  nom_requis: "Indiquez votre nom.",
  envoi_impossible: "L’e-mail d’accusé de réception n’a pas pu partir.",
  limite_simulations: "Vous avez atteint 50 simulations enregistrées : supprimez-en une pour en ajouter une nouvelle.",
  demo_paiement: "Démonstration : aucun paiement n’est fait ici. Sur le site, ce bouton ouvre la page de paiement sécurisée (Bancontact ou carte).",
  paiement_non_configure: "Le paiement en ligne n’est pas encore ouvert. Vous pouvez payer par virement.",
  rien_a_payer: "Il n’y a plus rien à payer pour cette ligne : rechargez la page.",
  reserve_etudiants: "Cette offre est réservée aux comptes « étudiant ».",
  stripe_refus: "La page de paiement n’a pas pu s’ouvrir. Réessayez dans un instant.",
  paiement_impossible: "La page de paiement n’a pas pu s’ouvrir. Réessayez dans un instant.",
  connexion_requise: "Votre connexion a expiré : déconnectez-vous puis reconnectez-vous, et réessayez.",
  base_indisponible: "La page de paiement n’a pas pu s’ouvrir. Réessayez dans un instant.",
  paiement_http_: "La page de paiement n’a pas pu s’ouvrir. Réessayez dans un instant.",
  paiement_reseau: "La page de paiement n’a pas pu s’ouvrir (connexion). Réessayez dans un instant.",
};

// Messages renvoyés par le service de connexion (en anglais), traduits simplement.
const MESSAGES_CONNEXION = [
  [/invalid login credentials/i, "E-mail ou mot de passe incorrect. Vous pouvez aussi recevoir un lien de connexion par e-mail."],
  [/user already registered|already been registered/i, "Un compte existe déjà avec cet e-mail : connectez-vous, ou utilisez « Mot de passe oublié »."],
  [/email not confirmed/i, "Confirmez d’abord votre adresse en touchant le lien reçu par e-mail."],
  [/password should be at least|weak password/i, "Ce mot de passe est trop court ou trop simple : 8 caractères au minimum."],
  [/same.*password|different from the old/i, "Choisissez un mot de passe différent de l’ancien."],
  [/rate limit|too many|429|security purposes/i, "Trop de demandes en peu de temps. Patientez une minute, puis réessayez."],
];

/** Traduit une erreur de la base (« complet », etc.) en phrase simple. */
export function messageErreur(erreur) {
  const texte = String(erreur?.message ?? erreur ?? "");
  const connexion = MESSAGES_CONNEXION.find(([motif]) => motif.test(texte));
  if (connexion) return connexion[1];
  const code = Object.keys(MESSAGES).find((c) => texte.includes(c));
  return code ? MESSAGES[code] : "Un problème est survenu. Réessayez dans un instant ; si cela continue, écrivez-nous.";
}

/** Ordonne les inscriptions : à venir d’abord (par date), puis passées, puis annulées. */
export function trierInscriptions(liste, sessions, aujourdhui = new Date()) {
  const rang = (i) => {
    const s = sessions[i.session_id];
    if (i.statut === "annulee") return 2;
    return s && estPassee(s, aujourdhui) ? 1 : 0;
  };
  return [...liste].sort((a, b) => rang(a) - rang(b)
    || String(sessions[a.session_id]?.date).localeCompare(String(sessions[b.session_id]?.date)));
}

/** Domaines proposés selon le profil : études pour les étudiants, secteur pour les autres. */
export const ETUDES = {
  "eco-gestion": "Économie, gestion et commerce",
  "compta-finance": "Comptabilité, finance et banque",
  droit: "Droit et sciences politiques",
  informatique: "Informatique et digital",
  sciences: "Sciences et ingénierie",
  sante: "Santé et paramédical",
  humaines: "Sciences humaines, psychologie et social",
  enseignement: "Enseignement et pédagogie",
  arts: "Arts, communication et design",
  langues: "Langues, lettres et traduction",
  technique: "Formation technique ou professionnelle",
  secondaire: "Secondaire",
  decouvrir: "Je ne sais pas encore / à découvrir",
};
export const SECTEURS = {
  commerce: "Commerce et vente",
  beaute: "Beauté et bien-être",
  sante: "Santé et soins",
  horeca: "Horeca et alimentation",
  construction: "Construction et artisanat",
  transport: "Transport et logistique",
  "conseil-finance": "Comptabilité, conseil et finance",
  informatique: "Informatique et digital",
  communication: "Communication, création et médias",
  enseignement: "Enseignement et formation",
  social: "Social, associatif et aide à la personne",
  immobilier: "Immobilier",
  nettoyage: "Nettoyage et services",
  autre: "Autre secteur",
};
export const SITUATIONS = { "sans-emploi": "Sans emploi ou en recherche", retraite: "Retraité·e" };

export function domainesPour(profil) {
  if (profil === "etudiant") return { libelle: "Votre domaine d’études", choix: ETUDES };
  if (profil === "particulier") return { libelle: "Votre domaine professionnel", choix: { ...SECTEURS, ...SITUATIONS } };
  return { libelle: "Votre secteur d’activité", choix: SECTEURS };
}

export function libelleDomaine(profil, domaine) {
  return domainesPour(profil).choix[domaine] || "";
}

/** Outils de base selon le profil (tous les outils restent accessibles à tous). */
export const OUTILS_PAR_PROFIL = {
  etudiant: ["budget", "learning", "exam", "methods", "decision", "pitch"],
  particulier: ["budget", "dettes", "partage", "saving", "credit", "immo"],
  independant: ["start", "pricing", "break-even", "quote", "temps-gagne", "mon-reseau"],
  entreprise: ["hiring", "project", "locaux", "maintenance", "maturite-numerique", "decision"],
};

/** Outils mis en avant selon le domaine d’études ou le secteur. */
export const OUTILS_PAR_DOMAINE = {
  // études
  "eco-gestion": ["diagnostic", "business-check", "market", "swot"],
  "compta-finance": ["accounting-lab", "finance-lab", "diagnostic", "amortissement"],
  droit: ["decision", "methods", "pitch"],
  sciences: ["project", "methods", "prompt"],
  humaines: ["methods", "decision", "mon-reseau"],
  arts: ["pitch", "pricing", "quote", "canvas"],
  langues: ["prompt", "pitch", "methods"],
  technique: ["start", "pricing", "quote"],
  secondaire: ["learning", "methods", "exam"],
  decouvrir: ["decision", "methods", "learning", "pitch"],
  // secteurs (et études du même nom)
  commerce: ["pricing", "market", "break-even", "cash-flow"],
  beaute: ["pricing", "quote", "temps-gagne", "mon-reseau"],
  sante: ["methods", "temps-gagne", "calendar", "project"],
  horeca: ["break-even", "pricing", "cash-flow", "hiring"],
  construction: ["quote", "project", "pricing", "auto-finance"],
  transport: ["auto-finance", "leasing", "cash-flow", "pricing"],
  "conseil-finance": ["accounting-lab", "finance-lab", "cash-flow", "business-plan"],
  informatique: ["prompt", "niveau-ia", "panorama-ia", "maturite-numerique"],
  communication: ["pitch", "pricing", "quote", "prompt"],
  enseignement: ["methods", "templates", "prompt", "pitch"],
  social: ["project", "decision", "temps-gagne", "mon-reseau"],
  immobilier: ["immo", "credit", "invest", "locaux"],
  nettoyage: ["quote", "pricing", "maintenance", "contrats"],
  "sans-emploi": ["budget", "dettes", "pitch", "mon-reseau"],
  retraite: ["budget", "saving", "dettes", "immo"],
};

/** Jusqu’à 6 outils : ceux du domaine d’abord, puis ceux du profil, seulement s’ils sont publiés. */
export function outilsPour(profil, visibles, domaine = null) {
  const base = OUTILS_PAR_PROFIL[profil] || OUTILS_PAR_PROFIL.particulier;
  const liste = [...(OUTILS_PAR_DOMAINE[domaine] || []), ...base];
  return [...new Set(liste)].filter((slug) => slug in visibles).slice(0, 6);
}

/** Résumé de la progression Permis gardée sur l’appareil (format stell-permis-v1). */
export function resumePermis(d) {
  const reponses = Array.isArray(d?.reponses) ? d.reponses.filter((r) => !r.demo) : [];
  const justes = reponses.filter((r) => r.correct).length;
  const examens = Array.isArray(d?.examens) ? d.examens.filter((x) => !x.demo && x.complet !== false) : [];
  const chapitres = new Set(reponses.map((r) => r.chapter).filter(Boolean));
  const dernier = examens[examens.length - 1] || null;
  return {
    questions: reponses.length,
    reussite: reponses.length ? Math.round((justes / reponses.length) * 100) : null,
    chapitres: chapitres.size,
    examens: examens.length,
    examensReussis: examens.filter((x) => x.reussi).length,
    dernierScore: dernier && Number.isFinite(dernier.score) ? `${dernier.score}/${dernier.sur}` : null,
  };
}

/** Garde la progression la plus fournie (appareil ou compte). */
export function choisirProgression(locale, compte) {
  const n = (d) => (Array.isArray(d?.reponses) ? d.reponses.length : 0) + (Array.isArray(d?.examens) ? d.examens.length : 0);
  if (!compte) return { source: "appareil", donnees: locale };
  if (!locale || n(locale) === 0) return { source: "compte", donnees: compte };
  return n(compte) > n(locale) ? { source: "compte", donnees: compte } : { source: "appareil", donnees: locale };
}

const JOURS_LUNDI = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];

/** Cellule « Date » des tableaux de sessions : { jour: "Sam. 6 février", detail: "2027 · 10 h – 13 h" }. */
export function celluleDate(session) {
  const [a, m, j] = session.date.split("-").map(Number);
  const jourSemaine = (new Date(Date.UTC(a, m - 1, j)).getUTCDay() + 6) % 7;
  const horaire = session.debut ? `${heure(session.debut)} – ${heure(session.fin)}` : "sur rendez-vous";
  return { jour: `${JOURS_LUNDI[jourSemaine]}${NB}${j === 1 ? "1er" : j}${NB}${MOIS[m - 1]}`, detail: `${a} · ${horaire}` };
}

/** Cellule « Prix » : { prix: "45 €", details: "étudiants : 25 € · membres : 36 €" }. */
export function cellulePrix(session) {
  const extras = [];
  if (session.prix_etudiant != null) extras.push(`étudiants${NB}: ${libellePrix(Number(session.prix_etudiant))}`);
  if (session.prix_membre != null) {
    extras.push(Number(session.prix_membre) === 0 ? "gratuit pour les membres" : `membres${NB}: ${libellePrix(Number(session.prix_membre))}`);
  }
  return { prix: libellePrix(Number(session.prix)), details: extras.join(" · ") };
}

/** Initiales pour l’avatar (« Stella Kashara » → « SK », « Jean-Marc » → « JM »). */
export function initiales(prenom = "", nom = "") {
  const lettre = (t) => (String(t).trim().match(/\p{L}/u) || [""])[0].toUpperCase();
  const p = String(prenom).trim(), n = String(nom).trim();
  if (p && n) return lettre(p) + lettre(n);
  const parts = (p || n).split(/[\s-]+/).filter(Boolean);
  return (parts.length > 1 ? lettre(parts[0]) + lettre(parts[1]) : lettre(parts[0] || "")) || "?";
}
