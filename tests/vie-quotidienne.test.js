// Tests des moteurs « Vie quotidienne » : Stell’ Dettes et Stell’ Partage.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as dettes from "../assets/outils/moteurs/dettes.js";
import * as partage from "../assets/outils/moteurs/partage.js";

const proche = (a, b, tol = 0.02) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

test("dettes : une dette sans intérêt se rembourse en solde ÷ budget mois", () => {
  const r = dettes.calculer({ budget: "100", methode: "avalanche", dettes: [{ nom: "Prêt familial", solde: "1000", taux: "0", minimum: "50" }] });
  assert.ok(r.ok);
  assert.equal(r.output.plan.mois, 10);
  assert.equal(r.output.plan.interets, 0);
  assert.equal(r.output.minimums.mois, 20);
  assert.equal(r.output.moisGagnes, 10);
});

test("dettes : une dette à intérêt = tableau d’amortissement classique", () => {
  // 1 200 € à 12 %/an (1 %/mois), 100 €/mois : 13 mois, ~ 85 € d’intérêts
  const r = dettes.calculer({ budget: "100", dettes: [{ nom: "Carte", solde: "1200", taux: "12", minimum: "100" }] });
  assert.equal(r.output.plan.mois, 13);
  proche(r.output.plan.interets, 85.28, 0.5);
  proche(r.output.plan.totalPaye, 1200 + r.output.plan.interets);
});

test("dettes : avalanche coûte moins d’intérêts, boule de neige solde d’abord la petite dette", () => {
  const e = {
    budget: "400",
    dettes: [
      { nom: "Carte de crédit", solde: "3000", taux: "18", minimum: "90" },
      { nom: "Prêt voiture", solde: "6000", taux: "5", minimum: "150" },
      { nom: "Achat à crédit", solde: "500", taux: "10", minimum: "25" },
    ],
  };
  const a = dettes.calculer({ ...e, methode: "avalanche" }).output;
  const b = dettes.calculer({ ...e, methode: "boule" }).output;
  assert.deepEqual(a.plan.ordre, ["Carte de crédit", "Achat à crédit", "Prêt voiture"]);
  assert.deepEqual(b.plan.ordre, ["Achat à crédit", "Carte de crédit", "Prêt voiture"]);
  assert.ok(a.plan.interets <= b.plan.interets);
  assert.ok(b.plan.dettes.find((d) => d.nom === "Achat à crédit").finMois <= a.plan.dettes.find((d) => d.nom === "Achat à crédit").finMois);
  assert.ok(a.economie > 0 && a.moisGagnes > 0);
  assert.equal(a.supplement, 135);
  // l’écart entre méthodes est le même vu des deux côtés
  proche(a.ecartMethodes, -b.ecartMethodes);
  // la courbe du reste dû ne remonte jamais avec un budget suffisant
  for (let k = 1; k < a.plan.courbe.length; k++) assert.ok(a.plan.courbe[k] <= a.plan.courbe[k - 1] + 1e-6);
  assert.equal(a.plan.courbe.at(-1), 0);
});

