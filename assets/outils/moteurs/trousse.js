// Stell’ A-cademy — moteur « Stell’ Trousse » : ce qui me fait du bien, à relire les jours difficiles.
// Module pur : aucune dépendance, aucun envoi.

export const VERSION_MOTEUR = "trousse 1.0.0";
export const MAX_LIGNES = 6;

export const RUBRIQUES = {
  cinqMinutes: { titre: "En 5 minutes", aide: "Une musique, un verre d’eau, ouvrir la fenêtre, marcher autour du bloc…" },
  activites: { titre: "Les activités qui me ressourcent", aide: "Sport, dessin, cuisine, lecture, nature…" },
  personnes: { titre: "Les personnes à qui je peux parler", aide: "Un prénom suffit. Pensez aussi aux services d’écoute." },
  lieux: { titre: "Les lieux où je me sens bien", aide: "Un parc, une bibliothèque, un café calme…" },
  phrases: { titre: "Les phrases qui m’aident", aide: "« Un pas à la fois. » « J’ai déjà traversé des moments difficiles. »" },
};

export const FORMULES = {
  "TR-01": { nom: "Ma trousse", formule: "vos réponses, rangées par rubrique", explication: "Préparée quand ça va, elle sert quand ça va moins bien : il suffit de la relire et de choisir une chose." },
};

const lignes = (x) => (Array.isArray(x) ? x : String(x ?? "").split("\n"))
  .map((l) => String(l).trim().replace(/^[-•*]\s*/, "").slice(0, 120)).filter(Boolean).slice(0, MAX_LIGNES);

export function calculer(e) {
  const trousse = Object.fromEntries(Object.keys(RUBRIQUES).map((k) => [k, lignes(e[k])]));
  const total = Object.values(trousse).reduce((s, l) => s + l.length, 0);
  if (!total) return { ok: false, erreurs: [{ champ: "cinqMinutes", message: "Notez au moins une chose qui vous fait du bien." }] };
  const vides = Object.keys(RUBRIQUES).filter((k) => !trousse[k].length);
  return { ok: true, formulaIds: ["TR-01"], output: { trousse, total, vides, sansPersonne: !trousse.personnes.length } };
}
