// Tests du choix de la monnaie (simulateurs de budget).
import { test } from "node:test";
import assert from "node:assert/strict";
import { euros, lireNombre, definirMonnaie, monnaieActive, symboleMonnaie, adapterMonnaie, monnaieValide } from "../assets/outils/commun/format.js";
import { versWinAnsi } from "../assets/outils/commun/pdf.js";
import { MONNAIES, POPULAIRES, nomMonnaie, chercherMonnaies, monnaieGardee } from "../assets/outils/commun/monnaie.js";

const nbsp = (t) => t.replace(/[  ]/g, " ");

test("euro par défaut, puis autre monnaie sans conversion", () => {
  definirMonnaie("EUR");
  assert.equal(nbsp(euros(1234.5)), "1 234,50 €");
  definirMonnaie("USD");
  assert.equal(monnaieActive(), "USD");
  assert.match(nbsp(euros(1234.5)), /^1 234,50 .*\$/);
  definirMonnaie("XOF");
  assert.match(nbsp(euros(1234.5)), /^1 235 /, "franc CFA sans décimales");
  definirMonnaie("EUR");
});

test("code invalide : retour à l'euro", () => {
  assert.equal(definirMonnaie("abc"), "EUR");
  assert.equal(definirMonnaie("ZZZZ"), "EUR");
  assert.equal(definirMonnaie(undefined), "EUR");
  assert.equal(monnaieValide("CDF"), true);
});

test("symbole et remplacement des € dans les textes", () => {
  definirMonnaie("EUR");
  assert.equal(adapterMonnaie("Budget en €/mois"), "Budget en €/mois");
  definirMonnaie("CDF");
  assert.equal(adapterMonnaie("Budget en €/mois"), `Budget en ${symboleMonnaie()}/mois`);
  assert.ok(!adapterMonnaie("12 €").includes("€"));
  definirMonnaie("EUR");
});

test("lecture des saisies avec un symbole monétaire", () => {
  assert.equal(lireNombre("100 $"), 100);
  assert.equal(lireNombre("2 500 £"), 2500);
  assert.equal(lireNombre("50 ₹"), 50);
});

test("PDF : symbole absent de la police remplacé par le code", () => {
  definirMonnaie("INR");
  assert.equal(versWinAnsi("50 ₹"), "50 INR");
  definirMonnaie("EUR");
  assert.equal(versWinAnsi("50 €"), "50 \u0080");
});

test("liste des monnaies : complète, sans doublon, toutes connues", () => {
  assert.ok(MONNAIES.length > 150);
  assert.equal(new Set(MONNAIES).size, MONNAIES.length);
  for (const c of [...MONNAIES, ...POPULAIRES]) assert.ok(monnaieValide(c), c);
  for (const c of POPULAIRES) assert.ok(MONNAIES.includes(c), c);
  for (const ancien of ["HRK", "BGN", "SLL", "ZWL", "ANG", "CUC"]) assert.ok(!MONNAIES.includes(ancien), ancien);
});

test("noms en français et recherche par nom, code ou pays", () => {
  assert.match(nomMonnaie("EUR"), /^Euro/);
  assert.match(nomMonnaie("XOF"), /^Franc CFA/);
  assert.ok(chercherMonnaies("congo").includes("CDF"));
  assert.ok(chercherMonnaies("Sénégal").includes("XOF"));
  assert.ok(chercherMonnaies("senegal").includes("XOF"), "sans accent");
  assert.deepEqual(chercherMonnaies("usd"), ["USD"]);
  assert.equal(chercherMonnaies("").length, MONNAIES.length);
  assert.deepEqual(chercherMonnaies("zzzz"), []);
});

test("sans stockage disponible : euro", () => {
  assert.equal(monnaieGardee("budget"), "EUR");
});
