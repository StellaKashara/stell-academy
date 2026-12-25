// Stell’ A-cademy — mélodies de « Stell’ Méditation ». Module pur (aucun son ici) : il décrit les notes.
// Improvisations lentes (gammes pentatoniques, toujours harmonieuses), ensembles de plusieurs instruments
// et grands classiques du domaine public.
// Un « tour » renvoie { evenements: [[instrument, noteMidi, debut (s), duree (s), force]], duree (s) } ; il se joue en boucle.

const NOMS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** « F#5 » → 78 (note MIDI). */
export function midi(nom) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(nom);
  if (!m) throw new Error(`note inconnue : ${nom}`);
  return 12 * (Number(m[3]) + 1) + NOMS[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}

/** Partition « F#5:1 A5:1 -:2 » (note:durée en temps ; « - » = silence) → [[midi|null, temps]]. */
export function partition(texte) {
  return texte.trim().split(/\s+/).map((jeton) => {
    const [n, d] = jeton.split(":");
    return [n === "-" ? null : midi(n), Number(d)];
  });
}

/** Morceau en boucle : plusieurs voix (instrument, partition), même longueur, tempo en noires par minute. */
function morceau(tempo, voix, pause = 2) {
  const temps = 60 / tempo;
  const longueurs = voix.map(([, p]) => p.reduce((s, [, d]) => s + d, 0));
  const duree = Math.max(...longueurs) * temps + pause;
  const evenements = [];
  voix.forEach(([instrument, p, force = 0.8]) => {
    let t = 0;
    for (const [note, d] of p) {
      if (note !== null) evenements.push([instrument, note, t * temps, d * temps * 0.95, force]);
      t += d;
    }
  });
  return () => ({ tour: () => ({ evenements, duree }) });
}

