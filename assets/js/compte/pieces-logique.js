// « Mes tickets et factures » : règles, contrôles et fichier du mois (archive .zip + tableau).
// Module pur : aucune dépendance, utilisable dans le navigateur et dans les tests Node.
import { csv } from "./admin-logique.js";

export const CATEGORIES = {
  carburant: "Carburant",
  deplacements: "Déplacements, parking, transports",
  repas: "Repas et restaurant",
  materiel: "Matériel et équipement",
  fournitures: "Fournitures de bureau",
  "telephone-internet": "Téléphone et internet",
  logiciels: "Logiciels et abonnements",
  "loyer-charges": "Loyer et charges",
  formation: "Formation",
  publicite: "Publicité et communication",
  assurances: "Assurances",
  "frais-bancaires": "Frais bancaires",
  "facture-vente": "Facture de vente (que j’ai émise)",
  autre: "Autre",
};
export const COMPTES = { pro: "Compte professionnel", prive: "Compte privé" };
export const TYPES_ACCEPTES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export const TAILLE_MAX = 10 * 1024 * 1024; // 10 Mo (limite de l’espace de stockage)
export const TAILLE_PHOTO_MAX = 1800; // côté le plus long d’une photo réduite, en pixels
const NB = " ";

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const aujourdhuiIso = (d = new Date()) => iso(d);

/** « 2026-12-03 » → « 2026-12 » */
export const moisDe = (jour) => String(jour || "").slice(0, 7);

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
/** « 2026-12 » → « Décembre 2026 » */
export function libelleMois(mois) {
  const m = /^(\d{4})-(\d{2})$/.exec(mois || "");
  if (!m) return String(mois || "");
  const nom = MOIS[Number(m[2]) - 1] || m[2];
  return `${nom.charAt(0).toUpperCase()}${nom.slice(1)} ${m[1]}`;
}
/** « 2026-12-03 » → « 3 décembre 2026 » */
export function libelleJour(jour) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(jour || "");
  return m ? `${Number(m[3])}${NB}${MOIS[Number(m[2]) - 1]} ${m[1]}` : String(jour || "");
}

/** Montant en euros, format belge (« 1 234,50 € »). */
export function montantEuros(n) {
  if (!Number.isFinite(Number(n))) return "—";
  return new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR" }).format(Number(n)).replace(/ /g, NB);
}

/** Lit un montant saisi (« 12,50 », « 1 234.5 », « 12 € ») ; null si vide, NaN si illisible. */
export function lireMontant(texte) {
  const brut = String(texte ?? "").replace(/[\s  €]/g, "");
  if (!brut) return null;
  const n = brut.includes(",") && brut.includes(".") ? brut.replace(/\./g, "").replace(",", ".") : brut.replace(",", ".");
  return /^\d+(\.\d{0,2})?$/.test(n) ? Number(n) : NaN;
}

/**
 * Où en est l’accès de la personne.
 * suivi : { debut, fin } ou null ; adhesion : la dernière adhésion ou null ; profil : « independant », « salarie »…
 * Espace réservé aux indépendants : suivi administratif, ou adhésion Professionnel avec le profil indépendant.
 * @returns {{ etat: 'actif'|'lecture'|'aucun', suivi: boolean, peutAjouter: boolean, effacementLe: string|null }}
 */
export function accesPieces({ suivi = null, adhesion = null, profil = "independant", aujourdhui = aujourdhuiIso() } = {}) {
  const formulePro = !!adhesion && adhesion.formule === "professionnel" && profil === "independant";
  const suiviEnCours = !!suivi && suivi.debut <= aujourdhui && (!suivi.fin || suivi.fin >= aujourdhui);
  const pro = formulePro && adhesion.statut === "active" && (!adhesion.fin || adhesion.fin >= aujourdhui);
  if (suiviEnCours || pro) return { etat: "actif", suivi: suiviEnCours, peutAjouter: true, effacementLe: null };
  const fins = [];
  if (suivi?.fin && suivi.fin < aujourdhui) fins.push(suivi.fin);
  if (formulePro && adhesion.fin && adhesion.fin < aujourdhui && adhesion.debut) fins.push(adhesion.fin);
  if (!fins.length) return { etat: "aucun", suivi: false, peutAjouter: false, effacementLe: null };
  const fin = fins.sort().at(-1);
  const effacement = ajouterMois(fin, 3);
  return effacement >= aujourdhui
    ? { etat: "lecture", suivi: !!suivi, peutAjouter: false, effacementLe: effacement }
    : { etat: "aucun", suivi: false, peutAjouter: false, effacementLe: null };
}

