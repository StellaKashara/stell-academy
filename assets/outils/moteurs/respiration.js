// Stell’ A-cademy — moteur « Stell’ Respiration » : rythme guidé pour se poser quelques minutes.
// Module pur : aucune dépendance, aucun envoi. Exercice de détente, pas un soin.

export const VERSION_MOTEUR = "respiration 1.0.0";

export const RYTHMES = {
  equilibre: { nom: "Équilibre (5 s / 5 s)", inspire: 5, retenue: 0, expire: 5 },
  apaisant: { nom: "Apaisant (4 s / 6 s)", inspire: 4, retenue: 0, expire: 6 },
  carre: { nom: "Carré (4 s / 4 s / 4 s / 4 s)", inspire: 4, retenue: 4, expire: 4, pause: 4 },
};
export const DUREES = [1, 2, 3, 5];

/** Durée d’un cycle en secondes. */
export function dureeCycle(r) {
  return r.inspire + (r.retenue || 0) + r.expire + (r.pause || 0);
}

/** Plan de la séance : liste des phases et nombre de cycles pour la durée choisie (en minutes). */
export function plan(rythme, minutes) {
  const r = RYTHMES[rythme] || RYTHMES.equilibre;
  const m = DUREES.includes(Number(minutes)) ? Number(minutes) : 2;
  const cycle = dureeCycle(r);
  const cycles = Math.max(1, Math.round((m * 60) / cycle));
  const phases = [["inspire", r.inspire], ["retenue", r.retenue || 0], ["expire", r.expire], ["pause", r.pause || 0]].filter(([, s]) => s > 0);
  return { rythme: r, minutes: m, cycle, cycles, phases, dureeTotale: cycles * cycle };
}

/** Où en est-on à l’instant t (secondes depuis le début) ? */
export function phaseA(p, t) {
  if (t >= p.dureeTotale) return { fini: true, cycle: p.cycles, phase: null, restant: 0, progression: 1 };
  const dans = t % p.cycle;
  let cumul = 0;
  for (const [nom, s] of p.phases) {
    if (dans < cumul + s) return { fini: false, cycle: Math.floor(t / p.cycle) + 1, phase: nom, restant: Math.ceil(cumul + s - dans), progression: (dans - cumul) / s };
    cumul += s;
  }
  return { fini: false, cycle: Math.floor(t / p.cycle) + 1, phase: p.phases[0][0], restant: p.phases[0][1], progression: 0 };
}
