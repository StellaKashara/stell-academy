// Tests des moteurs du lot 06 (cas de référence du cahier des charges + cas limites).
// Les outils du lot 06 restent « en relecture » (aperçu privé) jusqu'à validation professionnelle.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as LA from "../assets/outils/moteurs/launch.js";

const sansNaN = (r) => { const j = JSON.stringify(r); assert.ok(!j.includes("NaN") && !j.includes("Infinity"), j.slice(0, 300)); };

// ---------- Launch ----------
test("Launch : progression = étapes terminées ÷ étapes applicables", () => {
  const r = LA.analyser({}, { projet: { fait: true }, budget: { fait: true } });
  assert.equal(r.ok, true);
  const n = r.output.applicables;
  assert.equal(r.output.faites, 2);
  assert.equal(r.output.progression, 2 / n);
  sansNaN(r);
});

test("Launch : les étapes non applicables sont explicites et ne comptent pas", () => {
  const pp = LA.analyser({ forme: "personne-physique" });
  const so = LA.analyser({ forme: "societe" });
  assert.ok(pp.output.etapes.find((e) => e.id === "ubo").horsProfil);
  assert.ok(!so.output.etapes.find((e) => e.id === "ubo").horsProfil);
  assert.ok(so.output.applicables > pp.output.applicables);
  // « Ne me concerne pas » retire l'étape, même cochée « fait »
  const r = LA.analyser({}, { projet: { fait: true, nonApplicable: true } });
  assert.equal(r.output.faites, 0);
  assert.equal(r.output.applicables, pp.output.applicables - 1);
});

test("Launch : options du profil (TVA, personnel, alimentaire, allocations)", () => {
  const ids = (p) => LA.analyser(p).output.etapes.filter((e) => !e.horsProfil).map((e) => e.id);
  assert.ok(!ids({ tva: "non" }).includes("tva"));
  assert.ok(ids({ tva: "ne-sais-pas" }).includes("tva"));
  assert.ok(ids({ personnel: true }).includes("employeur"));
  assert.ok(!ids({}).includes("employeur"));
  assert.ok(ids({ secteur: "horeca" }).includes("afsca"));
  assert.ok(ids({ enfants: true }).includes("allocations"));
});

test("Launch : lien régional selon la région choisie", () => {
  const acces = (region) => LA.analyser({ region }).output.etapes.find((e) => e.id === "acces").sources.map((s) => s.cle);
  assert.ok(acces("wallonie").includes("wallonie"));
  assert.ok(acces("bruxelles").includes("bruxelles"));
  assert.ok(acces("flandre").includes("flandre"));
});

