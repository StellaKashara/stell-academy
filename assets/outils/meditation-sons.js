// Stell’ A-cademy — sons de « Stell’ Méditation », fabriqués par le navigateur (Web Audio).
// Aucun fichier son, aucun envoi : cloche douce, mélodies (piano, cordes, harpe, flûte ; improvisations
// et grands classiques du domaine public) et bruits de fond légers (oiseaux, forêt, ruisseau, pluie, vagues, ville…).
import { MELODIES, GROUPES } from "./moteurs/melodies.js";

let ctx = null;
let sortieMelodie = null;
let sortieNature = null;
let reverb = null;
let lecteur = null; // mélodie en cours
let nature = null;  // fond de nature en cours

export { MELODIES, GROUPES };
export const NATURES = {
  aucune: "Aucun",
  oiseaux: "Oiseaux",
  foret: "Forêt (oiseaux et brise)",
  ruisseau: "Ruisseau",
  pluie: "Pluie douce",
  orage: "Orage lointain",
  vagues: "Vagues",
  vent: "Vent léger",
  grillons: "Nuit d’été (grillons)",
  feu: "Feu de cheminée",
  carillon: "Carillon à vent",
  ville: "Ville au loin",
};

/** Contexte audio, créé au premier geste de la personne (obligatoire sur téléphone). */
export function contexte() {
  // iPhone et iPad : jouer le son même quand le bouton « silencieux » est activé (Safari 17 et plus).
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* ancien Safari */ }
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    sortieMelodie = ctx.createGain();
    sortieMelodie.gain.value = 0.6;
    sortieMelodie.connect(ctx.destination);
    sortieNature = ctx.createGain();
    sortieNature.gain.value = 0.3;
    sortieNature.connect(ctx.destination);
    // Réverbération douce (salle), pour un son plus ample et plus apaisant.
    reverb = ctx.createConvolver();
    const duree = 3.2;
    const ir = ctx.createBuffer(2, ctx.sampleRate * duree, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    }
    reverb.buffer = ir;
    const retour = ctx.createGain();
    retour.gain.value = 0.45;
    reverb.connect(retour).connect(sortieMelodie);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

/** Cloche douce (environ 4 secondes). */
export function cloche() {
  const a = contexte();
  const t = a.currentTime;
  [[528, 0.28], [1056, 0.1], [1584, 0.04]].forEach(([frequence, volume]) => {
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

export function volumeMelodie(v) { if (sortieMelodie) sortieMelodie.gain.setTargetAtTime(borne(v), ctx.currentTime, 0.1); }
export function volumeNature(v) { if (sortieNature) sortieNature.gain.setTargetAtTime(borne(v) * 0.6, ctx.currentTime, 0.1); }
const borne = (v) => Math.max(0, Math.min(1, v));

// ---------------------------------------------------------------------------------------------
// Instruments
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

/** Joue une note : instrument, hauteur (MIDI), début (s), durée (s), force (0 à 1), destination. */
function jouerNote(instrument, midi, t, duree, force, sortie) {
  const a = ctx;
  const f = hz(midi);
  const g = a.createGain();
  const filtre = a.createBiquadFilter();
  filtre.type = "lowpass";
  g.connect(filtre);
  filtre.connect(sortie);
  filtre.connect(reverb);
  const sources = [];
  const osc = (type, frequence, volume, detune = 0) => {
    const o = a.createOscillator();
    const v = a.createGain();
    o.type = type;
    o.frequency.value = frequence;
    o.detune.value = detune;
    v.gain.value = volume;
    o.connect(v).connect(g);
    sources.push(o);
    return o;
  };
  let fin;
  if (instrument === "piano" || instrument === "harpe") {
    const piano = instrument === "piano";
    filtre.frequency.value = piano ? 2600 : 3400;
    (piano ? [[1, 1], [2, 0.42], [3, 0.18], [4, 0.08], [5, 0.04]] : [[1, 1], [2, 0.3], [3, 0.08]])
      .forEach(([k, v]) => osc("sine", f * k * (piano ? 1 + 0.0004 * k * k : 1), v));
    const declin = piano ? Math.min(5, 1.2 + duree * 1.5) : 2.6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22 * force, t + (piano ? 0.008 : 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + declin);
    fin = t + declin + 0.05;
  } else if (instrument === "cordes") {
    filtre.frequency.value = 1600;
    filtre.Q.value = 0.5;
    const vibrato = a.createOscillator();
    const profondeur = a.createGain();
    vibrato.frequency.value = 4.8;
    profondeur.gain.value = 6;
    vibrato.connect(profondeur);
    [-6, 6].forEach((d) => profondeur.connect(osc("sawtooth", f, 0.5, d).detune));
    sources.push(vibrato);
    const attaque = Math.min(0.8, duree / 3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07 * force, t + attaque);
    g.gain.setValueAtTime(0.07 * force, t + duree);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree + 1);
    fin = t + duree + 1.05;
  } else { // flûte
    filtre.frequency.value = 2200;
    const vibrato = a.createOscillator();
    const profondeur = a.createGain();
    vibrato.frequency.value = 5;
    profondeur.gain.value = 8;
    vibrato.connect(profondeur);
    profondeur.connect(osc("sine", f, 1).detune);
    osc("triangle", f * 2, 0.06);
    sources.push(vibrato);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 * force, t + 0.12);
    g.gain.setValueAtTime(0.16 * force, t + Math.max(0.13, duree - 0.05));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree + 0.4);
    fin = t + duree + 0.45;
  }
  sources.forEach((s) => { s.start(t); s.stop(fin); });
  setTimeout(() => { g.disconnect(); filtre.disconnect(); }, (fin - a.currentTime + 0.5) * 1000);
}

