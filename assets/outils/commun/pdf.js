// Stell’ A-cademy — création d'un vrai fichier PDF dans le navigateur, sans bibliothèque ni envoi.
// Police standard Helvetica (encodage WinAnsi : accents français, €, guillemets). Format A4, pagination automatique.

import { monnaieActive } from "./format.js";

const A4 = { l: 595.28, h: 841.89 };
const MARGE = 50;

// Largeurs Helvetica (millièmes d'em) pour les caractères ASCII 32 à 126 ; les autres prennent la largeur de leur lettre de base.
const LARGEURS = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];

// Caractères Unicode hors Latin-1 présents dans l'encodage WinAnsi.
const WINANSI = { "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99, "œ": 0x9C, "Œ": 0x8C };
// Remplacements des caractères absents de WinAnsi.
const SUBST = { "−": "-", "≥": ">=", "≤": "<=", "≈": "~", "→": "->", "←": "<-", "Σ": "Somme ", "∩": "et", "√": "racine", "∞": "infini", " ": " ", " ": " ", " ": " ", "​": "", "✓": "v" };

/** Convertit un texte en octets WinAnsi (chaîne de caractères 0–255). */
export function versWinAnsi(texte) {
  let s = "";
  for (const c of String(texte ?? "").normalize("NFC")) {
    if (SUBST[c] !== undefined) { s += SUBST[c]; continue; }
    const code = c.codePointAt(0);
    if (WINANSI[c] !== undefined) s += String.fromCharCode(WINANSI[c]);
    else if (code === 0x0A || code === 0x09) s += " ";
    else if (code >= 32 && code < 127) s += c;
    else if (code >= 0xA0 && code <= 0xFF) s += c;
    else if (/\p{Sc}/u.test(c)) s += monnaieActive(); // symbole absent de la police (₹, ₦…) : code de la monnaie
    else s += "?";
  }
  return s;
}

function largeurCar(code) {
  if (code >= 32 && code <= 126) return LARGEURS[code - 32];
  const base = String.fromCharCode(code).normalize("NFD").charCodeAt(0);
  if (base >= 32 && base <= 126) return LARGEURS[base - 32];
  return 556;
}
/** Largeur d'une chaîne WinAnsi en points. */
export function largeur(s, taille, gras = false) {
  let l = 0;
  for (let i = 0; i < s.length; i++) l += largeurCar(s.charCodeAt(i));
  return (l / 1000) * taille * (gras ? 1.06 : 1);
}

/** Coupe une chaîne WinAnsi en lignes tenant dans la largeur donnée. */
export function couper(s, taille, max, gras = false) {
  const mots = s.split(" ");
  const lignes = [];
  let courant = "";
  for (const mot of mots) {
    const essai = courant ? courant + " " + mot : mot;
    if (largeur(essai, taille, gras) <= max) { courant = essai; continue; }
    if (courant) lignes.push(courant);
    // Mot plus long que la ligne : coupé en morceaux
    let reste = mot;
    while (largeur(reste, taille, gras) > max) {
      let k = reste.length;
      while (k > 1 && largeur(reste.slice(0, k), taille, gras) > max) k--;
      lignes.push(reste.slice(0, k));
      reste = reste.slice(k);
    }
    courant = reste;
  }
  if (courant || !lignes.length) lignes.push(courant);
  return lignes;
}

const echapper = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

// Couleurs de la charte Stell’ A-cademy (RVB 0–1).
const C = {
  espresso: [0.18, 0.13, 0.102], marron: [0.42, 0.29, 0.212], taupe: [0.659, 0.545, 0.455],
  nude: [0.851, 0.725, 0.627], beige: [0.91, 0.863, 0.796], creme: [0.965, 0.941, 0.902], blanc: [1, 1, 1],
};
const rvb = (c) => c.map((x) => x.toFixed(3)).join(" ");
// Polices : F1 Helvetica, F2 Helvetica gras, F3 Times (titres), F4 Times italique (accents des titres).
const POLICES = { F1: "Helvetica", F2: "Helvetica-Bold", F3: "Times-Roman", F4: "Times-Italic" };
const facteur = (f) => (f === "F2" ? 1.06 : f === "F3" || f === "F4" ? 0.92 : 1);
const larg = (s, taille, f) => largeur(s, taille) * facteur(f);
const decouper = (texte, taille, max, f = "F1") => couper(versWinAnsi(texte), taille * facteur(f), max);

/**
 * Crée un PDF aux couleurs de la charte.
 * doc : { titre, date (en haut à droite), entete: [lignes], blocs: [...], pied }
 * Blocs : { type: 'intertitre'|'texte'|'fort'|'puce'|'note'|'ligne'|'encadre', texte } · { type: 'filet' }
 *         { type: 'chiffres', items: [{ titre, valeur, detail, principal }] } · { type: 'table', entetes, lignes, pied }
 * Renvoie un Uint8Array (fichier PDF complet).
 */
export function creerPDF(doc) {
  const W = A4.l, H = A4.h, M = MARGE, U = W - 2 * M;
  const BAS = M + 34; // zone réservée au pied de page
  const pages = [];
  const images = [];
  let ops = [], y = 0;
  const texte = (x, yy, f, t, s, couleur = C.espresso, espacement = 0) => ops.push(`BT ${rvb(couleur)} rg /${f} ${t} Tf ${espacement} Tc ${x.toFixed(2)} ${yy.toFixed(2)} Td (${echapper(s)}) Tj ET`);
  const rect = (x, yy, w, h, couleur) => ops.push(`${rvb(couleur)} rg ${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  const trait = (x1, y1, x2, y2, couleur = C.taupe, e = 0.5) => ops.push(`${rvb(couleur)} RG ${e} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);

  // En-tête : la marque en grand, puis « STELL’ » en petite signature au-dessus du nom de l’outil.
  const titreComplet = String(doc.titre || "Stell’ A-cademy");
  const signe = /^Stell[’'] /.test(titreComplet) && !/^Stell[’'] A-cademy/i.test(titreComplet);
  const nomOutilCourt = signe ? titreComplet.replace(/^Stell[’'] /, "") : titreComplet;
  const bandeau = (premiere) => {
    if (premiere) {
      const lignes = decouper(nomOutilCourt, 19, U, "F4").slice(0, 2);
      const haut = 148 + (lignes.length - 1) * 22 + (signe ? 0 : -12);
      rect(0, H - haut, W, haut, C.espresso);
      texte(M, H - 58, "F4", 30, versWinAnsi("Stell’ A-cademy"), C.creme);
      texte(M, H - 74, "F1", 7.5, versWinAnsi("EXCEPTION IS YOU"), C.taupe, 1.8); // devise, comme sur le site
      if (doc.date) { const d = versWinAnsi(doc.date); texte(W - M - larg(d, 9.5, "F1"), H - 40, "F1", 9.5, d, C.nude); }
      let yt = H - 98;
      if (signe) { texte(M, yt, "F2", 7.5, versWinAnsi("STELL’"), C.nude, 1.6); yt -= 19; } else yt -= 7;
      lignes.forEach((l, i) => texte(M, yt - i * 22, "F4", 19, l, C.nude));
      trait(M, H - haut + 12, M + 60, H - haut + 12, C.nude, 1.2);
      y = H - haut - 22;
      for (const l of doc.entete || []) for (const ll of decouper(l, 8.5, U)) { texte(M, y, "F1", 8.5, ll, C.marron); y -= 12; }
      y -= 8;
    } else {
      rect(0, H - 34, W, 34, C.espresso);
      texte(M, H - 22, "F3", 9, versWinAnsi("STELL’ A-CADEMY"), C.nude);
      const t = versWinAnsi(nomOutilCourt);
      if (doc.date) {
        const d = versWinAnsi(doc.date);
        texte(M + larg(versWinAnsi("STELL’ A-CADEMY"), 9, "F3") + 14, H - 22, "F4", 10, t, C.creme);
        texte(W - M - larg(d, 8.5, "F1"), H - 22, "F1", 8.5, d, C.nude);
      } else texte(W - M - larg(t, 10, "F4"), H - 22, "F4", 10, t, C.creme);
      y = H - 34 - 26;
    }
  };
  const nouvellePage = () => { pages.push(ops); ops = []; bandeau(false); };
  const place = (h) => { if (y - h < BAS) nouvellePage(); };

  bandeau(true);
  const blocs = doc.blocs || [];
  for (let k = 0; k < blocs.length; k++) {
    const b = blocs[k];
    if (b.type === "filet") { place(10); trait(M, y, W - M, y, C.beige, 0.6); y -= 10; continue; }

    if (b.type === "image" && b.jpeg) {
      // Image JPEG (déjà rastérisée), avec éventuellement un texte à droite
      const lw = Math.min(b.largeur || 120, U), lh = lw * (b.h / b.w);
      const ls = b.texte ? decouper(String(b.texte), 9, U - lw - 14) : [];
      const h = Math.max(lh, ls.length * 12.5);
      place(h + 10);
      const nom = `Im${images.length + 1}`;
      images.push({ nom, jpeg: b.jpeg, w: b.w, h: b.h });
      ops.push(`q ${lw.toFixed(2)} 0 0 ${lh.toFixed(2)} ${M.toFixed(2)} ${(y - lh).toFixed(2)} cm /${nom} Do Q`);
      ls.forEach((l, i) => texte(M + lw + 14, y - 11 - i * 12.5, i === 0 ? "F2" : "F1", 9, l, C.espresso));
      y -= h + 10;
      continue;
    }

    if (b.type === "chiffres") {
      const items = (b.items || []).filter((i) => i.valeur);
      const cols = 2, gap = 10, cw = (U - gap) / cols;
      for (let i = 0; i < items.length; i += cols) {
        const rang = items.slice(i, i + cols).map((it) => ({ it, t: decouper(it.titre, 8, cw - 20, "F2"), v: decouper(it.valeur, 15, cw - 20, "F2"), d: it.detail ? decouper(it.detail, 7.5, cw - 20) : [] }));
        const h = Math.max(...rang.map((r) => 14 + r.t.length * 10 + r.v.length * 18 + r.d.length * 9.5 + 8));
        place(h + gap);
        rang.forEach((r, j) => {
          const x = M + j * (cw + gap), fond = r.it.principal ? C.espresso : C.creme;
          rect(x, y - h, cw, h, fond);
          rect(x, y - h, 3, h, r.it.principal ? C.nude : C.taupe);
          let yy = y - 16;
          r.t.forEach((l) => { texte(x + 12, yy, "F2", 8, l, r.it.principal ? C.nude : C.marron); yy -= 10; });
          yy -= 6;
          r.v.forEach((l) => { texte(x + 12, yy, "F2", 15, l, r.it.principal ? C.creme : C.espresso); yy -= 18; });
          r.d.forEach((l) => { texte(x + 12, yy + 3, "F1", 7.5, l, r.it.principal ? C.beige : C.marron); yy -= 9.5; });
        });
        y -= h + gap;
      }
      y -= 4;
      continue;
    }

    if (b.type === "table") {
      const n = Math.max(b.entetes?.length || 0, ...b.lignes.map((l) => l.length));
      if (!n) continue;
      const tous = [b.entetes || [], ...b.lignes, ...(b.pied ? [b.pied] : [])];
      const naturel = Array.from({ length: n }, (_, c) => Math.min(170, Math.max(28, ...tous.map((l) => larg(versWinAnsi(l[c] ?? ""), 8.3, "F1") + 12))));
      const somme = naturel.reduce((a, x) => a + x, 0);
      const cw = naturel.map((x) => (x / somme) * U);
      const ligneTable = (cells, f, taille) => cells.map((c, j) => decouper(c ?? "", taille, Math.max(10, cw[j] - 10), f));
      const dessiner = (cells, style) => {
        const f = style === "tete" || style === "pied" ? "F2" : "F1";
        const taille = style === "tete" ? 7.6 : 8.3;
        const lignes = ligneTable(cells, f, taille);
        const h = Math.max(...lignes.map((l) => l.length)) * (taille * 1.3) + 8;
        return { lignes, h, f, taille, style };
      };
      const entete = b.entetes && b.entetes.some(Boolean) ? dessiner(b.entetes, "tete") : null;
      const peindre = (r, zebre) => {
        const fond = r.style === "tete" ? C.espresso : r.style === "pied" ? C.beige : zebre ? C.creme : null;
        if (fond) rect(M, y - r.h, U, r.h, fond);
        let x = M;
        r.lignes.forEach((ls, j) => {
          ls.forEach((l, i) => texte(x + 5, y - 5 - r.taille - i * r.taille * 1.3 + 1, r.f, r.taille, r.style === "tete" ? l.toUpperCase() : l, r.style === "tete" ? C.creme : j === 0 ? C.espresso : C.espresso));
          x += cw[j];
        });
        if (r.style !== "tete") trait(M, y - r.h, W - M, y - r.h, C.beige, 0.5);
        y -= r.h;
      };
      if (entete) { place(entete.h + 20); peindre(entete, false); }
      b.lignes.forEach((l, i) => {
        const r = dessiner(l, "corps");
        if (y - r.h < BAS) { nouvellePage(); if (entete) peindre(entete, false); }
        peindre(r, i % 2 === 1);
      });
      if (b.pied) { const r = dessiner(b.pied, "pied"); place(r.h); peindre(r, false); }
      y -= 12;
      continue;
    }

    const t = String(b.texte ?? "").trim();
    if (!t) continue;
    if (b.type === "intertitre") {
      const ls = decouper(t, 13.5, U, "F3");
      const suivant = blocs[k + 1];
      place(ls.length * 17 + 14 + (suivant && suivant.type === "chiffres" ? 70 : suivant && suivant.type === "table" ? 40 : 14));
      y -= 8;
      ls.forEach((l) => { y -= 15; texte(M, y, "F3", 13.5, l, C.espresso); });
      y -= 5; trait(M, y, M + 36, y, C.nude, 1.2); y -= 9;
      continue;
    }
    if (b.type === "encadre") {
      const ls = decouper(t, 8.8, U - 24);
      const h = ls.length * 11.5 + 12;
      place(h + 6);
      rect(M, y - h, U, h, C.beige); rect(M, y - h, 3, h, C.marron);
      ls.forEach((l, i) => texte(M + 12, y - 15 - i * 11.5, "F1", 8.8, l, C.espresso));
      y -= h + 7;
      continue;
    }
    const st = { texte: ["F1", 9.6, C.espresso, 0, 5], fort: ["F2", 9.6, C.espresso, 0, 3], puce: ["F1", 9.3, C.espresso, 13, 3], note: ["F1", 8.2, C.marron, 0, 4], ligne: ["F1", 8.6, C.espresso, 0, 1] }[b.type] || ["F1", 9.6, C.espresso, 0, 5];
    const [f, taille, couleur, retrait, apres] = st;
    const ls = decouper(t, taille, U - retrait, f);
    const lh = taille * 1.38;
    ls.forEach((l, i) => {
      place(lh);
      y -= lh;
      if (b.type === "puce" && i === 0) rect(M + 2, y + taille * 0.28, 4, 4, C.nude);
      texte(M + retrait, y, f, taille, l, couleur);
    });
    y -= apres;
  }
  pages.push(ops);

  // Pied de page : filet, avertissement, numéro de page
  const total = pages.length;
  const pied = versWinAnsi(doc.pied || "");
  pages.forEach((p, i) => {
    ops = p;
    trait(M, M + 24, W - M, M + 24, C.taupe, 0.4);
    if (pied) couper(pied, 6.8, U - 70).slice(0, 4).forEach((l, k) => texte(M, M + 14 - k * 8, "F1", 6.8, l, C.marron));
    const num = versWinAnsi(`Page ${i + 1} sur ${total}`);
    texte(W - M - largeur(num, 7), M + 14, "F2", 7, num, C.marron);
  });

  // Assemblage des objets PDF
  const objets = [];
  const ajouter = (contenu) => { objets.push(contenu); return objets.length; };
  const catalogue = ajouter(null);
  const arbre = ajouter(null);
  const polices = Object.entries(POLICES).map(([nom, base]) => [nom, ajouter(`<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`)]);
  const xobjets = images.map((im) => [im.nom, ajouter(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>\nstream\n${im.jpeg}\nendstream`)]);
  const ressources = `<< /Font << ${polices.map(([nom, id]) => `/${nom} ${id} 0 R`).join(" ")} >>${xobjets.length ? ` /XObject << ${xobjets.map(([nom, id]) => `/${nom} ${id} 0 R`).join(" ")} >>` : ""} >>`;
  const kids = [];
  for (const p of pages) {
    const contenu = p.join("\n");
    const c = ajouter(`<< /Length ${contenu.length} >>\nstream\n${contenu}\nendstream`);
    kids.push(ajouter(`<< /Type /Page /Parent ${arbre} 0 R /MediaBox [0 0 ${W} ${H}] /Resources ${ressources} /Contents ${c} 0 R >>`));
  }
  objets[catalogue - 1] = `<< /Type /Catalog /Pages ${arbre} 0 R >>`;
  objets[arbre - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  const info = ajouter(`<< /Title (${echapper(versWinAnsi(doc.titre || ""))}) /Producer (Stell' A-cademy) >>`);
  let s = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const positions = [];
  objets.forEach((o, i) => { positions.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = s.length;
  s += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n` + positions.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
  s += `trailer\n<< /Size ${objets.length + 1} /Root ${catalogue} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const octets = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) octets[i] = s.charCodeAt(i) & 0xFF;
  return octets;
}

/** Transforme la zone de résultats (DOM) en blocs pour le PDF. Navigateur uniquement. */
export function extraireBlocs(racine) {
  const blocs = [];
  const txt = (el) => (el.textContent ?? "").replace(/\s+/g, " ").trim(); // textContent : contenu des détails fermés compris, sans majuscules CSS
  const visiter = (el) => {
    if (el.nodeType !== 1 || el.hidden) return;
    const tag = el.tagName.toLowerCase();
    if (el.__pdfImage) return blocs.push({ type: "image", ...el.__pdfImage });
    if (tag === "li" && el.querySelector(":scope > img")?.__pdfImage) return blocs.push({ type: "image", ...el.querySelector(":scope > img").__pdfImage, texte: el.dataset.pdfTexte || txt(el) });
    if (["svg", "img", "script", "style", "button", "noscript", "input", "select"].includes(tag) || el.classList.contains("sans-impression") || el.classList.contains("visuellement-cache")) return;
    if (/^h[1-6]$/.test(tag) || tag === "summary") return blocs.push({ type: "intertitre", texte: txt(el) });
    if (tag === "dl" && el.classList.contains("chiffres")) {
      blocs.push({ type: "chiffres", items: [...el.querySelectorAll(".chiffre")].map((c) => ({
        titre: txt(c.querySelector("dt") || c), valeur: txt(c.querySelector(".chiffre__valeur") || c), detail: c.querySelector(".chiffre__detail") ? txt(c.querySelector(".chiffre__detail")) : "", principal: c.classList.contains("chiffre--principal"),
      })) });
      return;
    }
    if (tag === "table") {
      const lignesDe = (sel) => [...el.querySelectorAll(sel)].filter((tr) => tr.closest("table") === el && !tr.hidden).map((tr) => [...tr.children].map(txt));
      const tete = lignesDe("thead tr")[0] || null;
      const corps = lignesDe("tbody tr");
      const pied = lignesDe("tfoot tr")[0] || null;
      const sansTete = !tete && !el.querySelector("thead") ? lignesDe("tr") : null;
      blocs.push({ type: "table", entetes: tete || [], lignes: sansTete || corps, pied });
      return;
    }
    if (el.classList.contains("message")) return blocs.push({ type: "encadre", texte: txt(el) });
    if (tag === "li") {
      const lib = el.querySelector(".barres__libelle"), val = el.querySelector(".barres__valeur");
      return blocs.push({ type: "puce", texte: lib && val ? `${txt(lib)} : ${txt(val)}` : txt(el) });
    }
    if (tag === "figure" && el.classList.contains("lecon-scene")) {
      const sc = el.querySelector(".permis-scene");
      if (sc?.__pdfImage) blocs.push({ type: "image", ...sc.__pdfImage });
      el.querySelectorAll("figcaption p").forEach((p) => blocs.push({ type: p.classList.contains("note") ? "note" : "texte", texte: txt(p) }));
      return;
    }
    if (tag === "figure") {
      const cap = el.querySelector("figcaption");
      if (cap) blocs.push({ type: "intertitre", texte: txt(cap) });
      const svg = el.querySelector("svg[aria-label]");
      el.querySelectorAll("ul, ol, table").forEach((x) => { if (!x.classList.contains("legende")) visiter(x); });
      if (svg) blocs.push({ type: "note", texte: `Graphique : ${svg.getAttribute("aria-label")}` });
      return;
    }
    if (tag === "dl") {
      [...el.querySelectorAll("dt")].forEach((dt) => { const dd = dt.nextElementSibling; blocs.push({ type: "puce", texte: `${txt(dt)} — ${dd ? txt(dd) : ""}` }); });
      return;
    }
    if (tag === "p") return blocs.push({ type: el.classList.contains("note") ? "note" : "texte", texte: txt(el) });
    const enfants = [...el.children];
    if (!enfants.length) { const t = txt(el); if (t) blocs.push({ type: "texte", texte: t }); return; }
    enfants.forEach(visiter);
  };
  [...racine.children].forEach(visiter);
  return blocs;
}

/**
 * Prépare les images d'une zone pour le PDF (navigateur) : chaque <img> ou dessin SVG ciblé est converti en JPEG
 * et gardé sur l'élément (el.__pdfImage). À lancer au chargement : le clic « PDF » reste alors instantané (iPad).
 * cibles : [{ selecteur, largeur (points PDF), px (résolution) }]
 */
export async function preparerImagesPDF(racine, cibles) {
  const charger = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
  for (const { selecteur, largeur, px } of cibles) {
    for (const el of racine.querySelectorAll(selecteur)) {
      try {
        let src, revoquer = null, porteur = el;
        if (el.tagName.toLowerCase() === "img") src = el.currentSrc || el.src;
        else {
          const svg = el.querySelector("svg");
          if (!svg) continue;
          const copie = svg.cloneNode(true);
          const vb = (svg.getAttribute("viewBox") || "0 0 400 400").split(/\s+/).map(Number);
          copie.setAttribute("width", String(vb[2])); copie.setAttribute("height", String(vb[3]));
          if (!copie.getAttribute("xmlns")) copie.setAttribute("xmlns", "http://www.w3.org/2000/svg");
          src = revoquer = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copie)], { type: "image/svg+xml" }));
        }
        const im = await charger(src);
        const ratio = (im.naturalHeight || 1) / (im.naturalWidth || 1);
        const w = px, h = Math.max(1, Math.round(px * ratio));
        const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
        const g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
        porteur.__pdfImage = { jpeg: atob(c.toDataURL("image/jpeg", 0.88).split(",")[1]), w, h, largeur };
        if (revoquer) URL.revokeObjectURL(revoquer);
      } catch (x) { /* l'image restera absente du PDF, le texte est conservé */ }
    }
  }
}