test("Launch : toutes les sources sont des liens https officiels connus", () => {
  for (const e of LA.ETAPES) for (const k of e.sources) assert.ok(LA.SOURCES[k], `source inconnue ${k}`);
  for (const s of Object.values(LA.SOURCES)) assert.match(s.url, /^https:\/\//);
});

test("Launch : profil invalide refusé ; étudiant-indépendant en société signalé", () => {
  assert.equal(LA.analyser({ region: "paris" }).ok, false);
  const r = LA.analyser({ forme: "societe", activite: "etudiant" });
  assert.equal(r.ok, false);
  assert.equal(r.erreurs[0].champ, "activite");
});

test("Launch : contenu dont la date de revue est dépassée signalé", () => {
  assert.equal(LA.analyser({}, {}, "2026-12-01").warnings.some((w) => w.includes("six mois")), false);
  assert.ok(LA.analyser({}, {}, "2027-07-01").warnings.some((w) => w.includes("six mois")));
});

test("Launch : aucun dépôt ni mandat, aucune recommandation de forme", () => {
  const texte = JSON.stringify(LA.ETAPES).toLowerCase();
  assert.ok(!texte.includes("meilleur"));
  assert.ok(!texte.includes("nous déposons"));
  assert.ok(LA.analyser({}).assumptions.some((a) => a.includes("aucune démarche")));
});

// ---------- Calendar ----------
import * as CA from "../assets/outils/moteurs/calendar.js";
import { ics } from "../assets/outils/commun/export.js";

test("Calendar : chaque échéance a une date ISO ou est « en attente », une source, une juridiction et une version", () => {
  for (const e of CA.ECHEANCES) {
    assert.ok(e.date === null ? e.statut === "en-attente" : /^\d{4}-\d{2}-\d{2}$/.test(e.date), e.id);
    assert.ok(CA.SOURCES[e.source], e.id);
    assert.equal(e.juridiction, "BE");
    assert.ok(e.version && e.verifieLe && CA.CATEGORIES[e.categorie] && CA.STATUTS[e.statut]);
  }
  assert.equal(new Set(CA.ECHEANCES.map((e) => e.id)).size, CA.ECHEANCES.length);
});

test("Calendar : règles officielles — TVA mensuelle le 20, trimestrielle le 25, cotisations le dernier jour du trimestre", () => {
  const r = CA.selectionner({ profils: ["tva-mensuel", "tva-trimestriel", "independant"] }, "2026-12-01");
  const ids = Object.fromEntries(r.output.echeances.map((e) => [e.id, e]));
  assert.equal(ids["tva-m-2027-1"].date, "2027-02-20");
  assert.equal(ids["tva-t-2026-4"].date, "2027-01-25");
  assert.equal(ids["tva-t-2026-4"].statut, "confirme");
  assert.equal(ids["tva-t-2027-1"].statut, "regle");
  assert.equal(ids["cotis-2027-6"].date, "2027-06-30");
  assert.equal(ids["va5-2026"].date, "2027-02-22");
  sansNaN(r);
});

test("Calendar : filtres par profil et catégorie, sans détermination d'obligation", () => {
  const soc = CA.selectionner({ profils: ["societe"] }, "2026-12-01").output.echeances;
  assert.ok(soc.every((e) => e.profils.includes("societe")));
  assert.ok(soc.some((e) => e.id === "bnb-2027"));
  const tvaSeule = CA.selectionner({ profils: Object.keys(CA.PROFILS), categories: ["tva"] }, "2026-12-01").output.echeances;
  assert.ok(tvaSeule.every((e) => e.categorie === "tva"));
  assert.equal(CA.selectionner({ profils: [] }, "2026-12-01").ok, false);
});

test("Calendar : dates passées masquées par défaut ; échéances en attente jamais datées", () => {
  const r = CA.selectionner({ profils: ["independant"] }, "2027-03-01");
  assert.ok(r.output.echeances.every((e) => e.date >= "2027-03-01"));
  assert.ok(r.output.passees > 0);
  assert.ok(CA.selectionner({ profils: ["independant"], inclurePassees: true }, "2027-03-01").output.echeances.some((e) => e.passee));
  assert.ok(r.output.enAttente.length > 0 && r.output.enAttente.every((e) => e.date === null));
});

test("Calendar : jeu d'échéances expiré → calendrier suspendu, aucune date affichée", () => {
  const r = CA.selectionner({ profils: Object.keys(CA.PROFILS) }, "2027-04-01");
  assert.equal(r.suspendu, true);
  assert.equal(r.output.echeances.length, 0);
  assert.ok(r.warnings[0].includes("suspendu"));
});

test("Calendar : période invalide refusée ; week-end signalé (25/04/2027 est un dimanche)", () => {
  assert.equal(CA.selectionner({ profils: ["independant"], depuis: "2027-05-01", jusqua: "2027-01-01" }, "2026-12-01").ok, false);
  assert.equal(CA.jourSemaine("2027-04-25"), 0);
  const e = CA.selectionner({ profils: ["tva-trimestriel"] }, "2026-12-01").output.echeances.find((x) => x.id === "tva-t-2027-1");
  assert.equal(e.weekEnd, true);
});

test("Calendar : fichier ICS valide, journée entière (Europe/Brussels), rappel choisi", () => {
  const r = CA.selectionner({ profils: ["tva-trimestriel"] }, "2026-12-01");
  const texte = ics(CA.versEvenements(r.output.echeances, 7), "Stell’ Calendar");
  assert.ok(texte.startsWith("BEGIN:VCALENDAR\r\n") && texte.trim().endsWith("END:VCALENDAR"));
  const n = r.output.echeances.length;
  assert.equal((texte.match(/BEGIN:VEVENT/g) || []).length, n);
  assert.equal((texte.match(/BEGIN:VALARM/g) || []).length, n);
  assert.ok(texte.includes("TRIGGER:-P7D"));
  assert.ok(texte.includes("DTSTART;VALUE=DATE:20270125") && texte.includes("DTEND;VALUE=DATE:20270126"));
  assert.ok(texte.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75));
  const sans = ics(CA.versEvenements(r.output.echeances, null));
  assert.ok(!sans.includes("VALARM"));
});

// ---------- TVA ----------
import * as TV from "../assets/outils/moteurs/tva.js";
const L = (x) => ({ libelle: "x", quantite: 1, prix: 100, sens: "ht", remise: 0, taux: 0.21, tauxBelge: true, ...x });
const J = "2026-12-01";
const proche = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test("TVA : 100 à 21 % = 121 ; remise 10 % = 108,90 ; inverse 121 → 100", () => {
  proche(TV.calculer({ aujourdhui: J, lignes: [L()] }).output.totaux.ttc, 121);
  proche(TV.calculer({ aujourdhui: J, lignes: [L({ remise: 0.1 })] }).output.totaux.ttc, 108.9);
  const inv = TV.calculer({ aujourdhui: J, lignes: [L({ prix: 121, sens: "ttc" })] }).output.totaux;
  proche(inv.ht, 100); proche(inv.tva, 21);
});

test("TVA : taux zéro et lignes mixtes ventilées par taux", () => {
  proche(TV.calculer({ aujourdhui: J, lignes: [L({ taux: 0 })] }).output.totaux.ttc, 100);
  const r = TV.calculer({ aujourdhui: J, lignes: [L({ quantite: 2 }), L({ taux: 0.06 }), L({ taux: 0.06, prix: 50 })] });
  assert.equal(r.output.parTaux.length, 2);
  proche(r.output.parTaux.find((g) => g.taux === 0.06).tva, 9);
  proche(r.output.totaux.tva, 42 + 9);
  sansNaN(r);
});

