// Espace membre : règles pures (sans navigateur ni réseau), testées par tests/compte.test.js.
// Les mêmes règles de prix sont appliquées côté base (fonction s_inscrire) : la base fait foi.

const JOURS = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
  "septembre", "octobre", "novembre", "décembre"];
const NB = " ";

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
export function erreursProfil({ prenom = "", nom = "", profil = "", telephone = "", accord = false } = {}) {
  const erreurs = {};
  if (!prenom.trim()) erreurs.prenom = "Indiquez votre prénom.";
  else if (prenom.trim().length > 80) erreurs.prenom = "80 caractères au maximum.";
  if (!nom.trim()) erreurs.nom = "Indiquez votre nom.";
  else if (nom.trim().length > 80) erreurs.nom = "80 caractères au maximum.";
  if (!PROFILS[profil]) erreurs.profil = "Choisissez ce qui vous correspond le mieux.";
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
  limite_simulations: "Vous avez atteint 50 simulations enregistrées : supprimez-en une pour en ajouter une nouvelle.",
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

/** Raccourcis d’outils proposés selon le profil (tous les outils restent accessibles à tous). */
export const OUTILS_PAR_PROFIL = {
  etudiant: ["budget", "formation", "learning", "exam", "diagnostic", "pitch"],
  particulier: ["budget", "saving", "credit", "immo", "prompt", "niveau-ia"],
  independant: ["start", "pricing", "break-even", "quote", "temps-gagne", "mon-reseau"],
  entreprise: ["hiring", "project", "locaux", "maintenance", "maturite-numerique", "decision"],
};

export function outilsPour(profil, visibles) {
  return (OUTILS_PAR_PROFIL[profil] || OUTILS_PAR_PROFIL.particulier).filter((slug) => slug in visibles);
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
