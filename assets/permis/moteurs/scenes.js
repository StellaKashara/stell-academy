// Stell’ A-cademy — Permis de conduire : illustrations de situations (carrefours et tronçons de route vus du dessus).
// Cahier des charges H3 : une illustration décrit une situation ; la règle vient toujours d'un texte officiel cité
// dans la question. Ce module est pur (pas de DOM) : il renvoie une chaîne SVG, et il est testé.
// Circulation à droite : un véhicule qui monte vers le nord roule sur la moitié est de la chaussée, etc.

export const VERSION_SCENES = "permis-scenes 1.1.0";

export const BRAS = ["nord", "est", "sud", "ouest"];
const FORMES = ["croix", "T", "rond-point"];
const GENRES = ["voiture", "ambulance", "velo", "tram"];
const PANNEAUX = ["B1", "B5", "B9", "D5"];
const FEUX = ["rouge", "orange", "vert"];

/** Contrôle d'une description de scène. @returns {string[]} problèmes (vide si correcte) */
export function controleScene(s) {
  if (!s || typeof s !== "object") return ["illustration absente"];
  if (s.scene === "route") return controleRoute(s);
  if (s.scene !== "carrefour") return [`scène inconnue : ${s.scene}`];
  return controleCarrefour(s);
}

function controleCarrefour(s) {
  const p = [];
  if (!FORMES.includes(s.forme)) p.push(`forme inconnue : ${s.forme}`);
  if (typeof s.description !== "string" || s.description.trim() === "") p.push("description textuelle obligatoire (accessibilité)");
  const ouverts = s.forme === "T" ? ["est", "sud", "ouest"] : BRAS;
  const ids = new Set();
  for (const v of s.vehicules || []) {
    if (!/^[A-Z]$/.test(v.id || "") || ids.has(v.id)) p.push("véhicule : identifiant d'une lettre majuscule, unique");
    ids.add(v.id);
    if (!GENRES.includes(v.genre)) p.push(`véhicule ${v.id} : genre inconnu`);
    if (v.anneau) { if (s.forme !== "rond-point" || !BRAS.includes(v.anneau)) p.push(`véhicule ${v.id} : position dans l'anneau invalide`); continue; }
    if (v.piste && (v.genre !== "velo" || s.pisteCyclable !== v.depuis || (v.vers && v.vers !== { sud: "nord", nord: "sud", est: "ouest", ouest: "est" }[v.depuis]))) p.push(`véhicule ${v.id} : seul un vélo va tout droit sur la piste cyclable dessinée`);
    if (!ouverts.includes(v.depuis)) p.push(`véhicule ${v.id} : bras de départ invalide`);
    if (v.vers && (!ouverts.includes(v.vers) || v.vers === v.depuis)) p.push(`véhicule ${v.id} : direction invalide`);
  }
  for (const [bras, code] of Object.entries(s.panneaux || {})) {
    if (!ouverts.includes(bras)) p.push(`panneau sur un bras absent : ${bras}`);
    if (!PANNEAUX.includes(code)) p.push(`panneau non dessinable : ${code}`);
  }
  for (const [bras, c] of Object.entries(s.feux || {})) if (!ouverts.includes(bras) || !FEUX.includes(c)) p.push(`feu invalide : ${bras}`);
  for (const b of s.pietons || []) if (!ouverts.includes(b)) p.push(`piéton sur un bras absent : ${b}`);
  for (const b of [s.cheminDeTerre, s.pisteCyclable].filter(Boolean)) if (!ouverts.includes(b)) p.push(`bras absent : ${b}`);
  if (s.rails && !["est-ouest", "nord-sud"].includes(s.rails)) p.push("rails : est-ouest ou nord-sud");
  return p;
}