test("TVA : solde collectée − déductible sur cas fictif (pas de déclaration)", () => {
  const r = TV.calculer({ aujourdhui: J, lignes: [L({ prix: 1000 })], achats: [L({ prix: 400, deductible: 0.5 })] });
  proche(r.output.solde, 210 - 42);
  assert.ok(r.formulaIds.includes("TV-05"));
  assert.equal(TV.calculer({ aujourdhui: J, lignes: [L()], achats: [L({ deductible: 1.2 })] }).ok, false);
});

test("TVA : saisies invalides refusées ; taux libre signalé comme hypothèse", () => {
  assert.equal(TV.calculer({ aujourdhui: J, lignes: [] }).ok, false);
  assert.equal(TV.calculer({ aujourdhui: J, lignes: [L({ prix: -1 })] }).ok, false);
  assert.equal(TV.calculer({ aujourdhui: J, lignes: [L({ taux: 0.19 })] }).ok, false); // pas un taux belge
  const libre = TV.calculer({ aujourdhui: J, lignes: [L({ taux: 0.19, tauxBelge: false })] });
  assert.equal(libre.ok, true);
  assert.ok(libre.warnings.some((w) => w.includes("taux libre")));
});

test("TVA : registre de taux expiré → taux belges bloqués, taux libre seul", () => {
  assert.equal(TV.tauxBelgesDisponibles("2027-07-01"), false);
  assert.equal(TV.calculer({ aujourdhui: "2027-07-01", lignes: [L()] }).ok, false);
  assert.equal(TV.calculer({ aujourdhui: "2027-07-01", lignes: [L({ tauxBelge: false })] }).ok, true);
});

test("TVA : exercices déterministes et correction au centime", () => {
  assert.deepEqual(TV.exercice(42), TV.exercice(42));
  for (let g = 0; g < 200; g++) {
    const ex = TV.exercice(g);
    assert.ok(Number.isFinite(ex.reponse) && ex.enonce && ex.correction);
    assert.ok(TV.corriger(ex, Math.round(ex.reponse * 100) / 100).juste);
    assert.equal(TV.corriger(ex, ex.reponse + 0.05).juste, false);
  }
  assert.equal(TV.corriger(TV.exercice(1), NaN).juste, false);
});

// ---------- Expenses ----------
import * as EX from "../assets/outils/moteurs/expenses.js";
const D = (x) => ({ libelle: "x", categorie: "autre", ttc: 121, tauxTva: 0.21, usagePro: 1, deductible: 0.5, tvaRecuperable: null, annees: 1, ...x });

test("Expenses : 121, TVA récupérable 21, usage 100 %, déduction 50 %, impôt 20 % → coût 90", () => {
  const r = EX.calculer({ assujetti: true, tauxImpot: 0.2, depenses: [D()] });
  const l = r.output.lignes[0];
  proche(l.tvaRecuperable, 21); proche(l.baseNette, 100); proche(l.economie, 10); proche(l.coutFinal, 90);
  sansNaN(r);
});

test("Expenses : usage mixte, pas de double réduction ; non-assujetti sans TVA récupérée", () => {
  const l = EX.calculer({ assujetti: true, tauxImpot: 0.5, depenses: [D({ usagePro: 0.6, deductible: 1 })] }).output.lignes[0];
  proche(l.tvaRecuperable, 21 * 0.6);
  proche(l.economie, (121 - 12.6) * 0.6 * 0.5);
  const n = EX.calculer({ assujetti: false, tauxImpot: 0.2, depenses: [D()] }).output.lignes[0];
  proche(n.tvaRecuperable, 0); proche(n.coutFinal, 121 - 121 * 0.5 * 0.2);
});

test("Expenses : étalement, totaux et entrées invalides", () => {
  const r = EX.calculer({ assujetti: true, tauxImpot: 0.2, depenses: [D({ annees: 4 }), D({ ttc: 0 })] });
  proche(r.output.lignes[0].economieParAn, 2.5);
  proche(r.output.totaux.coutFinal, 90);
  assert.equal(EX.calculer({ assujetti: true, tauxImpot: 1.2, depenses: [D()] }).ok, false);
  assert.equal(EX.calculer({ assujetti: true, tauxImpot: 0.2, depenses: [D({ usagePro: -0.1 })] }).ok, false);
  assert.equal(EX.calculer({ assujetti: true, tauxImpot: 0.2, depenses: [] }).ok, false);
  assert.equal(EX.calculer({ assujetti: true, tauxImpot: 0.2, depenses: [D({ annees: 0 })] }).ok, false);
});

