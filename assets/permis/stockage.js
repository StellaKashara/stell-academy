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
  // Aperçu privé uniquement : ?date=AAAA-MM-JJ permet de tester les règles qui entrent en vigueur plus tard.
  try {
    const p = new URLSearchParams(window.location.search).get("date");
    if (p && /^\d{4}-\d{2}-\d{2}$/.test(p) && donnees()?.apercu) return p;
  } catch { /* ignoré */ }
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Données de la rubrique, intégrées dans la page au moment de la construction. */
export function donnees() {
  const el = document.getElementById("permis-donnees");
  return el ? JSON.parse(el.textContent) : null;
}

/**
 * Contexte des questions :
 * - "publie" : questions validées (site public) ;
 * - "relecture" : aperçu privé, questions relues par Stell’ A-cademy, en attente de la personne agréée ;
 * - "demo" : aperçu privé, questions fictives.
 */
export function contexte(D) {
  if (D.relecture?.length) return "relecture"; // aperçu privé : questions publiées + questions en relecture
  if (D.questions.length) return "publie";
  if (D.demo.length) return "demo";
  return "vide";
}

export const BANDEAUX = {
  relecture: "<strong>Aperçu privé — nouvelles questions en relecture.</strong> Les questions déjà publiées sont mélangées à de nouvelles questions rédigées à partir des textes officiels, pas encore validées. Ces dernières ne sont pas publiées sur le site.",
  demo: "<strong>Aperçu privé — démonstration.</strong> Questions fictives, sans aucune règle de circulation : elles servent uniquement à tester le fonctionnement et ne seront jamais publiées.",
};

/** Banque de questions pour une région, selon le contexte. */
export function banque(D, region, jour, { questionsApplicables, dansPeriode }) {
  const publiees = questionsApplicables(D.questions, { aujourdhui: jour, region });
  const relecture = D.relecture?.length ? dansPeriode(D.relecture, { aujourdhui: jour, region }) : [];
  if (publiees.length || relecture.length) return [...publiees, ...relecture];
  if (D.demo.length) return D.demo.filter((q) => q.regions.includes(region));
  return [];
}
