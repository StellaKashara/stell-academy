// Stell’ A-cademy — moteur « Stell’ Quote » (H3) : devis commerciaux uniquement.
// Ce n'est pas une facture ; aucune tenue comptable. Les taux de TVA sont saisis par l'utilisateur.
export const VERSION_MOTEUR = "quote 1.0.0";
export const MAX_LIGNES = 40;
export const STATUTS = { brouillon: "Brouillon", envoye: "Envoyé", accepte: "Accepté", refuse: "Refusé", expire: "Expiré" };

export const FORMULES = {
  "QT-01": { nom: "Total d’une ligne HT", formule: "HT = quantité × prix unitaire × (1 − remise)", explication: "La remise est un pourcentage propre à la ligne." },
  "QT-02": { nom: "TVA", formule: "TVA = Σ HT de la ligne × taux saisi", explication: "Le taux de TVA est celui que vous indiquez ; vérifiez-le pour votre situation." },
  "QT-03": { nom: "Total TTC et reste à payer", formule: "TTC = HT + TVA ; reste = TTC − acompte", explication: "L’acompte est celui que vous demandez au client." },
};

const ok = (x) => typeof x === "number" && Number.isFinite(x);
const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100 || 0;

/** Numéro de devis : préfixe-année-séquence sur 3 chiffres (ex. DEV-2026-001). */
export function numero(prefixe, annee, sequence) {
  const p = String(prefixe || "DEV").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 12) || "DEV";
  return `${p}-${annee}-${String(Math.max(1, Math.trunc(sequence) || 1)).padStart(3, "0")}`;
}

/** Statut affiché : un devis envoyé dont la validité est dépassée apparaît « expiré ». */
export function statutEffectif(statut, dateValidite, aujourdhui) {
  if (statut === "envoye" && dateValidite && aujourdhui && dateValidite < aujourdhui) return "expire";
  return STATUTS[statut] ? statut : "brouillon";
}

/** lignes : [{ designation, type: 'produit'|'service', quantite, prix, remise (fraction), tva (fraction) }], acompte (montant) */
export function calculer({ lignes = [], acompte = 0 }) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  const utiles = lignes.filter((l) => String(l.designation || "").trim() || l.quantite || l.prix);
  if (!utiles.length) err("lignes", "Ajoutez au moins une ligne.");
  if (utiles.length > MAX_LIGNES) err("lignes", `Maximum ${MAX_LIGNES} lignes.`);
  lignes.forEach((l, i) => {
    if (!utiles.includes(l)) return;
    if (!ok(l.quantite) || l.quantite <= 0) err(`lignes.${i}.quantite`, "Quantité supérieure à zéro.");
    if (!ok(l.prix) || l.prix < 0) err(`lignes.${i}.prix`, "Prix positif (0 accepté).");
    if (!ok(l.remise) || l.remise < 0 || l.remise > 1) err(`lignes.${i}.remise`, "Remise entre 0 et 100 %.");
    if (!ok(l.tva) || l.tva < 0 || l.tva > 1) err(`lignes.${i}.tva`, "Taux de TVA entre 0 et 100 %.");
  });
  if (!ok(acompte) || acompte < 0) err("acompte", "Acompte positif (0 accepté).");
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const res = utiles.map((l) => {
    const brut = l.quantite * l.prix;
    const ht = r2(brut * (1 - l.remise));
    return { ...l, brut: r2(brut), remiseMontant: r2(brut - ht), ht, tvaMontant: r2(ht * l.tva) };
  });
  const parTaux = {};
  for (const l of res) { const k = String(l.tva); parTaux[k] = parTaux[k] || { taux: l.tva, base: 0, tva: 0 }; parTaux[k].base = r2(parTaux[k].base + l.ht); parTaux[k].tva = r2(parTaux[k].tva + l.tvaMontant); }
  const ht = r2(res.reduce((s, l) => s + l.ht, 0));
  const tva = r2(Object.values(parTaux).reduce((s, t) => s + t.tva, 0));
  const ttc = r2(ht + tva);
  const warnings = [];
  if (acompte > ttc) warnings.push("L’acompte dépasse le total du devis.");
  return {
    ok: true, engineVersion: VERSION_MOTEUR,
    output: { lignes: res, parTaux: Object.values(parTaux).sort((a, b) => a.taux - b.taux), ht, tva, ttc, remises: r2(res.reduce((s, l) => s + l.remiseMontant, 0)), acompte: r2(acompte), reste: r2(ttc - acompte) },
    formulaIds: ["QT-01", "QT-02", "QT-03"], warnings,
  };
}
