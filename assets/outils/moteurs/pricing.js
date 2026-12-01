// Stell’ A-cademy — moteur « Stell’ Pricing » (prix, marges, remises). Spécification interne E3.
// Moteur pur et déterministe. Le taux de TVA est saisi par l'utilisateur (aucun taux imposé).

export const VERSION_MOTEUR = "pricing 1.0.0";
export const MAX_LIGNES = 10;
export const MAX_PALIERS = 5;
const EPS = 1e-9;

export const FORMULES = {
  "PR-01": { nom: "Marge unitaire", formule: "Marge = prix HT − coût HT", explication: "Ce que chaque vente rapporte au-delà de son coût." },
  "PR-02": { nom: "Taux de marge", formule: "Taux de marge = marge ÷ coût", explication: "La marge rapportée au coût. Non calculable si le coût est nul." },
  "PR-03": { nom: "Taux de marque", formule: "Taux de marque = marge ÷ prix HT", explication: "La marge rapportée au prix de vente HT." },
  "PR-04": { nom: "Prix à partir d'un taux de marque", formule: "Prix HT = coût ÷ (1 − taux de marque)", explication: "Prix nécessaire pour obtenir le taux de marque visé. Impossible si le taux de marque atteint 100 %." },
  "PR-05": { nom: "Prix à partir d'un taux de marge", formule: "Prix HT = coût × (1 + taux de marge)", explication: "Prix obtenu en ajoutant au coût le pourcentage de marge visé (coût majoré)." },
  "PR-06": { nom: "Prix TVAC", formule: "Prix TVAC = prix HT × (1 + taux de TVA)", explication: "Prix toutes taxes comprises, avec le taux de TVA que vous indiquez." },
  "PR-07": { nom: "Effet d'une remise", formule: "Prix remisé = prix HT × (1 − remise)", explication: "La remise réduit le prix… et la marge du même montant." },
};

const HYPOTHESES = [
  "Les coûts et les prix sont saisis hors TVA (HT).",
  "Le taux de TVA est celui que vous indiquez : il n'est pas vérifié par l'outil.",
  "Le coût unitaire comprend tout ce que vous voulez couvrir par unité (achat, matière, temps…).",
  "Les remises s'appliquent au prix HT.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * @param {{ lignes: {nom?:string, cout:number, methode:'prix'|'marge'|'marque', valeur:number,
 *   tva:number, remise?:number|null, quantite?:number|null}[],
 *   variationCout?: number|null, paliers?: {aPartirDe:number, remise:number}[] }} e
 *   valeur : prix HT (méthode « prix ») ou fraction (0,4 = 40 %) pour « marge » et « marque ».
 */
export function valider(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  const lignes = Array.isArray(e.lignes) ? e.lignes : [];
  if (!lignes.length) err("lignes", "Ajoutez au moins un produit ou service.");
  if (lignes.length > MAX_LIGNES) err("lignes", `Maximum ${MAX_LIGNES} produits ou services.`);
  lignes.forEach((l, i) => {
    const p = `lignes.${i}.`;
    if (!ok(l.cout)) err(p + "cout", "Indiquez le coût unitaire HT (0 s'il n'y en a pas).");
    else if (l.cout < 0) err(p + "cout", "Le coût ne peut pas être négatif.");
    if (!["prix", "marge", "marque"].includes(l.methode)) err(p + "methode", "Choisissez une méthode.");
    if (!ok(l.valeur)) err(p + "valeur", l.methode === "prix" ? "Indiquez le prix de vente HT." : "Indiquez le pourcentage visé.");
    else if (l.methode === "prix" && l.valeur <= 0) err(p + "valeur", "Le prix doit être supérieur à zéro.");
    else if (l.methode === "marge" && l.valeur < 0) err(p + "valeur", "Le taux de marge ne peut pas être négatif.");
    else if (l.methode === "marque" && (l.valeur < 0 || l.valeur >= 1)) err(p + "valeur", "Le taux de marque doit être compris entre 0 et 100 % (100 % exclu).");
    else if (l.methode === "marge" && ok(l.cout) && l.cout === 0) err(p + "valeur", "Avec un coût nul, utilisez la méthode « prix » : un pourcentage du coût donnerait un prix nul.");
    if (!ok(l.tva) || l.tva < 0 || l.tva > 1) err(p + "tva", "Indiquez un taux de TVA entre 0 et 100 %.");
    if (l.remise != null && (!ok(l.remise) || l.remise < 0 || l.remise >= 1)) err(p + "remise", "La remise doit être comprise entre 0 et 100 % (100 % exclu).");
    if (l.quantite != null && (!ok(l.quantite) || l.quantite < 0)) err(p + "quantite", "La quantité ne peut pas être négative.");
  });
  if (e.variationCout != null && (!ok(e.variationCout) || e.variationCout <= -1)) err("variationCout", "La variation du coût doit être supérieure à −100 %.");
  (e.paliers || []).forEach((pa, i) => {
    if (!ok(pa.aPartirDe) || pa.aPartirDe <= 0) err(`paliers.${i}.aPartirDe`, "Indiquez une quantité minimale supérieure à zéro.");
    if (!ok(pa.remise) || pa.remise < 0 || pa.remise >= 1) err(`paliers.${i}.remise`, "Remise entre 0 et 100 % (100 % exclu).");
  });
  if ((e.paliers || []).length > MAX_PALIERS) err("paliers", `Maximum ${MAX_PALIERS} paliers.`);
  return erreurs;
}

