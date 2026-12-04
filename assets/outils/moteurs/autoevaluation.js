// Stell’ A-cademy — moteur d'auto-évaluation commun à « Stell’ Business Check » (F8) et « Stell’ Entrepreneur » (H5).
// Indicateurs de préparation par thème, sans aucune notation financière ni score de solvabilité.

export const VERSION_MOTEUR = "autoevaluation 1.0.0";

/** Échelle : 1 (pas du tout) à 5 (tout à fait) ; null = non concerné / sans réponse. */
export const ECHELLE = [[1, "Pas du tout"], [2, "Un peu"], [3, "Moyennement"], [4, "Plutôt oui"], [5, "Tout à fait"]];

export const FORMULES = {
  "AE-01": { nom: "Indicateur par thème", formule: "Indicateur = moyenne des réponses ÷ 5", explication: "Les « non concerné » sont exclus. Exemple : réponses 2 et 4 → moyenne 3 → 60 %." },
  "AE-02": { nom: "Couverture", formule: "Couverture = réponses données ÷ questions du thème", explication: "Un thème sans réponse n'est pas évalué." },
};

export const QUESTIONNAIRES = {
  "business-check": {
    titre: "Stell’ Business Check",
    themes: {
      organisation: { libelle: "Organisation", questions: ["Mes documents et dossiers sont classés et faciles à retrouver.", "J'ai des outils simples pour suivre mes demandes et mes rendez-vous.", "Les tâches répétitives sont organisées (modèles, rappels…).", "Je sais qui fait quoi dans mon activité."], ressources: ["outils/decision/", "poles/project-facility-management/"] },
      clientele: { libelle: "Clientèle", questions: ["Je connais bien le profil de mes clients.", "Je sais pourquoi mes clients me choisissent.", "Je suis la satisfaction de mes clients.", "J'ai une façon claire de traiter les réclamations."], ressources: ["poles/reseautage-mise-en-relation/"] },
      strategie: { libelle: "Stratégie", questions: ["J'ai des objectifs écrits pour les 12 prochains mois.", "Je connais mes principaux concurrents.", "Je sais ce qui me différencie.", "Je fais régulièrement le point sur mon activité."], ressources: ["outils/decision/", "consultation-decouverte/"] },
      marketing: { libelle: "Marketing et communication", questions: ["Mon offre est présentée clairement (site, réseaux, supports).", "Je communique régulièrement.", "Je sais quels canaux m'apportent des clients.", "Mon image est cohérente sur tous mes supports."], ressources: ["poles/image-creativite/", "outils/pricing/"] },
      temps: { libelle: "Gestion du temps", questions: ["Je planifie mes semaines.", "Je distingue l'urgent de l'important.", "Je garde du temps pour la prospection et la formation.", "Mon rythme de travail est soutenable."], ressources: ["outils/learning/", "poles/formation-coaching/"] },
      budget: { libelle: "Préparation budgétaire", questions: ["Je prépare un budget prévisionnel.", "Je connais mon seuil de rentabilité.", "J'anticipe mes besoins de trésorerie.", "Je sais quand faire appel à mon comptable."], ressources: ["outils/budget/", "outils/break-even/"] },
    },
  },
  entrepreneur: {
    titre: "Stell’ Entrepreneur",
    themes: {
      motivation: { libelle: "Motivation", questions: ["Je sais pourquoi je veux entreprendre.", "Mon entourage est informé de mon projet.", "Je suis prêt·e à traverser des périodes d'incertitude.", "Mon projet correspond à mes valeurs."], ressources: ["consultation-decouverte/"] },
      competences: { libelle: "Compétences", questions: ["Je maîtrise le métier que je veux exercer.", "Je sais vendre mon offre.", "J'ai des bases en gestion.", "Je sais où me former sur ce qui me manque."], ressources: ["outils/diagnostic/", "poles/formation-coaching/"] },
      organisation: { libelle: "Organisation", questions: ["J'ai identifié les grandes étapes du lancement.", "Je sais combien de temps je peux y consacrer.", "J'ai listé les démarches à vérifier auprès d'un guichet d'entreprises.", "Je sais quels professionnels consulter (comptable, notaire…)."], ressources: ["outils/start/", "poles/project-facility-management/"] },
      ressources: { libelle: "Ressources", questions: ["J'ai estimé le budget de lancement.", "J'ai prévu une réserve pour les premiers mois.", "J'ai identifié mes sources de financement possibles.", "J'ai le matériel ou l'espace nécessaire, ou je sais comment l'obtenir."], ressources: ["outils/start/", "outils/saving/"] },
      marche: { libelle: "Connaissance du marché", questions: ["Je connais ma clientèle cible.", "J'ai parlé avec des clients potentiels.", "Je connais les prix pratiqués.", "Je sais ce qui me distingue des concurrents."], ressources: ["outils/pricing/", "poles/reseautage-mise-en-relation/"] },
    },
  },
  "maturite-numerique": {
    titre: "Stell’ Maturité numérique",
    themes: {
      organisation: { libelle: "Organisation numérique", questions: ["Mes fichiers sont rangés dans un espace en ligne (cloud) accessible partout.", "J'utilise un agenda numérique partagé ou synchronisé.", "Mes mots de passe sont gérés de façon sûre (gestionnaire, double authentification).", "Je sauvegarde régulièrement mes données importantes."], ressources: ["outils/project/", "outils/templates/"] },
      administratif: { libelle: "Administratif et gestion", questions: ["Mes devis et factures sont faits avec un outil ou des modèles, pas à la main.", "Je suis mes échéances administratives avec des rappels.", "Mes clients peuvent me contacter ou réserver via un formulaire ou un lien.", "Je retrouve facilement un document administratif quand j'en ai besoin."], ressources: ["outils/calendar/", "outils/quote/"] },
      presence: { libelle: "Présence en ligne", questions: ["Mon activité est visible en ligne (site, fiche Google, réseaux).", "Mes informations en ligne sont à jour (horaires, offres, contact).", "Je publie ou communique en ligne régulièrement.", "Je sais d'où viennent mes contacts en ligne."], ressources: ["poles/image-creativite/", "outils/market/"] },
      collaboration: { libelle: "Communication et collaboration", questions: ["Mes échanges professionnels sont organisés (e-mail, messagerie, dossiers partagés).", "Je fais des réunions ou rendez-vous en visio sans difficulté.", "Je travaille sur des documents partagés plutôt que par pièces jointes.", "Je sais qui a accès à quels fichiers."], ressources: ["outils/project/", "poles/project-facility-management/"] },
      ia: { libelle: "IA et automatisation", questions: ["J'utilise déjà une IA pour certaines tâches (rédaction, résumé, idées…).", "Certaines tâches répétitives sont automatisées (rappels, réponses types, formulaires).", "Je sais quelles données ne jamais confier à une IA.", "Je sais quelle IA utiliser selon mon besoin."], ressources: ["outils/niveau-ia/", "outils/temps-gagne/", "outils/panorama-ia/"] },
    },
  },
  "niveau-ia": {
    titre: "Stell’ Niveau IA",
    themes: {
      decouverte: { libelle: "Découverte", questions: ["Je sais expliquer simplement ce qu'est une IA générative.", "J'ai déjà utilisé un assistant IA (ChatGPT, Claude, Gemini, Copilot…).", "Je connais plusieurs outils d'IA et leurs différences."], ressources: ["outils/panorama-ia/", "poles/innovation-intelligence-artificielle/"] },
      formulation: { libelle: "Formuler ses demandes", questions: ["Je donne du contexte à l'IA (qui je suis, pour qui, dans quel but).", "Je précise le format attendu (liste, tableau, longueur, ton).", "Quand la réponse ne convient pas, je reformule ou je demande une amélioration."], ressources: ["outils/prompt/"] },
      verification: { libelle: "Esprit critique", questions: ["Je vérifie les chiffres, dates et sources donnés par l'IA.", "Je sais que l'IA peut inventer des informations avec assurance.", "Je relis et j'adapte toujours un texte produit par l'IA avant de l'utiliser."], ressources: ["poles/formation-coaching/"] },
      securite: { libelle: "Données et sécurité", questions: ["Je ne mets jamais de données personnelles ou confidentielles dans une IA grand public.", "Je connais les réglages de confidentialité de l'outil que j'utilise.", "Je respecte les règles de mon école ou de mon entreprise sur l'IA."], ressources: ["poles/innovation-intelligence-artificielle/"] },
      usages: { libelle: "Usages au quotidien", questions: ["J'utilise l'IA pour écrire, résumer ou reformuler.", "J'utilise l'IA pour apprendre, réviser ou préparer un sujet.", "J'utilise l'IA pour créer des visuels, des présentations ou traduire."], ressources: ["outils/panorama-ia/", "outils/prompt/"] },
      automatisation: { libelle: "Aller plus loin", questions: ["J'ai déjà automatisé une tâche répétitive avec un outil.", "Je réutilise mes meilleures demandes comme modèles.", "Je sais combiner plusieurs outils pour un même travail."], ressources: ["outils/temps-gagne/", "outils/maturite-numerique/"] },
    },
    niveaux: [
      { max: 0.45, nom: "Débutant", conseil: "Vous découvrez l’IA : commencez par les bons réflexes et un outil simple. La formule « Premiers pas avec l’IA » est faite pour vous.", lien: "poles/innovation-intelligence-artificielle/index.html#bien-utiliser", libelleLien: "Voir les bons réflexes" },
      { max: 0.75, nom: "Utilisateur occasionnel", conseil: "Vous utilisez déjà l’IA : progressez sur la formulation et la vérification, et identifiez les tâches à automatiser. Essayez Stell’ Prompt et Stell’ Temps gagné.", lien: "outils/prompt/index.html", libelleLien: "S’entraîner avec Stell’ Prompt" },
      { max: 1.01, nom: "Utilisateur avancé", conseil: "Vous êtes à l’aise : passez à l’automatisation et à l’organisation de vos usages, ou formez votre équipe. La formule « Gagner du temps » ou « Entreprise digitale » peut vous intéresser.", lien: "outils/temps-gagne/index.html", libelleLien: "Mesurer le temps à gagner" },
    ],
  },
  "mon-reseau": {
    titre: "Stell’ Mon réseau",
    themes: {
      clients: { libelle: "Clients et prospects", questions: ["Je connais personnellement plusieurs clients ou employeurs potentiels de mon secteur.", "Des clients satisfaits me recommandent spontanément.", "Je sais où rencontrer ma clientèle cible."], ressources: ["outils/market/", "poles/reseautage-mise-en-relation/"] },
      pairs: { libelle: "Pairs et partenaires", questions: ["J'échange régulièrement avec des personnes qui font le même métier que moi.", "J'ai des partenaires ou sous-traitants de confiance vers qui me tourner.", "Je participe à au moins un groupe, réseau ou association professionnelle."], ressources: ["poles/reseautage-mise-en-relation/"] },
      mentors: { libelle: "Mentors et conseils", questions: ["J'ai au moins une personne expérimentée à qui demander conseil.", "Je sais vers quels experts me tourner (comptable, juriste, formateur…).", "Je demande des avis sur mes projets avant de me lancer."], ressources: ["poles/formation-coaching/", "consultation-decouverte/"] },
      prescripteurs: { libelle: "Prescripteurs", questions: ["Des personnes qui ne sont pas mes clients parlent de moi autour d'elles.", "J'ai identifié les personnes qui peuvent me recommander.", "Je recommande moi-même les personnes de mon réseau."], ressources: ["poles/reseautage-mise-en-relation/"] },
      visibilite: { libelle: "Visibilité", questions: ["Mon profil en ligne (LinkedIn ou autre) est à jour et clair.", "Je sais présenter en 30 secondes ce que je fais et ce que je cherche.", "Je participe à des événements ou rencontres plusieurs fois par an."], ressources: ["outils/pitch/", "poles/image-creativite/"] },
      entretien: { libelle: "Entretien des contacts", questions: ["Je note les personnes rencontrées et ce dont nous avons parlé.", "Je relance mes nouveaux contacts dans les jours qui suivent.", "Je donne régulièrement des nouvelles à mes contacts importants."], ressources: ["outils/contacts/"] },
    },
  },
  locaux: {
    titre: "Stell’ Locaux",
    themes: {
      securite: { libelle: "Sécurité et conformité", questions: ["Les extincteurs et l'éclairage de secours sont contrôlés régulièrement.", "Les issues de secours sont dégagées et signalées.", "Les contrôles obligatoires (électricité, chauffage, ascenseur…) sont à jour et documentés.", "Une trousse de premiers secours est disponible et complète."], ressources: ["outils/maintenance/", "poles/project-facility-management/"] },
      entretien: { libelle: "Entretien et maintenance", questions: ["J'ai la liste de mes équipements et de leurs entretiens.", "Les pannes sont signalées et réparées rapidement.", "Le nettoyage est organisé et satisfaisant.", "Je sais qui appeler en cas de problème technique."], ressources: ["outils/maintenance/"] },
      contrats: { libelle: "Contrats et fournisseurs", questions: ["Je connais la liste de mes contrats (bail, énergie, nettoyage, assurance, informatique…).", "Je connais leurs dates d'échéance et leurs préavis.", "J'ai comparé mes principaux fournisseurs ces deux dernières années.", "Les factures sont vérifiées par rapport aux contrats."], ressources: ["outils/contrats/", "outils/calendar/"] },
      energie: { libelle: "Énergie et environnement", questions: ["Je suis ma consommation d'énergie au moins une fois par an.", "Le chauffage et la climatisation sont réglés selon l'occupation.", "Les déchets sont triés correctement.", "J'ai identifié des économies d'énergie possibles."], ressources: ["outils/contrats/"] },
      confort: { libelle: "Confort et espaces", questions: ["Les postes de travail sont confortables (lumière, bruit, température).", "Les espaces correspondent aux besoins (réunions, calme, accueil).", "L'accueil des visiteurs est clair et agréable.", "Les occupants peuvent signaler facilement un problème."], ressources: ["poles/project-facility-management/"] },
    },
  },
};

