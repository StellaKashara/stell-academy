// Tests des moteurs du lot 03 (cas de référence du cahier des charges + cas limites).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Am from "../assets/outils/moteurs/amortissement.js";
import * as FL from "../assets/outils/moteurs/finance-lab.js";
import * as AL from "../assets/outils/moteurs/accounting-lab.js";
import * as Dg from "../assets/outils/moteurs/diagnostic.js";
import * as Le from "../assets/outils/moteurs/learning.js";

const proche = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

// ---------- Amortissement ----------
test("Amortissement : 1000, résiduel 100, 3 ans → 300 par an ; total 900", () => {
  const r = Am.calculer({ cout: 1000, residuel: 100, duree: 3 });
  const p = r.output.lineaire.plan;
  assert.deepEqual(p.map((x) => x.dotation), [300, 300, 300]);
  proche(p[2].cumul, 900);
  proche(p[2].vnc, 100);
});

test("Amortissement : prorata de 6 mois → 150 la 1re année, 4 annuités, jamais sous le résiduel", () => {
  const p = Am.calculer({ cout: 1000, residuel: 100, duree: 3, moisPremiereAnnee: 6 }).output.lineaire.plan;
  assert.deepEqual(p.map((x) => x.dotation), [150, 300, 300, 150]);
  proche(p[p.length - 1].vnc, 100);
  assert.ok(p.every((x) => x.vnc >= 100 - 1e-9));
});

test("Amortissement : dégressif plafonné, unités de production plafonnées", () => {
  const d = Am.calculer({ cout: 20000, residuel: 0, duree: 5, coefficient: 2 }).output.degressif.plan;
  assert.equal(d[0].dotation, 8000);
  proche(d[d.length - 1].vnc, 0);
  assert.ok(d.every((x) => x.vnc >= -1e-9));
  const u = Am.calculer({ cout: 5000, residuel: 0, duree: 3, unites: [30000, 50000, 40000], unitesTotales: 100000 });
  assert.deepEqual(u.output.unites.plan.map((x) => x.dotation), [1500, 2500, 1000]);
  assert.ok(u.warnings.some((w) => w.includes("plafonné")));
});

test("Amortissement : validation et exercices", () => {
  assert.equal(Am.calculer({ cout: 1000, residuel: 1000, duree: 3 }).ok, false);
  assert.equal(Am.calculer({ cout: 1000, residuel: 0, duree: 0 }).ok, false);
  assert.equal(Am.corriger("am1", 300).juste, true);
  assert.equal(Am.corriger("am2", 150).juste, true);
  assert.equal(Am.corriger("am3", 8000).juste, true);
  assert.equal(Am.corriger("am4", 1500).juste, true);
  assert.equal(Am.corriger("am1", 299).juste, false);
});

// ---------- Finance Lab ----------
test("Finance Lab : 1000 à 5 % sur 2 ans = 1102,50 ; simples, actualisation", () => {
  proche(FL.interetsComposes(1000, 0.05, 2), 1102.5);
  proche(FL.interetsSimples(1000, 0.05, 2), 1100);
  proche(FL.valeurActuelle(1102.5, 0.05, 2), 1000);
});

test("Finance Lab : VAN(−1000 ; +1100) à 10 % = 0 et TRI = 10 %", () => {
  proche(FL.van([-1000, 1100], 0.1), 0);
  const a = FL.analyserProjet([-1000, 1100], 0.1);
  proche(a.tri, 0.1, 1e-7);
  assert.equal(a.statutTri, "unique");
  assert.equal(a.delai, 1);
  proche(a.roi, 0.1);
});

test("Finance Lab : TRI inexistant, signes multiples, annuité à taux nul, solde final nul", () => {
  assert.equal(FL.tri([100, 200]).statut, "inexistant");
  assert.equal(FL.tri([-100, 230, -132]).statut === "multiple-possible" || FL.tri([-100, 230, -132]).statut === "introuvable", true);
  assert.equal(FL.annuite(1200, 0, 12), 100);
  const t = FL.tableauEmprunt(10000, 0.05, 5);
  proche(t.lignes[4].solde, 0);
  proche(t.lignes.reduce((s, l) => s + l.capital, 0), 10000);
});