/** « 2026-11-30 » + 3 mois → « 2027-02-28 » (dernier jour du mois si besoin), comme PostgreSQL. */
export function ajouterMois(jour, n) {
  const [a, m, j] = jour.split("-").map(Number);
  const cible = new Date(Date.UTC(a, m - 1 + n, 1));
  const dernier = new Date(Date.UTC(cible.getUTCFullYear(), cible.getUTCMonth() + 1, 0)).getUTCDate();
  cible.setUTCDate(Math.min(j, dernier));
  return cible.toISOString().slice(0, 10);
}

/** Vérifie le fichier choisi (avant réduction d’une photo). */
export function erreurFichier(fichier) {
  if (!fichier) return "Choisissez une photo ou un PDF.";
  const type = String(fichier.type || "").toLowerCase();
  const image = type.startsWith("image/");
  if (!image && type !== "application/pdf") return "Seuls les photos (JPEG, PNG, HEIC…) et les PDF sont acceptés.";
  if (!image && fichier.size > TAILLE_MAX) return "Ce PDF dépasse 10 Mo. Enregistrez-le en taille réduite, puis réessayez.";
  if (image && fichier.size > 40 * 1024 * 1024) return "Cette photo est trop lourde (plus de 40 Mo).";
  return null;
}

/** Vérifie les informations d’une pièce. Renvoie { champ: message }. */
export function erreursPiece(v, aujourdhui = aujourdhuiIso()) {
  const e = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.jour || "")) e.jour = "Indiquez la date du ticket ou de la facture.";
  else if (v.jour < "2000-01-01" || v.jour > ajouterJours(aujourdhui, 31)) e.jour = "Cette date semble incorrecte.";
  const m = typeof v.montant === "number" ? v.montant : lireMontant(v.montant);
  if (m == null) e.montant = "Indiquez le montant total, TVA comprise.";
  else if (Number.isNaN(m) || m < 0 || m >= 1e8) e.montant = "Montant invalide : par exemple 12,50.";
  if (!CATEGORIES[v.categorie]) e.categorie = "Choisissez une catégorie.";
  if (!COMPTES[v.compte]) e.compte = "Indiquez avec quel compte vous avez payé.";
  if (String(v.fournisseur || "").length > 120) e.fournisseur = "120 caractères au maximum.";
  if (String(v.note || "").length > 500) e.note = "500 caractères au maximum.";
  return e;
}