test("dettes : erreurs et alertes", () => {
  const vide = dettes.calculer({ budget: "100", dettes: [] });
  assert.ok(!vide.ok && vide.erreurs.some((x) => x.champ === "dettes"));
  const trop = dettes.calculer({ budget: "50", dettes: [{ nom: "A", solde: "1000", taux: "5", minimum: "60" }] });
  assert.ok(!trop.ok && trop.erreurs.some((x) => x.champ === "budget" && /60/.test(x.message)));
  const bad = dettes.calculer({ budget: "100", dettes: [{ nom: "A", solde: "-5", taux: "150", minimum: "0" }] });
  assert.deepEqual(bad.erreurs.map((x) => x.champ).sort(), ["dettes.0.minimum", "dettes.0.solde", "dettes.0.taux"]);
  // mensualité minimale ≤ intérêts : alerte, et « minimums seulement » ne se termine jamais
  const piege = dettes.calculer({ budget: "300", dettes: [{ nom: "Revolving", solde: "10000", taux: "24", minimum: "150" }] });
  assert.ok(piege.ok);
  assert.ok(piege.alertes.some((a) => /ne diminuerait jamais/.test(a)));
  assert.equal(piege.output.minimums.termine, false);
  assert.equal(piege.output.economie, null);
  assert.ok(piege.output.plan.termine);
  // budget trop faible même pour le plan : alerte « 50 ans »
  const bloque = dettes.calculer({ budget: "200", dettes: [{ nom: "Revolving", solde: "10000", taux: "24", minimum: "200" }] });
  assert.equal(bloque.output.plan.termine, false);
  assert.ok(bloque.alertes.some((a) => /50 ans/.test(a)));
  // saisies belges
  assert.ok(dettes.calculer({ budget: "1 000,50", dettes: [{ nom: "A", solde: "2 000", taux: "3,5", minimum: "100" }] }).ok);
});

test("partage : parts égales, centimes justes, virements minimaux", () => {
  const r = partage.calculer({ mode: "egal", personnes: [
    { nom: "Awa", paye: "90" }, { nom: "Ben", paye: "0" }, { nom: "Chloé", paye: "10" },
  ] });
  assert.ok(r.ok);
  const o = r.output;
  assert.equal(o.total, 100);
  assert.deepEqual(o.personnes.map((p) => p.due), [33.34, 33.33, 33.33]);
  proche(o.personnes.reduce((s, p) => s + p.solde, 0), 0, 1e-9);
  assert.deepEqual(o.virements, [
    { de: "Ben", vers: "Awa", montant: 33.33 },
    { de: "Chloé", vers: "Awa", montant: 23.33 },
  ]);
});

test("partage : selon les parts et selon les revenus", () => {
  const parts = partage.calculer({ mode: "parts", personnes: [
    { nom: "Couple", paye: "300", part: "2" }, { nom: "Solo", paye: "0", part: "1" },
  ] }).output;
  assert.deepEqual(parts.personnes.map((p) => p.due), [200, 100]);
  assert.deepEqual(parts.virements, [{ de: "Solo", vers: "Couple", montant: 100 }]);
  const revenus = partage.calculer({ mode: "revenus", personnes: [
    { nom: "A", paye: "1000", part: "3000" }, { nom: "B", paye: "0", part: "2000" },
  ] }).output;
  assert.deepEqual(revenus.personnes.map((p) => p.due), [600, 400]);
  proche(revenus.personnes[0].pourcent, 0.6);
  const quittes = partage.calculer({ mode: "egal", personnes: [{ nom: "A", paye: "50" }, { nom: "B", paye: "50" }] }).output;
  assert.equal(quittes.quittes, true);
});

test("partage : erreurs", () => {
  assert.ok(!partage.calculer({ mode: "egal", personnes: [{ nom: "Seul", paye: "10" }] }).ok);
  assert.ok(!partage.calculer({ mode: "egal", personnes: [{ nom: "A", paye: "10" }, { nom: "a", paye: "5" }] }).ok);
  assert.ok(!partage.calculer({ mode: "egal", personnes: [{ nom: "A", paye: "0" }, { nom: "B", paye: "" }] }).ok);
  const r = partage.calculer({ mode: "revenus", personnes: [{ nom: "A", paye: "10", part: "0" }, { nom: "B", paye: "5", part: "" }] });
  assert.deepEqual(r.erreurs.map((x) => x.champ), ["personnes.0.part", "personnes.1.part"]);
  // répartition sans perte de centime
  const parts = partage.repartir(1000, [1, 1, 1]);
  assert.equal(parts.reduce((s, x) => s + x, 0), 1000);
  assert.deepEqual(parts, [334, 333, 333]);
});
