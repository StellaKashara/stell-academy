// Stell’ A-cademy — certificat de participation (PDF A4 paysage, cadre doré et badge doré), créé dans le navigateur.
// Polices standard du PDF (Times pour les titres et le nom, Helvetica pour le reste). Aucun logo : le nom reste en texte.
import { versWinAnsi, largeur } from "../../outils/commun/pdf.js";
import { libelleDate } from "./logique.js";
import { dureeSession } from "./suivi.js";

const L = 841.89, H = 595.28;
const CREME = [0.965, 0.941, 0.902], ESPRESSO = [0.180, 0.129, 0.102], OR = [0.722, 0.541, 0.306], OR_CLAIR = [0.847, 0.706, 0.478],
  OR_FONCE = [0.561, 0.400, 0.208], TAUPE = [0.420, 0.290, 0.212];
const rvb = (c) => c.map((x) => x.toFixed(3)).join(" ");
const echapper = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
const POLICES = { F1: "Helvetica", F2: "Helvetica-Bold", F3: "Times-Roman", F4: "Times-Italic" };
const facteur = (f) => (f === "F2" ? 1.06 : f === "F3" || f === "F4" ? 0.9 : 1);

function largeurTexte(t, taille, f, espacement = 0) {
  const s = versWinAnsi(t);
  return largeur(s, taille) * facteur(f) + espacement * Math.max(0, s.length - 1);
}
function texte(x, y, t, { taille = 12, f = "F1", couleur = ESPRESSO, espacement = 0, align = "gauche" } = {}) {
  const l = largeurTexte(t, taille, f, espacement);
  const x0 = align === "centre" ? x - l / 2 : align === "droite" ? x - l : x;
  return `BT /${f} ${taille} Tf ${espacement} Tc ${rvb(couleur)} rg ${x0.toFixed(2)} ${y.toFixed(2)} Td (${echapper(versWinAnsi(t))}) Tj ET\n`;
}
/** Réduit la taille jusqu’à ce que le texte tienne dans la largeur donnée. */
function ajuster(t, taille, f, max, espacement = 0) {
  let s = taille;
  while (s > 8 && largeurTexte(t, s, f, espacement) > max) s -= 0.5;
  return s;
}
const K = 0.5523;
function cercle(cx, cy, r) {
  const k = r * K;
  return `${cx + r} ${cy} m ${cx + r} ${cy + k} ${cx + k} ${cy + r} ${cx} ${cy + r} c ${cx - k} ${cy + r} ${cx - r} ${cy + k} ${cx - r} ${cy} c `
    + `${cx - r} ${cy - k} ${cx - k} ${cy - r} ${cx} ${cy - r} c ${cx + k} ${cy - r} ${cx + r} ${cy - k} ${cx + r} ${cy} c h\n`;
}
const losange = (x, y, r) => `${x} ${y + r} m ${x + r} ${y} l ${x} ${y - r} l ${x - r} ${y} l h\n`;

/** Badge doré : rubans, rosace dentelée, anneaux et inscription. */
function badge(cx, cy) {
  let s = "q\n";
  // Rubans
  s += `${rvb(OR_FONCE)} rg ${cx - 24} ${cy - 18} m ${cx - 6} ${cy - 22} l ${cx - 16} ${cy - 78} l ${cx - 24} ${cy - 68} l ${cx - 34} ${cy - 76} l h f\n`;
  s += `${rvb(OR)} rg ${cx + 24} ${cy - 18} m ${cx + 6} ${cy - 22} l ${cx + 16} ${cy - 78} l ${cx + 24} ${cy - 68} l ${cx + 34} ${cy - 76} l h f\n`;
  // Rosace dentelée (32 pointes)
  const n = 32, rExt = 46, rInt = 41.5;
  let p = "";
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2, r = i % 2 ? rInt : rExt;
    p += `${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)} ${i ? "l" : "m"} `;
  }
  s += `${rvb(OR)} rg ${p}h f\n`;
  s += `${rvb(OR_CLAIR)} rg ${cercle(cx, cy, 38)}f\n`;
  s += `${rvb(OR_FONCE)} RG 1.2 w ${cercle(cx, cy, 34)}S\n`;
  s += `${rvb(OR_FONCE)} RG 0.5 w ${cercle(cx, cy, 31.5)}S\n`;
  // Petits points en couronne
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * 2 * i) / 24;
    s += `${rvb(OR_FONCE)} rg ${cercle((cx + Math.cos(a) * 27.5).toFixed(2) * 1, (cy + Math.sin(a) * 27.5).toFixed(2) * 1, 0.7)}f\n`;
  }
  s += "Q\n";
  s += texte(cx, cy + 6, "STELL’", { taille: 9.5, f: "F2", couleur: ESPRESSO, espacement: 1.6, align: "centre" });
  s += texte(cx, cy - 5, "A-CADEMY", { taille: 7, f: "F1", couleur: ESPRESSO, espacement: 1.4, align: "centre" });
  s += `${rvb(ESPRESSO)} RG 0.5 w ${cx - 12} ${cy - 10} m ${cx + 12} ${cy - 10} l S\n`;
  s += texte(cx, cy - 18.5, "CERTIFIÉ", { taille: 5.5, f: "F1", couleur: TAUPE, espacement: 1.2, align: "centre" });
  return s;
}

