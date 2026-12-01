// Stell’ A-cademy — moteur de calcul « Stell’ Break Even » (seuil de rentabilité).
// Moteur pur et déterministe : mêmes entrées → mêmes résultats. Aucune dépendance,
// aucun accès au réseau, aucun stockage. Indépendant de l'interface et de toute IA.
// Spécification : cahier des charges interne, section E4.

export const VERSION_MOTEUR = "break-even 1.0.0";

/** Nombre maximal de produits ou prestations dans le mode avancé. */
export const MAX_PRODUITS = 10;

/** Périodes possibles et nombre de périodes par an (conversion explicite). */
export const PERIODES = {
  mois: { libelle: "mois", parAn: 12 },
  trimestre: { libelle: "trimestre", parAn: 4 },
  annee: { libelle: "année", parAn: 1 },
};

/** Types d'unité. Les heures sont continues ; le reste est indivisible (arrondi au supérieur). */
export const UNITES = {
  unites: { libelle: "unités", divisible: false },
  clients: { libelle: "clients", divisible: false },
  prestations: { libelle: "prestations", divisible: false },
  heures: { libelle: "heures facturées", divisible: true },
};

export const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet",
  "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

/** Formules utilisées, avec identifiant stable (bibliothèque de formules). */
export const FORMULES = {
  "BE-01": { nom: "Contribution unitaire", formule: "c = p − v", explication: "Ce que chaque vente rapporte pour couvrir les charges fixes : prix de vente HT moins coût variable unitaire HT." },
  "BE-02": { nom: "Taux de contribution", formule: "τ = c ÷ p", explication: "Part du prix de vente qui sert à couvrir les charges fixes." },
  "BE-03": { nom: "Seuil en volume", formule: "Seuil = F ÷ c", explication: "Nombre d'unités (ou d'heures) à vendre pour couvrir exactement les charges fixes F. Arrondi au supérieur pour les unités indivisibles, pas pour les heures." },
  "BE-04": { nom: "Seuil en chiffre d'affaires", formule: "CA seuil = F ÷ τ", explication: "Chiffre d'affaires HT théorique à partir duquel le résultat devient positif." },
  "BE-05": { nom: "Volume pour atteindre l'objectif", formule: "Volume objectif = (F + objectif) ÷ c", explication: "Volume nécessaire pour couvrir les charges fixes et dégager le résultat visé, avant impôt." },
  "BE-06": { nom: "Résultat prévu", formule: "Résultat = q × c − F", explication: "Résultat avant impôt correspondant au volume prévu q." },
  "BE-07": { nom: "Marge de sécurité", formule: "Marge = CA prévu − CA seuil", explication: "De combien le chiffre d'affaires prévu peut baisser avant de passer en perte." },
  "BE-08": { nom: "Contribution moyenne pondérée (plusieurs produits)", formule: "c̄ = Σ (part en volume × c)", explication: "Avec plusieurs produits, la contribution moyenne est pondérée par la répartition prévue des ventes en volume. Le taux de contribution moyen se calcule sur les mêmes volumes (c̄ ÷ p̄)." },
};

const HYPOTHESES = [
  "Tous les montants sont saisis hors TVA (HT).",
  "Toutes les saisies portent sur la même période.",
  "Les prix et les coûts variables unitaires restent constants sur la période.",
  "Les charges fixes ne changent pas avec le volume, jusqu'à la capacité maximale.",
  "Tout ce qui est produit est vendu.",
  "Le résultat est calculé avant impôt.",
];

const EPS = 1e-9;

function estNombre(x) {
  return typeof x === "number" && Number.isFinite(x);
}

/**
 * Valide les entrées. Renvoie une liste d'erreurs { champ, message } (vide si tout va bien).
 * @param {object} e
 */
