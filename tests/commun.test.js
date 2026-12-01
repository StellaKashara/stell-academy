// Tests des modules communs (formats belges, graphiques).
import { test } from "node:test";
import assert from "node:assert/strict";
import { euros, nombre, pourcent, lireNombre } from "../assets/outils/commun/format.js";
import { graphiqueDroites, _interne } from "../assets/outils/commun/graphique.js";

test("lecture des nombres saisis (virgule, point, espaces, €)", () => {
  assert.equal(lireNombre("2500"), 2500);
  assert.equal(lireNombre("2 500,50"), 2500.5);
  assert.equal(lireNombre("1.234,56"), 1234.56);
  assert.equal(lireNombre("12.5"), 12.5);
  assert.equal(lireNombre("100 €"), 100);
  assert.equal(lireNombre(""), null);
  assert.equal(lireNombre("  "), null);
  assert.ok(Number.isNaN(lireNombre("abc")));
  assert.ok(Number.isNaN(lireNombre("1,2,3")));
  assert.equal(lireNombre("-5"), -5);
});

test("formats belges", () => {
  assert.equal(euros(3571.428571), "3 571,43 €");
  assert.equal(nombre(35.714285), "35,71");
  assert.equal(pourcent(0.7), "70 %");
  assert.equal(euros(NaN), "—");
  assert.equal(euros(Infinity), "—");
});

test("graphique SVG : accessible et sans valeur invalide", () => {
  const svg = graphiqueDroites({
    xMax: 100, yMax: 10000,
    droites: [{ id: "ca", libelle: "CA", points: [[0, 0], [100, 10000]] }],
    intersection: { x: 35.7, y: 3570 }, reperes: [{ libelle: "Prévu", x: 60 }],
  }, { titre: "Test <titre>", libelleX: "Volume", formatX: String, formatY: String });
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes('role="img"'));
  assert.ok(svg.includes("Test &lt;titre&gt;"));
  assert.ok(!svg.includes("NaN"));
  assert.deepEqual(_interne.graduations(100, 4), [0, 25, 50, 75, 100]);
});