// ---------- Géométrie ----------
const C = 200, L = 50; // centre, demi-largeur de la chaussée
const ANGLE = { sud: 0, ouest: 90, nord: 180, est: 270 }; // rotation qui amène le bras « sud » sur le bras voulu
const tourne = (bras, x, y) => {
  const a = (ANGLE[bras] * Math.PI) / 180, dx = x - C, dy = y - C;
  return [Math.round(C + dx * Math.cos(a) - dy * Math.sin(a)), Math.round(C + dx * Math.sin(a) + dy * Math.cos(a))];
};
// Point d'entrée (voie de droite en venant du bras) et point de sortie (voie de droite en partant vers le bras).
const entree = (bras, d = 95) => tourne(bras, C + 25, C + d);
const sortie = (bras, d = 150) => tourne(bras, C - 25, C + d);
function trajet(depuis, vers) {
  const [x1, y1] = entree(depuis, 82), [x2, y2] = sortie(vers);
  // point de contrôle : croisement de la voie d'entrée et de la voie de sortie
  const verticalE = depuis === "sud" || depuis === "nord", verticalS = vers === "sud" || vers === "nord";
  const ctrl = verticalE === verticalS ? null : verticalE ? [x1, y2] : [x2, y1];
  return ctrl ? `M${x1} ${y1} Q${ctrl[0]} ${ctrl[1]} ${x2} ${y2}` : `M${x1} ${y1} L${x2} ${y2}`;
}

const COUL = { A: "#1F5FA8", B: "#C26A1B", C: "#6B3FA0", D: "#2E7D4F" };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function vehicule(v, i) {
  const coul = COUL[v.id] || "#444";
  let x, y, rot;
  if (v.anneau) { // véhicule qui circule dans l'anneau (sens inverse des aiguilles d'une montre vu du dessus)
    const pos = { ouest: [C - 55, C, 180], sud: [C, C + 55, 90], est: [C + 55, C, 0], nord: [C, C - 55, 270] }[v.anneau];
    [x, y, rot] = [pos[0], pos[1], pos[2]];
  } else if (v.piste) { // cycliste sur la piste cyclable longeant le bras
    [x, y] = tourne(v.depuis, C + L + 9, C + 115);
    rot = ANGLE[v.depuis];
  } else {
    [x, y] = entree(v.depuis, 125);
    rot = ANGLE[v.depuis];
  }
  const corps = {
    voiture: `<rect x="-15" y="-25" width="30" height="50" rx="7" fill="${coul}"/><rect x="-11" y="-17" width="22" height="10" rx="3" fill="#fff" opacity=".55"/>`,
    ambulance: `<rect x="-15" y="-27" width="30" height="54" rx="5" fill="#F6F3EE" stroke="#C0392B" stroke-width="3"/><circle cx="-7" cy="-20" r="4" fill="#2D6BE0"/><circle cx="7" cy="-20" r="4" fill="#2D6BE0"/><path d="M-6 4h12M0 -2v12" stroke="#C0392B" stroke-width="4"/>`,
    velo: `<circle cx="0" cy="-13" r="7" fill="none" stroke="${coul}" stroke-width="3"/><circle cx="0" cy="13" r="7" fill="none" stroke="${coul}" stroke-width="3"/><path d="M0 -13V13M-7 -6h14" stroke="${coul}" stroke-width="3"/>`,
    tram: `<rect x="-17" y="-70" width="34" height="140" rx="9" fill="#E8B923" stroke="#6B5A12" stroke-width="2"/><rect x="-12" y="-60" width="24" height="12" rx="3" fill="#fff" opacity=".6"/>`,
  }[v.genre];
  // le texte reste droit quelle que soit l'orientation du véhicule
  const aCote = v.genre === "velo" || v.genre === "ambulance";
  const lettre = aCote ? "" : `<text x="${x}" y="${y + 7}" text-anchor="middle" font-size="19" font-weight="700" fill="${v.genre === "ambulance" ? "#C0392B" : "#fff"}">${esc(v.id)}</text>`;
  const etiquetteVelo = aCote ? `<text x="${x + 20}" y="${y + 6}" font-size="17" font-weight="700" fill="${coul}">${esc(v.id)}</text>` : "";
  let fleche = "";
  if (v.vers && v.piste) { const [a1, b1] = tourne(v.depuis, C + L + 9, C + 95), [a2, b2] = tourne(v.depuis, C + L + 9, C - 150); fleche = `<path d="M${a1} ${b1}L${a2} ${b2}" stroke="${coul}" stroke-width="4" stroke-dasharray="9 6" fill="none" marker-end="url(#fl-${v.id})"/>`; }
  else if (v.vers && !v.anneau) fleche = `<path d="${trajet(v.depuis, v.vers)}" stroke="${coul}" stroke-width="4" stroke-dasharray="9 6" fill="none" marker-end="url(#fl-${v.id})"/>`;
  if (v.anneau) fleche = `<path d="${arcAnneau(v.anneau)}" stroke="${coul}" stroke-width="4" stroke-dasharray="9 6" fill="none" marker-end="url(#fl-${v.id})"/>`;
  return `<g data-vehicule="${esc(v.id)}">${fleche}<g transform="translate(${x} ${y}) rotate(${rot})">${corps}</g>${lettre}${etiquetteVelo}</g>
  <defs><marker id="fl-${v.id}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="${coul}"/></marker></defs>`;
}
// Arc d'un quart de tour dans l'anneau, dans le sens giratoire (inverse des aiguilles d'une montre vu du dessus).
function arcAnneau(depuis) {
  const r = 55, ordre = ["est", "nord", "ouest", "sud"]; // sens giratoire
  const pt = (b) => ({ est: [C + r, C], nord: [C, C - r], ouest: [C - r, C], sud: [C, C + r] }[b]);
  const [x1, y1] = pt(depuis), [x2, y2] = pt(ordre[(ordre.indexOf(depuis) + 1) % 4]);
  return `M${x1} ${y1} A${r} ${r} 0 0 0 ${x2} ${y2}`;
}