export function valider(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });

  if (!estNombre(e.chargesFixes)) err("chargesFixes", "Indiquez vos charges fixes (un nombre).");
  else if (e.chargesFixes < 0) err("chargesFixes", "Les charges fixes ne peuvent pas être négatives.");

  if (!PERIODES[e.periode]) err("periode", "Choisissez une période.");
  if (!UNITES[e.unite]) err("unite", "Choisissez ce que vous vendez.");

  const produits = Array.isArray(e.produits) ? e.produits : [];
  if (produits.length < 1) err("produits", "Ajoutez au moins un produit ou une prestation.");
  if (produits.length > MAX_PRODUITS) err("produits", `Maximum ${MAX_PRODUITS} produits ou prestations.`);

  produits.forEach((p, i) => {
    const pre = `produits.${i}.`;
    if (!estNombre(p.prix)) err(pre + "prix", "Indiquez un prix de vente HT.");
    else if (p.prix <= 0) err(pre + "prix", "Le prix de vente doit être supérieur à zéro.");
    if (!estNombre(p.coutVariable)) err(pre + "coutVariable", "Indiquez le coût variable par unité (0 s'il n'y en a pas).");
    else if (p.coutVariable < 0) err(pre + "coutVariable", "Le coût variable ne peut pas être négatif.");
    if (!estNombre(p.volumePrevu)) err(pre + "volumePrevu", "Indiquez le volume prévu (0 si vous ne savez pas encore).");
    else if (p.volumePrevu < 0) err(pre + "volumePrevu", "Le volume prévu ne peut pas être négatif.");
  });

  if (produits.length > 1 && erreurs.length === 0) {
    const total = produits.reduce((s, p) => s + p.volumePrevu, 0);
    if (total <= 0) err("produits", "Avec plusieurs produits, indiquez les volumes prévus : ils servent à calculer la répartition des ventes.");
  }

  if (e.objectif != null) {
    if (!estNombre(e.objectif)) err("objectif", "L'objectif doit être un nombre.");
    else if (e.objectif < 0) err("objectif", "L'objectif ne peut pas être négatif.");
  }
  if (e.capacite != null) {
    if (!estNombre(e.capacite)) err("capacite", "La capacité doit être un nombre.");
    else if (e.capacite <= 0) err("capacite", "La capacité doit être supérieure à zéro.");
  }
  if (e.saisonnalite != null) {
    if (e.periode !== "annee") err("saisonnalite", "La répartition par mois n'est possible que sur une période annuelle.");
    else if (!Array.isArray(e.saisonnalite) || e.saisonnalite.length !== 12 || !e.saisonnalite.every(estNombre)) {
      err("saisonnalite", "Indiquez une part pour chacun des 12 mois.");
    } else if (e.saisonnalite.some((x) => x < 0)) {
      err("saisonnalite", "Les parts mensuelles ne peuvent pas être négatives.");
    } else if (e.saisonnalite.reduce((s, x) => s + x, 0) <= 0) {
      err("saisonnalite", "La somme des parts mensuelles doit être supérieure à zéro.");
    }
  }
  return erreurs;
}

/** Arrondi selon le type d'unité (au supérieur pour les unités indivisibles). */
function arrondirVolume(v, divisible) {
  if (divisible) return v;
  return Math.ceil(v - EPS);
}

/**
 * Calcule le seuil de rentabilité.
 * @param {{chargesFixes:number, periode:string, unite:string,
 *   produits:{nom?:string, prix:number, coutVariable:number, volumePrevu:number}[],
 *   objectif?:number|null, capacite?:number|null, saisonnalite?:number[]|null}} e
 */
