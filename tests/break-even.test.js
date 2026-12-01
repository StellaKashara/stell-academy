// Tests du moteur Stell’ Break Even. Lancer : npm test (ou node --test tests/)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculer, calculerScenarios, donneesGraphique, appliquerVariation, VERSION_MOTEUR, MAX_PRODUITS,
} from "../assets/outils/moteurs/break-even.js";

const base = {
  chargesFixes: 2500, periode: "mois", unite: "unites",
  produits: [{ prix: 100, coutVariable: 30, volumePrevu: 60 }],
  objectif: 3000, capacite: null, saisonnalite: null,
};
const proche = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test("cas de référence du cahier des charges (F=2500, p=100, v=30, q=60, objectif=3000)", () => {
  const r = calculer(base);
  assert.equal(r.ok, true);
  const o = r.output;
  assert.equal(o.contributionMoyenne, 70);
  proche(o.tauxContribution, 0.7);
  assert.equal(o.seuil.volume, 36);
  proche(o.seuil.volumeTheorique, 2500 / 70);
  proche(o.seuil.ca, 3571.4285714);
  assert.equal(Math.round(o.seuil.ca * 100) / 100, 3571.43);
  assert.equal(o.objectif.volume, 79);
  assert.equal(o.resultatPrevu, 1700);
  assert.equal(o.caPrevu, 6000);
  proche(o.margeSecurite.montant, 6000 - 3571.4285714);
  assert.equal(r.engineVersion, VERSION_MOTEUR);
  assert.ok(r.assumptions.length > 0);
  assert.ok(r.formulaIds.includes("BE-05"));
});

test("capacité 30 : insuffisance signalée", () => {
  const r = calculer({ ...base, capacite: 30 });
  assert.equal(r.output.capacite.suffisantePourSeuil, false);
  assert.equal(r.output.capacite.suffisantePourObjectif, false);
  assert.equal(r.output.capacite.suffisantePourPrevu, false);
  assert.ok(r.warnings.some((w) => w.includes("Capacité insuffisante")));
  assert.equal(r.output.capacite.resultatMaximal, 30 * 70 - 2500);
});

test("capacité suffisante", () => {
  const r = calculer({ ...base, capacite: 100 });
  assert.equal(r.output.capacite.suffisantePourSeuil, true);
  proche(r.output.capacite.utilisationAuSeuil, 0.36);
});

test("heures facturées : pas d'arrondi au supérieur", () => {
  const r = calculer({ ...base, unite: "heures" });
  proche(r.output.seuil.volume, 2500 / 70);
});

test("seuil exact entier : pas d'arrondi parasite", () => {
  const r = calculer({ ...base, chargesFixes: 2100 });
  assert.equal(r.output.seuil.volume, 30);
});

test("contribution nulle ou négative avec charges fixes : aucun seuil fini", () => {
  const r = calculer({ ...base, produits: [{ prix: 30, coutVariable: 30, volumePrevu: 10 }] });
  assert.equal(r.ok, true);
  assert.equal(r.output.seuil.atteignable, false);
  assert.equal(r.output.seuil.volume, null);
  assert.equal(r.output.margeSecurite, null);
  assert.ok(r.warnings.length >= 1);
  const r2 = calculer({ ...base, produits: [{ prix: 20, coutVariable: 30, volumePrevu: 10 }] });
  assert.equal(r2.output.seuil.atteignable, false);
  assert.equal(r2.output.objectif.atteignable, false);
});

test("charges fixes nulles : seuil à zéro", () => {
  const r = calculer({ ...base, chargesFixes: 0 });
  assert.equal(r.output.seuil.volume, 0);
  assert.equal(r.output.seuil.ca, 0);
  assert.equal(r.output.resultatPrevu, 60 * 70);
});

test("entrées invalides : erreurs explicites, aucun résultat", () => {
  for (const e of [
    { ...base, chargesFixes: -1 },
    { ...base, chargesFixes: NaN },
    { ...base, produits: [{ prix: 0, coutVariable: 0, volumePrevu: 1 }] },
    { ...base, produits: [{ prix: 100, coutVariable: -5, volumePrevu: 1 }] },
    { ...base, produits: [{ prix: 100, coutVariable: 5, volumePrevu: -1 }] },
    { ...base, produits: [] },
    { ...base, objectif: -10 },
    { ...base, capacite: 0 },
    { ...base, periode: "semaine" },
    { ...base, produits: Array.from({ length: MAX_PRODUITS + 1 }, () => ({ prix: 10, coutVariable: 1, volumePrevu: 1 })) },
  ]) {
    const r = calculer(e);
    assert.equal(r.ok, false);
    assert.ok(r.erreurs.length > 0);
    assert.equal(r.output, undefined);
  }
});

