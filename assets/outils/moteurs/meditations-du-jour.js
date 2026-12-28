// Méditations à lire : un texte par jour, sans répétition pendant un an (objectif : 365 textes).
// Les textes sont ajoutés par séries (textes-01.js, textes-02.js…), toujours à la fin, pour ne pas décaler les jours passés.
import serie1 from "./textes-01.js";
import serie2 from "./textes-02.js";
import serie3 from "./textes-03.js";
import serie4 from "./textes-04.js";
import serie5 from "./textes-05.js";

export const TEXTES = [...serie1, ...serie2, ...serie3, ...serie4, ...serie5];
export const OBJECTIF = 365;
/** Premier jour : le texte n° 1 est celui du 25 décembre 2026. */
export const DEBUT = Date.UTC(2026, 11, 25);

/** Numéro du jour (0, 1, 2…) depuis le début, d’après la date du calendrier de la personne. */
export function numeroDuJour(date = new Date()) {
  const jour = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((jour - DEBUT) / 86400000);
}

/** Index du texte du jour : un texte différent chaque jour pendant 365 jours, puis le cycle recommence. */
export function indexDuJour(date = new Date(), nombre = TEXTES.length) {
  if (!nombre) return -1;
  const n = ((numeroDuJour(date) % OBJECTIF) + OBJECTIF) % OBJECTIF;
  return n < nombre ? n : n % nombre; // tant que les 365 textes ne sont pas tous écrits
}