test("Expenses : repères datés, marqués à valider et bloqués après la date de revue", () => {
  assert.equal(EX.REPERES.valide, true); // validé (lot 06, groupe B)
  assert.equal(EX.REPERES.categories.restaurant.deductible, 0.69);
  assert.equal(EX.reperesDisponibles("2026-12-01"), true);
  assert.equal(EX.reperesDisponibles("2027-07-01"), false);
});

// ---------- Hiring ----------
import * as HI from "../assets/outils/moteurs/hiring.js";
const P = (x) => ({ nom: "A", contrat: "cdi", brutMensuel: 1000, moisPayes: 12, tauxPatronal: 0, autresMensuels: 0, coutsUniques: 0, aidesMensuelles: 0, dureeMois: 12, externe: null, ...x });

test("Hiring : coût = brut + charges + autres − aides ; CA additionnel = coût ÷ taux (3000 ÷ 0,6 = 5000)", () => {
  const r = HI.calculer({ tauxContribution: 0.6, profils: [P({ brutMensuel: 2000, dureeMois: 1, moisPayes: 12, tauxPatronal: 0.25, autresMensuels: 700, aidesMensuelles: 200 })] });
  const p = r.output.profils[0];
  proche(p.salaire, 2000); proche(p.charges, 500); proche(p.cout, 2000 + 500 + 700 - 200);
  proche(p.caNecessaire, 5000);
  sansNaN(r);
});

test("Hiring : mois payés, durée de CDD, coûts uniques et prestataire externe", () => {
  const p = HI.calculer({ profils: [P({ moisPayes: 13.92, tauxPatronal: 0.25, dureeMois: 6, coutsUniques: 600, externe: { mensuel: 1500 } })] }).output.profils[0];
  proche(p.salaire, 1000 * 13.92 / 2);
  proche(p.cout, 6960 * 1.25 + 600);
  proche(p.ecartExterne, p.cout - 9000);
  assert.equal(p.caNecessaire, null);
});

test("Hiring : taux de contribution nul → CA impossible ; plusieurs profils ; saisies invalides", () => {
  const r = HI.calculer({ tauxContribution: 0, profils: [P(), P({ contrat: "etudiant", tauxPatronal: 0.0542 })] });
  assert.equal(r.output.profils[0].caNecessaire, null);
  assert.ok(r.warnings.some((w) => w.includes("taux de contribution nul")));
  assert.ok(r.warnings.some((w) => w.includes("contingent")));
  proche(r.output.total, 12000 + 12000 * 1.0542);
  assert.equal(HI.calculer({ profils: [P({ brutMensuel: 0 })] }).ok, false);
  assert.equal(HI.calculer({ profils: [P({ dureeMois: 0 })] }).ok, false);
  assert.equal(HI.calculer({ profils: Array(6).fill(P()) }).ok, false);
});

test("Hiring : aides jamais garanties, aucune qualification de statut", () => {
  const r = HI.calculer({ profils: [P({ aidesMensuelles: 5000 })] });
  assert.ok(r.output.profils[0].aidesDepassent);
  assert.ok(HI.calculer({ profils: [P({ externe: { mensuel: 1 } })] }).warnings.some((w) => w.includes("ne qualifie pas")));
  assert.equal(HI.REPERES.valide, true); // validé (lot 06, groupe B)
});

// ---------- Immo ----------
import * as IM from "../assets/outils/moteurs/immo.js";
const B = (x) => ({ nom: "A", usage: "locatif", type: "residentiel", region: "wallonie", prix: 200000, droits: { mode: "manuel", montant: 0 }, fraisNotaire: 0, travaux: 0, credit: null, loyerMensuel: 1000, indexation: 0, vacance: 0, charges: 2000, hausseCharges: 0, revente: null, ...x });
const E = (b, h = 10) => ({ aujourdhui: J, horizon: h, biens: [B(b)] });

test("Immo : coût 200 000, loyer 12 000, charges 2 000 → 6 % brut, 5 % net (même dénominateur)", () => {
  const r = IM.calculer(E({}));
  const b = r.output.biens[0];
  proche(b.coutTotal, 200000); proche(b.rendementBrut, 0.06); proche(b.rendementNet, 0.05);
  proche(b.fluxAn1, 10000);
  sansNaN(r);
});

test("Immo : vacance 100 % → aucun loyer ; indexation et hausse des charges", () => {
  const v = IM.calculer(E({ vacance: 1 }));
  proche(v.output.biens[0].annees[0].loyers, 0);
  assert.ok(v.warnings.some((w) => w.includes("100 %")));
  const a = IM.calculer(E({ indexation: 0.02, hausseCharges: 0.1 }, 3)).output.biens[0].annees;
  proche(a[2].loyers, 12000 * 1.02 ** 2); proche(a[2].charges, 2000 * 1.1 ** 2);
});

