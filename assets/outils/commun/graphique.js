// Stell’ A-cademy — graphiques SVG légers, aux couleurs de la charte, sans bibliothèque.
// Les couleurs passent par des variables CSS (thème clair et sombre).
// Chaque graphique doit être accompagné d'un tableau équivalent (alternative accessible).

const L = 640;   // largeur logique
const H = 360;   // hauteur logique
const M = { haut: 20, droite: 20, bas: 44, gauche: 72 };

function echelle(v, max, taille) {
  return max > 0 ? (v / max) * taille : 0;
}

function graduations(max, n = 4) {
  if (!(max > 0)) return [0];
  const brut = max / n;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= brut) || brut;
  const res = [];
  for (let v = 0; v <= max + 1e-9; v += pas) res.push(v);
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
  const X = (x) => M.gauche + echelle(x, d.xMax, w);
  const Y = (y) => M.haut + h - echelle(y, d.yMax, h);
  const parts = [];
  parts.push(`<svg class="graphique" viewBox="0 0 ${L} ${H}" role="img" aria-label="${esc(o.titre)}" xmlns="http://www.w3.org/2000/svg">`);
  for (const v of graduations(d.yMax)) {
    parts.push(`<line class="graphique__grille" x1="${M.gauche}" x2="${L - M.droite}" y1="${Y(v)}" y2="${Y(v)}"/>`);
    parts.push(`<text class="graphique__texte" x="${M.gauche - 8}" y="${Y(v) + 4}" text-anchor="end">${esc(o.formatY(v))}</text>`);
  }
  for (const v of graduations(d.xMax, 5)) {
    parts.push(`<text class="graphique__texte" x="${X(v)}" y="${H - M.bas + 18}" text-anchor="middle">${esc(o.formatX(v))}</text>`);
  }
  parts.push(`<text class="graphique__texte" x="${M.gauche + w / 2}" y="${H - 6}" text-anchor="middle">${esc(o.libelleX)}</text>`);
  parts.push(`<line class="graphique__axe" x1="${M.gauche}" x2="${M.gauche}" y1="${M.haut}" y2="${M.haut + h}"/>`);
  parts.push(`<line class="graphique__axe" x1="${M.gauche}" x2="${L - M.droite}" y1="${M.haut + h}" y2="${M.haut + h}"/>`);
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