function panneau(bras, code) {
  const [x, y] = tourne(bras, C + 68, C + 72);
  const forme = {
    B1: `<path d="M-15 -11H15L0 15z" fill="#fff" stroke="#C0392B" stroke-width="4" stroke-linejoin="round"/>`,
    B5: `<path d="M-6 -15H6L15 -6V6L6 15H-6L-15 6V-6z" fill="#C0392B"/><text y="4" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">STOP</text>`,
    B9: `<path d="M0 -16L16 0L0 16L-16 0z" fill="#F2C200" stroke="#fff" stroke-width="3"/>`,
    D5: `<circle r="15" fill="#1F5FA8"/><path d="M-7 -4a8 8 0 1 1 3 9" stroke="#fff" stroke-width="3" fill="none"/>`,
  }[code];
  return `<g transform="translate(${x} ${y})"><line y1="15" y2="26" stroke="#555" stroke-width="3"/>${forme}</g><text x="${x}" y="${y + 40}" text-anchor="middle" font-size="12" font-weight="700" fill="#222">${code}</text>`;
}
function feu(bras, couleur) {
  const [x, y] = tourne(bras, C + 82, C + 80);
  const c = { rouge: "#E03B2B", orange: "#F0A020", vert: "#2EAD5B" };
  const lampe = (k, cy) => `<circle cx="0" cy="${cy}" r="6" fill="${couleur === k ? c[k] : "#4a403a"}"/>`;
  return `<g transform="translate(${x} ${y})"><rect x="-10" y="-25" width="20" height="50" rx="4" fill="#231a15"/>${lampe("rouge", -14)}${lampe("orange", 0)}${lampe("vert", 14)}</g>`;
}
function passagePietons(bras, avecPieton = true) {
  // bandes parallèles à l'axe de la chaussée, en travers du bras, juste avant le carrefour
  const bandes = Array.from({ length: 9 }, (_, k) => {
    const [x, y] = tourne(bras, C - 45 + k * 11, C + 60);
    const vertical = bras === "nord" || bras === "sud";
    return vertical ? `<rect x="${x - 2}" y="${y - 9}" width="6" height="18" fill="#fff"/>` : `<rect x="${x - 9}" y="${y - 2}" width="18" height="6" fill="#fff"/>`;
  }).join("");
  const [px, py] = tourne(bras, C + 8, C + 60);
  const pieton = avecPieton ? `<circle cx="${px}" cy="${py - 9}" r="6" fill="#5B3A29"/><rect x="${px - 5}" y="${py - 3}" width="10" height="16" rx="3" fill="#5B3A29"/>` : "";
  return bandes + pieton;
}