export function calculer(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };

  const F = e.chargesFixes;
  const unite = UNITES[e.unite];
  const periode = PERIODES[e.periode];
  const warnings = [];
  const formulaIds = ["BE-01", "BE-02", "BE-03", "BE-04", "BE-06", "BE-07"];

  const produits = e.produits.map((p, i) => ({
    nom: (p.nom && String(p.nom).trim()) || (e.produits.length > 1 ? `Produit ${i + 1}` : "Produit"),
    prix: p.prix,
    coutVariable: p.coutVariable,
    volumePrevu: p.volumePrevu,
    contribution: p.prix - p.coutVariable,
  }));
  const volumeTotal = produits.reduce((s, p) => s + p.volumePrevu, 0);
  const plusieurs = produits.length > 1;
  produits.forEach((p) => { p.part = plusieurs ? p.volumePrevu / volumeTotal : 1; });
  if (plusieurs) formulaIds.push("BE-08");

  const cMoy = produits.reduce((s, p) => s + p.part * p.contribution, 0);
  const pMoy = produits.reduce((s, p) => s + p.part * p.prix, 0);
  const vMoy = produits.reduce((s, p) => s + p.part * p.coutVariable, 0);
  const taux = cMoy / pMoy;

  const caPrevu = produits.reduce((s, p) => s + p.volumePrevu * p.prix, 0);
  const resultatPrevu = produits.reduce((s, p) => s + p.volumePrevu * p.contribution, 0) - F;

  produits.forEach((p) => {
    if (p.contribution <= 0) {
      warnings.push(p.contribution === 0
        ? `« ${p.nom} » : le prix de vente est égal au coût variable. Ces ventes ne contribuent pas à couvrir les charges fixes.`
        : `« ${p.nom} » : le prix de vente est inférieur au coût variable. Chaque vente fait perdre de l'argent.`);
    }
  });

  // Seuil
  let seuil;
  if (cMoy <= EPS) {
    if (F <= EPS) {
      seuil = { atteignable: true, volumeTheorique: 0, volume: 0, ca: 0, parProduit: produits.map((p) => ({ nom: p.nom, volume: 0 })) };
      warnings.push("Sans charges fixes ni contribution positive, le résultat reste nul ou négatif quel que soit le volume.");
    } else {
      seuil = { atteignable: false, volumeTheorique: null, volume: null, ca: null, parProduit: [] };
      warnings.push("Aucun seuil de rentabilité n'est atteignable : en moyenne, le prix de vente ne couvre pas le coût variable. Il faut revoir les prix ou les coûts.");
    }
  } else {
    const vTheo = F / cMoy;
    const parProduit = produits.map((p) => ({ nom: p.nom, volume: arrondirVolume(vTheo * p.part, unite.divisible) }));
    const volume = parProduit.reduce((s, x) => s + x.volume, 0);
    seuil = {
      atteignable: true,
      volumeTheorique: vTheo,
      volume,
      ca: F / taux,
      caPratique: parProduit.reduce((s, x, i) => s + x.volume * produits[i].prix, 0),
      parProduit,
    };
  }

  // Objectif
  let objectif = null;
  if (e.objectif != null && e.objectif > 0) {
    formulaIds.push("BE-05");
    if (cMoy <= EPS) {
      objectif = { montant: e.objectif, atteignable: false };
    } else {
      const vTheo = (F + e.objectif) / cMoy;
      const parProduit = produits.map((p) => ({ nom: p.nom, volume: arrondirVolume(vTheo * p.part, unite.divisible) }));
      objectif = {
        montant: e.objectif,
        atteignable: true,
        volumeTheorique: vTheo,
        volume: parProduit.reduce((s, x) => s + x.volume, 0),
        ca: (F + e.objectif) / taux,
        parProduit,
      };
    }
  }

  // Marge de sécurité
  const margeSecurite = seuil.atteignable
    ? { montant: caPrevu - seuil.ca, part: caPrevu > 0 ? (caPrevu - seuil.ca) / caPrevu : null }
    : null;

  // Capacité maximale
  let capacite = null;
  if (e.capacite != null) {
    capacite = {
      valeur: e.capacite,
      suffisantePourSeuil: seuil.atteignable ? seuil.volume <= e.capacite + EPS : false,
      suffisantePourObjectif: objectif && objectif.atteignable ? objectif.volume <= e.capacite + EPS : null,
      suffisantePourPrevu: volumeTotal <= e.capacite + EPS,
      utilisationAuSeuil: seuil.atteignable ? seuil.volume / e.capacite : null,
      resultatMaximal: e.capacite * cMoy - F,
    };
    if (seuil.atteignable && !capacite.suffisantePourSeuil) {
      warnings.push(`Capacité insuffisante : il faudrait ${seuil.volume} ${unite.libelle} pour atteindre le seuil, mais la capacité maximale est de ${e.capacite}.`);
    }
    if (capacite.suffisantePourObjectif === false) {
      warnings.push("L'objectif n'est pas atteignable avec la capacité maximale indiquée.");
    }
    if (!capacite.suffisantePourPrevu) {
      warnings.push("Le volume prévu dépasse la capacité maximale indiquée.");
    }
  }

  // Saisonnalité (période annuelle uniquement)
  let saisonnalite = null;
  if (e.saisonnalite != null) {
    const somme = e.saisonnalite.reduce((s, x) => s + x, 0);
    const parts = e.saisonnalite.map((x) => x / somme);
    let cumul = 0;
    let moisPointMort = null;
    const mois = parts.map((part, m) => {
      const ca = caPrevu * part;
      const resultat = (resultatPrevu + F) * part - F / 12;
      cumul += resultat;
      if (moisPointMort === null && cumul >= -EPS && (resultatPrevu + F) > 0) moisPointMort = m;
      return { mois: MOIS[m], part, ca, resultat, cumul };
    });
    saisonnalite = { mois, moisPointMort: moisPointMort === null ? null : MOIS[moisPointMort] };
  }

  // Vue annuelle (si la période n'est pas l'année)
  const k = periode.parAn;
  const parAn = k === 1 ? null : {
    chargesFixes: F * k,
    caSeuil: seuil.atteignable ? seuil.ca * k : null,
    caPrevu: caPrevu * k,
    resultatPrevu: resultatPrevu * k,
  };

  // Étapes détaillées (pour l'affichage des calculs)
  const etapes = [];
  if (!plusieurs) {
    const p = produits[0];
    etapes.push({ formule: "BE-01", calcul: `c = ${p.prix} − ${p.coutVariable} = ${arr(p.contribution)}` });
  } else {
    etapes.push({ formule: "BE-08", calcul: `c̄ = ${produits.map((p) => `${arr(p.part * 100)} % × ${arr(p.contribution)}`).join(" + ")} = ${arr(cMoy)}` });
  }
  etapes.push({ formule: "BE-02", calcul: `τ = ${arr(cMoy)} ÷ ${arr(pMoy)} = ${arr(taux * 100)} %` });
  if (seuil.atteignable && cMoy > EPS) {
    etapes.push({ formule: "BE-03", calcul: `Seuil = ${arr(F)} ÷ ${arr(cMoy)} = ${arr(seuil.volumeTheorique)} → ${unite.divisible ? arr(seuil.volume) : seuil.volume} ${unite.libelle}` });
    etapes.push({ formule: "BE-04", calcul: `CA seuil = ${arr(F)} ÷ ${arr(taux)} = ${arr(seuil.ca)} €` });
  }
  if (objectif && objectif.atteignable) {
    etapes.push({ formule: "BE-05", calcul: `(${arr(F)} + ${arr(objectif.montant)}) ÷ ${arr(cMoy)} = ${arr(objectif.volumeTheorique)} → ${unite.divisible ? arr(objectif.volume) : objectif.volume} ${unite.libelle}` });
  }
  etapes.push({ formule: "BE-06", calcul: `Résultat = ${arr(volumeTotal)} × ${arr(cMoy)} − ${arr(F)} = ${arr(resultatPrevu)} €` });
  if (margeSecurite) etapes.push({ formule: "BE-07", calcul: `Marge = ${arr(caPrevu)} − ${arr(seuil.ca)} = ${arr(margeSecurite.montant)} €` });

  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: {
      periode: e.periode,
      unite: e.unite,
      chargesFixes: F,
      produits,
      volumeTotalPrevu: volumeTotal,
      contributionMoyenne: cMoy,
      prixMoyen: pMoy,
      coutVariableMoyen: vMoy,
      tauxContribution: taux,
      caPrevu,
      resultatPrevu,
      seuil,
      objectif,
      margeSecurite,
      capacite,
      saisonnalite,
      parAn,
    },
    assumptions: HYPOTHESES.slice(),
    formulaIds,
    warnings,
    etapes,
  };
}

