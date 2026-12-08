// Mon espace : carte « À faire », agenda (.ics et Google), carte de membre et attestations.
// Règles pures, testées dans tests/suivi.test.js.
import { FORMULES, libelleDate, libellePrix } from "./logique.js";

const NB = "\u00a0";
const JOUR = 86400000;

/** Date du jour à Bruxelles, « AAAA-MM-JJ ». */
export function aujourdhuiBruxelles(maintenant = new Date()) {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit" }).format(maintenant);
}
const ecartJours = (de, a) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / JOUR);

/** « aujourd’hui », « demain », « dans 3 jours ». */
export function dansCombien(jours) {
  if (jours <= 0) return "aujourd’hui";
  if (jours === 1) return "demain";
  return `dans ${jours}${NB}jours`;
}

export const AVANTAGES = {
  etudiant: ["Rencontres réseau gratuites", "1 atelier pitch offert", "−20 % sur les ateliers du pôle 1"],
  professionnel: ["Rencontres réseau gratuites", "1 mise en relation offerte", "Recommandations", "−20 % sur les ateliers"],
  entreprise: ["Jusqu’à 3 personnes", "3 mises en relation", "Visibilité", "−20 % sur les ateliers et les événements"],
};

/**
 * Ce qui attend la personne, du plus urgent au moins urgent.
 * Renvoie [{ cle, texte, ancre }].
 */
export function aFaire({ inscriptions = [], sessions = {}, nonLus = 0, adhesion = null, maintenant = new Date() } = {}) {
  const auj = aujourdhuiBruxelles(maintenant);
  const liste = [];
  const actives = inscriptions.filter((i) => i.statut === "inscrite" && sessions[i.session_id] && sessions[i.session_id].date >= auj);
  for (const i of actives) {
    const s = sessions[i.session_id];
    const j = ecartJours(auj, s.date);
    if (j <= 7) liste.push({ cle: `bientot-${i.id}`, ordre: j, texte: `« ${s.titre} » : ${dansCombien(j)}${s.debut ? ` à ${s.debut.replace(":", `${NB}h${NB}`).replace(`${NB}h${NB}00`, `${NB}h`)}` : ""}.`, ancre: "#inscriptions" });
  }
  if (nonLus > 0) liste.push({ cle: "messages", ordre: 0.5, texte: nonLus > 1 ? `${nonLus} nouvelles réponses dans vos messages.` : "1 nouvelle réponse dans vos messages.", ancre: "#messages" });
  for (const i of actives) {
    if (i.paiement !== "a_payer" || !(Number(i.montant) > 0)) continue;
    const s = sessions[i.session_id];
    liste.push({ cle: `paiement-${i.id}`, ordre: 10, texte: `Paiement en attente pour « ${s.titre} » (${libellePrix(Number(i.montant))}).`, ancre: "#inscriptions" });
  }
  if (adhesion) {
    if (adhesion.statut === "demandee" && adhesion.paiement === "a_payer") {
      liste.push({ cle: "adhesion-paiement", ordre: 11, texte: "Votre adhésion attend son paiement pour être activée.", ancre: "#adhesion" });
    } else if (adhesion.statut === "active" && adhesion.fin) {
      const j = ecartJours(auj, adhesion.fin);
      if (j >= 0 && j <= 30) liste.push({ cle: "adhesion-fin", ordre: 12, texte: `Votre adhésion se termine ${dansCombien(j)} : pensez à la renouveler.`, ancre: "#adhesion" });
    }
  }
  return liste.sort((a, b) => a.ordre - b.ordre).map(({ ordre, ...x }) => x);
}

