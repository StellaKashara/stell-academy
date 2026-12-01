// Tests des moteurs du lot 02 (cas de référence du cahier des charges + cas limites).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Pricing from "../assets/outils/moteurs/pricing.js";
import * as Budget from "../assets/outils/moteurs/budget.js";
import * as Saving from "../assets/outils/moteurs/saving.js";
import * as Freelance from "../assets/outils/moteurs/freelance.js";
import * as Exam from "../assets/outils/moteurs/exam.js";
import * as Start from "../assets/outils/moteurs/start.js";
import * as Decision from "../assets/outils/moteurs/decision.js";
import * as Formation from "../assets/outils/moteurs/formation.js";

const proche = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const sansNaN = (r) => { const j = JSON.stringify(r); assert.ok(!j.includes("NaN") && !j.includes("Infinity"), j); };

// ---------- Pricing ----------
const ligne = (x = {}) => ({ cout: 60, methode: "prix", valeur: 100, tva: 0.21, remise: null, quantite: 10, ...x });

test("Pricing : coût 60, prix 100 → marge 40, marque 40 %, marge/coût 66,67 %", () => {
  const r = Pricing.calculer({ lignes: [ligne()] });
  const l = r.output.lignes[0];
  assert.equal(l.marge, 40);
  proche(l.tauxMarque, 0.4);
  proche(l.tauxMarge, 40 / 60);
  proche(l.prixTVAC, 121);
  sansNaN(r);
});

test("Pricing : remise 10 % → marge 30", () => {
  const l = Pricing.calculer({ lignes: [ligne({ remise: 0.1 })] }).output.lignes[0];
  proche(l.prixRemise, 90);
  proche(l.apresRemise.marge, 30);
  proche(l.margeTotale, 300);
});

test("Pricing : prix à partir d'un taux de marque ou de marge", () => {
  proche(Pricing.calculer({ lignes: [ligne({ methode: "marque", valeur: 0.4 })] }).output.lignes[0].prix, 100);
  proche(Pricing.calculer({ lignes: [ligne({ methode: "marge", valeur: 0.5 })] }).output.lignes[0].prix, 90);
});

test("Pricing : impossibilités gérées (marque 100 %, coût nul)", () => {
  assert.equal(Pricing.calculer({ lignes: [ligne({ methode: "marque", valeur: 1 })] }).ok, false);
  assert.equal(Pricing.calculer({ lignes: [ligne({ cout: 0, methode: "marge", valeur: 0.3 })] }).ok, false);
  const r = Pricing.calculer({ lignes: [ligne({ cout: 0 })] });
  assert.equal(r.output.lignes[0].tauxMarge, null);
  sansNaN(r);
});

test("Pricing : variation du coût et paliers", () => {
  const r = Pricing.calculer({ lignes: [ligne()], variationCout: 0.1, paliers: [{ aPartirDe: 50, remise: 0.5 }] });
  const v = r.output.lignes[0].variation;
  proche(v.nouveauCout, 66);
  proche(v.margeAMemePrix, 34);
  proche(v.prixPourGarderLeTauxDeMarque, 110);
  proche(r.output.paliers[0].lignes[0].prix, 50);
  assert.ok(r.warnings.some((w) => w.includes("sous son coût")));
});

// ---------- Budget ----------
const dep = (prevu, type = "besoin", realise = null) => ({ libelle: "x", categorie: "c", type, prevu, realise });

test("Budget : 50/30/20 sur 2000 → 1000/600/400", () => {
  const r = Budget.calculer({ periode: "mois", methode: "503020", revenus: [{ montant: 2000 }], depenses: [dep(900), dep(700, "envie"), dep(400, "epargne")] });
  const g = r.output.methode.groupes;
  assert.deepEqual(g.map((x) => x.cible), [1000, 600, 400]);
  proche(g[1].ecart, 100);
  assert.ok(r.warnings.some((w) => w.includes("au-dessus")));
});