test("Finance Lab : ratio avec dénominateur nul non calculable", () => {
  assert.equal(FL.ratio(100, 0), null);
  proche(FL.ratio(45000, 30000), 1.5);
});

test("Finance Lab : exercices déterministes et correction", () => {
  for (const m of FL.MODELES) {
    const a = FL.genererExercice(m.id, 42), b = FL.genererExercice(m.id, 42);
    assert.deepEqual(a, b);
    assert.ok(Number.isFinite(a.reponse));
    assert.equal(FL.corriger(a, a.reponse).juste, true);
    assert.equal(FL.corriger(a, a.reponse + 1).juste, false);
  }
});

// ---------- Accounting Lab ----------
test("Accounting Lab : achat 1000 + TVA hypothétique 21 % → débit 1210 = crédit 1210", () => {
  const v = AL.verifier("achat", [{ compte: "604", debit: 1000 }, { compte: "411", debit: 210 }, { compte: "440", credit: 1210 }]);
  assert.equal(v.valide, true);
  assert.equal(v.totalD, 1210);
  assert.equal(v.totalC, 1210);
});

test("Accounting Lab : écriture déséquilibrée rejetée, erreurs expliquées", () => {
  const v = AL.verifier("achat", [{ compte: "604", debit: 1000 }, { compte: "440", credit: 1210 }]);
  assert.equal(v.valide, false);
  assert.equal(v.equilibree, false);
  const sens = AL.verifier("paiement", [{ compte: "440", credit: 1210 }, { compte: "550", debit: 1210 }]);
  assert.equal(sens.valide, false);
  assert.ok(sens.erreurs.some((e) => e.includes("mauvais côté")));
  const intrus = AL.verifier("loyer", [{ compte: "604", debit: 800 }, { compte: "550", credit: 800 }]);
  assert.ok(intrus.erreurs.some((e) => e.includes("n'intervient pas")));
  assert.equal(AL.verifier("loyer", [{ compte: "61", debit: 800, credit: 800 }]).valide, false);
});

test("Accounting Lab : toutes les solutions sont équilibrées et valides", () => {
  for (const ex of AL.EXERCICES) {
    const v = AL.verifier(ex.id, ex.solution);
    assert.equal(v.valide, true, ex.id);
    for (const l of ex.solution) assert.ok(AL.COMPTES[l.compte], l.compte);
  }
});

test("Accounting Lab : balance équilibrée et résultat = produits − charges", () => {
  const ecr = ["achat", "vente", "loyer"].map((id) => ({ libelle: id, lignes: AL.EXERCICES.find((x) => x.id === id).solution }));
  const s = AL.syntheses(ecr);
  assert.equal(s.equilibree, true);
  assert.equal(s.produits, 2000);
  assert.equal(s.charges, 1800);
  assert.equal(s.resultat, 200);
});

// ---------- Diagnostic ----------
test("Diagnostic : 7/10 = 70 % ; compétence non testée sans score", () => {
  const q = Dg.QUESTIONS.filter((x) => x.domaine === "comptabilite").slice(0, 1)[0];
  const reps = Array.from({ length: 10 }, (_, i) => ({ question: { ...q, difficulte: 1 }, juste: i < 7 }));
  const r = Dg.resultats(reps);
  proche(r.taux, 0.7);
  const compta = r.parDomaine.find((d) => d.domaine === "comptabilite");
  proche(compta.score, 0.7);
  assert.equal(r.parDomaine.find((d) => d.domaine === "finance").score, null);
});