/** Dessine la scène. @returns {string} SVG (chaîne vide si la scène est invalide) */
export function dessinerScene(s) {
  if (controleScene(s).length) return "";
  return s.scene === "route" ? dessinerRoute(s) : dessinerCarrefour(s);
}

function dessinerCarrefour(s) {
  const ouverts = s.forme === "T" ? ["est", "sud", "ouest"] : BRAS;
  const bras = ouverts.map((b) => {
    const [x1, y1] = tourne(b, C - L, C + L), [x2, y2] = tourne(b, C + L, C + 200);
    const terre = s.cheminDeTerre === b;
    return `<rect x="${Math.min(x1, x2)}" y="${Math.min(y1, y2)}" width="${Math.abs(x2 - x1)}" height="${Math.abs(y2 - y1)}" fill="${terre ? "#A0804F" : "#6E6A66"}"/>`;
  }).join("");
  const axes = ouverts.filter((b) => s.cheminDeTerre !== b).map((b) => {
    const [x1, y1] = tourne(b, C, C + (s.forme === "rond-point" ? 95 : 60)), [x2, y2] = tourne(b, C, C + 200);
    return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#F3EFE8" stroke-width="3" stroke-dasharray="14 12"/>`;
  }).join("");
  const centre = s.forme === "rond-point"
    ? `<circle cx="${C}" cy="${C}" r="88" fill="#6E6A66"/><circle cx="${C}" cy="${C}" r="32" fill="#9DB58A" stroke="#F3EFE8" stroke-width="3"/>`
    : `<rect x="${C - L}" y="${C - L}" width="${2 * L}" height="${2 * L}" fill="#6E6A66"/>`;
  // piste cyclable continue le long de la route, du côté droit des usagers qui viennent du bras indiqué
  const piste = s.pisteCyclable ? {
    sud: `<rect x="${C + L + 2}" y="0" width="14" height="400" fill="#B5503C"/>`, nord: `<rect x="${C - L - 16}" y="0" width="14" height="400" fill="#B5503C"/>`,
    est: `<rect x="0" y="${C - L - 16}" width="400" height="14" fill="#B5503C"/>`, ouest: `<rect x="0" y="${C + L + 2}" width="400" height="14" fill="#B5503C"/>`,
  }[s.pisteCyclable] : "";
  const rails = s.rails ? (s.rails === "est-ouest"
    ? `<path d="M0 ${C + 19}H400M0 ${C + 31}H400" stroke="#3b3b3b" stroke-width="2"/>`
    : `<path d="M${C + 19} 0V400M${C + 31} 0V400" stroke="#3b3b3b" stroke-width="2"/>`) : "";
  const pietons = (s.pietons || []).map((b) => passagePietons(b)).join("");
  const panneaux = Object.entries(s.panneaux || {}).map(([b, c]) => panneau(b, c)).join("");
  const feux = Object.entries(s.feux || {}).map(([b, c]) => feu(b, c)).join("");
  const vehicules = (s.vehicules || []).map(vehicule).join("");
  const nord = `<g transform="translate(372 30)"><circle r="16" fill="#fff" opacity=".85"/><path d="M0 -11L6 6H-6z" fill="#222"/><text y="13" text-anchor="middle" font-size="9" font-weight="700" fill="#222">N</text></g>`;
  return `<svg class="permis-scene__svg" viewBox="0 0 400 400" role="img" aria-label="${esc(s.description)}" xmlns="http://www.w3.org/2000/svg">
  <rect width="400" height="400" fill="#9DB58A"/>${bras}${piste}${centre}${axes}${rails}${pietons}${panneaux}${feux}${vehicules}${nord}</svg>`;
}

