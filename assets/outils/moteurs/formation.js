// Stell’ A-cademy — moteur « Stell’ Formation » (séances, durée, prix, packs). Spécification interne G4.
// Aucun tarif réel n'est intégré : les prix viendront des grilles officielles de Stell’ A-cademy.
// Statut : brouillon (non publié) tant que les tarifs et le calendrier réels ne sont pas fournis.

export const VERSION_MOTEUR = "formation 1.0.0";

export const FORMULES = {
  "FO-01": { nom: "Nombre de séances", formule: "N = séances par semaine × semaines", explication: "Nombre de séances prévues sur la durée choisie." },
  "FO-02": { nom: "Durée totale", formule: "Durée = N × durée d'une séance", explication: "Temps total de formation." },
  "FO-03": { nom: "Économie du pack", formule: "Économie = N × prix séance − prix du pack", explication: "Ce que le pack fait économiser par rapport aux séances à l'unité." },
};

const ok = (x) => typeof x === "number" && Number.isFinite(x);

export function calculer(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  if (!ok(e.semaines) || e.semaines <= 0) err("semaines", "Nombre de semaines supérieur à zéro.");
  if (!ok(e.seancesParSemaine) || e.seancesParSemaine <= 0) err("seancesParSemaine", "Séances par semaine supérieures à zéro.");
  if (!ok(e.dureeSeance) || e.dureeSeance <= 0) err("dureeSeance", "Durée de séance supérieure à zéro.");
  if (!ok(e.prixSeance) || e.prixSeance < 0) err("prixSeance", "Prix de séance positif.");
  if (e.prixPack != null && (!ok(e.prixPack) || e.prixPack < 0)) err("prixPack", "Prix du pack positif.");
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const n = Math.round(e.semaines * e.seancesParSemaine);
  const prixUnite = n * e.prixSeance;
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: {
      seances: n, dureeTotale: n * e.dureeSeance, prixUnite,
      prixPack: e.prixPack ?? null,
      economie: e.prixPack == null ? null : prixUnite - e.prixPack,
      prixParSeancePack: e.prixPack == null || n === 0 ? null : e.prixPack / n,
    },
    assumptions: ["Les prix sont ceux saisis ; aucun tarif réel n'est intégré à ce stade."],
    formulaIds: ["FO-01", "FO-02", ...(e.prixPack != null ? ["FO-03"] : [])],
    warnings: e.prixPack != null && e.prixPack > prixUnite ? ["Le pack coûte plus cher que les séances à l'unité."] : [],
    etapes: [],
  };
}
