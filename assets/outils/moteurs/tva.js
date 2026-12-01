// Stell’ A-cademy — moteur « Stell’ TVA » (D3) : calculs de TVA pédagogiques sur cas fictifs.
// Aucune déclaration, aucune détermination du taux applicable à un bien ou un service.

export const VERSION_MOTEUR = "tva 1.0.0";

/**
 * Registre des taux belges (deux niveaux : taux belges proposés après validation, ou taux libre saisi).
 * Après « revueAvant », les taux belges sont bloqués : seul le taux libre reste utilisable.
 */
export const TAUX_BELGES = {
  version: "BE-TVA-2026.1", juridiction: "BE", verifieLe: "2026-12-01", revueAvant: "2027-06-30",
  valide: true, // validé par l’expert-comptable ITAA (dossier lot 06, groupe A)
  taux: [
    { valeur: 0.21, libelle: "21 % (taux normal)" },
    { valeur: 0.12, libelle: "12 % (taux réduit)" },
    { valeur: 0.06, libelle: "6 % (taux réduit)" },
    { valeur: 0, libelle: "0 %" },
  ],
  source: { titre: "SPF Finances — TVA", url: "https://finances.belgium.be/fr/entreprises/tva/declaration" },
  note: "Le taux applicable dépend du bien ou du service et de conditions précises ; il a changé pour certains secteurs en 2026 (hébergement, par exemple). L’outil ne dit pas quel taux s’applique.",
};

export const FORMULES = {
  "TV-01": { nom: "Hors TVA après remise", formule: "HT = quantité × prix unitaire HT × (1 − remise)", explication: "La remise s’applique sur le prix hors TVA, avant le calcul de la TVA." },
  "TV-02": { nom: "TVA", formule: "TVA = HT × taux", explication: "Exemple : 100 € HT à 21 % → 21 € de TVA." },
  "TV-03": { nom: "TVA comprise", formule: "TTC = HT × (1 + taux)", explication: "Exemple : 100 € HT à 21 % → 121 € TVA comprise." },
  "TV-04": { nom: "Retrouver le hors TVA", formule: "HT = TTC ÷ (1 + taux)", explication: "Exemple : 121 € TVA comprise à 21 % → 100 € HT. On ne retire pas 21 % du prix TVA comprise !" },
  "TV-05": { nom: "Solde de TVA (cas fictif)", formule: "Solde = TVA collectée sur les ventes − TVA déductible sur les achats", explication: "Positif : montant à payer ; négatif : montant à récupérer, dans ce cas fictif. Ce n’est pas une déclaration." },
};

const HYPOTHESES = [
  "Les montants sont calculés sans arrondi intermédiaire ; l’arrondi à 2 décimales sert à l’affichage.",
  "Le taux de chaque ligne est celui que vous choisissez : l’outil ne vérifie pas qu’il est le bon.",
  "La remise est appliquée sur le prix hors TVA de la ligne.",
  "Cas fictifs : la TVA « déductible » dépend en réalité de conditions précises (usage professionnel, exclusions…).",
];

const fini = (x) => typeof x === "number" && Number.isFinite(x);

/** Les taux belges sont-ils utilisables à la date donnée ? */
export function tauxBelgesDisponibles(aujourdhui) {
  return !!aujourdhui && aujourdhui <= TAUX_BELGES.revueAvant;
}

/** Une ligne : { libelle, quantite, prix, remise (fraction), taux (fraction), sens: 'ht'|'ttc' } */
export function calculerLigne(l) {
  const brut = l.sens === "ttc" ? (l.quantite * l.prix) / (1 + l.taux) : l.quantite * l.prix; // HT avant remise
  const remise = brut * (l.remise || 0);
  const ht = brut - remise;
  const tva = ht * l.taux;
  return { htAvantRemise: brut, remise, ht, tva, ttc: ht + tva, ttcAvantRemise: brut * (1 + l.taux) };
}