test("Budget : dépassement 50 si prévu 200 et réalisé 250", () => {
  const r = Budget.calculer({ periode: "mois", methode: "classique", revenus: [{ montant: 1000 }], depenses: [dep(200, "besoin", 250)] });
  assert.equal(r.output.lignes[0].ecart, 50);
  assert.equal(r.output.lignes[0].depassement, true);
});

test("Budget : conversion de périodes (52 semaines, 12 mois)", () => {
  proche(Budget.convertir(100, "semaine", "mois"), 100 * 52 / 12);
  proche(Budget.convertir(1200, "annee", "mois"), 100);
  const r = Budget.calculer({ periode: "semaine", methode: "classique", revenus: [{ montant: 300 }], depenses: [dep(100)] });
  proche(r.output.equivalents.find((x) => x.periode === "annee").solde, 200 * 52);
});

test("Budget : base zéro et validation", () => {
  const r = Budget.calculer({ periode: "mois", methode: "basezero", revenus: [{ montant: 1000 }], depenses: [dep(1000)] });
  assert.equal(r.output.methode.equilibre, true);
  assert.equal(Budget.calculer({ periode: "mois", methode: "503020", revenus: [{ montant: 1 }], depenses: [dep(1)], parts: { besoin: 0.5, envie: 0.5, epargne: 0.2 } }).ok, false);
  assert.equal(Budget.calculer({ periode: "mois", methode: "classique", revenus: [{ montant: -1 }], depenses: [] }).ok, false);
});

// ---------- Saving ----------
const obj = (x = {}) => ({ mode: "effort", cible: 20000, capitalInitial: 2000, duree: 60, frequence: "mois", rendement: 0, inflation: 0, ...x });

test("Saving : 2000 initial, cible 20 000, 60 mois, 0 % → 300 par mois", () => {
  const r = Saving.calculer({ objectifs: [obj()] });
  proche(r.output.objectifs[0].versement, 300);
  proche(r.output.objectifs[0].capitalFinal, 20000);
  proche(r.output.effortMensuelTotal, 300);
});

test("Saving : formule du capital final avec rendement", () => {
  const i = 0.01, n = 12;
  proche(Saving.capitalFinal(1000, 100, i, n), 1000 * 1.01 ** 12 + 100 * (1.01 ** 12 - 1) / 0.01);
  proche(Saving.tauxPeriode(0.12, 1), 0.12);
  proche((1 + Saving.tauxPeriode(0.12, 12)) ** 12, 1.12);
  const r = Saving.calculer({ objectifs: [obj({ rendement: 0.05 })] });
  const o = r.output.objectifs[0];
  assert.ok(o.versement < 300);
  proche(o.capitalFinal, 20000, 1e-4);
});

test("Saving : rendement négatif, cible déjà atteinte, réserve de sécurité", () => {
  const neg = Saving.calculer({ objectifs: [obj({ mode: "capital", versement: 100, rendement: -0.05 })] }).output.objectifs[0];
  assert.ok(neg.capitalFinal < neg.totalVerse);
  const atteint = Saving.calculer({ objectifs: [obj({ capitalInitial: 25000 })] }).output.objectifs[0];
  assert.equal(atteint.versement, 0);
  assert.equal(atteint.dejaAtteint, true);
  const reserve = Saving.calculer({ objectifs: [obj({ cible: null, moisDepenses: 6, depensesMensuelles: 1500, capitalInitial: 0 })] }).output.objectifs[0];
  assert.equal(reserve.cible, 9000);
  proche(reserve.versement, 150);
});

test("Saving : pouvoir d'achat et entrées invalides", () => {
  const o = Saving.calculer({ objectifs: [obj({ mode: "capital", versement: 0, capitalInitial: 1000, duree: 12, inflation: 0.1 })] }).output.objectifs[0];
  proche(o.valeurReelle, 1000 / 1.1);
  assert.equal(Saving.calculer({ objectifs: [obj({ duree: 0 })] }).ok, false);
  assert.equal(Saving.calculer({ objectifs: [] }).ok, false);
});

