// Stell’ A-cademy — Permis de conduire : répétition espacée (cahier des charges F5).
// Erreur le jour J0 -> rappels à J1, J3, J7, J14, J30. Nouvelle erreur : retour au premier intervalle.
// Réussite : on avance d'un intervalle ; après le dernier, la question sort de la file. Calendrier configurable.

export const VERSION_MOTEUR = "permis-revision 1.0.0";
export const INTERVALLES = [1, 3, 7, 14, 30];

export function ajouterJours(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** État après une erreur (quel que soit l'état précédent). */
export function apresErreur(jour, intervalles = INTERVALLES) {
  return { etape: 0, prochaine: ajouterJours(jour, intervalles[0]), terminee: false };
}

/** État après une réussite lors d'un rappel. */
export function apresReussite(etat, jour, intervalles = INTERVALLES) {
  if (!etat || etat.terminee) return etat;
  const suivante = etat.etape + 1;
  if (suivante >= intervalles.length) return { etape: suivante, prochaine: null, terminee: true };
  return { etape: suivante, prochaine: ajouterJours(jour, intervalles[suivante]), terminee: false };
}

/** Identifiants des questions à revoir aujourd'hui (les plus en retard d'abord). */
export function aReviser(etats, aujourdhui) {
  return Object.entries(etats)
    .filter(([, e]) => e && !e.terminee && e.prochaine <= aujourdhui)
    .sort((a, b) => (a[1].prochaine < b[1].prochaine ? -1 : a[1].prochaine > b[1].prochaine ? 1 : 0))
    .map(([id]) => id);
}
