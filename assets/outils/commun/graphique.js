// Stell’ A-cademy — graphiques SVG légers, aux couleurs de la charte, sans bibliothèque.
// Les couleurs passent par des variables CSS (thème clair et sombre).
// Chaque graphique doit être accompagné d'un tableau équivalent (alternative accessible).

const L = 640;   // largeur logique
const H = 360;   // hauteur logique
const M = { haut: 20, droite: 20, bas: 44, gauche: 72 };

function echelle(v, max, taille) {
  return max > 0 ? (v / max) * taille : 0;
}

function graduations(max, n = 4, min = 0) {
  if (!(max > min)) return [min];
  const brut = (max - min) / n;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= brut) || brut;
  const res = [];
  for (let v = Math.ceil(min / pas - 1e-9) * pas; v <= max + 1e-9; v += pas) res.push(Math.abs(v) < 1e-9 ? 0 : v);
  return res;
}

function esc(t) {
  return String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

/**
 * Graphique en droites (x = volume, y = montants).
 * @param {{xMax:number, yMax:number, droites:{id:string, libelle:string, points:number[][]}[],
 *   intersection?:{x:number,y:number}|null, reperes?:{libelle:string,x:number}[]}} d
 * @param {{titre:string, libelleX:string, formatX:(n:number)=>string, formatY:(n:number)=>string}} o
 * @returns {string} SVG
 */
export function graphiqueDroites(d, o) {
  const w = L - M.gauche - M.droite;
  const h = H - M.haut - M.bas;
  const yMin = Math.min(0, d.yMin ?? 0);
  const X = (x) => M.gauche + echelle(x, d.xMax, w);
  const Y = (y) => M.haut + h - echelle(y - yMin, d.yMax - yMin, h);
  const parts = [];
  parts.push(`<svg class="graphique" viewBox="0 0 ${L} ${H}" role="img" aria-label="${esc(o.titre)}" xmlns="http://www.w3.org/2000/svg">`);
  for (const v of graduations(d.yMax, 4, yMin)) {
    parts.push(`<line class="graphique__grille" x1="${M.gauche}" x2="${L - M.droite}" y1="${Y(v)}" y2="${Y(v)}"/>`);
    parts.push(`<text class="graphique__texte" x="${M.gauche - 8}" y="${Y(v) + 4}" text-anchor="end">${esc(o.formatY(v))}</text>`);
  }
  for (const v of graduations(d.xMax, 5)) {
    parts.push(`<text class="graphique__texte" x="${X(v)}" y="${H - M.bas + 18}" text-anchor="middle">${esc(o.formatX(v))}</text>`);
  }
  parts.push(`<text class="graphique__texte" x="${M.gauche + w / 2}" y="${H - 6}" text-anchor="middle">${esc(o.libelleX)}</text>`);
  parts.push(`<line class="graphique__axe" x1="${M.gauche}" x2="${M.gauche}" y1="${M.haut}" y2="${M.haut + h}"/>`);
  parts.push(`<line class="graphique__axe" x1="${M.gauche}" x2="${L - M.droite}" y1="${Y(0)}" y2="${Y(0)}"/>`);
  for (const r of d.reperes || []) {
    if (!(r.x > 0) || r.x > d.xMax) continue;
    parts.push(`<line class="graphique__repere" x1="${X(r.x)}" x2="${X(r.x)}" y1="${M.haut}" y2="${M.haut + h}"/>`);
    parts.push(`<text class="graphique__texte graphique__texte--repere" x="${X(r.x) + 4}" y="${M.haut + 12}">${esc(r.libelle)}</text>`);
  }
  for (const dr of d.droites) {
    const pts = dr.points.map(([x, y]) => `${X(x).toFixed(2)},${Y(y).toFixed(2)}`).join(" ");
    parts.push(`<polyline class="graphique__ligne graphique__ligne--${esc(dr.id)}" points="${pts}"/>`);
  }
  if (d.intersection) {
    const { x, y } = d.intersection;
    parts.push(`<circle class="graphique__point" cx="${X(x).toFixed(2)}" cy="${Y(y).toFixed(2)}" r="6"/>`);
    parts.push(`<text class="graphique__texte graphique__texte--point" x="${(X(x) + 10).toFixed(2)}" y="${(Y(y) + 18).toFixed(2)}">Seuil</text>`);
  }
  parts.push("</svg>");
  return parts.join("");
}

export const _interne = { graduations };

/**
 * Graphique radar (valeurs entre 0 et 1). Les axes sans valeur (null) sont affichés sans point.
 * @param {{libelle:string, valeur:number|null}[]} axes
 * @param {string} titre  texte accessible
 * @returns {string} SVG
 */
export function radar(axes, titre) {
  const T = 360, c = T / 2, R = 120;
  const n = axes.length;
  const pt = (k, v) => {
    const a = -Math.PI / 2 + (2 * Math.PI * k) / n;
    return [c + Math.cos(a) * R * v, c + Math.sin(a) * R * v];
  };
  const p = [`<svg class="graphique graphique--radar" viewBox="-80 0 ${T + 160} ${T}" role="img" aria-label="${esc(titre)}" xmlns="http://www.w3.org/2000/svg">`];
  for (const g of [0.2, 0.4, 0.6, 0.8, 1]) {
    p.push(`<polygon class="graphique__grille" fill="none" points="${axes.map((_, k) => pt(k, g).map((x) => x.toFixed(1)).join(",")).join(" ")}"/>`);
  }
  axes.forEach((ax, k) => {
    const [x, y] = pt(k, 1);
    const [lx, ly] = pt(k, 1.16);
    p.push(`<line class="graphique__axe" x1="${c}" y1="${c}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`);
    const ancre = Math.abs(lx - c) < 8 ? "middle" : lx > c ? "start" : "end";
    // Libellés longs sur deux lignes pour rester lisibles sur téléphone
    const mots = String(ax.libelle).split(" ");
    const coupe = ax.libelle.length > 14 && mots.length > 1 ? Math.ceil(mots.length / 2) : mots.length;
    const lignes = [mots.slice(0, coupe).join(" "), mots.slice(coupe).join(" ")].filter(Boolean);
    const y0 = ly + 4 - (lignes.length - 1) * (ly < c - 8 ? 14 : ly > c + 8 ? 0 : 7);
    p.push(`<text class="graphique__texte" x="${lx.toFixed(1)}" y="${y0.toFixed(1)}" text-anchor="${ancre}">${lignes.map((l, j) => `<tspan x="${lx.toFixed(1)}" dy="${j ? 14 : 0}">${esc(l)}</tspan>`).join("")}</text>`);
  });
  const valides = axes.map((ax, k) => (ax.valeur == null ? null : pt(k, Math.max(0, Math.min(1, ax.valeur)))));
  const poly = valides.map((v, k) => v || pt(k, 0));
  p.push(`<polygon class="graphique__zone" points="${poly.map((v) => v.map((x) => x.toFixed(1)).join(",")).join(" ")}"/>`);
  valides.forEach((v) => { if (v) p.push(`<circle class="graphique__point" cx="${v[0].toFixed(1)}" cy="${v[1].toFixed(1)}" r="4"/>`); });
  p.push("</svg>");
  return p.join("");
}