// ---------- Tronçon de route (vue du dessus, circulation de gauche à droite sur les bandes du bas) ----------
const GENRES_ROUTE = ["voiture", "camion", "bus", "ambulance", "velo"];
const LIGNES = ["discontinue", "continue", "juxtaposee-discontinue-de-mon-cote", "juxtaposee-continue-de-mon-cote"];
const MOUV = ["tout-droit", "gauche", "droite", "insertion"];
const H = 36; // hauteur d'une bande de circulation

function controleRoute(s) {
  const p = [];
  if (typeof s.description !== "string" || s.description.trim() === "") p.push("description textuelle obligatoire (accessibilité)");
  const d = s.voiesD, g = s.voiesG ?? 0;
  if (!Number.isInteger(d) || d < 1 || d > 3) p.push("voiesD : 1 à 3 bandes dans le sens de A");
  if (!Number.isInteger(g) || g < 0 || g > 2) p.push("voiesG : 0 à 2 bandes en sens inverse");
  if (g > 0 && s.ligneCentrale && !LIGNES.includes(s.ligneCentrale)) p.push("ligne centrale inconnue");
  if (s.bretelle && s.bau) p.push("bretelle et bande d'arrêt d'urgence : dessiner l'une ou l'autre");
  for (const k of ["passagePietons", "arretBus"]) if (s[k] !== undefined && !(s[k] >= 20 && s[k] <= 360)) p.push(`${k} : position entre 20 et 360`);
  if (s.cote && !(s.cote.de < s.cote.a && typeof s.cote.texte === "string")) p.push("cote : de < a et texte");
  const ids = new Set();
  for (const v of s.vehicules || []) {
    if (!/^[A-Z]$/.test(v.id || "") || ids.has(v.id)) p.push("véhicule : identifiant d'une lettre majuscule, unique");
    ids.add(v.id);
    if (!GENRES_ROUTE.includes(v.genre)) p.push(`véhicule ${v.id} : genre inconnu`);
    const okVoie = v.voie === "bretelle" ? !!s.bretelle : v.voie === "bau" ? !!s.bau : Number.isInteger(v.voie) && v.voie < d && v.voie >= -g;
    if (!okVoie) p.push(`véhicule ${v.id} : bande inexistante`);
    if (!(v.x >= 20 && v.x <= 380)) p.push(`véhicule ${v.id} : position x entre 20 et 380`);
    if (v.vers && !MOUV.includes(v.vers)) p.push(`véhicule ${v.id} : mouvement inconnu`);
    if (v.vers === "insertion" && v.voie !== "bretelle") p.push(`véhicule ${v.id} : l'insertion part de la bretelle`);
    if (v.clignotant && !["gauche", "droite", "detresse"].includes(v.clignotant)) p.push(`véhicule ${v.id} : clignotant inconnu`);
    if (v.decale && !["gauche", "droite"].includes(v.decale)) p.push(`véhicule ${v.id} : décalage inconnu`);
  }
  return p;
}

