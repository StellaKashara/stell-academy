import { test } from "node:test";
import assert from "node:assert/strict";
import { THEMES, DUREES, seance, etapeA, minutesSecondes } from "../assets/outils/moteurs/meditation.js";

test("méditation : chaque séance couvre toute la durée, sans trou ni chevauchement", () => {
  for (const theme of Object.keys(THEMES)) {
    for (const m of DUREES) {
      const s = seance(theme, m);
      assert.equal(s.total, m * 60);
      assert.equal(s.etapes[0].debut, 0);
      assert.equal(s.etapes.at(-1).fin, s.total);
      s.etapes.forEach((e, i) => {
        assert.ok(e.fin > e.debut, `${theme} ${m} min : étape ${i} vide`);
        if (i) assert.equal(e.debut, s.etapes[i - 1].fin);
        assert.ok(e.titre && e.texte);
      });
    }
  }
});

test("méditation : installation et retour, sauf pour le silence", () => {
  const s = seance("scan", 10);
  assert.equal(s.etapes[0].titre, "S’installer");
  assert.equal(s.etapes.at(-1).titre, "Revenir");
  assert.equal(seance("silence", 3).etapes.length, 1);
});

test("méditation : valeurs invalides ramenées à une séance par défaut", () => {
  const s = seance("inconnu", 7);
  assert.equal(s.theme, THEMES.ancrage);
  assert.equal(s.minutes, 5);
});

test("méditation : étape à chaque instant", () => {
  const s = seance("ancrage", 5);
  assert.equal(etapeA(s, 0).index, 0);
  assert.equal(etapeA(s, -3).index, 0);
  assert.equal(etapeA(s, s.etapes[1].debut).index, 1);
  assert.equal(etapeA(s, 299.5).restant, 1);
  assert.equal(etapeA(s, 300).fini, true);
  assert.equal(minutesSecondes(245), "4:05");
  assert.equal(minutesSecondes(-2), "0:00");
});

import { TEXTES, indexDuJour, numeroDuJour, OBJECTIF } from "../assets/outils/moteurs/meditations-du-jour.js";

test("méditations à lire : textes complets, titres et thèmes uniques", () => {
  assert.ok(TEXTES.length >= 60 && TEXTES.length <= OBJECTIF);
  for (const t of TEXTES) {
    for (const champ of ["theme", "titre", "situation", "regard", "lecon"]) assert.ok(t[champ] && t[champ].length > 5, `${t.titre} : ${champ}`);
    const mots = `${t.situation} ${t.regard} ${t.lecon}`.split(/\s+/).length;
    assert.ok(mots >= 90 && mots <= 320, `${t.titre} : ${mots} mots`);
  }
  assert.equal(new Set(TEXTES.map((t) => t.titre)).size, TEXTES.length, "titre en double");
  assert.equal(new Set(TEXTES.map((t) => t.theme)).size, TEXTES.length, "thème en double");
});

test("méditations à lire : un texte différent chaque jour, premier texte le 25 décembre 2026", () => {
  assert.equal(numeroDuJour(new Date(2026, 11, 25, 23, 30)), 0);
  assert.equal(indexDuJour(new Date(2026, 11, 25)), 0);
  assert.equal(indexDuJour(new Date(2026, 11, 26)), 1);
  // 365 jours différents quand les 365 textes existent
  const vus = new Set();
  for (let j = 0; j < 365; j++) vus.add(indexDuJour(new Date(2026, 11, 25 + j), 365));
  assert.equal(vus.size, 365);
  assert.equal(indexDuJour(new Date(2027, 11, 25), 365), 0);
  // en attendant les 365 textes, toujours un texte valide
  assert.ok(indexDuJour(new Date(2027, 5, 1)) < TEXTES.length);
  assert.ok(indexDuJour(new Date(2026, 0, 1)) >= 0);
});

import { MELODIES, midi, partition } from "../assets/outils/moteurs/melodies.js";

test("mélodies : notes, partitions et tours jouables", () => {
  assert.equal(midi("A4"), 69);
  assert.equal(midi("F#5"), 78);
  assert.equal(midi("C4"), 60);
  assert.deepEqual(partition("C4:1 -:2"), [[60, 1], [null, 2]]);
  for (const [id, m] of Object.entries(MELODIES)) {
    if (!m.creer) continue;
    const lecteur = m.creer(7);
    for (let i = 0; i < 3; i++) {
      const { evenements, duree } = lecteur.tour();
      assert.ok(duree > 2 && evenements.length > 0, id);
      for (const [instrument, note, debut, longueur, force] of evenements) {
        assert.ok(["piano", "harpe", "cordes", "flute"].includes(instrument), `${id} : ${instrument}`);
        assert.ok(note >= 36 && note <= 96, `${id} : note ${note}`);
        assert.ok(debut >= 0 && debut < duree && longueur > 0 && force > 0 && force <= 1, id);
      }
    }
  }
});

import { GROUPES } from "../assets/outils/moteurs/melodies.js";
test("mélodies : chaque mélodie est rangée une fois dans le menu", () => {
  const ranges = GROUPES.flatMap(([, ids]) => ids);
  assert.equal(new Set(ranges).size, ranges.length);
  assert.deepEqual([...ranges].sort(), Object.keys(MELODIES).filter((id) => id !== "aucune").sort());
});

import { existsSync } from "node:fs";
import { AUDIO_DISPONIBLE } from "../assets/outils/moteurs/audio-manifeste.js";
import { empreinte, texteMeditation, texteEtape } from "../assets/outils/audio.js";
test("audio : chaque fichier annoncé existe, et l’empreinte est stable", () => {
  assert.equal(empreinte("Bonjour"), empreinte("Bonjour"));
  assert.notEqual(empreinte("Bonjour"), empreinte("Bonjour."));
  for (const [voix, ids] of Object.entries(AUDIO_DISPONIBLE)) {
    for (const id of ids) assert.ok(existsSync(new URL(`../assets/audio/meditation/${voix}/${id}.mp3`, import.meta.url)), `${voix}/${id}`);
  }
  // les consignes des séances ont leur version audio ; la méditation du jour reste sans audio
  assert.ok(AUDIO_DISPONIBLE.feminine.includes(empreinte(texteEtape(seance("scan", 5).etapes[1]))));
  assert.ok(!AUDIO_DISPONIBLE.feminine.includes(empreinte(texteMeditation(TEXTES[0]))));
});
