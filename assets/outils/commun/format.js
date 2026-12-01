// Stell’ A-cademy — formats numériques communs aux outils (format belge, euro).
// Module pur : aucune dépendance, utilisable dans le navigateur et dans les tests Node.

const LOCALE = "fr-BE";

const fmtEuro = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "EUR" });
const fmtPourcent = new Intl.NumberFormat(LOCALE, { style: "percent", minimumFractionDigits: 0, maximumFractionDigits: 2 });

/**
 * Montant en euros, 2 décimales (arrondi d'affichage uniquement).
 * @param {number} valeur
 * @returns {string}
 */
export function euros(valeur) {
  if (!Number.isFinite(valeur)) return "—";
  return fmtEuro.format(valeur).replace(/ /g, " ");
}

/**
 * Nombre avec au plus `decimales` décimales.
 * @param {number} valeur
 * @param {number} [decimales]
 * @returns {string}
 */
export function nombre(valeur, decimales = 2) {
  if (!Number.isFinite(valeur)) return "—";
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: decimales })
    .format(valeur).replace(/ /g, " ");
}

/**
 * Pourcentage à partir d'une fraction (0,4 → « 40 % »).
 * @param {number} fraction
 * @returns {string}
 */
export function pourcent(fraction) {
  if (!Number.isFinite(fraction)) return "—";
  return fmtPourcent.format(fraction).replace(/ /g, " ");
}

/**
 * Lit un nombre saisi par l'utilisateur : accepte la virgule ou le point décimal,
 * les espaces de milliers et le symbole €. Renvoie null si le champ est vide,
 * NaN si la saisie n'est pas un nombre.
 * @param {string} texte
 * @returns {number|null}
 */
export function lireNombre(texte) {
  const brut = String(texte ?? "").replace(/[\s  €%]/g, "");
  if (brut === "") return null;
  let normalise = brut;
  if (brut.includes(",") && brut.includes(".")) {
    // « 1.234,56 » → 1234.56
    normalise = brut.replace(/\./g, "").replace(",", ".");
  } else {
    normalise = brut.replace(",", ".");
  }
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(normalise)) return NaN;
  return Number(normalise);
}
