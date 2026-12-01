// Stell’ A-cademy — moteur « Stell’ Business Plan » : document de travail structuré. Spécification interne E5.
// Ce n'est pas un plan financier légal et il ne certifie aucune viabilité.

export const VERSION_MOTEUR = "business-plan 1.0.0";
export const VERSION_BROUILLON = 1;

/** Chapitres et champs texte (le budget a son propre calcul). */
export const CHAPITRES = [
  { id: "projet", titre: "1. Le projet", champs: [["nom", "Nom du projet"], ["resume", "Le projet en quelques phrases"], ["porteur", "Qui porte le projet (parcours, compétences)"]] },
  { id: "valeur", titre: "2. Proposition de valeur et modèle économique", champs: [["probleme", "Quel problème résolvez-vous ?"], ["proposition", "Votre proposition de valeur"], ["segments", "Segments de clientèle"], ["canaux", "Canaux"], ["relations", "Relation client"], ["revenus", "Sources de revenus"], ["ressources", "Ressources clés"], ["activites", "Activités clés"], ["partenaires", "Partenaires clés"], ["couts", "Structure de coûts"]] },
  { id: "marche", titre: "3. Clientèle et positionnement", champs: [["cible", "Clientèle cible"], ["concurrence", "Concurrents et alternatives"], ["positionnement", "Votre positionnement"], ["enquete", "Ce que vous avez appris de vos clients potentiels"]] },
  { id: "offre", titre: "4. Prix et canaux de vente", champs: [["prix", "Votre politique de prix"], ["vente", "Comment vous allez vendre"], ["communication", "Comment vous allez vous faire connaître"]] },
  { id: "budget", titre: "5. Atelier budgétaire", champs: [] },
  { id: "swot", titre: "6. SWOT et risques", champs: [["forces", "Forces"], ["faiblesses", "Faiblesses"], ["opportunites", "Opportunités"], ["menaces", "Menaces"], ["risques", "Principaux risques et parades"]] },
  { id: "actions", titre: "7. Objectifs et étapes", champs: [["objectifs", "Objectifs (12 prochains mois)"], ["etapes", "Étapes et échéances"], ["indicateurs", "Indicateurs de suivi"]] },
];

export const FORMULES = {
  "BP-01": { nom: "Chiffre d'affaires hypothétique", formule: "CA = Σ volume × prix", explication: "Sur la base des volumes et des prix que vous estimez." },
  "BP-02": { nom: "Budget prévisionnel", formule: "Résultat prévu = recettes prévues − dépenses prévues", explication: "Un ordre de grandeur pour structurer la réflexion, pas un plan financier." },
  "BP-03": { nom: "Avancement", formule: "Avancement = champs remplis ÷ champs du chapitre", explication: "Repère de progression, chapitre par chapitre." },
};

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/** Budget : ventes { libelle, volume, prix } et dépenses { libelle, montant } (sur une même période, année 1). */
export function budget(b) {
  const erreurs = [];
  (b.ventes || []).forEach((v, i) => {
    if (!ok(v.volume) || v.volume < 0) erreurs.push({ champ: `ventes.${i}.volume`, message: "Volume positif (0 accepté)." });
    if (!ok(v.prix) || v.prix < 0) erreurs.push({ champ: `ventes.${i}.prix`, message: "Prix positif (0 accepté)." });
  });
  (b.depenses || []).forEach((d, i) => { if (!ok(d.montant) || d.montant < 0) erreurs.push({ champ: `depenses.${i}.montant`, message: "Montant positif (0 accepté)." }); });
  if (erreurs.length) return { ok: false, erreurs };
  const ventes = (b.ventes || []).map((v) => ({ ...v, ca: v.volume * v.prix }));
  const ca = ventes.reduce((s, v) => s + v.ca, 0);
  const depenses = (b.depenses || []).reduce((s, d) => s + d.montant, 0);
  return { ok: true, ventes, ca, depenses, resultat: ca - depenses };
}

export function avancement(donnees) {
  return CHAPITRES.map((c) => {
    if (c.id === "budget") {
      const b = donnees.budget || {};
      const rempli = (b.ventes || []).some((v) => v.volume > 0 && v.prix > 0) || (b.depenses || []).some((d) => d.montant > 0);
      return { id: c.id, titre: c.titre, remplis: rempli ? 1 : 0, total: 1, part: rempli ? 1 : 0 };
    }
    const t = donnees.textes?.[c.id] || {};
    const remplis = c.champs.filter(([k]) => String(t[k] || "").trim().length > 0).length;
    return { id: c.id, titre: c.titre, remplis, total: c.champs.length, part: c.champs.length ? remplis / c.champs.length : 0 };
  });
}

/** Brouillon téléchargeable : seule forme de sauvegarde (fichier gardé par l'utilisateur). */
export function exporterBrouillon(donnees) {
  return JSON.stringify({ format: "stell-business-plan", version: VERSION_BROUILLON, moteur: VERSION_MOTEUR, date: new Date().toISOString().slice(0, 10), donnees }, null, 2);
}

/** Relit un brouillon en ne gardant que les champs connus (texte et nombres). */
export function importerBrouillon(texte) {
  let o;
  try { o = JSON.parse(texte); } catch { return { ok: false, message: "Ce fichier n'est pas un brouillon lisible." }; }
  if (!o || o.format !== "stell-business-plan" || o.version !== VERSION_BROUILLON) return { ok: false, message: "Ce fichier n'est pas un brouillon Stell’ Business Plan." };
  const src = o.donnees || {};
  const textes = {};
  for (const c of CHAPITRES) {
    textes[c.id] = {};
    for (const [k] of c.champs) {
      const v = src.textes?.[c.id]?.[k];
      if (typeof v === "string") textes[c.id][k] = v.slice(0, 5000);
    }
  }
  const nombre = (x) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
  const chaine = (x) => (typeof x === "string" ? x.slice(0, 200) : "");
  const b = src.budget || {};
  return {
    ok: true,
    donnees: {
      textes,
      budget: {
        ventes: (Array.isArray(b.ventes) ? b.ventes : []).slice(0, 20).map((v) => ({ libelle: chaine(v.libelle), volume: nombre(v.volume), prix: nombre(v.prix) })),
        depenses: (Array.isArray(b.depenses) ? b.depenses : []).slice(0, 30).map((d) => ({ libelle: chaine(d.libelle), montant: nombre(d.montant) })),
      },
    },
  };
}
