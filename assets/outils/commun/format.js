// Stell’ A-cademy — formats numériques communs aux outils (format belge ; euro par défaut).
// Module pur : aucune dépendance, utilisable dans le navigateur et dans les tests Node.
// Les simulateurs de budget peuvent afficher une autre monnaie (definirMonnaie) : aucune conversion n'est faite,
// seuls le symbole et le nombre de décimales changent. Les outils à règles belges restent en euros.

const LOCALE = "fr-BE";

let monnaie = "EUR";
const formats = new Map();
function formatMonnaie(code) {
  if (!formats.has(code)) formats.set(code, new Intl.NumberFormat(LOCALE, { style: "currency", currency: code }));
  return formats.get(code);
}

/** Code ISO 4217 valide (trois lettres majuscules, connu du navigateur) ? */
export function monnaieValide(code) {
  if (typeof code !== "string" || !/^[A-Z]{3}$/.test(code)) return false;
  try { formatMonnaie(code); return true; } catch { return false; }
}

/** Choisit la monnaie d'affichage des montants (euro si le code est invalide). Renvoie le code retenu. */
export function definirMonnaie(code) {
  monnaie = monnaieValide(code) ? code : "EUR";
  return monnaie;
}

/** Code de la monnaie d'affichage actuelle. */
export function monnaieActive() {
  return monnaie;
}

/** Symbole de la monnaie, tel qu'il s'affiche à côté d'un montant (« € », « $US », « F CFA », « CDF »…). */
export function symboleMonnaie(code = monnaie) {
  if (!monnaieValide(code)) return "€";
  const part = formatMonnaie(code).formatToParts(1).find((x) => x.type === "currency");
  return part ? part.value : code;
}

/** Remplace le symbole € d'un texte par celui de la monnaie choisie (texte inchangé en euros). */
export function adapterMonnaie(texte) {
  const t = String(texte ?? "");
  return monnaie === "EUR" ? t : t.replace(/€/g, symboleMonnaie());
}
const fmtPourcent = new Intl.NumberFormat(LOCALE, { style: "percent", minimumFractionDigits: 0, maximumFractionDigits: 2 });

/**
 * Montant dans la monnaie d'affichage (euro par défaut) ; arrondi d'affichage uniquement.
 * @param {number} valeur
 * @returns {string}
 */
export function euros(valeur) {
  if (!Number.isFinite(valeur)) return "—";
  return formatMonnaie(monnaie).format(valeur).replace(/ /g, " ");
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
 * les espaces de milliers et un symbole monétaire (€, $…). Renvoie null si le champ est vide,
 * NaN si la saisie n'est pas un nombre.
 * @param {string} texte
 * @returns {number|null}
 */
export function lireNombre(texte) {
  const brut = String(texte ?? "").replace(/[\s  €%]|\p{Sc}/gu, "");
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