test("Immo : droits régionaux (repères) — Bruxelles abattement et plafond, Wallonie 3 %, Flandre 2 %", () => {
  proche(IM.droitsRegionaux("bruxelles", 300000, { reduit: true }).montant, 100000 * 0.125);
  proche(IM.droitsRegionaux("bruxelles", 700000, { reduit: true }).montant, 700000 * 0.125);
  proche(IM.droitsRegionaux("wallonie", 250000, { reduit: true }).montant, 7500);
  proche(IM.droitsRegionaux("wallonie", 250000).montant, 31250);
  proche(IM.droitsRegionaux("flandre", 300000, { reduit: true }).montant, 6000);
  // réduction seulement pour une résidence principale résidentielle
  const loc = IM.calculer(E({ droits: { mode: "regional", habitationPropre: true } })).output.biens[0];
  proche(loc.droits, 25000);
  const rp = IM.calculer(E({ usage: "principale", droits: { mode: "regional", habitationPropre: true } })).output.biens[0];
  proche(rp.droits, 6000);
  assert.equal(IM.calculer({ ...E({ droits: { mode: "regional" } }), aujourdhui: "2027-04-01" }).ok, false);
});

test("Immo : crédit, capital restant dû et revente nette", () => {
  const b = IM.calculer(E({ credit: { montant: 120000, taux: 0, annees: 20 }, revente: { prix: 250000, fraisPct: 0.04 } }, 10)).output.biens[0];
  proche(b.mensualite, 500);
  proche(b.annees[0].dette, 6000);
  proche(b.revente.solde, 60000);
  proche(b.revente.nette, 250000 * 0.96 - 60000);
  proche(b.miseInitiale, 80000);
  proche(b.resultatHorizon, -80000 + 10 * (12000 - 2000 - 6000) + b.revente.nette);
  const m = IM.mensualite(10000, 0.05, 24);
  proche(m, 10000 * (0.05 / 12) / (1 - (1 + 0.05 / 12) ** -24));
});

test("Immo : saisies invalides et limites (5 biens, 30 ans)", () => {
  assert.equal(IM.calculer(E({ prix: 0 })).ok, false);
  assert.equal(IM.calculer(E({}, 31)).ok, false);
  assert.equal(IM.calculer({ aujourdhui: J, horizon: 5, biens: Array(6).fill(B({})) }).ok, false);
  assert.equal(IM.calculer(E({ vacance: 1.5 })).ok, false);
  assert.equal(IM.calculer(E({ credit: { montant: 1000, taux: 0.02, annees: 0 } })).ok, false);
});

// ---------- Auto Finance ----------
import * as AF from "../assets/outils/moteurs/auto-finance.js";
const V = (x) => ({ nom: "A", categorie: "neuf", motorisation: "essence", financement: "achat", prix: 20000, fraisInitiaux: 5000, apport: 0, credit: null, loyerMensuel: null, option: null, consommation: 0, prixEnergie: 0, entretienAn: 0, assuranceAn: 0, taxesAn: 0, autresAn: 0, revente: 8000, ...x });
const A = (vs, x = {}) => ({ annees: 5, kmAn: 15000, hausseEnergie: 0, vehicules: vs, ...x });

test("Auto Finance : achat 20 000 + frais 5 000 − revente 8 000 = 17 000", () => {
  const r = AF.calculer(A([V()]));
  proche(r.output.vehicules[0].tco, 17000);
  proche(r.output.vehicules[0].cumul.at(-1).cumul, 17000);
  sansNaN(r);
});

test("Auto Finance : énergie = km × conso ÷ 100 × prix ; coût par km", () => {
  const v = AF.calculer(A([V({ consommation: 6, prixEnergie: 1.8, revente: 0, fraisInitiaux: 0 })])).output.vehicules[0];
  proche(v.energieAn1, 1620);
  proche(v.tco, 20000 + 5 * 1620);
  proche(v.parKm, v.tco / 75000);
});

test("Auto Finance : crédit sans double comptage du prix ; solde restant dû payé à la revente", () => {
  const v = AF.calculer(A([V({ financement: "credit", fraisInitiaux: 0, revente: 0, credit: { montant: 12000, taux: 0, mois: 120 } })])).output.vehicules[0];
  proche(v.repartition.depart, 8000);
  proche(v.soldeFinal, 6000);
  proche(v.tco, 20000);
  assert.equal(AF.calculer(A([V({ financement: "credit", credit: { montant: 30000, taux: 0, mois: 12 } })])).ok, false);
});

test("Auto Finance : restitution sans revente (renting, leasing sans option) ; leasing avec option levée", () => {
  const rent = AF.calculer(A([V({ financement: "renting", prix: null, loyerMensuel: 400, apport: 1000, fraisInitiaux: 0 })])).output.vehicules[0];
  assert.equal(rent.proprietaire, false);
  proche(rent.tco, 1000 + 400 * 60);
  const opt = AF.calculer(A([V({ financement: "leasing", loyerMensuel: 300, fraisInitiaux: 0, option: { montant: 2000, levee: true }, revente: 7000 })])).output.vehicules[0];
  proche(opt.tco, 300 * 60 + 2000 - 7000);
  const sans = AF.calculer(A([V({ financement: "leasing", loyerMensuel: 300, fraisInitiaux: 0, option: { montant: 2000, levee: false }, revente: 7000 })])).output.vehicules[0];
  proche(sans.tco, 300 * 60);
});

