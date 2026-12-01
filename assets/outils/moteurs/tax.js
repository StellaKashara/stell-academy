// Stell’ A-cademy — moteur « Stell’ Tax » (D2) : comprendre un impôt progressif, sur cas fictifs et barèmes libres.
// Aucune déclaration, aucune optimisation. Le barème officiel n'est proposé qu'après validation (aucun n'est encore enregistré).

export const VERSION_MOTEUR = "tax 1.0.0";
export const MAX_TRANCHES = 8;

/** Barème fictif pédagogique : chiffres ronds, sans lien avec un barème réel. */
export const BAREME_FICTIF = { id: "fictif", nom: "Barème fictif pédagogique", tranches: [{ jusqua: 10000, taux: 0.1 }, { jusqua: 30000, taux: 0.2 }, { jusqua: 60000, taux: 0.35 }, { jusqua: null, taux: 0.5 }] };

/** Barèmes officiels validés (vide tant que l'expert ITAA n'a pas validé une version datée). */
export const BAREMES_OFFICIELS = [];

export const CAS_FICTIFS = [
  { id: "etudiant", titre: "Alex, étudiant avec un job", base: 8000, type: "ipp", texte: "Petit revenu : une grande partie peut se trouver dans les tranches basses." },
  { id: "salariee", titre: "Nora, salariée", base: 35000, type: "ipp", texte: "Revenu moyen : le taux marginal dépasse nettement le taux moyen." },
  { id: "independant", titre: "Sam, indépendant", base: 70000, type: "ipp", texte: "Revenu élevé : chaque euro supplémentaire est taxé au taux de la tranche la plus haute atteinte." },
  { id: "societe", titre: "Société fictive « Atelier Lumen »", base: 120000, type: "isoc", texte: "Bénéfice imposable d’une société fictive, avec un barème à deux taux de votre choix." },
];

export const OUTILS_OFFICIELS = [
  { titre: "SPF Finances — Tax-Calc : estimation officielle et anonyme de l’impôt", url: "https://finances.belgium.be/fr/E-services/Tax-calc" },
  { titre: "SPF Finances — Tax-on-web : déclaration en ligne", url: "https://finances.belgium.be/fr/E-services/Tax-on-web" },
  { titre: "SPF Finances — MyMinfin", url: "https://finances.belgium.be/fr/E-services/MyMinfin" },
];

export const FORMULES = {
  "TX-01": { nom: "Impôt progressif", formule: "Impôt = Σ (part de la base dans chaque tranche × taux de la tranche)", explication: "Exemple : 10 000 € à 10 % + 5 000 € à 20 % = 2 000 €. Chaque taux ne s’applique qu’à sa tranche." },
  "TX-02": { nom: "Taux moyen", formule: "Taux moyen = impôt ÷ base (si la base est positive)", explication: "La part de la base payée en impôt, au total." },
  "TX-03": { nom: "Taux marginal", formule: "Taux marginal = taux de la tranche où se trouve le dernier euro", explication: "Ce que coûte en impôt un euro de plus. Passer dans une tranche supérieure ne fait pas payer plus sur tout le revenu." },
  "TX-04": { nom: "Montant exonéré (hypothèse)", formule: "Réduction = impôt calculé sur le montant exonéré", explication: "Mécanisme simplifié d’une « quotité exemptée » : l’impôt correspondant à ce montant est retiré." },
  "TX-05": { nom: "Taxes additionnelles (hypothèse)", formule: "Total = impôt × (1 + taux additionnel)", explication: "Par exemple des additionnels communaux, au taux que vous indiquez." },
};

const fini = (x) => typeof x === "number" && Number.isFinite(x);