function indicateurs(prix, cout) {
  const marge = prix - cout;
  return {
    prix, cout, marge,
    tauxMarge: cout > EPS ? marge / cout : null,
    tauxMarque: prix > EPS ? marge / prix : null,
  };
}

export function calculer(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const warnings = [];
  const ids = new Set(["PR-01", "PR-02", "PR-03", "PR-06"]);
  const etapes = [];

  const lignes = e.lignes.map((l, i) => {
    const nom = (l.nom && String(l.nom).trim()) || `Produit ${i + 1}`;
    let prix;
    if (l.methode === "prix") prix = l.valeur;
    else if (l.methode === "marge") { prix = l.cout * (1 + l.valeur); ids.add("PR-05"); }
    else { prix = l.cout / (1 - l.valeur); ids.add("PR-04"); }
    const base = indicateurs(prix, l.cout);
    const remise = l.remise || 0;
    const prixRemise = prix * (1 - remise);
    const apresRemise = indicateurs(prixRemise, l.cout);
    if (remise > 0) ids.add("PR-07");
    const q = l.quantite ?? 0;
    if (base.marge < 0) warnings.push(`« ${nom} » : le prix est inférieur au coût, chaque vente fait perdre de l'argent.`);
    else if (apresRemise.marge < 0) warnings.push(`« ${nom} » : après remise, le prix passe sous le coût.`);
    let variation = null;
    if (e.variationCout != null && e.variationCout !== 0) {
      const nouveauCout = l.cout * (1 + e.variationCout);
      const memePrix = indicateurs(prix, nouveauCout);
      variation = {
        nouveauCout,
        margeAMemePrix: memePrix.marge,
        tauxMarqueAMemePrix: memePrix.tauxMarque,
        prixPourGarderLeTauxDeMarque: base.tauxMarque != null && base.tauxMarque < 1 ? nouveauCout / (1 - base.tauxMarque) : null,
      };
    }
    etapes.push({ formule: "PR-01", calcul: `${nom} : marge = ${r2(prix)} − ${r2(l.cout)} = ${r2(base.marge)}` });
    return {
      nom, methode: l.methode, ...base, tva: l.tva, prixTVAC: prix * (1 + l.tva),
      remise, prixRemise, prixRemiseTVAC: prixRemise * (1 + l.tva), apresRemise,
      quantite: q, caHT: prixRemise * q, margeTotale: apresRemise.marge * q, variation,
    };
  });

  const paliers = (e.paliers || []).slice().sort((a, b) => a.aPartirDe - b.aPartirDe).map((pa) => ({
    aPartirDe: pa.aPartirDe, remise: pa.remise,
    lignes: lignes.map((l) => ({ nom: l.nom, prix: l.prix * (1 - pa.remise), marge: l.prix * (1 - pa.remise) - l.cout })),
  }));
  paliers.forEach((pa) => pa.lignes.forEach((l) => {
    if (l.marge < 0) warnings.push(`À partir de ${pa.aPartirDe} unités, « ${l.nom} » est vendu sous son coût.`);
  }));
  if (paliers.length) ids.add("PR-07");

  const totalCA = lignes.reduce((s, l) => s + l.caHT, 0);
  const totalMarge = lignes.reduce((s, l) => s + l.margeTotale, 0);
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: { lignes, paliers, totalCA, totalMarge, tauxMarqueGlobal: totalCA > EPS ? totalMarge / totalCA : null },
    assumptions: HYPOTHESES.slice(),
    formulaIds: [...ids].sort(),
    warnings,
    etapes,
  };
}

function r2(x) { return String(Math.round(x * 100) / 100).replace(".", ","); }