// ---------------------------------------------------------------------------------------------
// Lecteur : programme les notes un peu à l’avance, en boucle.
function creerLecteur(melodie) {
  const a = contexte();
  const sortie = a.createGain();
  sortie.gain.setValueAtTime(0.0001, a.currentTime);
  sortie.gain.exponentialRampToValueAtTime(1, a.currentTime + 1.5);
  sortie.connect(sortieMelodie);
  let prochain = a.currentTime + 0.3;
  const minuteur = setInterval(() => {
    while (prochain < a.currentTime + 1.2) {
      const { evenements, duree } = melodie.tour();
      evenements.forEach(([instrument, midi, debut, longueur, force]) =>
        jouerNote(instrument, midi, prochain + debut, longueur, force ?? 0.8, sortie));
      prochain += duree;
    }
  }, 250);
  return {
    arreter() {
      clearInterval(minuteur);
      const t = a.currentTime;
      sortie.gain.cancelScheduledValues(t);
      sortie.gain.setValueAtTime(Math.max(sortie.gain.value, 0.0001), t);
      sortie.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      setTimeout(() => sortie.disconnect(), 6000);
    },
  };
}

let melodieEnCours = null;
export function jouerMelodie(id) {
  if (melodieEnCours === id) return;
  arreterMelodie();
  const m = MELODIES[id];
  if (!m?.creer) return;
  contexte();
  lecteur = creerLecteur(m.creer());
  melodieEnCours = id;
}
export function arreterMelodie() {
  lecteur?.arreter();
  lecteur = null;
  melodieEnCours = null;
}

