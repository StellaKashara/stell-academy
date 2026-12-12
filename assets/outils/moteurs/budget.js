// Stell’ A-cademy — moteur « Stell’ Budget ». Spécification interne F5.
// Budget prévisionnel et suivi manuel du réalisé. Aucune connexion bancaire, saisie manuelle uniquement.

export const VERSION_MOTEUR = "budget 1.0.0";
export const MAX_LIGNES = 30;

/** Conversion explicite entre périodes : 52 semaines et 12 mois par an. */
export const PERIODES = {
  semaine: { libelle: "semaine", parAn: 52 },
  mois: { libelle: "mois", parAn: 12 },
  annee: { libelle: "année", parAn: 1 },
};

/** Types pour la méthode 50/30/20. */
export const TYPES = {
  besoin: "Besoins essentiels",
  envie: "Envies et loisirs",
  epargne: "Épargne et remboursements",
};

export const METHODES = ["classique", "503020", "basezero", "enveloppes"];

export const FORMULES = {
  "BU-01": { nom: "Solde prévu", formule: "Solde = revenus − dépenses prévues", explication: "Ce qui reste (ou manque) une fois toutes les dépenses prévues payées." },
  "BU-02": { nom: "Écart", formule: "Écart = réalisé − prévu", explication: "Positif : vous avez dépensé plus que prévu. Négatif : moins que prévu." },
  "BU-03": { nom: "Méthode 50/30/20", formule: "Cible = revenus × part (50 % / 30 % / 20 %)", explication: "Une règle simple de répartition : besoins, envies, épargne. Les parts sont modifiables." },
  "BU-04": { nom: "Base zéro", formule: "Reste à affecter = revenus − montants affectés", explication: "Chaque somme reçoit une affectation : le reste à affecter doit arriver à zéro." },
  "BU-05": { nom: "Conversion de période", formule: "Montant annuel = montant × périodes par an", explication: "52 semaines ou 12 mois par an. Une semaine vaut donc 52 ÷ 12 ≈ 4,33 semaines par mois." },
};

const HYPOTHESES = [
  "Tous les montants sont saisis manuellement pour la période choisie.",
  "Les conversions entre périodes utilisent 52 semaines et 12 mois par an.",
  "Le budget est un outil d'organisation, pas une comptabilité.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * @param {{ periode:string, methode:string,
 *   revenus:{libelle?:string, montant:number}[],
 *   depenses:{libelle?:string, categorie?:string, type?:string, prevu:number, realise?:number|null}[],
 *   parts?: {besoin:number, envie:number, epargne:number}, objectifEpargne?: number|null }} e
 */
export function valider(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  if (!PERIODES[e.periode]) err("periode", "Choisissez une période.");
  if (!METHODES.includes(e.methode)) err("methode", "Choisissez une méthode.");
  const rev = e.revenus || [];
  const dep = e.depenses || [];
  if (!rev.length) err("revenus", "Ajoutez au moins un revenu (0 accepté).");
  if (rev.length > MAX_LIGNES || dep.length > MAX_LIGNES) err("depenses", `Maximum ${MAX_LIGNES} lignes.`);
  rev.forEach((r, i) => {
    if (!ok(r.montant)) err(`revenus.${i}.montant`, "Indiquez un montant (0 accepté).");
    else if (r.montant < 0) err(`revenus.${i}.montant`, "Un revenu ne peut pas être négatif.");
  });
  dep.forEach((d, i) => {
    if (!ok(d.prevu)) err(`depenses.${i}.prevu`, "Indiquez le montant prévu (0 accepté).");
    else if (d.prevu < 0) err(`depenses.${i}.prevu`, "Le montant prévu ne peut pas être négatif.");
    if (d.realise != null && (!ok(d.realise) || d.realise < 0)) err(`depenses.${i}.realise`, "Le réalisé doit être un montant positif.");
    if (e.methode === "503020" && !TYPES[d.type]) err(`depenses.${i}.type`, "Choisissez le type de dépense.");
  });
  if (e.methode === "503020") {
    const p = e.parts || { besoin: 0.5, envie: 0.3, epargne: 0.2 };
    if (![p.besoin, p.envie, p.epargne].every((x) => ok(x) && x >= 0)) err("parts", "Les parts doivent être des pourcentages positifs.");
    else if (Math.abs(p.besoin + p.envie + p.epargne - 1) > 1e-6) err("parts", "Les trois parts doivent totaliser 100 %.");
  }
  if (e.objectifEpargne != null && (!ok(e.objectifEpargne) || e.objectifEpargne < 0)) err("objectifEpargne", "L'objectif d'épargne doit être un montant positif.");
  return erreurs;
}

/** Convertit un montant d'une période à une autre. */
export function convertir(montant, de, vers) {
  return (montant * PERIODES[de].parAn) / PERIODES[vers].parAn;
}

