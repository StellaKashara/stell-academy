// Espace admin : règles pures (sans navigateur ni réseau), testées par tests/admin.test.js.

const NB = "\u00a0";

/** Date de fin d’une adhésion validée aujourd’hui : +1 mois ou +1 an, moins un jour. */
export function finAdhesion(debut, rythme) {
  const [a, m, j] = debut.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  if (rythme === "mensuel") d.setUTCMonth(d.getUTCMonth() + 1);
  else d.setUTCFullYear(d.getUTCFullYear() + 1);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export const aujourdhui = (date = new Date()) => {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 10);
};

/** Nom affiché d’un compte : « Prénom Nom », sinon l’e-mail, sinon « Compte supprimé ». */
export function nomCompte(c) {
  if (!c) return "Compte supprimé";
  const nom = [c.prenom, c.nom].filter(Boolean).join(" ").trim();
  return nom || c.email || "Compte sans nom";
}

/** Inscrits actifs d’une session, avec leur compte, triés par nom. */
export function inscritsDe(sessionId, inscriptions, comptesParId) {
  return inscriptions
    .filter((i) => i.session_id === sessionId && i.statut === "inscrite")
    .map((i) => ({ ...i, compte: comptesParId[i.utilisateur] || null }))
    .sort((x, y) => nomCompte(x.compte).localeCompare(nomCompte(y.compte), "fr"));
}

/** Chiffres de la vue d’ensemble. */
export function resume({ comptes = [], sessions = [], inscriptions = [], adhesions = [], demandes = [] }, jour = aujourdhui()) {
  const actives = inscriptions.filter((i) => i.statut === "inscrite");
  const aVenir = new Set(sessions.filter((s) => s.date >= jour).map((s) => s.id));
  const aPayer = actives.filter((i) => i.paiement === "a_payer");
  return {
    comptes: comptes.length,
    nouveaux7j: comptes.filter((c) => c.cree_le && (Date.parse(jour) - Date.parse(c.cree_le.slice(0, 10))) / 864e5 <= 7).length,
    inscriptionsAVenir: actives.filter((i) => aVenir.has(i.session_id)).length,
    aPayer: aPayer.length,
    montantAPayer: aPayer.reduce((t, i) => t + (Number(i.montant) || 0), 0),
    adhesionsEnAttente: adhesions.filter((a) => a.statut === "demandee").length,
    membresActifs: adhesions.filter((a) => a.statut === "active" && (!a.fin || a.fin >= jour)).length,
    demandesNouvelles: demandes.filter((d) => d.statut === "nouvelle").length,
  };
}

/** Contrôle du formulaire « session » ; renvoie { erreurs, ligne } prête pour la base. */
export function verifierSession(v) {
  const erreurs = {};
  const texte = (x) => (x == null ? "" : String(x).trim());
  const nombre = (x) => (texte(x) === "" ? null : Number(texte(x).replace(",", ".")));
  const ligne = {
    titre: texte(v.titre), format: texte(v.format), lieu: texte(v.lieu) || null,
    jour: texte(v.jour), debut: texte(v.debut) || null, fin: texte(v.fin) || null,
    places: nombre(v.places), prix: nombre(v.prix),
    prix_membre: nombre(v.prix_membre), prix_etudiant: nombre(v.prix_etudiant),
    publiee: v.publiee === true || v.publiee === "on" || v.publiee === "true",
  };
  if (v.pole != null) ligne.pole = Number(v.pole);
  if (!ligne.titre) erreurs.titre = "Indiquez le titre.";
  if (!ligne.format) erreurs.format = "Indiquez le format (atelier, rencontre…).";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ligne.jour)) erreurs.jour = "Choisissez la date.";
  if ((ligne.debut && !ligne.fin) || (!ligne.debut && ligne.fin)) erreurs.fin = "Indiquez le début et la fin, ou aucun des deux (sur rendez-vous).";
  else if (ligne.debut && ligne.fin && ligne.fin <= ligne.debut) erreurs.fin = "La fin doit être après le début.";
  if (!Number.isInteger(ligne.places) || ligne.places < 0) erreurs.places = "Nombre de places entier (0 ou plus).";
  for (const cle of ["prix", "prix_membre", "prix_etudiant"]) {
    const n = ligne[cle];
    if (cle === "prix" && n == null) { erreurs.prix = "Indiquez le prix (0 si gratuit)."; continue; }
    if (n != null && (!Number.isFinite(n) || n < 0)) erreurs[cle] = "Montant positif, par exemple 45 ou 12,50.";
  }
  if (v.pole != null && !(ligne.pole >= 1 && ligne.pole <= 6)) erreurs.pole = "Choisissez le pôle.";
  return { erreurs, ligne };
}

/** Identifiant d’une nouvelle session : « 2027-03-06-p1-titre-court ». */
export function idSession({ jour, pole, titre }) {
  const mot = String(titre || "session").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").filter((m) => m.length > 2).slice(0, 2).join("-") || "session";
  return `${jour}-p${pole}-${mot}`;
}

/** Export CSV (séparateur « ; » pour Excel en français), avec protection contre les formules. */
export function csv(lignes, colonnes) {
  const cellule = (x) => {
    let t = x == null ? "" : String(x);
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const entete = colonnes.map((c) => cellule(c.titre)).join(";");
  return "﻿" + [entete, ...lignes.map((l) => colonnes.map((c) => cellule(c.valeur(l))).join(";"))].join("\r\n");
}

export const STATUT_PAIEMENT = { a_payer: "À payer", paye: "Payé", offert: "Offert" };
export const STATUT_DEMANDE = { nouvelle: "Nouvelle", en_cours: "En cours", traitee: "Traitée" };
export const SORTE_DEMANDE = { contact: "Contact", devis: "Demande de devis", consultation: "Consultation découverte", outil: "Question sur un outil" };

export const STATUT_ADHESION = { demandee: "Demandée", active: "Active", expiree: "Expirée", annulee: "Annulée" };

/** « 3/12 inscrits » */
export const libelleRemplissage = (inscrits, places) => `${inscrits}/${places}${NB}inscrit${inscrits > 1 ? "s" : ""}`;