test("Diagnostic : correction des trois types et cohérence de la banque", () => {
  for (const q of Dg.QUESTIONS) {
    assert.ok(Dg.DOMAINES[q.domaine], q.id);
    assert.ok([1, 2, 3].includes(q.difficulte), q.id);
    assert.equal(Dg.corriger(q, q.reponse), true, q.id);
    if (q.type === "qcm") assert.ok(q.reponse >= 0 && q.reponse < q.choix.length, q.id);
  }
  const calc = Dg.QUESTIONS.find((q) => q.id === "f1");
  assert.equal(Dg.corriger(calc, 1102.5), true);
  assert.equal(Dg.corriger(calc, 1100), false);
  assert.equal(Dg.corriger(calc, NaN), false);
});

test("Diagnostic : sélection et choix adaptatif", () => {
  const s = Dg.selectionner({ domaines: ["finance"], niveau: "master", nombre: 0 });
  assert.ok(s.length > 0 && s.every((q) => q.domaine === "finance" && q.niveaux.includes("master")));
  const p = Dg.prochaine(Dg.QUESTIONS, 3, null);
  assert.equal(p.difficulte, 3);
  assert.equal(Dg.prochaine([], 2, null), null);
});

// ---------- Learning ----------
const dispo = (h) => [h, h, h, h, h, h, h];

test("Learning : 3 h disponibles pour 4 h demandées → 1 h non planifiée", () => {
  const r = Le.planifier({ debut: "2026-12-07", disponibilites: dispo(3), taches: [{ nom: "Compta", echeance: "2026-12-07", heures: 4, difficulte: 2, maitrise: 2 }] });
  assert.equal(r.output.nonPlanifie.length, 1);
  proche(r.output.nonPlanifie[0].heures, 1);
  assert.ok(r.warnings.length === 1);
});

test("Learning : aucune journée surchargée, rien après l'échéance, heures faites non replanifiées", () => {
  const r = Le.planifier({ debut: "2026-12-07", disponibilites: [2, 2, 2, 2, 2, 0, 0], taches: [
    { nom: "A", echeance: "2026-12-10", heures: 5, difficulte: 3, maitrise: 1 },
    { nom: "B", echeance: "2026-12-14", heures: 4, difficulte: 1, maitrise: 4, faites: 1 },
  ] });
  for (const j of r.output.jours) {
    assert.ok(j.total <= j.capacite + 1e-9, j.date);
    for (const b of j.blocs) if (b.nom === "A") assert.ok(j.date <= "2026-12-10");
  }
  const planifB = r.output.jours.flatMap((j) => j.blocs).filter((b) => b.nom === "B").reduce((s, b) => s + b.heures, 0);
  proche(planifB, 3);
  proche(r.output.progression, 1 / 9);
  assert.equal(r.output.jours.find((j) => j.date === "2026-12-12").total, 0); // samedi sans disponibilité
});

test("Learning : dates, jours de la semaine et ICS valide", () => {
  assert.equal(Le.jourSemaine(Le.versJour("2026-12-07")), 0); // lundi
  assert.equal(Le.versISO(Le.versJour("2026-02-28") + 1), "2026-03-01");
  const r = Le.planifier({ debut: "2026-12-07", disponibilites: dispo(1), taches: [{ nom: "Maths; stats", echeance: "2026-12-08", heures: 1.5, difficulte: 1, maitrise: 3 }] });
  const ics = Le.versICS(r);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.trim().endsWith("END:VCALENDAR"));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, (ics.match(/END:VEVENT/g) || []).length);
  assert.ok(ics.includes("Maths\\; stats"));
  assert.equal(Le.planifier({ debut: "2026-12-07", disponibilites: dispo(0), taches: [{ nom: "x", echeance: "2026-12-08", heures: 1, difficulte: 1, maitrise: 1 }] }).ok, false);
});

test("Accounting Lab : jamais de « −0 » dans les synthèses", () => {
  const s = AL.syntheses([{ libelle: "apport", lignes: AL.EXERCICES[0].solution }]);
  assert.ok(Object.is(s.resultat, 0));
  assert.ok(Object.is(s.produits, 0));
});
