// Stell’ A-cademy — moteur « Stell’ Vide-tête » : écrire ce qui pèse, le trier, choisir une seule priorité.
// Module pur : aucune dépendance, aucun envoi.

export const VERSION_MOTEUR = "vide-tete 1.0.0";
export const MAX_ELEMENTS = 12;

export const CASES = {
  agir: "Je peux agir dessus",
  lacher: "Je ne peux pas agir : je le laisse de côté",
  aide: "J’ai besoin d’aide pour ça",
};

export const FORMULES = {
  "VT-01": { nom: "Trier", formule: "chaque pensée dans une seule case", explication: "Mettre des mots sur ce qui pèse et le trier aide souvent à y voir plus clair." },
  "VT-02": { nom: "Une seule priorité", formule: "parmi « je peux agir », celle que vous choisissez", explication: "Un seul premier pas de 10 minutes, c’est déjà avancer. Le reste peut attendre." },
};

/**
 * @param {{ elements: [{ texte, case }], priorite, pas }} e  priorite = index dans elements
 */
export function calculer(e) {
  const erreurs = [];
  const elements = [];
  (e.elements || []).slice(0, MAX_ELEMENTS).forEach((x, i) => {
    const texte = String(x.texte || "").trim().slice(0, 140);
    if (!texte) return;
    if (!CASES[x.case]) erreurs.push({ champ: `elements.${i}.case`, message: "Choisissez une case." });
    elements.push({ i, texte, case: x.case });
  });
  if (!elements.length) erreurs.push({ champ: "elements", message: "Écrivez au moins une chose qui vous occupe l’esprit." });
  if (erreurs.length) return { ok: false, erreurs };
  const parCase = Object.fromEntries(Object.keys(CASES).map((c) => [c, elements.filter((x) => x.case === c)]));
  const choix = elements.find((x) => x.i === Number(e.priorite) && x.case === "agir") || null;
  return {
    ok: true,
    formulaIds: ["VT-01", "VT-02"],
    output: {
      parCase,
      total: elements.length,
      priorite: choix ? { texte: choix.texte, pas: String(e.pas || "").trim().slice(0, 160) } : null,
      aChoisir: !choix && parCase.agir.length > 0,
      demanderAide: parCase.aide.length > 0,
    },
  };
}