// ---------- Freelance ----------
const fl = (x = {}) => ({ revenuNet: 30000, charges: [{ montant: 6000 }], tauxPrelevements: 0.4, reserve: 4000, semaines: 46, joursParSemaine: 5, heuresParJour: 7, partNonFacturable: 0.2, occupations: [0.75], mission: null, ...x });

test("Freelance : 60 000 de CA cible sur 150 jours = 400 par jour", () => {
  proche(Freelance.tarifJournalier(60000, 150), 400);
  assert.equal(Freelance.tarifJournalier(60000, 0), null);
  const r = Freelance.calculer(fl({ revenuNet: 30000, charges: [{ montant: 5000 }], reserve: 5000, tauxPrelevements: 0.4, semaines: 50, joursParSemaine: 5, partNonFacturable: 0.4, occupations: [1] }));
  proche(r.output.caCible, 60000);
  proche(r.output.scenarios[0].joursFacturables, 150);
  proche(r.output.scenarios[0].tarifJour, 400);
  proche(r.output.scenarios[0].tarifHeure, 400 / 7);
});

test("Freelance : mission de 5 jours à 400 moins 300 de coûts = 1700", () => {
  const r = Freelance.calculer(fl({ revenuNet: 30000, charges: [{ montant: 5000 }], reserve: 5000, semaines: 50, partNonFacturable: 0.4, occupations: [1], mission: { jours: 5, couts: 300 } }));
  proche(r.output.mission[0].revenu, 1700);
  assert.equal(r.output.mission[0].missionsNecessaires, 30);
});

test("Freelance : entrées impossibles bloquées", () => {
  assert.equal(Freelance.calculer(fl({ tauxPrelevements: 1 })).ok, false);
  assert.equal(Freelance.calculer(fl({ semaines: 0 })).ok, false);
  assert.equal(Freelance.calculer(fl({ occupations: [0] })).ok, false);
  sansNaN(Freelance.calculer(fl({ occupations: [0.5, 0.75, 1] })));
});

// ---------- Exam ----------
test("Exam : 12/20 avec poids 40 %, objectif 10 → 8,6667/20 sur les 60 % restants", () => {
  const r = Exam.calculer({ bareme: 20, objectif: 10, matieres: [{ credits: 5, evaluations: [{ poids: 40, note: 12, sur: 20 }, { poids: 60, note: null, sur: 20 }] }] });
  proche(r.output.matieres[0].necessaire.note, 26 / 3, 1e-4);
  assert.equal(r.output.matieres[0].necessaire.etat, "possible");
  proche(r.output.necessaireGlobal.note, 26 / 3, 1e-4);
});

test("Exam : barèmes différents, moyenne pondérée par crédits, objectif impossible", () => {
  const r = Exam.calculer({ bareme: 20, objectif: 10, matieres: [
    { credits: 5, evaluations: [{ poids: 100, note: 50, sur: 100 }] },
    { credits: 10, evaluations: [{ poids: 100, note: 8, sur: 10 }] },
  ] });
  proche(r.output.moyenneActuelle, (10 * 5 + 16 * 10) / 15);
  const imp = Exam.calculer({ bareme: 20, objectif: 18, matieres: [{ credits: 5, evaluations: [{ poids: 80, note: 2, sur: 20 }, { poids: 20, note: null, sur: 20 }] }] });
  assert.equal(imp.output.matieres[0].necessaire.etat, "impossible");
  assert.ok(imp.warnings.length > 0);
});

