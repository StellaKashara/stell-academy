// Stell’ A-cademy — sons de « Stell’ Méditation », fabriqués par le navigateur (Web Audio).
// Aucun fichier son, aucun envoi : cloche douce et fonds sonores continus (pluie, vagues, nappe, souffle).

let ctx = null;
let sortie = null; // volume général du fond sonore
let fond = null;   // { nom, arreter() }

export const FONDS = {
  aucun: "Aucun",
  pluie: "Pluie douce",
  vagues: "Vagues",
  nappe: "Nappe apaisante",
  souffle: "Souffle doux",
};

/** Contexte audio, créé au premier geste de la personne (obligatoire sur téléphone). */
export function contexte() {
  // iPhone et iPad : jouer le son même quand le bouton « silencieux » est activé (Safari 17 et plus).
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* ancien Safari */ }
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    sortie = ctx.createGain();
    sortie.gain.value = 0.5;
    sortie.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

/** Cloche douce (environ 4 secondes). */
export function cloche() {
  const a = contexte();
  const t = a.currentTime;
  [[528, 0.32], [1056, 0.12], [1584, 0.06]].forEach(([frequence, volume]) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = "sine";
    o.frequency.value = frequence;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + 4.1);
  });
}

/** Volume du fond sonore, de 0 à 1. */
export function volume(v) {
  if (!sortie) return;
  sortie.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), ctx.currentTime, 0.1);
}

/** Bruit en boucle : « rose » (pluie) ou « brun » (vagues, souffle), plus grave et plus doux. */
function bruit(a, couleur) {
  const duree = 4;
  const tampon = a.createBuffer(1, a.sampleRate * duree, a.sampleRate);
  const d = tampon.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, dernier = 0;
  for (let i = 0; i < d.length; i++) {
    const blanc = Math.random() * 2 - 1;
    if (couleur === "brun") {
      dernier = (dernier + 0.02 * blanc) / 1.02;
      d[i] = dernier * 3.5;
    } else {
      b0 = 0.99765 * b0 + blanc * 0.099046;
      b1 = 0.963 * b1 + blanc * 0.2965164;
      b2 = 0.57 * b2 + blanc * 1.0526913;
      d[i] = (b0 + b1 + b2 + blanc * 0.1848) * 0.11;
    }
  }
  const source = a.createBufferSource();
  source.buffer = tampon;
  source.loop = true;
  return source;
}

function filtre(a, type, frequence, q = 0.7) {
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequence;
  f.Q.value = q;
  return f;
}

/** Oscillation lente d’un réglage (va-et-vient des vagues, respiration de la nappe). */
function lfo(a, frequence, amplitude, cible) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.frequency.value = frequence;
  g.gain.value = amplitude;
  o.connect(g).connect(cible);
  o.start();
  return o;
}

const FABRIQUES = {
  pluie(a, entree) {
    const s = bruit(a, "rose");
    const g = a.createGain();
    g.gain.value = 0.55;
    s.connect(filtre(a, "highpass", 500)).connect(filtre(a, "lowpass", 7000)).connect(g).connect(entree);
    s.start();
    return [s];
  },
  vagues(a, entree) {
    const s = bruit(a, "brun");
    const passeBas = filtre(a, "lowpass", 700);
    const g = a.createGain();
    g.gain.value = 0.5;
    const houle = lfo(a, 0.09, 0.42, g.gain); // une vague toutes les 11 secondes environ
    const ressac = lfo(a, 0.09, 400, passeBas.frequency);
    s.connect(passeBas).connect(g).connect(entree);
    s.start();
    return [s, houle, ressac];
  },
  nappe(a, entree) {
    const g = a.createGain();
    g.gain.value = 0.08;
    const passeBas = filtre(a, "lowpass", 1200);
    g.connect(passeBas).connect(entree);
    const sources = [196, 293.66, 392, 196.6].map((f) => {
      const o = a.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.connect(g);
      o.start();
      return o;
    });
    sources.push(lfo(a, 0.07, 0.03, g.gain));
    return sources;
  },
  souffle(a, entree) {
    const s = bruit(a, "brun");
    const g = a.createGain();
    g.gain.value = 0.7;
    s.connect(filtre(a, "lowpass", 450)).connect(g).connect(entree);
    s.start();
    return [s];
  },
};

/** Lance un fond sonore (en fondu), ou l’arrête avec « aucun ». */
export function jouerFond(nom) {
  if (fond?.nom === nom) return;
  arreterFond();
  if (!FABRIQUES[nom]) return;
  const a = contexte();
  const fondu = a.createGain();
  fondu.gain.setValueAtTime(0.0001, a.currentTime);
  fondu.gain.exponentialRampToValueAtTime(1, a.currentTime + 2);
  fondu.connect(sortie);
  const sources = FABRIQUES[nom](a, fondu);
  fond = {
    nom,
    arreter() {
      const t = a.currentTime;
      fondu.gain.cancelScheduledValues(t);
      fondu.gain.setValueAtTime(fondu.gain.value || 0.0001, t);
      fondu.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      sources.forEach((s) => { try { s.stop(t + 1.6); } catch { /* déjà arrêté */ } });
      setTimeout(() => fondu.disconnect(), 1800);
    },
  };
}

export function arreterFond() {
  fond?.arreter();
  fond = null;
}

export const fondEnCours = () => fond?.nom || null;
