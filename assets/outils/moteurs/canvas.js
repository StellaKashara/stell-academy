// Stell’ A-cademy — moteur « Stell’ Canvas » (H2).
// Business Model Canvas : Strategyzer AG, licence CC BY-SA 3.0. Lean Canvas : Ash Maurya, licence CC BY-SA 3.0.
export const VERSION_MOTEUR = "canvas 1.0.0";
export const MAX_VERSIONS = 5;

export const MODELES = {
  bmc: {
    libelle: "Business Model Canvas",
    attribution: "Business Model Canvas, Strategyzer AG (strategyzer.com), licence Creative Commons BY-SA 3.0. Adaptation en français par Stell’ A-cademy.",
    blocs: [
      ["partenaires", "Partenaires clés", "Qui vous aide à réaliser votre offre ?"],
      ["activites", "Activités clés", "Que devez-vous faire absolument bien ?"],
      ["ressources", "Ressources clés", "De quoi avez-vous besoin : compétences, matériel, argent… ?"],
      ["valeur", "Proposition de valeur", "Quel problème résolvez-vous, quel bénéfice apportez-vous ?"],
      ["relations", "Relations clients", "Quel type de relation entretenez-vous avec vos clients ?"],
      ["canaux", "Canaux", "Comment vos clients vous découvrent-ils, achètent-ils, sont-ils servis ?"],
      ["segments", "Segments de clientèle", "Pour qui créez-vous de la valeur ?"],
      ["couts", "Structure de coûts", "Quels sont vos coûts les plus importants ?"],
      ["revenus", "Sources de revenus", "Pour quoi vos clients sont-ils prêts à payer, et comment ?"],
    ],
  },
  lean: {
    libelle: "Lean Canvas",
    attribution: "Lean Canvas, Ash Maurya (leanstack.com), adapté du Business Model Canvas, licence Creative Commons BY-SA 3.0. Adaptation en français par Stell’ A-cademy.",
    blocs: [
      ["probleme", "Problème", "Les 1 à 3 problèmes principaux de vos clients."],
      ["solution", "Solution", "Votre réponse à chaque problème."],
      ["indicateurs", "Indicateurs clés", "Ce que vous mesurez pour savoir si cela marche."],
      ["valeur", "Proposition de valeur unique", "Un message simple et clair qui dit pourquoi vous êtes différent·e."],
      ["avantage", "Avantage déloyal", "Ce qui ne peut pas être facilement copié ou acheté."],
      ["canaux", "Canaux", "Le chemin vers vos clients."],
      ["segments", "Segments de clientèle", "Vos clients cibles, et vos premiers clients."],
      ["couts", "Structure de coûts", "Coûts d’acquisition, de distribution, d’hébergement, de personnel…"],
      ["revenus", "Sources de revenus", "Modèle de revenus, prix, marge."],
    ],
  },
};

export const FORMULES = { "CV-01": { nom: "Avancement", formule: "Avancement = blocs remplis ÷ blocs du modèle", explication: "Repère de progression : un bloc compte dès qu’il contient du texte." } };

export function avancement(modele, blocs) {
  const m = MODELES[modele];
  if (!m) return null;
  const remplis = m.blocs.filter(([k]) => String(blocs?.[k] || "").trim()).length;
  return { remplis, total: m.blocs.length, part: remplis / m.blocs.length, manquants: m.blocs.filter(([k]) => !String(blocs?.[k] || "").trim()).map(([, l]) => l) };
}

/** Duplique une version (copie profonde des textes). */
export function dupliquer(versions, index, nom) {
  if (versions.length >= MAX_VERSIONS) return { ok: false, message: `Maximum ${MAX_VERSIONS} versions.` };
  const v = versions[index];
  if (!v) return { ok: false, message: "Version introuvable." };
  return { ok: true, versions: [...versions, { nom: nom || `${v.nom} (copie)`, modele: v.modele, blocs: { ...v.blocs } }] };
}

/** Nettoie un brouillon importé. */
export function nettoyer(d) {
  const versions = (Array.isArray(d?.versions) ? d.versions : []).slice(0, MAX_VERSIONS).filter((v) => MODELES[v?.modele]).map((v) => {
    const blocs = {};
    for (const [k] of MODELES[v.modele].blocs) if (typeof v.blocs?.[k] === "string") blocs[k] = v.blocs[k].slice(0, 3000);
    return { nom: typeof v.nom === "string" ? v.nom.slice(0, 80) : "Version", modele: v.modele, blocs };
  });
  return versions.length ? versions : null;
}
