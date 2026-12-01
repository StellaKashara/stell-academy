// Stell’ A-cademy — création d'un vrai fichier PDF dans le navigateur, sans bibliothèque ni envoi.
// Police standard Helvetica (encodage WinAnsi : accents français, €, guillemets). Format A4, pagination automatique.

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

const STYLES = {
  titre: { taille: 18, gras: true, avant: 0, apres: 6 },
  intertitre: { taille: 12.5, gras: true, avant: 10, apres: 4 },
  texte: { taille: 10, gras: false, avant: 0, apres: 4 },
  fort: { taille: 10, gras: true, avant: 0, apres: 2 },
  puce: { taille: 10, gras: false, avant: 0, apres: 2, retrait: 12 },
  note: { taille: 8.5, gras: false, avant: 0, apres: 3 },
  ligne: { taille: 9, gras: false, avant: 0, apres: 1 },
};

/**
 * Crée un PDF.
 * doc : { titre, entete: [lignes], blocs: [{ type: 'intertitre'|'texte'|'fort'|'puce'|'note'|'ligne'|'filet', texte }], pied }
 * Renvoie un Uint8Array (fichier PDF complet).
 */
export function creerPDF(doc) {
  const pages = [];
  let flux = [];
  let y = A4.h - MARGE;
  const largeurUtile = A4.l - 2 * MARGE;
  const nouvellePage = () => { if (flux.length) pages.push(flux); flux = []; y = A4.h - MARGE; };
  const ecrire = (type, texte) => {
    const st = STYLES[type] || STYLES.texte;
    const retrait = st.retrait || 0;
    const lignes = couper(versWinAnsi(texte), st.taille, largeurUtile - retrait, st.gras);
    const hl = st.taille * 1.35;
    y -= st.avant;
    if (type === "intertitre" && y - hl * Math.min(lignes.length + 2, 4) < MARGE + 20) nouvellePage(); // pas de titre orphelin en bas de page
    lignes.forEach((l, i) => {
      if (y - hl < MARGE + 20) nouvellePage();
      y -= hl;
      const x = MARGE + retrait;
      if (type === "puce" && i === 0) flux.push(`BT /F1 ${st.taille} Tf ${MARGE + 2} ${y.toFixed(2)} Td (${echapper(String.fromCharCode(0x95))}) Tj ET`);
      flux.push(`BT /${st.gras ? "F2" : "F1"} ${st.taille} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${echapper(l)}) Tj ET`);
    });
    y -= st.apres;
  };
  ecrire("titre", doc.titre || "Stell’ A-cademy");
  for (const l of doc.entete || []) ecrire("note", l);
  flux.push(`0.35 w ${MARGE} ${(y - 2).toFixed(2)} m ${A4.l - MARGE} ${(y - 2).toFixed(2)} l S`);
  y -= 10;
  for (const b of doc.blocs || []) {
    if (b.type === "filet") { if (y < MARGE + 40) nouvellePage(); flux.push(`0.25 w ${MARGE} ${y.toFixed(2)} m ${A4.l - MARGE} ${y.toFixed(2)} l S`); y -= 8; continue; }
    if (String(b.texte ?? "").trim()) ecrire(b.type, b.texte);
  }
  pages.push(flux);

  // Pied de page sur chaque page
  const total = pages.length;
  const pied = versWinAnsi(doc.pied || "");
  pages.forEach((p, i) => {
    const num = versWinAnsi(`Page ${i + 1} sur ${total}`);
    if (pied) couper(pied, 7, largeurUtile - 70).slice(0, 4).forEach((l, k) => p.push(`BT /F1 7 Tf ${MARGE} ${(MARGE - 6 - k * 8.5).toFixed(2)} Td (${echapper(l)}) Tj ET`));
    p.push(`BT /F1 7 Tf ${(A4.l - MARGE - largeur(num, 7)).toFixed(2)} ${(MARGE - 6).toFixed(2)} Td (${echapper(num)}) Tj ET`);
  });

  // Assemblage des objets PDF
  const objets = [];
  const ajouter = (contenu) => { objets.push(contenu); return objets.length; };
  const catalogue = ajouter(null);
  const arbre = ajouter(null);
  const f1 = ajouter("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const f2 = ajouter("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids = [];
  for (const p of pages) {
    const contenu = p.join("\n");
    const c = ajouter(`<< /Length ${contenu.length} >>\nstream\n${contenu}\nendstream`);
    kids.push(ajouter(`<< /Type /Page /Parent ${arbre} 0 R /MediaBox [0 0 ${A4.l} ${A4.h}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));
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

/** Transforme la zone de résultats (DOM) en blocs de texte pour le PDF. Navigateur uniquement. */
export function extraireBlocs(racine) {
  const blocs = [];
  const txt = (el) => (el.textContent ?? "").replace(/\s+/g, " ").trim(); // textContent : contenu des détails fermés compris, sans majuscules CSS
  const visiter = (el) => {
    if (el.nodeType !== 1 || el.hidden || el.closest("[aria-hidden='true']") === el) return;
    const tag = el.tagName.toLowerCase();
    if (["svg", "script", "style", "button", "noscript"].includes(tag) || el.classList.contains("sans-impression")) return;
    if (/^h[1-6]$/.test(tag)) return blocs.push({ type: "intertitre", texte: txt(el) });
    if (tag === "summary") return blocs.push({ type: "intertitre", texte: txt(el) });
    if (el.classList.contains("chiffre")) {
      const dt = el.querySelector("dt"), v = el.querySelector(".chiffre__valeur"), d = el.querySelector(".chiffre__detail");
      blocs.push({ type: "fort", texte: `${dt ? txt(dt) : ""} : ${v ? txt(v) : ""}` });
      if (d && txt(d)) blocs.push({ type: "note", texte: txt(d) });
      return;
    }
    if (tag === "table") {
      el.querySelectorAll("tr").forEach((tr) => {
        if (tr.closest("table") !== el || tr.hidden) return;
        const cells = [...tr.children].map(txt);
        if (cells.some(Boolean)) blocs.push({ type: tr.parentElement.tagName === "THEAD" ? "fort" : "ligne", texte: cells.join("  |  ") });
      });
      blocs.push({ type: "filet" });
      return;
    }
    if (tag === "li") {
      const lib = el.querySelector(".barres__libelle"), val = el.querySelector(".barres__valeur");
      return blocs.push({ type: "puce", texte: lib && val ? `${txt(lib)} : ${txt(val)}` : txt(el) });
    }
    if (tag === "figure") {
      const cap = el.querySelector("figcaption");
      if (cap) blocs.push({ type: "intertitre", texte: txt(cap) });
      const svg = el.querySelector("svg[aria-label]");
      el.querySelectorAll("ul, ol, table").forEach((x) => { if (!x.classList.contains("legende")) visiter(x); });
      if (svg) blocs.push({ type: "note", texte: `Graphique : ${svg.getAttribute("aria-label")}` });
      return;
    }
    if (tag === "dl" && !el.classList.contains("chiffres")) {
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