// ---------------------------------------------------------------------------------------------
// Nature (pluie, vagues), en fond léger
function bruit(a, couleur) {
  const tampon = a.createBuffer(1, a.sampleRate * 4, a.sampleRate);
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
function filtre(a, type, frequence) {
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequence;
  return f;
}

/** Un chant d’oiseau : quelques notes sifflées, qui montent et descendent rapidement. */
function chant(a, sortie, t) {
  const base = 2200 + Math.random() * 2200;
  const notes = 2 + Math.floor(Math.random() * 5);
  const style = Math.random();
  let debut = t;
  for (let i = 0; i < notes; i++) {
    const o = a.createOscillator();
    const g = a.createGain();
    const duree = 0.05 + Math.random() * 0.12;
    const f = base * (0.85 + Math.random() * 0.35);
    o.type = "sine";
    o.frequency.setValueAtTime(f, debut);
    if (style < 0.4) o.frequency.exponentialRampToValueAtTime(f * 1.5, debut + duree);       // note qui monte
    else if (style < 0.75) o.frequency.exponentialRampToValueAtTime(f * 0.7, debut + duree); // note qui descend
    else { o.frequency.linearRampToValueAtTime(f * 1.25, debut + duree / 2); o.frequency.linearRampToValueAtTime(f, debut + duree); } // trille
    g.gain.setValueAtTime(0.0001, debut);
    g.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.04, debut + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
    o.connect(g).connect(sortie);
    o.start(debut);
    o.stop(debut + duree + 0.02);
    debut += duree + 0.03 + Math.random() * 0.08;
  }
}

/** Oiseaux : des chants espacés au hasard, à gauche et à droite, avec un peu d’écho. */
function oiseaux(a, sortie) {
  const gauche = a.createStereoPanner ? a.createStereoPanner() : null;
  const droite = a.createStereoPanner ? a.createStereoPanner() : null;
  if (gauche) { gauche.pan.value = -0.6; droite.pan.value = 0.6; gauche.connect(sortie); droite.connect(sortie); }
  const echo = a.createDelay();
  const retour = a.createGain();
  echo.delayTime.value = 0.18;
  retour.gain.value = 0.25;
  echo.connect(retour).connect(sortie);
  let prochain = a.currentTime + 0.5;
  const minuteur = setInterval(() => {
    while (prochain < a.currentTime + 2) {
      const cote = Math.random() < 0.5 ? gauche : droite;
      const vers = cote || sortie;
      chant(a, vers, prochain);
      if (Math.random() < 0.5) chant(a, echo, prochain + 0.02);
      prochain += 0.8 + Math.random() * 3.5;
    }
  }, 400);
  return () => clearInterval(minuteur);
}

/** Événements ponctuels au hasard (chants, crépitements, tintements…), arrêtés avec la fonction renvoyée. */
function auHasard(a, ecart, jouer) {
  let prochain = a.currentTime + 0.3;
  const minuteur = setInterval(() => {
    while (prochain < a.currentTime + 2) { jouer(prochain); prochain += ecart(); }
  }, 300);
  return () => clearInterval(minuteur);
}
/** Bruit filtré en continu, éventuellement avec une ondulation lente du volume. */
function nappeDeBruit(a, sortie, sources, { couleur = "rose", type = "lowpass", frequence = 1000, volume = 0.2, ondulation = 0, vitesse = 0.1, q = 0.7 }) {
  const s = bruit(a, couleur);
  const f = filtre(a, type, frequence);
  f.Q.value = q;
  const g = a.createGain();
  g.gain.value = volume;
  if (ondulation) {
    const o = a.createOscillator();
    const amp = a.createGain();
    o.frequency.value = vitesse;
    amp.gain.value = ondulation;
    o.connect(amp).connect(g.gain);
    sources.push(o);
  }
  s.connect(f).connect(g).connect(sortie);
  sources.push(s);
}
/** Petit son bref (tintement, crépitement, grillon…). */
function bip(a, sortie, t, { frequence, duree, volume, type = "sine", glisse = 1 }) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(frequence, t);
  if (glisse !== 1) o.frequency.exponentialRampToValueAtTime(frequence * glisse, t + duree);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.01, duree / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(sortie);
  o.start(t);
  o.stop(t + duree + 0.02);
}