function ajouterJours(jour, n) {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Ligne prête à enregistrer (textes nettoyés, montant en nombre). */
export function lignePiece(v) {
  const propre = (t, max) => String(t || "").replace(/\s+/g, " ").trim().slice(0, max) || null;
  return {
    jour: v.jour,
    montant: typeof v.montant === "number" ? v.montant : lireMontant(v.montant),
    categorie: v.categorie,
    compte: v.compte,
    fournisseur: propre(v.fournisseur, 120),
    note: propre(v.note, 500),
  };
}

const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
/** Chemin du fichier dans l’espace de stockage : « <compte>/<mois>/<id>.<ext> ». */
export const cheminPiece = (utilisateur, id, type, jour) => `${utilisateur}/${moisDe(jour)}/${id}.${EXTENSIONS[type] || "bin"}`;

/** Pièces groupées par mois, du plus récent au plus ancien ; dans un mois, par date décroissante. */
export function parMois(pieces) {
  const groupes = new Map();
  for (const p of [...pieces].sort((a, b) => String(b.jour).localeCompare(String(a.jour)) || String(b.cree_le).localeCompare(String(a.cree_le)))) {
    const m = moisDe(p.jour);
    if (!groupes.has(m)) groupes.set(m, []);
    groupes.get(m).push(p);
  }
  return [...groupes].map(([mois, liste]) => ({
    mois, pieces: liste, total: arrondi(liste.reduce((s, p) => s + Number(p.montant || 0), 0)),
    envoye: liste.length > 0 && liste.every((p) => p.envoye_le), nbEnvoyees: liste.filter((p) => p.envoye_le).length,
  }));
}
const arrondi = (n) => Math.round(n * 100) / 100;

const sansAccents = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Nom du fichier dans l’archive : « 01_2026-12-03_station-x_45-90.jpg ». */
export function nomDansArchive(p, rang) {
  const fournisseur = sansAccents(p.fournisseur || String(CATEGORIES[p.categorie] || "piece").replace(/\s*\(.*\)$/, "")).toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "piece";
  const montant = Number(p.montant || 0).toFixed(2).replace(".", "-");
  return `${String(rang).padStart(2, "0")}_${p.jour}_${fournisseur}_${montant}.${EXTENSIONS[p.type_fichier] || "bin"}`;
}

/** Tableau récapitulatif du mois (CSV pour Excel, « ; »), avec le total. */
export function recapitulatif(pieces, { nom = "" } = {}) {
  const triees = [...pieces].sort((a, b) => String(a.jour).localeCompare(String(b.jour)));
  const lignes = triees.map((p, i) => ({ ...p, rang: i + 1 }));
  const total = arrondi(triees.reduce((s, p) => s + Number(p.montant || 0), 0));
  const colonnes = [
    { titre: "N°", valeur: (p) => p.rang },
    { titre: "Date", valeur: (p) => p.jour },
    { titre: "Fournisseur ou client", valeur: (p) => p.fournisseur || "" },
    { titre: "Catégorie", valeur: (p) => CATEGORIES[p.categorie] || p.categorie },
    { titre: "Montant TVAC (EUR)", valeur: (p) => (p.total ? p.montant : Number(p.montant).toFixed(2).replace(".", ",")) },
    { titre: "Payé avec", valeur: (p) => COMPTES[p.compte] || "" },
    { titre: "Note", valeur: (p) => p.note || "" },
    { titre: "Fichier", valeur: (p) => (p.total ? "" : nomDansArchive(p, p.rang)) },
  ];
  const fin = { rang: "", jour: "", fournisseur: nom ? `Total — ${nom}` : "Total", categorie: "", montant: total.toFixed(2).replace(".", ","), compte: "", note: "", total: true };
  return csv([...lignes, fin], colonnes);
}

/** Nom de l’archive du mois : « tickets-factures_2026-12_gaby-suivi.zip ». */
export function nomArchive(mois, nom = "") {
  const suffixe = sansAccents(nom).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return `tickets-factures_${mois}${suffixe ? `_${suffixe}` : ""}.zip`;
}

// --- Archive .zip (fichiers rangés tels quels, sans compression : les photos et PDF le sont déjà) ---------
let TABLE_CRC = null;
/** CRC-32 (somme de contrôle exigée par le format zip). */
export function crc32(octets) {
  if (!TABLE_CRC) {
    TABLE_CRC = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      TABLE_CRC[n] = c >>> 0;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < octets.length; i++) crc = TABLE_CRC[(crc ^ octets[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

/**
 * Crée une archive .zip. fichiers : [{ nom, octets: Uint8Array }]. Renvoie un Uint8Array.
 * Noms en UTF-8 (drapeau 11), date fixe du jour, méthode « stockée ».
 */
export function creerZip(fichiers, date = new Date()) {
  const enc = new TextEncoder();
  const heureDos = ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) | ((date.getSeconds() / 2) & 31);
  const jourDos = (((date.getFullYear() - 1980) & 127) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31);
  const locaux = [];
  const centraux = [];
  let decalage = 0;
  for (const f of fichiers) {
    const nom = enc.encode(f.nom);
    const data = f.octets;
    const crc = crc32(data);
    const entete = new DataView(new ArrayBuffer(30));
    entete.setUint32(0, 0x04034b50, true); entete.setUint16(4, 20, true); entete.setUint16(6, 0x0800, true);
    entete.setUint16(8, 0, true); entete.setUint16(10, heureDos, true); entete.setUint16(12, jourDos, true);
    entete.setUint32(14, crc, true); entete.setUint32(18, data.length, true); entete.setUint32(22, data.length, true);
    entete.setUint16(26, nom.length, true); entete.setUint16(28, 0, true);
    locaux.push(new Uint8Array(entete.buffer), nom, data);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true); central.setUint16(4, 20, true); central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true); central.setUint16(10, 0, true); central.setUint16(12, heureDos, true);
    central.setUint16(14, jourDos, true); central.setUint32(16, crc, true); central.setUint32(20, data.length, true);
    central.setUint32(24, data.length, true); central.setUint16(28, nom.length, true);
    central.setUint32(42, decalage, true);
    centraux.push(new Uint8Array(central.buffer), nom);
    decalage += 30 + nom.length + data.length;
  }
  const tailleCentrale = centraux.reduce((s, b) => s + b.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleCentrale, true); fin.setUint32(16, decalage, true);
  const morceaux = [...locaux, ...centraux, new Uint8Array(fin.buffer)];
  const total = new Uint8Array(morceaux.reduce((s, b) => s + b.length, 0));
  let pos = 0;
  for (const b of morceaux) { total.set(b, pos); pos += b.length; }
  return total;
}

/** Fichiers de l’archive du mois : le tableau récapitulatif puis les pièces (octets fournis par lecture). */
export async function fichiersDuMois(pieces, lire, { nom = "" } = {}) {
  const triees = [...pieces].sort((a, b) => String(a.jour).localeCompare(String(b.jour)));
  const fichiers = [{ nom: "recapitulatif.csv", octets: new TextEncoder().encode(recapitulatif(triees, { nom })) }];
  for (const [i, p] of triees.entries()) fichiers.push({ nom: nomDansArchive(p, i + 1), octets: await lire(p) });
  return fichiers;
}

/** Dimensions d’une photo réduite (côté le plus long ≤ TAILLE_PHOTO_MAX). */
export function dimensionsReduites(l, h, max = TAILLE_PHOTO_MAX) {
  const k = Math.min(1, max / Math.max(l, h));
  return { l: Math.max(1, Math.round(l * k)), h: Math.max(1, Math.round(h * k)) };
}

/** « 1,2 Mo », « 340 ko » */
export function libelleTaille(octets) {
  if (octets >= 1024 * 1024) return `${(octets / 1024 / 1024).toFixed(1).replace(".", ",")}${NB}Mo`;
  return `${Math.max(1, Math.round(octets / 1024))}${NB}ko`;
}

/** Résumé d’un ensemble de pièces : nombre, total, part pro/privé, totaux par catégorie (du plus grand au plus petit). */
export function resumePieces(pieces) {
  const somme = (liste) => arrondi(liste.reduce((s, p) => s + Number(p.montant || 0), 0));
  const parCat = new Map();
  for (const p of pieces) parCat.set(p.categorie, (parCat.get(p.categorie) || 0) + Number(p.montant || 0));
  return {
    nb: pieces.length,
    total: somme(pieces),
    pro: somme(pieces.filter((p) => p.compte === "pro")),
    prive: somme(pieces.filter((p) => p.compte === "prive")),
    categories: [...parCat].map(([categorie, total]) => ({ categorie, libelle: CATEGORIES[categorie] || categorie, total: arrondi(total) }))
      .sort((a, b) => b.total - a.total || a.libelle.localeCompare(b.libelle, "fr")),
  };
}

/** Recherche dans le fournisseur, la note, la catégorie et le montant (sans tenir compte des accents ni des majuscules). */
export function chercherPieces(pieces, texte) {
  const mots = sansAccents(texte).toLowerCase().split(/\s+/).filter(Boolean);
  if (!mots.length) return [...pieces];
  return pieces.filter((p) => {
    const botte = sansAccents([p.fournisseur, p.note, CATEGORIES[p.categorie], COMPTES[p.compte], Number(p.montant || 0).toFixed(2).replace(".", ","), p.jour].join(" ")).toLowerCase();
    return mots.every((m) => botte.includes(m));
  }).sort((a, b) => String(b.jour).localeCompare(String(a.jour)));
}

/** « 2026-12 » → « Déc. 2026 » (court, pour les boutons de mois). */
export function moisCourt(mois) {
  const COURTS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];
  const m = /^(\d{4})-(\d{2})$/.exec(mois || "");
  return m ? `${COURTS[Number(m[2]) - 1]} ${m[1]}` : String(mois || "");
}

/** Une miniature valide : image JPEG en data URL, 30 000 caractères au plus. */
export const miniatureValide = (m) => typeof m === "string" && m.length <= 30000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(m);
export const TAILLE_MINIATURE = 120;