function validerLignes(lignes, prefixe, erreurs, tauxAutorises) {
  lignes.forEach((l, i) => {
    const err = (c, m) => erreurs.push({ champ: `${prefixe}.${i}.${c}`, message: m });
    if (!fini(l.quantite) || l.quantite < 0) err("quantite", "Quantité positive (0 accepté).");
    if (!fini(l.prix) || l.prix < 0) err("prix", "Prix positif (0 accepté).");
    if (l.remise != null && (!fini(l.remise) || l.remise < 0 || l.remise > 1)) err("remise", "Remise entre 0 et 100 %.");
    if (!fini(l.taux) || l.taux < 0 || l.taux > 1) err("taux", "Taux entre 0 et 100 %.");
    else if (tauxAutorises && l.tauxBelge && !tauxAutorises.includes(l.taux)) err("taux", "Taux belge inconnu.");
    if (l.sens !== "ht" && l.sens !== "ttc") err("sens", "Choisissez hors TVA ou TVA comprise.");
    if (prefixe === "achats" && (l.deductible == null || !fini(l.deductible) || l.deductible < 0 || l.deductible > 1)) err("deductible", "Part déductible entre 0 et 100 %.");
  });
}

/**
 * e : { lignes:[ligne], achats:[ligne + deductible (fraction)], aujourdhui }
 * Une ligne avec tauxBelge: true utilise un taux du registre (bloqué si le registre est expiré).
 */
export function calculer(e) {
  const lignes = e.lignes || [];
  const achats = e.achats || [];
  const erreurs = [];
  if (!lignes.length) erreurs.push({ champ: "lignes", message: "Ajoutez au moins une ligne." });
  if (lignes.length > 30 || achats.length > 30) erreurs.push({ champ: "lignes", message: "30 lignes maximum." });
  const dispo = tauxBelgesDisponibles(e.aujourdhui);
  if (!dispo && [...lignes, ...achats].some((l) => l.tauxBelge)) erreurs.push({ champ: "lignes", message: "Les taux belges enregistrés dans l’outil ne sont plus à jour : saisissez le taux vous-même (taux libre)." });
  const autorises = TAUX_BELGES.taux.map((t) => t.valeur);
  validerLignes(lignes, "lignes", erreurs, autorises);
  validerLignes(achats, "achats", erreurs, autorises);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };

  const res = lignes.map((l, i) => ({ libelle: (l.libelle && String(l.libelle).trim()) || `Ligne ${i + 1}`, taux: l.taux, sens: l.sens, quantite: l.quantite, ...calculerLigne(l) }));
  const somme = (liste, k) => liste.reduce((s, x) => s + x[k], 0);
  const parTaux = [...new Set(res.map((r) => r.taux))].sort((a, b) => b - a).map((t) => {
    const g = res.filter((r) => r.taux === t);
    return { taux: t, ht: somme(g, "ht"), tva: somme(g, "tva"), ttc: somme(g, "ttc") };
  });
  const totaux = { htAvantRemise: somme(res, "htAvantRemise"), remise: somme(res, "remise"), ht: somme(res, "ht"), tva: somme(res, "tva"), ttc: somme(res, "ttc") };
  const resAchats = achats.map((l, i) => {
    const c = calculerLigne(l);
    return { libelle: (l.libelle && String(l.libelle).trim()) || `Achat ${i + 1}`, taux: l.taux, deductible: l.deductible, ...c, tvaDeductible: c.tva * l.deductible };
  });
  const tvaDeductible = somme(resAchats, "tvaDeductible");
  const solde = achats.length ? totaux.tva - tvaDeductible : null;
  const etapes = res.slice(0, 3).map((r) => ({ formule: r.sens === "ttc" ? "TV-04" : "TV-03",
    calcul: r.sens === "ttc" ? `${r.libelle} : ${arr(r.ttcAvantRemise)} ÷ ${arr(1 + r.taux, 4)} = ${arr(r.htAvantRemise)} HT${r.remise ? `, remise −${arr(r.remise)} → ${arr(r.ht)}` : ""}`
      : `${r.libelle} : ${arr(r.ht)} × ${arr(1 + r.taux, 4)} = ${arr(r.ttc)} TVA comprise` }));
  const warnings = [];
  if (lignes.some((l) => !l.tauxBelge)) warnings.push("Une ou plusieurs lignes utilisent un taux libre : c’est une hypothèse, pas un taux vérifié.");
  if (lignes.some((l) => l.tauxBelge) && !TAUX_BELGES.valide) warnings.push("Taux belges en cours de validation par un professionnel (aperçu privé).");
  return {
    ok: true, engineVersion: VERSION_MOTEUR, ruleVersion: TAUX_BELGES.version,
    output: { lignes: res, parTaux, totaux, achats: resAchats, tvaDeductible, solde },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["TV-01", "TV-02", "TV-03", ...(lignes.some((l) => l.sens === "ttc") ? ["TV-04"] : []), ...(achats.length ? ["TV-05"] : [])],
    warnings, etapes,
  };
}
const arr = (x, d = 2) => String(Math.round(x * 10 ** d) / 10 ** d).replace(".", ",");