const AMBIANCES = {
  oiseaux: (a, sortie, sources, extras) => { extras.push(oiseaux(a, sortie)); },
  foret: (a, sortie, sources, extras) => {
    extras.push(oiseaux(a, sortie));
    nappeDeBruit(a, sortie, sources, { type: "bandpass", frequence: 900, volume: 0.08, ondulation: 0.05, vitesse: 0.06 });
  },
  ruisseau: (a, sortie, sources, extras) => {
    nappeDeBruit(a, sortie, sources, { type: "bandpass", frequence: 1600, volume: 0.16, q: 0.6 });
    extras.push(auHasard(a, () => 0.05 + Math.random() * 0.25, (t) =>
      bip(a, sortie, t, { frequence: 500 + Math.random() * 900, duree: 0.05 + Math.random() * 0.05, volume: 0.02, glisse: 1.6 })));
  },
  pluie: (a, sortie, sources) => { nappeDeBruit(a, sortie, sources, { type: "highpass", frequence: 700, volume: 0.25 }); },
  orage: (a, sortie, sources, extras) => {
    nappeDeBruit(a, sortie, sources, { type: "highpass", frequence: 800, volume: 0.18 });
    extras.push(auHasard(a, () => 14 + Math.random() * 20, (t) => { // grondement lointain, sourd et doux
      const s = bruit(a, "brun");
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 1.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
      s.connect(filtre(a, "lowpass", 160)).connect(g).connect(sortie);
      s.start(t);
      s.stop(t + 6.1);
    }));
  },
  vagues: (a, sortie, sources) => { nappeDeBruit(a, sortie, sources, { couleur: "brun", frequence: 500, volume: 0.3, ondulation: 0.25, vitesse: 0.08 }); },
  vent: (a, sortie, sources) => { nappeDeBruit(a, sortie, sources, { type: "bandpass", frequence: 500, volume: 0.18, ondulation: 0.12, vitesse: 0.05, q: 1.2 }); },
  grillons: (a, sortie, sources, extras) => {
    extras.push(auHasard(a, () => 0.9 + Math.random() * 1.6, (t) => {
      const f = 4300 + Math.random() * 500;
      for (let i = 0; i < 3; i++) bip(a, sortie, t + i * 0.06, { frequence: f, duree: 0.035, volume: 0.025 });
    }));
  },
  feu: (a, sortie, sources, extras) => {
    nappeDeBruit(a, sortie, sources, { couleur: "brun", frequence: 300, volume: 0.25 });
    extras.push(auHasard(a, () => 0.08 + Math.random() * 0.6, (t) =>
      bip(a, sortie, t, { frequence: 1500 + Math.random() * 3000, duree: 0.01 + Math.random() * 0.02, volume: 0.03 + Math.random() * 0.04, type: "square" })));
  },
  carillon: (a, sortie, sources, extras) => {
    const notes = [74, 76, 78, 81, 83, 86, 88]; // gamme pentatonique de ré, aiguë
    extras.push(auHasard(a, () => 0.6 + Math.random() * 2.8, (t) => {
      const f = 440 * Math.pow(2, (notes[Math.floor(Math.random() * notes.length)] - 69) / 12);
      bip(a, sortie, t, { frequence: f, duree: 3.5, volume: 0.05 });
      bip(a, sortie, t, { frequence: f * 2.76, duree: 1.5, volume: 0.012 });
    }));
    nappeDeBruit(a, sortie, sources, { type: "bandpass", frequence: 600, volume: 0.05, ondulation: 0.03, vitesse: 0.05 });
  },
  ville: (a, sortie, sources, extras) => { // rumeur lointaine de la circulation, très adoucie
    nappeDeBruit(a, sortie, sources, { couleur: "brun", frequence: 260, volume: 0.35, ondulation: 0.1, vitesse: 0.03 });
    nappeDeBruit(a, sortie, sources, { type: "bandpass", frequence: 700, volume: 0.04, q: 0.5 });
    extras.push(auHasard(a, () => 9 + Math.random() * 14, (t) => { // une voiture qui passe au loin
      const s = bruit(a, "brun");
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 2.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 5);
      s.connect(filtre(a, "lowpass", 450)).connect(g).connect(sortie);
      s.start(t);
      s.stop(t + 5.1);
    }));
  },
};

let natureEnCours = null;
export function jouerNature(id) {
  if (natureEnCours === id) return;
  arreterNature();
  if (!AMBIANCES[id]) return;
  const a = contexte();
  const fondu = a.createGain();
  fondu.gain.setValueAtTime(0.0001, a.currentTime);
  fondu.gain.exponentialRampToValueAtTime(1, a.currentTime + 2);
  fondu.connect(sortieNature);
  const sources = [];
  const extras = [];
  AMBIANCES[id](a, fondu, sources, extras);
  sources.forEach((src) => src.start());
  nature = {
    arreter() {
      const t = a.currentTime;
      extras.forEach((f) => f());
      fondu.gain.cancelScheduledValues(t);
      fondu.gain.setValueAtTime(Math.max(fondu.gain.value, 0.0001), t);
      fondu.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      sources.forEach((src) => { try { src.stop(t + 1.6); } catch { /* déjà arrêté */ } });
      setTimeout(() => fondu.disconnect(), 2500);
    },
  };
  natureEnCours = id;
}
export function arreterNature() {
  nature?.arreter();
  nature = null;
  natureEnCours = null;
}

export const sonEnCours = () => Boolean(melodieEnCours || natureEnCours);
export function toutArreter() { arreterMelodie(); arreterNature(); }