/** Stades pour Entrepreneur : simple information affichée, les questions restent les mêmes. */
export const STADES = { idee: "J'ai une idée", projet: "Je prépare mon projet", lancement: "Je me lance bientôt" };

/**
 * @param {string} questionnaire  'business-check' | 'entrepreneur' | 'maturite-numerique' | 'niveau-ia'
 * @param {Object<string, (number|null)[]>} reponses  par thème
 */
export function evaluer(questionnaire, reponses) {
  const q = QUESTIONNAIRES[questionnaire];
  if (!q) return { ok: false, erreurs: [{ champ: "questionnaire", message: "Questionnaire inconnu." }] };
  const themes = Object.entries(q.themes).map(([cle, t]) => {
    const r = (reponses[cle] || []).slice(0, t.questions.length).filter((x) => x != null);
    const invalides = r.filter((x) => !Number.isInteger(x) || x < 1 || x > 5);
    if (invalides.length) return { cle, libelle: t.libelle, erreur: true };
    const moyenne = r.length ? r.reduce((s, x) => s + x, 0) / r.length : null;
    return {
      cle, libelle: t.libelle, reponses: r.length, questions: t.questions.length,
      couverture: r.length / t.questions.length,
      indicateur: moyenne == null ? null : moyenne / 5,
      ressources: t.ressources,
    };
  });
  if (themes.some((t) => t.erreur)) return { ok: false, erreurs: [{ champ: "reponses", message: "Réponses hors de l'échelle 1 à 5." }] };
  const evalues = themes.filter((t) => t.indicateur != null);
  const tri = evalues.slice().sort((a, b) => a.indicateur - b.indicateur);
  return {
    ok: true, engineVersion: VERSION_MOTEUR,
    output: {
      themes,
      global: evalues.length ? evalues.reduce((s, t) => s + t.indicateur, 0) / evalues.length : null,
      aApprofondir: tri.filter((t) => t.indicateur < 0.6).map((t) => t.cle),
      pointsForts: tri.filter((t) => t.indicateur >= 0.8).map((t) => t.cle),
      nonEvalues: themes.filter((t) => t.indicateur == null).map((t) => t.libelle),
    },
    formulaIds: ["AE-01", "AE-02"],
  };
}
