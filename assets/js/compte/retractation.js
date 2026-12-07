// Droit de rétractation (art. VI.47 et VI.61/2 du Code de droit économique) : quels contrats peuvent
// encore être « renoncés » en ligne, et jusqu’à quand. Règles pures, testées dans tests/retractation.test.js.
import { FORMULES, libelleDate, libellePrix } from "./logique.js";

export const DELAI_JOURS = 14;
const NB = " ";

/** Date du calendrier à Bruxelles (AAAA-MM-JJ) pour un instant donné. */
export function dateBruxelles(instant) {
  const d = instant instanceof Date ? instant : new Date(instant);
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Dernier jour du délai : jour de la conclusion + 14 jours (le délai court à partir du lendemain). */
export function finDelai(concluLe) {
  const [a, m, j] = dateBruxelles(concluLe).split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j + DELAI_JOURS)).toISOString().slice(0, 10);
}

export function dansLeDelai(concluLe, maintenant = new Date()) {
  return dateBruxelles(maintenant) <= finDelai(concluLe);
}

/** « 21 décembre 2026 » */
export function jourEnLettres(iso) {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j)).toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** « 7 décembre 2026 à 15 h 42 » (heure de Bruxelles) */
export function horodatageLettres(instant) {
  const d = new Date(instant);
  const jour = d.toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Brussels" });
  const [h, mn] = d.toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Brussels" }).split(":");
  return `${jour} à ${Number(h)}${NB}h${NB}${mn}`;
}

export function libelleInscription(session) {
  return session ? `Inscription : « ${session.titre} » · ${libelleDate(session)}` : "Inscription à une session";
}

export function libelleAdhesion(a) {
  const f = FORMULES[a.formule];
  if (!f) return "Adhésion au Cercle Stell’ A-cademy";
  const prix = a.rythme === "mensuel" ? `${f.mensuel}${NB}€ par mois` : `${f.annuel}${NB}€ par an`;
  return `Adhésion ${f.nom} · ${prix}`;
}

/**
 * Contrats auxquels on peut encore renoncer en ligne : inscriptions actives et adhésion demandée ou active,
 * conclues il y a 14 jours au plus. Les plus récents d’abord.
 */
export function contratsRenoncables({ inscriptions = [], adhesion = null, sessions = {}, maintenant = new Date() } = {}) {
  const liste = [];
  for (const i of inscriptions) {
    if (i.statut !== "inscrite" || !i.cree_le || !dansLeDelai(i.cree_le, maintenant)) continue;
    const s = sessions[i.session_id];
    liste.push({
      sorte: "inscription", id: i.id, libelle: libelleInscription(s), concluLe: i.cree_le, fin: finDelai(i.cree_le),
      montant: Number(i.montant) || 0, detail: Number(i.montant) > 0 ? libellePrix(Number(i.montant)) : "gratuit",
    });
  }
  if (adhesion && adhesion.id && ["demandee", "active"].includes(adhesion.statut) && adhesion.cree_le && dansLeDelai(adhesion.cree_le, maintenant)) {
    liste.push({ sorte: "adhesion", id: adhesion.id, libelle: libelleAdhesion(adhesion), concluLe: adhesion.cree_le, fin: finDelai(adhesion.cree_le), detail: null });
  }
  return liste.sort((a, b) => String(b.concluLe).localeCompare(String(a.concluLe)));
}

/** Vérifie la déclaration avant l’envoi : nom et contrat obligatoires. */
export function erreursDeclaration({ nom = "", contrat = null } = {}) {
  const erreurs = {};
  const n = String(nom).trim();
  if (!n) erreurs.nom = "Indiquez votre nom.";
  else if (n.length > 160) erreurs.nom = "Ce nom est trop long.";
  if (!contrat) erreurs.contrat = "Choisissez le contrat concerné.";
  return erreurs;
}

/** Texte de l’accusé de réception (écran et e-mail). */
export function texteAccuse(r) {
  return [
    `Nous avons bien reçu votre rétractation le ${horodatageLettres(r.recue_le)}.`,
    `Contrat : ${r.libelle}.`,
    `Déclarée par : ${r.nom} (${r.email}).`,
    "Si vous avez déjà payé, vous êtes remboursé·e dans les 14 jours, par virement sur le compte qui a servi au paiement (moins la partie déjà suivie, si la session avait commencé à votre demande).",
  ];
}