test("Auto Finance : cinq véhicules, scénarios ordonnés, module fiscal bloqué, saisies invalides", () => {
  const r = AF.calculer(A(Array.from({ length: 5 }, (_, i) => V({ nom: "V" + i, consommation: 5 + i, prixEnergie: 1.8, entretienAn: 400 }))));
  assert.equal(r.output.vehicules.length, 5);
  for (const v of r.output.vehicules) assert.ok(v.scenarios.pessimiste > v.scenarios.intermediaire && v.scenarios.intermediaire > v.scenarios.optimiste);
  assert.equal(r.output.moduleFiscal.disponible, false);
  assert.equal(AF.calculer(A(Array(6).fill(V()))).ok, false);
  assert.equal(AF.calculer(A([V()], { annees: 11 })).ok, false);
  assert.equal(AF.calculer(A([V({ prix: 0 })])).ok, false);
});

// ---------- Status ----------
import * as ST from "../assets/outils/moteurs/status.js";

test("Status : six formes visibles, chaque critère renseigné, sources https", () => {
  const r = ST.comparer({ annees: 3, aujourdhui: J });
  assert.deepEqual(r.output.formes, ["pp", "srl", "sa", "sc", "snc", "scomm"]);
  for (const l of r.output.tableau) assert.ok(l.valeurs.every((v) => typeof v === "string" && v.length > 0), l.critere);
  for (const s of Object.values(ST.SOURCES)) assert.match(s.url, /^https:\/\//);
});

test("Status : aucune mention « meilleur statut » ni recommandation", () => {
  const texte = JSON.stringify([ST.FORMES, ST.PROFILS_FICTIFS, ST.QUESTIONS, ST.ETAPES_PASSAGE]).toLowerCase();
  for (const mot of ["meilleur", "nous recommandons", "vous devez choisir", "idéal pour vous"]) assert.ok(!texte.includes(mot), mot);
});

test("Status : coûts hypothétiques additionnés par catégorie ; saisies invalides", () => {
  const r = ST.comparer({ formes: ["pp", "srl"], annees: 3, aujourdhui: J, couts: { srl: { creation: 1500, comptabilite: 2000, cotisation: 350 } } });
  const srl = r.output.couts.find((c) => c.forme === "srl");
  proche(srl.total, 1500 + 3 * 2350);
  assert.equal(r.output.couts.find((c) => c.forme === "pp").saisi, false);
  assert.equal(ST.comparer({ formes: ["srl"], annees: 0, aujourdhui: J }).ok, false);
  assert.equal(ST.comparer({ formes: ["srl"], annees: 2, aujourdhui: J, couts: { srl: { creation: -1 } } }).ok, false);
});

test("Status : contenu juridique non revérifié → indisponible", () => {
  const r = ST.comparer({ annees: 3, aujourdhui: "2027-07-01" });
  assert.equal(r.ok, false);
  assert.equal(r.suspendu, true);
  assert.equal(ST.CONTENU.valide, true); // validé (lot 06, groupe C)
});

// ---------- Social ----------
import * as SO from "../assets/outils/moteurs/social.js";
const PERSO = { taux1: 0.2, plafond1: 100000, taux2: 0, plafond2: 100000, revenuMinimumPrincipal: 0, seuilComplementaire: 0, seuilEtudiant: 0, plafondEtudiant: 0 };

test("Social : 4 000 par an → 1 000 par trimestre ; 3 200 payés → régularisation 800", () => {
  const r = SO.calculer({ profil: "principal", revenu: 20000, bareme: PERSO, provisoiresPayes: 3200, aujourdhui: J });
  proche(r.output.resultat.annuel, 4000);
  proche(r.output.resultat.trimestre, 1000);
  proche(r.output.regularisation, 800);
  proche(r.output.reserve, 800);
  sansNaN(r);
});

test("Social : barème INASTI 2026 (repère) — minimum, tranches, plafond", () => {
  const b = SO.BAREME_2026;
  proche(SO.cotisationAnnuelle(10000, "principal", b).montant, 0.205 * 17374.08);
  proche(SO.cotisationAnnuelle(50000, "principal", b).montant, 0.205 * 50000);
  proche(SO.cotisationAnnuelle(90000, "principal", b).montant, 0.205 * 75024.54 + 0.1416 * (90000 - 75024.54));
  proche(SO.cotisationAnnuelle(200000, "principal", b).montant, 0.205 * 75024.54 + 0.1416 * (110562.42 - 75024.54));
});

test("Social : seuils exacts complémentaire et étudiant-indépendant", () => {
  const b = SO.BAREME_2026;
  assert.equal(SO.cotisationAnnuelle(1922.15, "complementaire", b).montant, 0);
  proche(SO.cotisationAnnuelle(1922.16, "complementaire", b).montant, 0.205 * 1922.16);
  assert.equal(SO.cotisationAnnuelle(8687.03, "etudiant", b).montant, 0);
  proche(SO.cotisationAnnuelle(8687.04, "etudiant", b).montant, 0);
  proche(SO.cotisationAnnuelle(12000, "etudiant", b).montant, 0.205 * (12000 - 8687.04));
  proche(SO.cotisationAnnuelle(20000, "etudiant", b).montant, 0.205 * 20000);
});

test("Social : frais de gestion, comparaison des profils, barème expiré bloqué, saisies invalides", () => {
  const r = SO.calculer({ profil: "principal", revenu: 20000, bareme: PERSO, fraisGestion: 0.04, comparer: true, aujourdhui: J });
  proche(r.output.resultat.annuel, 4160);
  assert.equal(r.output.comparaison.length, 3);
  assert.equal(SO.calculer({ profil: "principal", revenu: 20000, bareme: "officiel", aujourdhui: "2027-04-01" }).ok, false);
  assert.equal(SO.calculer({ profil: "principal", revenu: -1, bareme: PERSO, aujourdhui: J }).ok, false);
  assert.equal(SO.calculer({ profil: "principal", revenu: 1, bareme: { ...PERSO, taux1: 2 }, aujourdhui: J }).ok, false);
});

// ---------- Salary ----------
import * as SA from "../assets/outils/moteurs/salary.js";
const HS = (x) => ({ nom: "A", profil: "employe", sens: "brut", montant: 3000, fraction: 1, onss: 0.2, precompte: 0, patronal: 0.2, autresRetenues: 0, elementsNets: 0, avantagesImposables: 0, avantagesEmployeur: 0, ...x });

test("Salary : brut 3 000 − 600 de retenues = 2 400 ; coût 3 600 si charges 600", () => {
  const r = SA.calculer({ hypotheses: [HS()] });
  const h = r.output.hypotheses[0];
  proche(h.net, 2400); proche(h.coutEmployeur, 3600);
  sansNaN(r);
});

test("Salary : précompte sur le revenu imposable (avantages compris), temps partiel, éléments nets", () => {
  const h = SA.calculer({ hypotheses: [HS({ onss: 0.1307, precompte: 0.25, avantagesImposables: 100, elementsNets: 50, autresRetenues: 10, fraction: 0.8 })] }).output.hypotheses[0];
  const brut = 2400, onss = brut * 0.1307, pp = (brut - onss + 100) * 0.25;
  proche(h.brut, brut); proche(h.net, brut - onss - pp - 10 + 50);
});

test("Salary : inversion net → brut cohérente ; net inatteignable signalé", () => {
  const p = HS({ onss: 0.1307, precompte: 0.3, autresRetenues: 20, elementsNets: 40 });
  const b = SA.brutDepuisNet(2500, p);
  proche(SA.netDepuisBrut(b, p).net, 2500, 1e-6);
  const r = SA.calculer({ hypotheses: [HS({ sens: "net", montant: 2500, onss: 0.1307, precompte: 0.3 })] });
  proche(r.output.hypotheses[0].net, 2500, 1e-6);
  assert.equal(SA.brutDepuisNet(10, HS({ elementsNets: 50 })), null);
  assert.ok(SA.calculer({ hypotheses: [HS({ sens: "net", montant: 10, elementsNets: 50 })] }).output.hypotheses[0].impossible);
});

test("Salary : profils, repères marqués à valider, saisies invalides", () => {
  assert.equal(SA.REPERES.valide, true); // validé (lot 06, groupe C)
  assert.equal(SA.REPERES.profils.employe.onssPersonnel, 0.1307);
  const r = SA.calculer({ hypotheses: [HS({ profil: "dirigeant", onss: 0, patronal: 0 })] });
  assert.ok(r.warnings.some((w) => w.includes("Stell’ Social")));
  assert.equal(SA.calculer({ hypotheses: [HS({ montant: 0 })] }).ok, false);
  assert.equal(SA.calculer({ hypotheses: [HS({ onss: 1 })] }).ok, false);
  assert.equal(SA.calculer({ hypotheses: [HS({ fraction: 0 })] }).ok, false);
  assert.equal(SA.calculer({ hypotheses: Array(4).fill(HS()) }).ok, false);
});

// ---------- Tax ----------
import * as TX from "../assets/outils/moteurs/tax.js";
const BT = { id: "t", nom: "test", tranches: [{ jusqua: 10000, taux: 0.1 }, { jusqua: null, taux: 0.2 }] };

test("Tax : 10 000 à 10 % + 5 000 à 20 % = 2 000 ; taux moyen et marginal", () => {
  const r = TX.calculer({ base: 15000, bareme: BT, aujourdhui: J });
  proche(r.output.total, 2000);
  proche(r.output.tauxMoyen, 2000 / 15000);
  proche(r.output.tauxMarginal, 0.2);
  sansNaN(r);
});

test("Tax : base nulle et seuil exact", () => {
  const z = TX.calculer({ base: 0, bareme: BT, aujourdhui: J });
  assert.equal(z.output.total, 0);
  assert.equal(z.output.tauxMoyen, null);
  const s = TX.calculer({ base: 10000, bareme: BT, aujourdhui: J });
  proche(s.output.total, 1000);
  proche(s.output.tauxMarginal, 0.1);
  proche(TX.calculer({ base: 10001, bareme: BT, aujourdhui: J }).output.total, 1000.2);
});

test("Tax : règle expirée bloquée ; barème incohérent refusé ; aucun barème officiel non validé", () => {
  assert.equal(TX.calculer({ base: 1000, bareme: { ...BT, revueAvant: "2026-01-01" }, aujourdhui: J }).ok, false);
  assert.equal(TX.calculer({ base: 1000, bareme: { tranches: [{ jusqua: 5000, taux: 0.1 }, { jusqua: 4000, taux: 0.2 }, { jusqua: null, taux: 0.3 }] }, aujourdhui: J }).ok, false);
  assert.equal(TX.calculer({ base: 1000, bareme: { tranches: [{ jusqua: 5000, taux: 0.1 }] }, aujourdhui: J }).ok, false);
  assert.equal(TX.BAREMES_OFFICIELS.length, 0);
});

test("Tax : montant exonéré, additionnels et barème fictif", () => {
  const r = TX.calculer({ base: 15000, bareme: BT, exonere: 5000, additionnel: 0.07, aujourdhui: J });
  proche(r.output.reduction, 500);
  proche(r.output.total, 1500 * 1.07);
  proche(TX.calculer({ base: 35000, bareme: TX.BAREME_FICTIF, aujourdhui: J }).output.total, 1000 + 4000 + 5000 * 0.35);
  for (const c of TX.CAS_FICTIFS) assert.equal(TX.calculer({ base: c.base, bareme: TX.BAREME_FICTIF, aujourdhui: J }).ok, true);
});

// ---------- Dividend ----------
import * as DV from "../assets/outils/moteurs/dividend.js";
const TD = { isoc: 0.2, ordinaire: 0.3, vvprbis: 0.18, cotisationLiquidation: 0.1, liquidation: 0.098, social: 0.2, ipp: 0.4 };

test("Dividend : 1 000 à 30 % → 700", () => {
  proche(DV.dividendeNet(1000, 0.3), 700);
});

test("Dividend : impôt de la société distinct de la retenue ; quatre voies sur cas fictif", () => {
  const r = DV.calculer({ cas: "moyen", taux: TD, aujourdhui: J });
  const v = Object.fromEntries(r.output.voies.map((x) => [x.nom, x]));
  proche(v["Dividende ordinaire"].impotSociete, 10000);
  proche(v["Dividende ordinaire"].net, 40000 * 0.7);
  proche(v["Dividende VVPR-bis"].net, 40000 * 0.82);
  proche(v["Réserve de liquidation"].net, 40000 * 0.9 * (1 - 0.098));
  proche(v["Rémunération"].net, 50000 - 10000 - 40000 * 0.4);
  sansNaN(r);
});

test("Dividend : cas prédéfinis uniquement, aucune recommandation, taux invalides refusés", () => {
  assert.equal(DV.calculer({ cas: "libre", taux: TD, aujourdhui: J }).ok, false);
  assert.equal(DV.calculer({ cas: "petit", taux: { ...TD, ipp: 1 }, aujourdhui: J }).ok, false);
  const r = DV.calculer({ cas: "grand", taux: TD, aujourdhui: J });
  assert.ok(r.warnings[0].includes("ne dit pas quelle solution choisir"));
  assert.ok(!JSON.stringify(r).toLowerCase().includes("meilleur"));
  assert.equal(DV.REGIMES.valide, true); // validé (lot 06, groupe C)
});

// ---------- Formation (tarifs provisoires) ----------
import * as FO from "../assets/outils/moteurs/formation.js";

test("Formation : 10 séances Étudiants-Profs secondaire avec pack → 225 € (économie 25 €)", () => {
  const r = FO.devis({ offre: "ep-secondaire", semaines: 10, seancesParSemaine: 1, avecPacks: true });
  proche(r.output.total, 225); proche(r.output.economie, 25); assert.equal(r.output.packs, 1);
  sansNaN(r);
});

test("Formation : packs complets puis reste à l'unité ; sans pack ; saisies invalides", () => {
  const r = FO.devis({ offre: "coaching", semaines: 6, seancesParSemaine: 2, avecPacks: true });
  assert.equal(r.output.seances, 12); assert.equal(r.output.packs, 2); assert.equal(r.output.reste, 2);
  proche(r.output.total, 2 * 5 * 70 * 0.9 + 2 * 70);
  proche(FO.devis({ offre: "coaching", semaines: 6, seancesParSemaine: 2, avecPacks: false }).output.total, 840);
  proche(FO.devis({ offre: "atelier", semaines: 2, seancesParSemaine: 1, avecPacks: true }).output.heures, 6);
  assert.equal(FO.devis({ offre: "x", semaines: 1, seancesParSemaine: 1 }).ok, false);
  assert.equal(FO.devis({ offre: "coaching", semaines: 0, seancesParSemaine: 1 }).ok, false);
  assert.equal(FO.OFFRES.provisoire, true);
});
