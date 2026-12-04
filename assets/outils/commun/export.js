// Stell’ A-cademy — exports communs (CSV pour Excel, calendrier ICS, Word, brouillon JSON).
// Tout est produit dans le navigateur : rien n'est envoyé.

/** CSV lisible par Excel en français : séparateur « ; », BOM UTF-8, guillemets échappés. */
export function csv(lignes) {
  const cell = (v) => {
    const s = v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + lignes.map((l) => l.map(cell).join(";")).join("\r\n") + "\r\n";
}

const echapperICS = (t) => String(t ?? "").replace(/\\/g, "\\\\").replace(/[;,]/g, (c) => "\\" + c).replace(/\r?\n/g, "\\n");
/** Coupe les lignes ICS à 75 octets (RFC 5545). */
function plier(ligne) {
  const enc = new TextEncoder();
  if (enc.encode(ligne).length <= 75) return ligne;
  const morceaux = [];
  let courant = "";
  for (const c of ligne) {
    const limite = morceaux.length ? 74 : 75;
    if (enc.encode(courant + c).length > limite) { morceaux.push(courant); courant = c; } else courant += c;
  }
  morceaux.push(courant);
  return morceaux.join("\r\n ");
}

/**
 * Calendrier ICS d'événements « journée entière » (pas de fuseau : la date reste la même partout).
 * evenements : [{ date: 'AAAA-MM-JJ', titre, description?, rappelJours? }]
 * rappelJours (entier de 0 à 60) : rappel facultatif choisi par l'utilisateur, n jours avant (alarme de l'agenda).
 */
export function ics(evenements, produit = "Stell’ A-cademy") {
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//Stell’ A-cademy//${echapperICS(produit)}//FR`, "CALSCALE:GREGORIAN"];
  const stamp = "20260101T000000Z";
  evenements.forEach((e, i) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || "")) return;
    const d = e.date.replace(/-/g, "");
    const lendemain = new Date(Date.UTC(+e.date.slice(0, 4), +e.date.slice(5, 7) - 1, +e.date.slice(8, 10) + 1)).toISOString().slice(0, 10).replace(/-/g, "");
    L.push("BEGIN:VEVENT", `UID:stell-${d}-${i}@stell-academy`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${lendemain}`, `SUMMARY:${echapperICS(e.titre)}`);
    if (e.description) L.push(`DESCRIPTION:${echapperICS(e.description)}`);
    if (Number.isInteger(e.rappelJours) && e.rappelJours >= 0 && e.rappelJours <= 60) {
      L.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${echapperICS(e.titre)}`, `TRIGGER:-P${e.rappelJours}D`, "END:VALARM");
    }
    L.push("END:VEVENT");
  });
  L.push("END:VCALENDAR");
  return L.map(plier).join("\r\n") + "\r\n";
}

/** Document Word (HTML compatible Word) à partir d'un fragment HTML déjà échappé. */
export function word(titre, corpsHTML) {
  return "﻿" + `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${String(titre).replace(/[<>&]/g, "")}</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px;vertical-align:top}h1,h3{font-size:20pt}h2,h4{font-size:14pt;margin-top:18pt}h5{font-size:11pt;margin-bottom:0}.visuellement-cache{display:none}</style></head><body>${corpsHTML}</body></html>`;
}

/** Brouillon JSON : format nommé et versionné, relu ensuite par le nettoyeur propre à chaque outil. */
export function brouillon(format, version, donnees) {
  return JSON.stringify({ format, version, date: new Date().toISOString().slice(0, 10), donnees }, null, 2);
}
export function lireBrouillon(texte, format, version) {
  let o;
  try { o = JSON.parse(texte); } catch { return { ok: false, message: "Ce fichier n'est pas un brouillon lisible." }; }
  if (!o || o.format !== format || o.version !== version || typeof o.donnees !== "object" || !o.donnees) return { ok: false, message: "Ce fichier n'est pas un brouillon de cet outil." };
  return { ok: true, donnees: o.donnees };
}

/** Nettoyeurs pour les brouillons importés. */
export const texte = (x, max = 2000) => (typeof x === "string" ? x.slice(0, max) : "");
export const nombreSur = (x, defaut = 0) => (typeof x === "number" && Number.isFinite(x) ? x : defaut);
export const liste = (x, max) => (Array.isArray(x) ? x.slice(0, max) : []);

// Aperçu Claude (page affichée dans un cadre) : le téléchargement direct y est bloqué,
// on passe alors par la capacité « downloads » de la plateforme, chargée en avance.
const dansCadre = (() => { try { return window.self !== window.top; } catch { return true; } })();
let plateforme = null;
try { if (dansCadre && window.claude && typeof window.claude.use === "function") window.claude.use("downloads").then((d) => { plateforme = d; }).catch(() => {}); } catch { /* hors aperçu */ }

/** Téléchargement côté navigateur. */
export function telecharger(nom, contenu, type) {
  if (dansCadre && plateforme) { plateforme.save({ filename: nom, data: new Blob([contenu], { type }) }).catch(() => {}); return; }
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const aujourdhui = () => new Date().toISOString().slice(0, 10);

/**
 * Brancher les boutons « Télécharger mon brouillon » / « Reprendre un brouillon » d'une page.
 * nettoyer(donnees) doit renvoyer des données sûres (ou null si inutilisables).
 */
export function brancherBrouillon({ format, version, nomFichier, lire, ecrire, nettoyer, apres }) {
  const info = document.getElementById("brouillon-info");
  document.getElementById("telecharger").addEventListener("click", () => {
    telecharger(`${nomFichier}-brouillon-${aujourdhui()}.json`, brouillon(format, version, lire()), "application/json");
    info.textContent = "Brouillon téléchargé : gardez ce fichier pour reprendre votre travail plus tard.";
  });
  document.getElementById("reprendre").addEventListener("change", async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = "";
    if (!f) return;
    if (f.size > 1000000) { info.textContent = "Fichier trop volumineux pour un brouillon."; return; }
    const r = lireBrouillon(await f.text(), format, version);
    const d = r.ok ? nettoyer(r.donnees) : null;
    if (!d) { info.textContent = r.message || "Ce brouillon est illisible."; return; }
    ecrire(d);
    if (apres) apres();
    info.textContent = "Brouillon repris.";
  });
}