/** Petit générateur pseudo-aléatoire, pour des improvisations variées mais reproductibles dans les tests. */
function hasard(graine = Date.now()) {
  let s = graine % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const choisir = (r, liste) => liste[Math.floor(r() * liste.length)];

// Gamme pentatonique de ré majeur : toutes les notes s’accordent entre elles.
const PENTA = ["D4", "E4", "F#4", "A4", "B4", "D5", "E5", "F#5", "A5"].map(midi);
const ACCORDS = [["D3", "A3", "F#4"], ["B2", "F#3", "D4"], ["G2", "D3", "B3"], ["A2", "E3", "C#4"]].map((a) => a.map(midi));

function improvisation(instrument, graine) {
  const r = hasard(graine);
  return () => ({
    tour() {
      const evenements = [];
      let duree;
      if (instrument === "piano") {
        const accord = choisir(r, ACCORDS);
        evenements.push(["piano", accord[0], 0, 4, 0.5], ["piano", accord[2], 0.05, 4, 0.4]);
        let t = 0.8;
        for (let i = 0; i < 4; i++) { if (r() > 0.25) evenements.push(["piano", choisir(r, PENTA), t, 1.2, 0.55 + r() * 0.2]); t += 1 + r() * 0.8; }
        duree = Math.max(6, t + 0.5);
      } else if (instrument === "harpe") {
        const accord = choisir(r, ACCORDS);
        const notes = [...accord, accord[1] + 12, accord[2] + 12, accord[1] + 12];
        notes.forEach((n, i) => evenements.push(["harpe", n, i * 0.42, 1.5, 0.55]));
        if (r() > 0.4) evenements.push(["harpe", choisir(r, PENTA) + 12, 2.8, 1.5, 0.45]);
        duree = 4.2;
      } else if (instrument === "cordes") {
        const accord = choisir(r, ACCORDS);
        accord.forEach((n) => evenements.push(["cordes", n, 0, 7, 0.7]));
        duree = 7.5;
      } else { // flûte
        let t = 0;
        for (let i = 0; i < 3; i++) { const d = 1.5 + r() * 1.5; evenements.push(["flute", choisir(r, PENTA) + 12, t, d, 0.6]); t += d + 0.3 + r(); }
        duree = t + 1;
      }
      return { evenements, duree };
    },
  });
}

// ----- Grands classiques (domaine public) -----

// Erik Satie, Gymnopédie n° 1 (1888) : accompagnement en balancement et début de la mélodie.
const GYMNO_ACC = partition("G2:1 B3:2 D2:1 A3:2 ".repeat(6));
const GYMNO_ACC2 = partition("-:1 D4:2 -:1 C#4:2 ".repeat(6));
const GYMNO_ACC3 = partition("-:1 F#4:2 -:1 F#4:2 ".repeat(6));
const GYMNO_MEL = partition("-:12 F#5:1 A5:1 G5:1 F#5:1 C#5:1 B4:1 C#5:1 D5:1 A4:1 F#4:9 -:6");

// Johann Pachelbel, Canon en ré : la basse obstinée, les accords et la première voix.
const CANON_BASSE = partition("D3:2 A2:2 B2:2 F#2:2 G2:2 D2:2 G2:2 A2:2 ".repeat(3));
const CANON_ACC = partition("F#3:2 E3:2 D3:2 C#3:2 B2:2 A2:2 B2:2 C#3:2 ".repeat(3));
const CANON_V1 = partition("-:16 F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2");

// Ludwig van Beethoven, Lettre à Élise (1810) : thème principal.
const ELISE = partition(`E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 -:0.5
  C4:0.5 E4:0.5 A4:0.5 B4:1.5 -:0.5 E4:0.5 G#4:0.5 B4:0.5 C5:1.5 -:0.5
  E4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 -:0.5
  C4:0.5 E4:0.5 A4:0.5 B4:1.5 -:0.5 E4:0.5 C5:0.5 B4:0.5 A4:3`);

// Johannes Brahms, Berceuse (Wiegenlied, 1868).
const BRAHMS = partition(`E4:0.5 E4:0.5 G4:2 E4:0.5 E4:0.5 G4:2 E4:0.5 G4:0.5 C5:1 B4:1.5 A4:0.5 A4:1 G4:1
  D4:0.5 E4:0.5 F4:1 D4:1 D4:0.5 E4:0.5 F4:2 D4:0.5 F4:0.5 B4:0.5 A4:0.5 G4:1 B4:1 C5:2
  C4:0.5 C4:0.5 C5:2 A4:0.5 F4:0.5 G4:2 E4:0.5 C4:0.5 F4:1 G4:1 A4:1 G4:2
  C4:0.5 C4:0.5 C5:2 A4:0.5 F4:0.5 G4:2 E4:0.5 C4:0.5 F4:1 E4:1 D4:1 C4:3`);

// Greensleeves (air anglais traditionnel, XVIe siècle).
const GREENSLEEVES = partition(`A4:1 C5:2 D5:1 E5:1.5 F5:0.5 E5:1 D5:2 B4:1 G4:1.5 A4:0.5 B4:1
  C5:2 A4:1 A4:1.5 G#4:0.5 A4:1 B4:2 G#4:1 E4:2 A4:1 C5:2 D5:1 E5:1.5 F5:0.5 E5:1
  D5:2 B4:1 G4:1.5 A4:0.5 B4:1 C5:1.5 B4:0.5 A4:1 G#4:1.5 F#4:0.5 G#4:1 A4:3 -:3
  G5:3 G5:1.5 F#5:0.5 E5:1 D5:2 B4:1 G4:1.5 A4:0.5 B4:1 C5:2 A4:1 A4:1.5 G#4:0.5 A4:1
  B4:2 G#4:1 E4:3 G5:3 G5:1.5 F#5:0.5 E5:1 D5:2 B4:1 G4:1.5 A4:0.5 B4:1
  C5:1.5 B4:0.5 A4:1 G#4:1.5 F#4:0.5 G#4:1 A4:3`);

// ----- Ensembles : plusieurs instruments ensemble -----

/** Improvisation en ensemble : accords tenus aux cordes, arpèges de harpe, quelques notes de piano ou de flûte. */
function ensemble(soliste, graine) {
  const r = hasard(graine);
  return () => ({
    tour() {
      const accord = choisir(r, ACCORDS);
      const evenements = accord.map((n) => ["cordes", n, 0, 7.5, 0.5]);
      [accord[0] + 12, accord[1] + 12, accord[2] + 12, accord[1] + 24].forEach((n, i) => evenements.push(["harpe", n, 0.3 + i * 0.45, 1.6, 0.45]));
      let t = 2.6;
      for (let i = 0; i < 3; i++) {
        if (r() > 0.2) evenements.push([soliste, choisir(r, PENTA) + (soliste === "flute" ? 12 : 0), t, soliste === "flute" ? 1.6 : 1.2, 0.6]);
        t += 1.3 + r() * 0.7;
      }
      return { evenements, duree: 8 };
    },
  });
}

// Canon de Pachelbel en ensemble : basse aux cordes, arpèges de harpe sur chaque accord, première voix au piano.
const CANON_ACCORDS = [["D4", "F#4", "A4"], ["A3", "C#4", "E4"], ["B3", "D4", "F#4"], ["F#3", "A3", "C#4"], ["G3", "B3", "D4"], ["D4", "F#4", "A4"], ["G3", "B3", "D4"], ["A3", "C#4", "E4"]];
const CANON_ARPEGES = partition(Array(3).fill(CANON_ACCORDS.map(([a, b, c]) => `${a}:0.5 ${b}:0.5 ${c}:0.5 ${b}:0.5`).join(" ")).join(" "));

/** Mélodies proposées (dans l’ordre du menu). */
export const MELODIES = {
  aucune: { nom: "Aucune" },
  piano: { nom: "Piano doux (improvisation)", creer: (g) => improvisation("piano", g)() },
  harpe: { nom: "Harpe (arpèges)", creer: (g) => improvisation("harpe", g)() },
  cordes: { nom: "Cordes (accords tenus)", creer: (g) => improvisation("cordes", g)() },
  flute: { nom: "Flûte (mélodie lente)", creer: (g) => improvisation("flute", g)() },
  ensemble: { nom: "Ensemble doux (cordes, harpe, piano)", creer: (g) => ensemble("piano", g)() },
  ensembleFlute: { nom: "Ensemble aérien (cordes, harpe, flûte)", creer: (g) => ensemble("flute", g)() },
  gymnopedie: { nom: "Gymnopédie n° 1 · Satie (piano)", creer: morceau(66, [["piano", GYMNO_ACC, 0.45], ["piano", GYMNO_ACC2, 0.35], ["piano", GYMNO_ACC3, 0.3], ["piano", GYMNO_MEL, 0.7]]) },
  canon: { nom: "Canon · Pachelbel (cordes)", creer: morceau(50, [["cordes", CANON_BASSE, 0.6], ["cordes", CANON_ACC, 0.45], ["cordes", CANON_V1, 0.6]]) },
  canonEnsemble: { nom: "Canon · Pachelbel (cordes, harpe et piano)", creer: morceau(50, [["cordes", CANON_BASSE, 0.55], ["harpe", CANON_ARPEGES, 0.35], ["piano", CANON_V1, 0.6]]) },
  gymnoFlute: { nom: "Gymnopédie n° 1 · Satie (piano et flûte)", creer: morceau(66, [["piano", GYMNO_ACC, 0.45], ["piano", GYMNO_ACC2, 0.35], ["piano", GYMNO_ACC3, 0.3], ["flute", GYMNO_MEL, 0.6]]) },
  elise: { nom: "Lettre à Élise · Beethoven (piano)", creer: morceau(60, [["piano", ELISE, 0.65]]) },
  brahms: { nom: "Berceuse · Brahms (harpe)", creer: morceau(76, [["harpe", BRAHMS, 0.7]]) },
  brahmsEnsemble: { nom: "Berceuse · Brahms (harpe et flûte)", creer: morceau(76, [["harpe", BRAHMS, 0.55], ["flute", BRAHMS.map(([n, d]) => [n === null ? null : n + 12, d]), 0.35]]) },
  greensleeves: { nom: "Greensleeves · air traditionnel (flûte)", creer: morceau(84, [["flute", GREENSLEEVES, 0.65]]) },
};

/** Rangement du menu. */
export const GROUPES = [
  ["Un instrument", ["piano", "harpe", "cordes", "flute"]],
  ["Plusieurs instruments", ["ensemble", "ensembleFlute", "canonEnsemble", "gymnoFlute", "brahmsEnsemble"]],
  ["Grands classiques", ["gymnopedie", "canon", "elise", "brahms", "greensleeves"]],
];