function dessinerRoute(s) {
  const d = s.voiesD, g = s.voiesG ?? 0, trot = s.trottoirs ? 20 : 0;
  const yHaut = 24 + trot, yD = yHaut + g * H, yBas = yD + d * H; // haut de la chaussée, début des bandes de A, bas des bandes de A
  const yBau = yBas, hBau = s.bau ? 26 : 0, hBret = s.bretelle ? H : 0;
  const hauteur = yBas + hBau + hBret + trot + 44;
  const yVoie = (v) => v === "bau" ? yBau + hBau / 2 : v === "bretelle" ? yBas + H / 2 : v >= 0 ? yD + (d - 1 - v) * H + H / 2 : yHaut + (-1 - v) * H + H / 2;
  const el = [];
  el.push(`<rect width="400" height="${hauteur}" fill="#9DB58A"/>`);
  if (trot) el.push(`<rect y="${yHaut - trot}" width="400" height="${trot}" fill="#CFC6B8"/><rect y="${yBas + hBau + hBret}" width="400" height="${trot}" fill="#CFC6B8"/>`);
  el.push(`<rect y="${yHaut}" width="400" height="${yBas - yHaut}" fill="#6E6A66"/>`);
  if (s.bau) el.push(`<rect y="${yBau}" width="400" height="${hBau}" fill="#77726C"/><text x="392" y="${yBau + 17}" text-anchor="end" font-size="11" fill="#F3EFE8">bande d’arrêt d’urgence</text>`);
  if (s.bretelle) el.push(`<path d="M0 ${yBas}H240L320 ${yBas}L240 ${yBas + H}H0z" fill="#6E6A66"/><path d="M0 ${yBas}H250" stroke="#F3EFE8" stroke-width="3" stroke-dasharray="6 6"/><text x="8" y="${yBas + H - 8}" font-size="11" fill="#F3EFE8">bretelle d’accès</text>`);
  // bords de chaussée
  el.push(`<path d="M0 ${yHaut + 1}H400" stroke="#F3EFE8" stroke-width="2"/>`);
  if (!s.bretelle) el.push(`<path d="M0 ${yBas - 1}H400" stroke="#F3EFE8" stroke-width="2"/>`);
  // séparations entre bandes de même sens
  for (let k = 1; k < d; k++) el.push(`<path d="M0 ${yD + k * H}H400" stroke="#F3EFE8" stroke-width="2" stroke-dasharray="14 12"/>`);
  for (let k = 1; k < g; k++) el.push(`<path d="M0 ${yHaut + k * H}H400" stroke="#F3EFE8" stroke-width="2" stroke-dasharray="14 12"/>`);
  if (g > 0) {
    const l = s.ligneCentrale || "discontinue", cont = `stroke="#F3EFE8" stroke-width="3"`, disc = `stroke="#F3EFE8" stroke-width="3" stroke-dasharray="14 12"`;
    if (l === "continue") el.push(`<path d="M0 ${yD}H400" ${cont}/>`);
    else if (l === "discontinue") el.push(`<path d="M0 ${yD}H400" ${disc}/>`);
    else { // deux lignes juxtaposées : celle du bas est du côté de A
      const basContinue = l === "juxtaposee-continue-de-mon-cote";
      el.push(`<path d="M0 ${yD - 3}H400" ${basContinue ? disc : cont}/><path d="M0 ${yD + 3}H400" ${basContinue ? cont : disc}/>`);
    }
  }
  if (s.finVoie) { // la bande de droite se termine : rétrécissement
    const y0 = yD + (d - 1) * H;
    el.push(`<path d="M250 ${yBas}L340 ${y0}H400V${yBas}z" fill="#9DB58A"/><path d="M250 ${yBas}L340 ${y0}H400" stroke="#F3EFE8" stroke-width="2" fill="none"/>`);
  }
  if (s.passagePietons !== undefined) for (let y = yHaut + 4; y < yBas - 4; y += 12) el.push(`<rect x="${s.passagePietons}" y="${y}" width="26" height="6" fill="#fff"/>`);
  if (s.arretBus !== undefined) { const yb = yBas + hBau + hBret + (trot ? trot / 2 : 10); el.push(`<g transform="translate(${s.arretBus} ${yb})"><rect x="-20" y="-7" width="40" height="14" rx="3" fill="#1F5FA8"/><text y="4" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">ARRÊT</text></g>`); }
  if (s.cote) {
    const y = hauteur - 16;
    el.push(`<path d="M${s.cote.de} ${y}H${s.cote.a}M${s.cote.de} ${y - 6}v12M${s.cote.a} ${y - 6}v12" stroke="#222" stroke-width="2"/><text x="${(s.cote.de + s.cote.a) / 2}" y="${y - 5}" text-anchor="middle" font-size="12" font-weight="700" fill="#222">${esc(s.cote.texte)}</text>`);
  }
  for (const v of s.vehicules || []) el.push(vehiculeRoute(v, yVoie(v.voie), v.voie !== "bretelle" && v.voie !== "bau" && v.voie < 0));
  return `<svg class="permis-scene__svg" viewBox="0 0 400 ${hauteur}" role="img" aria-label="${esc(s.description)}" xmlns="http://www.w3.org/2000/svg">${el.join("")}</svg>`;
}