/** Arrondi d'affichage des étapes (2 décimales, sans zéros inutiles). */
function arr(x) {
  return String(Math.round(x * 100) / 100).replace(".", ",");
}

/** Variations par défaut des scénarios (fractions). */
export const SCENARIOS_DEFAUT = {
  pessimiste: { volume: -0.2, prix: 0, coutVariable: 0.05, chargesFixes: 0 },
  intermediaire: { volume: 0, prix: 0, coutVariable: 0, chargesFixes: 0 },
  optimiste: { volume: 0.2, prix: 0, coutVariable: 0, chargesFixes: 0 },
};

/**
 * Applique des variations à des entrées (fractions : +0,1 = +10 %).
 * Les mêmes conventions et la même période sont conservées pour tous les scénarios.
 */
export function appliquerVariation(e, v) {
  return {
    ...e,
    chargesFixes: e.chargesFixes * (1 + (v.chargesFixes || 0)),
    produits: e.produits.map((p) => ({
      ...p,
      prix: p.prix * (1 + (v.prix || 0)),
      coutVariable: p.coutVariable * (1 + (v.coutVariable || 0)),
      volumePrevu: p.volumePrevu * (1 + (v.volume || 0)),
    })),
  };
}

/** Calcule les trois scénarios (pessimiste, intermédiaire, optimiste). */
export function calculerScenarios(e, variations = SCENARIOS_DEFAUT) {
  const res = {};
  for (const nom of ["pessimiste", "intermediaire", "optimiste"]) {
    res[nom] = calculer(appliquerVariation(e, variations[nom] || {}));
  }
  return res;
}