// ---------- Exercices (cas fictifs, corrections déterministes) ----------
const TYPES_EXERCICES = ["ht-vers-ttc", "ttc-vers-ht", "tva-dans-ttc", "remise", "solde"];

/** Générateur pseudo-aléatoire déterministe (mulberry32) : même graine → même exercice. */
function alea(graine) {
  let a = graine >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Exercice n° graine : { enonce, reponse (nombre), correction (texte), type }. Taux pris parmi 21, 12 et 6 %. */
export function exercice(graine) {
  const r = alea(graine);
  const type = TYPES_EXERCICES[Math.floor(r() * TYPES_EXERCICES.length)];
  const taux = [0.21, 0.12, 0.06][Math.floor(r() * 3)];
  const p = Math.round((20 + r() * 980)) ; // montant entier fictif
  const t = Math.round(taux * 100);
  const f = (x) => arr(x);
  switch (type) {
    case "ht-vers-ttc":
      return { type, enonce: `Un service fictif coûte ${p} € hors TVA, au taux de ${t} %. Quel est son prix TVA comprise ?`, reponse: p * (1 + taux), correction: `${p} × ${f(1 + taux)} = ${f(p * (1 + taux))} €` };
    case "ttc-vers-ht":
      return { type, enonce: `Un article fictif est vendu ${p} € TVA comprise, au taux de ${t} %. Quel est son prix hors TVA ?`, reponse: p / (1 + taux), correction: `${p} ÷ ${f(1 + taux)} = ${f(p / (1 + taux))} € (et non ${p} − ${t} %)` };
    case "tva-dans-ttc":
      return { type, enonce: `Une facture fictive affiche ${p} € TVA comprise, au taux de ${t} %. Combien de TVA contient-elle ?`, reponse: p - p / (1 + taux), correction: `${p} − ${p} ÷ ${f(1 + taux)} = ${f(p - p / (1 + taux))} €` };
    case "remise": {
      const rem = [5, 10, 15, 20][Math.floor(r() * 4)];
      const ttc = p * (1 - rem / 100) * (1 + taux);
      return { type, enonce: `Prix fictif : ${p} € hors TVA, remise de ${rem} %, TVA ${t} %. Quel est le prix TVA comprise après remise ?`, reponse: ttc, correction: `${p} × (1 − ${rem} %) = ${f(p * (1 - rem / 100))} € HT, puis × ${f(1 + taux)} = ${f(ttc)} €` };
    }
    default: {
      const achat = Math.round(p * (0.2 + r() * 0.6));
      const solde = p * taux - achat * taux;
      return { type: "solde", enonce: `Cas fictif : ventes ${p} € HT et achats ${achat} € HT, tout au taux de ${t} %, TVA des achats entièrement déductible. Quel est le solde de TVA (à payer si positif) ?`, reponse: solde, correction: `${p} × ${t} % − ${achat} × ${t} % = ${f(p * taux)} − ${f(achat * taux)} = ${f(solde)} €` };
    }
  }
}

/** Correction d'une réponse saisie : juste si l'écart est inférieur à 1 centime. */
export function corriger(ex, reponse) {
  if (!fini(reponse)) return { juste: false, message: "Saisissez un nombre." };
  const juste = Math.abs(reponse - ex.reponse) < 0.01 + 1e-9;
  return { juste, attendu: ex.reponse, message: juste ? "Juste !" : `Pas tout à fait. ${ex.correction}` };
}