export function validerBareme(b, aujourdhui) {
  const erreurs = [];
  if (!b || !Array.isArray(b.tranches) || !b.tranches.length) return [{ champ: "bareme", message: "Barème vide." }];
  if (b.tranches.length > MAX_TRANCHES) erreurs.push({ champ: "bareme", message: `${MAX_TRANCHES} tranches maximum.` });
  if (b.revueAvant && (!aujourdhui || aujourdhui > b.revueAvant)) erreurs.push({ champ: "bareme", message: "Ce barème a expiré : il ne peut plus être utilisé tant qu’il n’a pas été revérifié." });
  let prec = 0;
  b.tranches.forEach((t, i) => {
    if (!fini(t.taux) || t.taux < 0 || t.taux > 1) erreurs.push({ champ: `tranches.${i}.taux`, message: "Taux entre 0 et 100 %." });
    const derniere = i === b.tranches.length - 1;
    if (t.jusqua == null) { if (!derniere) erreurs.push({ champ: `tranches.${i}.jusqua`, message: "Seule la dernière tranche peut être sans limite." }); }
    else if (!fini(t.jusqua) || t.jusqua <= prec) erreurs.push({ champ: `tranches.${i}.jusqua`, message: "Les limites doivent augmenter d’une tranche à l’autre." });
    else prec = t.jusqua;
  });
  if (b.tranches.at(-1)?.jusqua != null) erreurs.push({ champ: "bareme", message: "La dernière tranche doit être sans limite (laissez-la vide)." });
  return erreurs;
}

/** Impôt brut d'un barème valide sur une base ≥ 0, avec le détail par tranche. */
export function impot(base, b) {
  let bas = 0, total = 0, marginal = b.tranches[0].taux;
  const detail = [];
  for (const t of b.tranches) {
    const haut = t.jusqua ?? Infinity;
    const part = Math.max(0, Math.min(base, haut) - bas);
    if (part > 0 || base > bas) marginal = t.taux;
    detail.push({ de: bas, a: t.jusqua, taux: t.taux, part, impot: part * t.taux });
    total += part * t.taux;
    if (base <= haut) break;
    bas = haut;
  }
  return { total, marginal, detail };
}

/**
 * e : { base, bareme, exonere (montant, facultatif), additionnel (fraction, facultatif), aujourdhui }
 */
export function calculer(e) {
  const erreurs = [];
  if (!fini(e.base) || e.base < 0) erreurs.push({ champ: "base", message: "Base imposable positive (0 accepté)." });
  if (e.exonere != null && (!fini(e.exonere) || e.exonere < 0)) erreurs.push({ champ: "exonere", message: "Montant positif (0 accepté)." });
  if (e.additionnel != null && (!fini(e.additionnel) || e.additionnel < 0 || e.additionnel > 0.2)) erreurs.push({ champ: "additionnel", message: "Taux additionnel entre 0 et 20 %." });
  erreurs.push(...validerBareme(e.bareme, e.aujourdhui));
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const brut = impot(e.base, e.bareme);
  const reduction = e.exonere ? Math.min(brut.total, impot(Math.min(e.exonere, e.base), e.bareme).total) : 0;
  const apres = brut.total - reduction;
  const total = apres * (1 + (e.additionnel || 0));
  // Courbe des taux moyen et marginal pour le graphique (0 à 2 × base, au moins 100 000)
  const max = Math.max(100000, e.base * 2);
  const courbe = Array.from({ length: 41 }, (_, k) => {
    const x = max * k / 40, i = impot(x, e.bareme);
    return { base: x, moyen: x > 0 ? i.total / x : 0, marginal: i.marginal };
  });
  return {
    ok: true, engineVersion: VERSION_MOTEUR, ruleVersion: e.bareme.id || "barème libre",
    output: { base: e.base, impotBrut: brut.total, reduction, impotApresReduction: apres, total, tauxMoyen: e.base > 0 ? total / e.base : null, tauxMarginal: brut.marginal * (1 + (e.additionnel || 0)), detail: brut.detail, courbe },
    assumptions: [
      "Base imposable fictive ou hypothétique, que vous indiquez : l’outil ne calcule pas la base à partir de vos revenus réels.",
      `Barème : ${e.bareme.nom || "barème libre"} — ${e.bareme.id === "fictif" ? "chiffres ronds sans lien avec un barème réel" : "valeurs que vous avez saisies"}.`,
      "Déductions, réductions, crédits d’impôt et situation familiale ne sont pas simulés (sauf un éventuel montant exonéré simplifié).",
    ],
    formulaIds: ["TX-01", "TX-02", "TX-03", ...(e.exonere ? ["TX-04"] : []), ...(e.additionnel ? ["TX-05"] : [])],
    warnings: e.base === 0 ? ["Base nulle : pas d’impôt, et le taux moyen n’est pas défini."] : [],
    etapes: brut.detail.filter((d) => d.part > 0).map((d) => ({ formule: "TX-01", calcul: `${arr(d.part)} € × ${arr(d.taux * 100)} % = ${arr(d.impot)} €` })),
  };
}
const arr = (x) => String(Math.round(x * 100) / 100).replace(".", ",");