test("Exam : scénarios et validation", () => {
  const r = Exam.calculer({ bareme: 20, objectif: 10, hypotheses: { pessimiste: 8, intermediaire: 12, optimiste: 16 },
    matieres: [{ credits: 5, evaluations: [{ poids: 50, note: 10, sur: 20 }, { poids: 50, note: null, sur: 20 }] }] });
  proche(r.output.scenarios.pessimiste.moyenneGenerale, 9);
  proche(r.output.scenarios.optimiste.moyenneGenerale, 13);
  assert.equal(Exam.calculer({ bareme: 20, objectif: 25, matieres: [{ credits: 1, evaluations: [{ poids: 1, note: 1, sur: 20 }] }] }).ok, false);
  assert.equal(Exam.calculer({ bareme: 20, objectif: 10, matieres: [{ credits: 1, evaluations: [{ poids: 1, note: 30, sur: 20 }] }] }).ok, false);
});

// ---------- Start ----------
test("Start : 5000 + 3 × 1000 − 6000 = 2000", () => {
  const r = Start.calculer({ secteur: "services", depenses: [{ categorie: "materiel", montant: 5000, moment: "avant" }], chargesMensuelles: 1000, moisReserve: 3, financements: [{ type: "propres", montant: 6000 }] });
  assert.equal(r.output.reserve, 3000);
  assert.equal(r.output.besoin, 8000);
  assert.equal(r.output.ecart, 2000);
  assert.ok(r.output.checklist.length > 0);
});

test("Start : scénarios, avant/après lancement, validation", () => {
  const r = Start.calculer({ secteur: "commerce", depenses: [{ categorie: "stock", montant: 1000, moment: "avant" }, { categorie: "marketing", montant: 500, moment: "apres" }], chargesMensuelles: 0, moisReserve: 0, financements: [], coefficients: { minimal: 0.5, intermediaire: 1, ambitieux: 2 } });
  assert.equal(r.output.avant, 1000);
  assert.equal(r.output.apres, 500);
  assert.equal(r.output.scenarios.ambitieux.besoin, 3000);
  assert.equal(Start.calculer({ secteur: "x", depenses: [], chargesMensuelles: 0, moisReserve: 0, financements: [] }).ok, false);
});

// ---------- Decision ----------
test("Decision : poids 40/60, notes 5/10 et 10/10 → 8/10", () => {
  const r = Decision.calculer({ options: ["A", "B"], criteres: [{ poids: 40, sens: "max", min: 0, max: 10 }, { poids: 60, sens: "max", min: 0, max: 10 }], notes: [[5, 10], [10, 0]] });
  proche(r.output.classement.find((c) => c.nom === "A").score, 8);
  assert.equal(r.output.classement[0].nom, "A");
});

test("Decision : critère à minimiser, égalités, poids nuls", () => {
  const r = Decision.calculer({ options: ["A", "B"], criteres: [{ nom: "Prix", poids: 1, sens: "min", min: 0, max: 100 }], notes: [[20], [80]] });
  assert.equal(r.output.classement[0].nom, "A");
  proche(r.output.classement[0].score, 8);
  const eg = Decision.calculer({ options: ["A", "B"], criteres: [{ poids: 1, sens: "max", min: 0, max: 10 }], notes: [[5], [5]] });
  assert.equal(eg.output.egalites, true);
  assert.equal(eg.output.classement[0].rang, eg.output.classement[1].rang);
  assert.equal(Decision.calculer({ options: ["A", "B"], criteres: [{ poids: 0, sens: "max", min: 0, max: 10 }], notes: [[1], [2]] }).ok, false);
});

// ---------- Formation ----------
test("Formation : 4 semaines × 2 séances de 2 h → 8 séances, 16 h ; pack 360 au lieu de 400 → économie 40", () => {
  const r = Formation.calculer({ semaines: 4, seancesParSemaine: 2, dureeSeance: 2, prixSeance: 50, prixPack: 360 });
  assert.equal(r.output.seances, 8);
  assert.equal(r.output.dureeTotale, 16);
  assert.equal(r.output.economie, 40);
});