// --- Agenda ---------------------------------------------------------------------------------------
/** Décalage de Bruxelles (en minutes) à une date donnée, heure d’été comprise. */
function decalageBruxelles(instantUtc) {
  const t = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Brussels", timeZoneName: "shortOffset" })
    .formatToParts(instantUtc).find((p) => p.type === "timeZoneName")?.value || "GMT+1";
  const m = /GMT([+-]\d+)(?::(\d+))?/.exec(t);
  return m ? Number(m[1]) * 60 + Math.sign(Number(m[1])) * Number(m[2] || 0) : 60;
}
/** « 2027-02-06 » + « 10:00 » (heure de Bruxelles) → « 20270206T090000Z ». */
export function versUtc(date, heure) {
  const [a, mo, j] = date.split("-").map(Number);
  const [h, mi] = heure.split(":").map(Number);
  const approx = new Date(Date.UTC(a, mo - 1, j, h, mi));
  const vrai = new Date(approx.getTime() - decalageBruxelles(approx) * 60000);
  return vrai.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
const jourIcs = (date, plus = 0) => new Date(Date.parse(`${date}T12:00:00Z`) + plus * JOUR).toISOString().slice(0, 10).replace(/-/g, "");
const echapperIcs = (t) => String(t || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

function plage(s) {
  if (s.debut) {
    const debut = versUtc(s.date, s.debut);
    const fin = versUtc(s.date, s.fin || `${String(Number(s.debut.slice(0, 2)) + 1).padStart(2, "0")}${s.debut.slice(2)}`);
    return { debut, fin, journee: false };
  }
  return { debut: jourIcs(s.date), fin: jourIcs(s.date, 1), journee: true };
}

/** Contenu d’un fichier .ics (iPhone, Outlook…) pour une session, avec un rappel la veille. */
export function fichierIcs(s, { maintenant = new Date(), lien = "" } = {}) {
  const { debut, fin, journee } = plage(s);
  const description = [
    `${libelleDate(s)}.`,
    s.debut ? "" : "Séance sur rendez-vous : l’heure sera fixée ensemble.",
    lien ? `Mon espace : ${lien}` : "",
  ].filter(Boolean).join("\n");
  const lignes = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Stell A-cademy//Mon espace//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${s.id}@stellacademy.com`,
    `DTSTAMP:${maintenant.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
    journee ? `DTSTART;VALUE=DATE:${debut}` : `DTSTART:${debut}`,
    journee ? `DTEND;VALUE=DATE:${fin}` : `DTEND:${fin}`,
    `SUMMARY:${echapperIcs(`${s.titre} — Stell’ A-cademy`)}`,
    `DESCRIPTION:${echapperIcs(description)}`,
    s.lieu ? `LOCATION:${echapperIcs(s.lieu)}` : null,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${echapperIcs(s.titre)}`, "TRIGGER:-P1D", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].filter(Boolean);
  return lignes.join("\r\n") + "\r\n";
}

/** Lien « Ajouter à Google Agenda ». */
export function lienGoogleAgenda(s, { lien = "" } = {}) {
  const { debut, fin } = plage(s);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `${s.titre} — Stell’ A-cademy`,
    dates: `${debut}/${fin}`,
    details: `${libelleDate(s)}.${lien ? `\nMon espace : ${lien}` : ""}`,
    ctz: "Europe/Brussels",
  });
  if (s.lieu) p.set("location", s.lieu);
  return `https://calendar.google.com/calendar/render?${p}`;
}

// --- Attestations -----------------------------------------------------------------------------------
/** L’attestation n’est proposée qu’après la session, si l’administratrice a noté la présence. */
export function attestationDisponible(i, s, maintenant = new Date()) {
  return Boolean(i && s && i.statut === "inscrite" && i.present === true && s.date < aujourdhuiBruxelles(maintenant));
}

/** Durée lisible d’une session (« 3 heures », « 1 h 30 »), ou null. */
export function dureeSession(s) {
  if (!s.debut || !s.fin) return null;
  const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const d = min(s.fin) - min(s.debut);
  if (!(d > 0)) return null;
  const h = Math.floor(d / 60), m = d % 60;
  if (!m) return `${h}${NB}heure${h > 1 ? "s" : ""}`;
  return `${h}${NB}h${NB}${String(m).padStart(2, "0")}`;
}

/** Contenu de l’attestation (pour creerPDF). */
export function documentAttestation({ prenom, nom, session, numero }) {
  const duree = dureeSession(session);
  return {
    titre: "Attestation de participation",
    date: new Date().toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" }),
    blocs: [
      { type: "intertitre", texte: "Attestation de participation" },
      { type: "texte", texte: `Stell’ A-cademy atteste que ${prenom} ${nom} a participé à la session suivante :` },
      { type: "encadre", texte: `« ${session.titre} » · ${libelleDate(session)}${session.lieu ? ` · ${session.lieu}` : ""}${duree ? ` · durée : ${duree}` : ""}` },
      { type: "texte", texte: "Cette attestation est délivrée pour servir et valoir ce que de droit." },
      { type: "filet" },
      { type: "note", texte: `Référence : ${numero}` },
      { type: "fort", texte: "Pour Stell’ A-cademy" },
      { type: "texte", texte: "contact@stellacademy.com" },
    ],
    pied: "Attestation délivrée par Stell’ A-cademy.",
  };
}

export const libelleFormule = (a) => FORMULES[a?.formule]?.nom || "Membre";

// --- Virement ------------------------------------------------------------------------------------
/**
 * Communication structurée belge (+++123/4567/89012+++) propre à une inscription ou une adhésion :
 * 10 chiffres tirés de l’identifiant, puis 2 chiffres de contrôle (reste de la division par 97, 97 si 0).
 */
export function communicationStructuree(id) {
  const hex = String(id).replace(/[^0-9a-f]/gi, "") || "0";
  let n = 0n;
  for (const c of hex) n = (n * 16n + BigInt(parseInt(c, 16))) % 10000000000n;
  const base = n.toString().padStart(10, "0");
  const controle = Number(n % 97n) || 97;
  const chiffres = base + String(controle).padStart(2, "0");
  return `+++${chiffres.slice(0, 3)}/${chiffres.slice(3, 7)}/${chiffres.slice(7)}+++`;
}
export function communicationValide(texte) {
  const c = String(texte).replace(/\D/g, "");
  if (c.length !== 12) return false;
  const reste = Number(BigInt(c.slice(0, 10)) % 97n) || 97;
  return reste === Number(c.slice(10));
}
