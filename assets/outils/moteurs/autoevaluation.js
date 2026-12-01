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
};

/** Stades pour Entrepreneur : simple information affichée, les questions restent les mêmes. */
export const STADES = { idee: "J'ai une idée", projet: "Je prépare mon projet", lancement: "Je me lance bientôt" };

/**
 * @param {string} questionnaire  'business-check' | 'entrepreneur'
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
