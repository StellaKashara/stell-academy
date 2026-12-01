// Stell’ A-cademy — moteur « Stell’ Leasing » : comparaison économique d'offres pour un équipement. Spécification interne F7.
// Compare des flux saisis : aucune qualification comptable ou fiscale du contrat.

export const VERSION_MOTEUR = "leasing 1.0.0";
export const MAX_OFFRES = 5;
export const TYPES = { achat: "Achat comptant", credit: "Achat à crédit", leasing: "Leasing financier", renting: "Renting (location)" };

export const FORMULES = {
  "LS-01": { nom: "Coût total", formule: "Coût = Σ décaissements − encaissements (revente)", explication: "Tout ce que l'offre coûte sur la durée, moins ce que l'on récupère éventuellement à la fin." },
  "LS-02": { nom: "Coût mensuel moyen", formule: "Coût mensuel = coût total ÷ durée en mois", explication: "Permet de comparer des offres de durées différentes, avec prudence." },
  "LS-03": { nom: "Valeur actuelle des coûts", formule: "VA = Σ flux_m ÷ (1 + i)^m, i = (1 + taux annuel)^(1/12) − 1", explication: "Un euro payé plus tard « coûte » moins qu'un euro payé aujourd'hui, au taux d'actualisation choisi." },
  "LS-04": { nom: "Option d'achat", formule: "Option = montant saisi, ou % × prix de l'équipement", explication: "Payée à la fin si elle est levée : l'équipement devient alors votre propriété." },
};

const HYPOTHESES = [
  "Les montants (loyers, mensualités, frais) sont ceux des offres que vous saisissez.",
  "Comparez des offres de même durée et de mêmes services (maintenance, assurance…) pour qu'elles soient comparables.",
  "La valeur de revente est une hypothèse.",
  "Aucune qualification comptable ou fiscale du contrat n'est faite : ce point relève d'un professionnel.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * Offre : { nom, type, dureeMois, prix, apport, mensualite, fraisMensuels, fraisInitiaux,
 *   option: { montant?:number, pourcentage?:number }|null, leverOption:boolean, revente:number }
 */
export function validerOffre(o, i) {
  const erreurs = [];
  const p = `offres.${i}.`;
  const err = (c, m) => erreurs.push({ champ: p + c, message: m });
  if (!TYPES[o.type]) err("type", "Choisissez le type d'offre.");
  if (!ok(o.dureeMois) || !Number.isInteger(o.dureeMois) || o.dureeMois < 1 || o.dureeMois > 240) err("dureeMois", "Durée entière de 1 à 240 mois.");
  for (const k of ["prix", "apport", "mensualite", "fraisMensuels", "fraisInitiaux", "revente"]) if (o[k] != null && (!ok(o[k]) || o[k] < 0)) err(k, "Montant positif (0 accepté).");
  if (o.type === "achat" && !(o.prix > 0)) err("prix", "Indiquez le prix d'achat.");
  if (o.type !== "achat" && !(o.mensualite >= 0)) err("mensualite", "Indiquez la mensualité ou le loyer.");
  if (o.option) {
    if (o.option.montant != null && (!ok(o.option.montant) || o.option.montant < 0)) err("option", "Option d'achat positive.");
    if (o.option.pourcentage != null && (!ok(o.option.pourcentage) || o.option.pourcentage < 0 || o.option.pourcentage > 1)) err("option", "Option entre 0 et 100 % du prix.");
    if (o.option.pourcentage != null && !(o.prix > 0)) err("prix", "Indiquez le prix de l'équipement pour une option en %.");
  }
  return erreurs;
}

/** Flux mensuels (positif = décaissement). Mois 0 = signature. */
export function flux(o) {
  const n = o.dureeMois;
  const f = Array(n + 1).fill(0);
  const option = o.option ? (o.option.montant ?? (o.option.pourcentage || 0) * (o.prix || 0)) : 0;
  const proprietaire = o.type === "achat" || o.type === "credit" || (o.type === "leasing" && o.leverOption && option >= 0 && o.option != null);
  f[0] += (o.fraisInitiaux || 0) + (o.type === "achat" ? o.prix : (o.apport || 0));
  for (let m = 1; m <= n; m++) f[m] += (o.type === "achat" ? 0 : o.mensualite || 0) + (o.fraisMensuels || 0);
  let optionPayee = 0;
  if (o.type === "leasing" && o.leverOption && o.option) { f[n] += option; optionPayee = option; }
  let revente = 0;
  if (proprietaire && o.revente) { f[n] -= o.revente; revente = o.revente; }
  return { f, option: optionPayee, revente, proprietaire };
}

export function calculer(e) {
  const offres = e.offres || [];
  const erreurs = [];
  if (!offres.length) erreurs.push({ champ: "offres", message: "Ajoutez au moins une offre." });
  if (offres.length > MAX_OFFRES) erreurs.push({ champ: "offres", message: `Maximum ${MAX_OFFRES} offres.` });
  if (!ok(e.tauxActualisation) || e.tauxActualisation <= -1) erreurs.push({ champ: "tauxActualisation", message: "Taux d'actualisation supérieur à −100 % (0 accepté)." });
  offres.forEach((o, i) => erreurs.push(...validerOffre(o, i)));
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const i = (1 + e.tauxActualisation) ** (1 / 12) - 1;
  const res = offres.map((o, k) => {
    const { f, option, revente, proprietaire } = flux(o);
    const cout = f.reduce((s, x) => s + x, 0);
    let cumul = 0;
    return {
      nom: (o.nom && String(o.nom).trim()) || `Offre ${k + 1}`, type: o.type, dureeMois: o.dureeMois,
      coutTotal: cout, coutMensuel: cout / o.dureeMois,
      valeurActuelle: f.reduce((s, x, m) => s + x / (1 + i) ** m, 0),
      option, revente, proprietaire,
      cumul: f.map((x, m) => ({ mois: m, cumul: (cumul += x) })),
    };
  });
  const min = Math.min(...res.map((r) => r.valeurActuelle));
  res.forEach((r) => { r.moinsCher = Math.abs(r.valeurActuelle - min) < 0.005; });
  const warnings = [];
  if (new Set(res.map((r) => r.dureeMois)).size > 1) warnings.push("Les offres n'ont pas la même durée : la comparaison du coût total est à prendre avec prudence.");
  if (res.some((r) => !r.proprietaire)) warnings.push("Sans levée d'option ni achat, l'équipement n'est pas à vous à la fin : comparez aussi ce que vous possédez au terme.");
  return {
    ok: true, engineVersion: VERSION_MOTEUR,
    output: { offres: res, tauxActualisation: e.tauxActualisation },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["LS-01", "LS-02", "LS-03", ...(res.some((r) => r.option) ? ["LS-04"] : [])],
    warnings, etapes: [],
  };
}