test("aucun NaN ni Infinity dans les résultats", () => {
  const cas = [base, { ...base, chargesFixes: 0 }, { ...base, produits: [{ prix: 10, coutVariable: 10, volumePrevu: 0 }] },
    { ...base, produits: [{ prix: 100, coutVariable: 30, volumePrevu: 0 }] }];
  for (const e of cas) {
    const json = JSON.stringify(calculer(e));
    assert.ok(!json.includes("NaN") && !json.includes("Infinity"), json);
  }
});

test("plusieurs produits : contribution pondérée par les volumes (pas par le CA)", () => {
  const r = calculer({
    ...base, objectif: null,
    produits: [
      { nom: "A", prix: 100, coutVariable: 40, volumePrevu: 30 }, // c = 60
      { nom: "B", prix: 50, coutVariable: 10, volumePrevu: 10 },  // c = 40
    ],
  });
  const o = r.output;
  proche(o.contributionMoyenne, 0.75 * 60 + 0.25 * 40); // 55
  proche(o.prixMoyen, 0.75 * 100 + 0.25 * 50);           // 87,5
  proche(o.tauxContribution, 55 / 87.5);
  proche(o.seuil.volumeTheorique, 2500 / 55);
  assert.deepEqual(o.seuil.parProduit.map((p) => p.volume), [Math.ceil(2500 / 55 * 0.75), Math.ceil(2500 / 55 * 0.25)]);
  proche(o.seuil.ca, 2500 / (55 / 87.5));
  assert.equal(o.resultatPrevu, 30 * 60 + 10 * 40 - 2500);
  assert.ok(r.formulaIds.includes("BE-08"));
});

test("plusieurs produits sans volumes prévus : erreur", () => {
  const r = calculer({ ...base, produits: [{ prix: 10, coutVariable: 1, volumePrevu: 0 }, { prix: 10, coutVariable: 1, volumePrevu: 0 }] });
  assert.equal(r.ok, false);
});

test("saisonnalité : résultats mensuels et mois du point mort", () => {
  const e = { ...base, periode: "annee", chargesFixes: 12000, objectif: null,
    produits: [{ prix: 100, coutVariable: 40, volumePrevu: 400 }], // contribution annuelle 24 000
    saisonnalite: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] };
  const r = calculer(e);
  const s = r.output.saisonnalite;
  assert.equal(s.mois.length, 12);
  proche(s.mois[0].resultat, 2000 - 1000);
  proche(s.mois[11].cumul, r.output.resultatPrevu);
  assert.equal(s.moisPointMort, "Janvier");
  // saison creuse au début
  const r2 = calculer({ ...e, saisonnalite: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1] });
  assert.equal(r2.output.saisonnalite.moisPointMort, "Août"); // −6000 puis +3000/mois → 0 en août
  proche(r2.output.saisonnalite.mois[11].cumul, r2.output.resultatPrevu);
});

test("saisonnalité refusée hors période annuelle", () => {
  const r = calculer({ ...base, saisonnalite: Array(12).fill(1) });
  assert.equal(r.ok, false);
});

test("vue annuelle pour une période mensuelle", () => {
  const r = calculer(base);
  assert.equal(r.output.parAn.chargesFixes, 30000);
  assert.equal(r.output.parAn.resultatPrevu, 1700 * 12);
  const r2 = calculer({ ...base, periode: "annee" });
  assert.equal(r2.output.parAn, null);
});

test("scénarios : mêmes conventions, variations appliquées", () => {
  const s = calculerScenarios(base, {
    pessimiste: { volume: -0.5 }, intermediaire: {}, optimiste: { volume: 0.5, prix: 0.1 },
  });
  assert.equal(s.intermediaire.output.resultatPrevu, 1700);
  assert.equal(s.pessimiste.output.resultatPrevu, 30 * 70 - 2500);
  proche(s.optimiste.output.resultatPrevu, 90 * 80 - 2500);
  assert.equal(s.pessimiste.output.periode, "mois");
  // l'entrée d'origine n'est pas modifiée
  assert.equal(base.produits[0].volumePrevu, 60);
  assert.equal(appliquerVariation(base, {}).produits[0].prix, 100);
});

test("déterminisme : même entrée, même résultat", () => {
  assert.deepEqual(calculer(base), calculer(structuredClone(base)));
});

test("graphique : intersection exacte au seuil théorique", () => {
  const r = calculer(base);
  const g = donneesGraphique(r);
  proche(g.intersection.x, 2500 / 70);
  proche(g.intersection.y, 100 * 2500 / 70);
  proche(2500 + 30 * g.intersection.x, g.intersection.y);
  assert.ok(g.xMax >= 79);
  const sans = donneesGraphique(calculer({ ...base, produits: [{ prix: 20, coutVariable: 30, volumePrevu: 10 }] }));
  assert.equal(sans.intersection, null);
});
