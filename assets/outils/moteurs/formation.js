// Stell’ A-cademy — moteur « Stell’ Formation » (séances, durée, prix, packs). Spécification interne G4.
// Tarifs PROVISOIRES choisis par la fondatrice (positionnement « milieu de marché », décembre 2026),
// en attendant la grille définitive. Réservation et paiement en ligne : non disponibles (pas de serveur).

export const VERSION_MOTEUR = "formation 1.0.0";

export const FORMULES = {
  "FO-01": { nom: "Nombre de séances", formule: "N = séances par semaine × semaines", explication: "Nombre de séances prévues sur la durée choisie." },
  "FO-02": { nom: "Durée totale", formule: "Durée = N × durée d'une séance", explication: "Temps total de formation." },
  "FO-03": { nom: "Économie du pack", formule: "Économie = N × prix séance − prix du pack", explication: "Ce que le pack fait économiser par rapport aux séances à l'unité." },
};

/** Offres provisoires (prix par séance ; pack = taille × prix × (1 − remise)). */
export const OFFRES = {
  version: "TARIFS-PROVISOIRES-2026.12", provisoire: true, decidePar: "la fondatrice", date: "2026-12-01",
  remisePack: 0.1,
  liste: [
    { id: "ep-primaire", pole: 1, nom: "Étudiants-Profs — primaire", format: "Individuel", prix: 20, unite: "séance d’1 h", dureeH: 1, pack: 10 },
    { id: "ep-secondaire", pole: 1, nom: "Étudiants-Profs — secondaire", format: "Individuel", prix: 25, unite: "séance d’1 h", dureeH: 1, pack: 10 },
    { id: "ep-superieur", pole: 1, nom: "Étudiants-Profs — supérieur", format: "Individuel", prix: 30, unite: "séance d’1 h", dureeH: 1, pack: 10 },
    { id: "coaching", pole: 1, nom: "Coaching individuel", format: "Individuel", prix: 70, unite: "séance d’1 h", dureeH: 1, pack: 5 },
    { id: "formation-individuelle", pole: 1, nom: "Formation individuelle", format: "Individuel", prix: 55, unite: "heure", dureeH: 1, pack: 10 },
    { id: "atelier", pole: 1, nom: "Atelier collectif", format: "Collectif (par personne)", prix: 45, unite: "atelier de 3 h", dureeH: 3, pack: 4 },
  ],
};

export function prixPack(offre, remise = OFFRES.remisePack) { return offre.pack * offre.prix * (1 - remise); }

/**
 * Devis indicatif : séances à l'unité ou en packs complets (le reste à l'unité).
 * e : { offre (id), semaines, seancesParSemaine, avecPacks }
 */
export function devis(e) {
  const offre = OFFRES.liste.find((o) => o.id === e.offre);
  const erreurs = [];
  if (!offre) erreurs.push({ champ: "offre", message: "Choisissez une offre." });
  if (!ok(e.semaines) || !Number.isInteger(e.semaines) || e.semaines < 1 || e.semaines > 52) erreurs.push({ champ: "semaines", message: "Nombre entier de semaines, de 1 à 52." });
  if (!ok(e.seancesParSemaine) || !Number.isInteger(e.seancesParSemaine) || e.seancesParSemaine < 1 || e.seancesParSemaine > 7) erreurs.push({ champ: "seancesParSemaine", message: "De 1 à 7 séances par semaine." });
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const n = e.semaines * e.seancesParSemaine;
  const unite = n * offre.prix;
  const packs = e.avecPacks ? Math.floor(n / offre.pack) : 0;
  const reste = n - packs * offre.pack;
  const total = packs * prixPack(offre) + reste * offre.prix;
  return {
    ok: true, engineVersion: VERSION_MOTEUR, ruleVersion: OFFRES.version,
    output: { offre, seances: n, heures: n * offre.dureeH, prixUnite: unite, packs, reste, prixPack: prixPack(offre), total, economie: unite - total, parSeance: total / n },
    assumptions: [
      "Tarifs provisoires, à confirmer lors de votre demande ; ils peuvent évoluer.",
      `Pack : ${offre.pack} séances avec ${Math.round(OFFRES.remisePack * 100)} % de remise ; les séances hors pack complet sont comptées à l’unité.`,
      "Même prix en présentiel et à distance.",
      "Nombre de séances = séances par semaine × semaines (sans congés ni absences).",
    ],
    formulaIds: ["FO-01", "FO-02", ...(packs ? ["FO-03"] : [])],
    warnings: e.avecPacks && !packs ? [`Moins de ${offre.pack} séances : pas de pack complet, tout est compté à l’unité.`] : [],
    etapes: [],
  };
}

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