export function calculer(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const warnings = [];
  const ids = ["BU-01", "BU-02", "BU-05"];
  const totalRevenus = e.revenus.reduce((s, r) => s + r.montant, 0);
  const lignes = e.depenses.map((d, i) => {
    const realise = d.realise ?? null;
    const ecart = realise == null ? null : realise - d.prevu;
    return {
      libelle: (d.libelle && String(d.libelle).trim()) || `Dépense ${i + 1}`,
      categorie: (d.categorie && String(d.categorie).trim()) || "Autres",
      type: d.type || null,
      prevu: d.prevu, realise, ecart,
      depassement: ecart != null && ecart > 1e-9,
    };
  });
  const totalPrevu = lignes.reduce((s, l) => s + l.prevu, 0);
  const avecRealise = lignes.filter((l) => l.realise != null);
  const totalRealise = avecRealise.length ? avecRealise.reduce((s, l) => s + l.realise, 0) : null;
  const solde = totalRevenus - totalPrevu;
  const soldeRealise = totalRealise == null ? null : totalRevenus - totalRealise
    - lignes.filter((l) => l.realise == null).reduce((s, l) => s + l.prevu, 0);

  // Répartition par catégorie
  const parCategorie = {};
  for (const l of lignes) {
    const c = (parCategorie[l.categorie] ||= { categorie: l.categorie, prevu: 0, realise: 0, aRealise: false });
    c.prevu += l.prevu;
    if (l.realise != null) { c.realise += l.realise; c.aRealise = true; }
  }
  const categories = Object.values(parCategorie).map((c) => ({
    ...c, part: totalPrevu > 0 ? c.prevu / totalPrevu : 0, realise: c.aRealise ? c.realise : null,
  }));

  lignes.filter((l) => l.depassement).forEach((l) => warnings.push(`Dépassement : « ${l.libelle} » (+${Math.round(l.ecart * 100) / 100} €).`));
  if (solde < 0) warnings.push("Les dépenses prévues dépassent les revenus de la période.");

  let methode = null;
  if (e.methode === "503020") {
    ids.push("BU-03");
    const p = e.parts || { besoin: 0.5, envie: 0.3, epargne: 0.2 };
    methode = {
      type: "503020",
      groupes: Object.keys(TYPES).map((t) => {
        const cible = totalRevenus * p[t];
        const prevu = lignes.filter((l) => l.type === t).reduce((s, l) => s + l.prevu, 0);
        return { type: t, libelle: TYPES[t], part: p[t], cible, prevu, ecart: prevu - cible };
      }),
    };
    methode.groupes.filter((g) => g.type !== "epargne" && g.ecart > 1e-9).forEach((g) => warnings.push(`${g.libelle} : ${Math.round(g.ecart * 100) / 100} € au-dessus de la cible.`));
  } else if (e.methode === "basezero") {
    ids.push("BU-04");
    methode = { type: "basezero", resteAAffecter: solde, equilibre: Math.abs(solde) < 0.005 };
    if (!methode.equilibre) warnings.push(solde > 0 ? "Base zéro : il reste de l'argent à affecter." : "Base zéro : vous avez affecté plus que vos revenus.");
  } else if (e.methode === "enveloppes") {
    methode = { type: "enveloppes", enveloppes: categories.map((c) => ({ ...c, reste: c.realise == null ? c.prevu : c.prevu - c.realise })) };
  }

  let epargne = null;
  if (e.objectifEpargne != null && e.objectifEpargne > 0) {
    const prevueLignes = lignes.filter((l) => l.type === "epargne").reduce((s, l) => s + l.prevu, 0);
    const disponible = prevueLignes + Math.max(0, solde);
    epargne = { objectif: e.objectifEpargne, disponible, atteint: disponible >= e.objectifEpargne - 1e-9, manque: Math.max(0, e.objectifEpargne - disponible) };
    if (!epargne.atteint) warnings.push("L'objectif d'épargne n'est pas couvert par ce budget.");
  }

  const k = PERIODES[e.periode].parAn;
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: {
      periode: e.periode, totalRevenus, totalPrevu, totalRealise, solde, soldeRealise,
      lignes, categories, methode, epargne,
      equivalents: Object.keys(PERIODES).filter((p) => p !== e.periode).map((p) => ({
        periode: p, revenus: (totalRevenus * k) / PERIODES[p].parAn, depenses: (totalPrevu * k) / PERIODES[p].parAn, solde: (solde * k) / PERIODES[p].parAn,
      })),
    },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ids,
    warnings,
    etapes: [{ formule: "BU-01", calcul: `Solde = ${r2(totalRevenus)} − ${r2(totalPrevu)} = ${r2(solde)}` }],
  };
}

function r2(x) { return String(Math.round(x * 100) / 100).replace(".", ","); }
