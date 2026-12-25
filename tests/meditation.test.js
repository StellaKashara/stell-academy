import { test } from "node:test";
import assert from "node:assert/strict";
import { THEMES, DUREES, seance, etapeA, minutesSecondes } from "../assets/outils/moteurs/meditation.js";
import { VERSETS } from "../assets/outils/moteurs/versets.js";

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

test("versets : référence, thème et texte pour chacun", () => {
  for (const v of VERSETS) assert.ok(v.reference && v.theme && v.texte.length > 10);
});
