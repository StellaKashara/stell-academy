// Stell’ A-cademy — Permis de conduire : progression gardée sur l'appareil de l'élève (cahier des charges K2).
// Rien n'est envoyé : les données restent dans le navigateur (localStorage) et l'élève peut tout effacer.
// Si le navigateur refuse le stockage (navigation privée…), la rubrique fonctionne sans mémoire.

const CLE = "stell-permis-v1";
const VIDE = () => ({ version: 1, region: null, reponses: [], revision: {}, favoris: [], seances: 0, examens: [] });
const MAX_REPONSES = 5000; // limite de taille : les plus anciennes réponses sont oubliées

export function lire() {
  try {
    const brut = window.localStorage.getItem(CLE);
    if (!brut) return VIDE();
    const d = JSON.parse(brut);
    return d && d.version === 1 ? { ...VIDE(), ...d } : VIDE();
  } catch {
    return VIDE();
  }
}

export function ecrire(d) {
  try {
    if (d.reponses.length > MAX_REPONSES) d.reponses = d.reponses.slice(-MAX_REPONSES);
    window.localStorage.setItem(CLE, JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

export function modifier(fn) {
  const d = lire();
  fn(d);
  return ecrire(d) ? d : d;
}

export function toutEffacer() {
  try {
    window.localStorage.removeItem(CLE);
  } catch { /* rien à effacer */ }
}

export function aujourdhui() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Données de la rubrique, intégrées dans la page au moment de la construction. */
export function donnees() {
  const el = document.getElementById("permis-donnees");
  return el ? JSON.parse(el.textContent) : null;
}