/** Contenu de la page (flux PDF). */
export function fluxCertificat({ prenom, nom, session, numero, delivreLe = new Date() }) {
  let s = "";
  // Fond et cadres
  s += `${rvb(CREME)} rg 0 0 ${L} ${H} re f\n`;
  s += `${rvb(ESPRESSO)} RG 1.5 w 22 22 ${L - 44} ${H - 44} re S\n`;
  s += `${rvb(OR)} RG 1.2 w 32 32 ${L - 64} ${H - 64} re S\n`;
  s += `${rvb(OR)} RG 0.5 w 37 37 ${L - 74} ${H - 74} re S\n`;
  for (const [x, y] of [[32, 32], [L - 32, 32], [32, H - 32], [L - 32, H - 32]]) s += `${rvb(OR)} rg ${losange(x, y, 5)}f\n`;

  const cx = L / 2;
  // En-tête
  s += texte(cx, H - 92, "Stell’ A-cademy", { taille: 30, f: "F4", couleur: ESPRESSO, align: "centre" });
  s += texte(cx, H - 110, "EXCEPTION IS YOU", { taille: 7.5, f: "F1", couleur: OR, espacement: 3, align: "centre" });
  s += `${rvb(OR)} RG 0.8 w ${cx - 90} ${H - 126} m ${cx - 10} ${H - 126} l S ${cx + 10} ${H - 126} m ${cx + 90} ${H - 126} l S\n`;
  s += `${rvb(OR)} rg ${losange(cx, H - 126, 3.5)}f\n`;

  // Titre
  s += texte(cx, H - 176, "CERTIFICAT DE PARTICIPATION", { taille: 24, f: "F3", couleur: ESPRESSO, espacement: 3, align: "centre" });
  s += texte(cx, H - 212, "décerné à", { taille: 12, f: "F4", couleur: TAUPE, align: "centre" });

  // Nom
  const nomComplet = `${prenom} ${nom}`.trim();
  const tNom = ajuster(nomComplet, 44, "F3", 560);
  s += texte(cx, H - 262, nomComplet, { taille: tNom, f: "F3", couleur: ESPRESSO, align: "centre" });
  s += `${rvb(OR)} RG 0.8 w ${cx - 170} ${H - 278} m ${cx + 170} ${H - 278} l S\n`;

  // Session
  s += texte(cx, H - 306, "pour sa participation à la session", { taille: 11.5, f: "F1", couleur: TAUPE, align: "centre" });
  const titre = `« ${session.titre} »`;
  s += texte(cx, H - 334, titre, { taille: ajuster(titre, 20, "F4", 600), f: "F4", couleur: ESPRESSO, align: "centre" });
  const duree = dureeSession(session);
  const details = [libelleDate(session), session.lieu || null, duree ? `durée : ${duree}` : null].filter(Boolean).join("  ·  ");
  s += texte(cx, H - 358, details, { taille: ajuster(details, 11, "F1", 600), f: "F1", couleur: TAUPE, align: "centre" });

  // Pied : date et référence à gauche, badge au centre, signature à droite
  const jour = delivreLe.toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" });
  s += texte(90, 118, `Délivré le ${jour}`, { taille: 10.5, f: "F1", couleur: ESPRESSO });
  s += texte(90, 102, `Référence : ${numero}`, { taille: 8.5, f: "F1", couleur: TAUPE });
  s += texte(90, 88, "contact@stellacademy.com", { taille: 8.5, f: "F1", couleur: TAUPE });

  s += `${rvb(ESPRESSO)} RG 0.6 w ${L - 290} 118 m ${L - 90} 118 l S\n`;
  s += texte(L - 190, 102, "La fondatrice", { taille: 10.5, f: "F4", couleur: ESPRESSO, align: "centre" });
  s += texte(L - 190, 88, "Stell’ A-cademy", { taille: 8.5, f: "F1", couleur: TAUPE, align: "centre" });

  s += badge(cx, 128);
  return s;
}

/** PDF complet (octets). */
export function creerCertificat(donnees) {
  const flux = fluxCertificat(donnees);
  const polices = Object.entries(POLICES);
  const objets = [];
  objets.push("<< /Type /Catalog /Pages 2 0 R >>");
  objets.push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  const ressources = polices.map(([cle], i) => `/${cle} ${5 + i} 0 R`).join(" ");
  objets.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${H}] /Resources << /Font << ${ressources} >> >> /Contents 4 0 R >>`);
  objets.push(`<< /Length ${flux.length} >>\nstream\n${flux}endstream`);
  for (const [, nomPolice] of polices) objets.push(`<< /Type /Font /Subtype /Type1 /BaseFont /${nomPolice} /Encoding /WinAnsiEncoding >>`);
  const titre = echapper(versWinAnsi(`Certificat de participation — ${donnees.prenom} ${donnees.nom}`));
  objets.push(`<< /Title (${titre}) /Producer (Stell' A-cademy) >>`);

  let pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const positions = [];
  objets.forEach((o, i) => { positions.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${positions.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R /Info ${objets.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const octets = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) octets[i] = pdf.charCodeAt(i) & 0xff;
  return octets;
}
