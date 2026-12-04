// Stell’ A-cademy — moteur « Stell’ Boussole » : faire le point sur son orientation (études ou métier).
// Guide de réflexion, pas un test d’orientation : la personne évalue elle-même ses pistes.
// Module pur : aucune dépendance, aucun envoi.

export const VERSION_MOTEUR = "boussole 1.0.0";
export const MAX_PISTES = 5;
export const MAX_LIGNES = 6;

export const ETAPES = {
  aime: { titre: "Ce que j’aime", aide: "Matières, activités, sujets qui vous donnent de l’énergie." },
  pese: { titre: "Ce qui me pèse", aide: "Ce qui vous fatigue, vous ennuie ou vous inquiète aujourd’hui." },
  forces: { titre: "Mes forces", aide: "Ce que vous faites bien, ce qu’on vous dit souvent de vous." },
  valeurs: { titre: "Ce qui compte pour moi", aide: "Aider les autres, créer, la sécurité, l’indépendance, voyager…" },
  contraintes: { titre: "Mes contraintes", aide: "Durée des études, budget, ville, langue, famille, santé…" },
};

export const CRITERES = {
  envie: "J’en ai envie",
  forces: "Ça correspond à mes forces",
  faisable: "C’est faisable pour moi (durée, budget, lieu)",
};

export const FORMULES = {
  "BO-01": { nom: "Note d’une piste", formule: "envie + forces + faisabilité (chacune de 1 à 5)", explication: "C’est votre propre évaluation : la note sert à comparer vos pistes entre elles, pas à décider à votre place." },
  "BO-02": { nom: "Point d’attention", formule: "un critère à 1 ou 2 sur 5", explication: "Une piste peut plaire beaucoup mais être difficile à réaliser : c’est un sujet à creuser, pas une raison de l’abandonner." },
};

const nb = (x) => (typeof x === "number" ? x : Number(String(x ?? "").trim().replace(",", ".")));
const lignes = (x) => (Array.isArray(x) ? x : String(x ?? "").split("\n"))
  .map((l) => String(l).trim().replace(/^[-•*]\s*/, "").slice(0, 120)).filter(Boolean).slice(0, MAX_LIGNES);

/**
 * @param {{ aime, pese, forces, valeurs, contraintes, pistes: [{ nom, envie, forces, faisable, pas }] }} e
 */
export function calculer(e) {
  const erreurs = [];
  const reflexion = Object.fromEntries(Object.keys(ETAPES).map((k) => [k, lignes(e[k])]));
  const pistes = [];
  (e.pistes || []).slice(0, MAX_PISTES).forEach((p, i) => {
    const nom = String(p.nom || "").trim().slice(0, 80);
    if (!nom) return;
    const notes = {};
    for (const c of Object.keys(CRITERES)) {
      const v = nb(p[c]);
      if (!(Number.isInteger(v) && v >= 1 && v <= 5)) erreurs.push({ champ: `pistes.${i}.${c}`, message: "Choisissez une note de 1 à 5." });
      notes[c] = v;
    }
    pistes.push({ nom, ...notes, pas: String(p.pas || "").trim().slice(0, 160) });
  });
  const remplies = Object.values(reflexion).filter((l) => l.length).length;
  if (remplies < 2 && !pistes.length) erreurs.push({ champ: "aime", message: "Commencez par noter au moins deux choses : ce que vous aimez, vos forces…" });
  if (erreurs.length) return { ok: false, erreurs };

  const classees = pistes.map((p) => ({
    ...p,
    total: p.envie + p.forces + p.faisable,
    attention: Object.keys(CRITERES).filter((c) => p[c] <= 2),
  })).sort((a, b) => b.total - a.total || b.envie - a.envie || a.nom.localeCompare(b.nom));
  const questions = [];
  if (!reflexion.aime.length) questions.push("Qu’est-ce qui vous donne de l’énergie, même en dehors des études ou du travail ?");
  if (!reflexion.forces.length) questions.push("Qu’est-ce que vos proches vous demandent souvent de faire pour eux ?");
  if (!pistes.length) questions.push("Si tout était possible, quelles deux ou trois pistes aimeriez-vous explorer ?");
  if (classees.some((p) => p.attention.includes("faisable"))) questions.push("Pour la piste qui vous plaît mais semble difficile : qui pourrait vous renseigner (école, ancien étudiant, professionnel) ?");
  if (classees.length && !classees[0].pas) questions.push(`Quel premier petit pas pourriez-vous faire cette semaine pour « ${classees[0].nom} » ?`);
  return {
    ok: true,
    formulaIds: ["BO-01", "BO-02"],
    output: { reflexion, pistes: classees, questions: questions.slice(0, 3), remplies },
  };
}