/**
 * Données du graphique « chiffre d'affaires et coûts totaux » en fonction du volume.
 * L'intersection est exacte (seuil théorique), elle n'est pas lue sur la courbe.
 */
export function donneesGraphique(resultat) {
  const o = resultat.output;
  const reperes = [o.volumeTotalPrevu];
  if (o.seuil.atteignable) reperes.push(o.seuil.volumeTheorique);
  if (o.objectif && o.objectif.atteignable) reperes.push(o.objectif.volumeTheorique);
  if (o.capacite) reperes.push(o.capacite.valeur);
  const xMax = Math.max(1, ...reperes) * 1.25;
  const ca = (x) => o.prixMoyen * x;
  const couts = (x) => o.chargesFixes + o.coutVariableMoyen * x;
  return {
    xMax,
    yMax: Math.max(ca(xMax), couts(xMax), 1),
    droites: [
      { id: "ca", libelle: "Chiffre d'affaires HT", points: [[0, ca(0)], [xMax, ca(xMax)]] },
      { id: "couts", libelle: "Coûts totaux HT", points: [[0, couts(0)], [xMax, couts(xMax)]] },
      { id: "fixes", libelle: "Charges fixes", points: [[0, o.chargesFixes], [xMax, o.chargesFixes]] },
    ],
    intersection: o.seuil.atteignable && o.contributionMoyenne > EPS
      ? { x: o.seuil.volumeTheorique, y: ca(o.seuil.volumeTheorique) } : null,
    reperes: [
      { libelle: "Volume prévu", x: o.volumeTotalPrevu },
      ...(o.capacite ? [{ libelle: "Capacité maximale", x: o.capacite.valeur }] : []),
    ],
  };
}