function vehiculeRoute(v, y0, inverse) {
  const coul = COUL[v.id] || "#444", sens = inverse ? -1 : 1;
  const y = y0 + (v.decale ? (v.decale === "gauche" ? -9 : 9) * sens : 0), x = v.x;
  const long = { voiture: 25, ambulance: 27, velo: 14, camion: 42, bus: 44 }[v.genre];
  const corps = {
    voiture: `<rect x="-25" y="-14" width="50" height="28" rx="7" fill="${coul}"/><rect x="7" y="-10" width="10" height="20" rx="3" fill="#fff" opacity=".55"/>`,
    ambulance: `<rect x="-27" y="-14" width="54" height="28" rx="5" fill="#F6F3EE" stroke="#C0392B" stroke-width="3"/><circle cx="20" cy="-7" r="4" fill="#2D6BE0"/><circle cx="20" cy="7" r="4" fill="#2D6BE0"/><path d="M-10 0h12M-4 -6v12" stroke="#C0392B" stroke-width="4"/>`,
    velo: `<circle cx="-9" cy="0" r="6" fill="none" stroke="${coul}" stroke-width="3"/><circle cx="9" cy="0" r="6" fill="none" stroke="${coul}" stroke-width="3"/><path d="M-9 0H9M3 -6v12" stroke="${coul}" stroke-width="3"/>`,
    camion: `<rect x="-42" y="-15" width="62" height="30" rx="3" fill="#8A8F96"/><rect x="22" y="-14" width="20" height="28" rx="4" fill="${coul}"/>`,
    bus: `<rect x="-44" y="-15" width="88" height="30" rx="6" fill="${coul}"/><rect x="30" y="-11" width="10" height="22" rx="2" fill="#fff" opacity=".55"/><text x="-6" y="5" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">BUS</text>`,
  }[v.genre];
  const cli = (cote) => { const yy = (cote === "gauche" ? -1 : 1) * 15; return `<circle cx="${long - 3}" cy="${yy}" r="5" fill="#F59E0B" stroke="#fff" stroke-width="1.5"/><circle cx="${-long + 3}" cy="${yy}" r="5" fill="#F59E0B" stroke="#fff" stroke-width="1.5"/>`; };
  const clignotants = !v.clignotant ? "" : v.clignotant === "detresse" ? cli("gauche") + cli("droite") : cli(v.clignotant);
  let fleche = "";
  if (v.vers) {
    const a = x + sens * (long + 6), b = x + sens * (long + 90), dy = { "tout-droit": 0, gauche: -H, droite: H, insertion: -H }[v.vers] * sens;
    const dpath = dy === 0 ? `M${a} ${y}L${b} ${y}` : `M${a} ${y}C${a + sens * 40} ${y} ${b - sens * 40} ${y + dy} ${b} ${y + dy}`;
    fleche = `<path d="${dpath}" stroke="${coul}" stroke-width="4" stroke-dasharray="9 6" fill="none" marker-end="url(#flr-${v.id})"/><defs><marker id="flr-${v.id}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="${coul}"/></marker></defs>`;
  }
  const etiquette = v.genre === "voiture" ? `<text x="${x - 4 * sens}" y="${y + 6}" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">${esc(v.id)}</text>`
    : `<text x="${x}" y="${y - 20}" text-anchor="middle" font-size="15" font-weight="700" fill="${v.genre === "ambulance" ? "#C0392B" : "#222"}">${esc(v.id)}</text>`;
  return `<g data-vehicule="${esc(v.id)}">${fleche}<g transform="translate(${x} ${y}) scale(${sens} 1)">${corps}${clignotants}</g>${etiquette}</g>`;
}
