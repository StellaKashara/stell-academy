// Tests des moteurs du lot 04 (cas de référence du cahier des charges + cas limites).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as CF from "../assets/outils/moteurs/cash-flow.js";
import * as Cr from "../assets/outils/moteurs/credit.js";
import * as Iv from "../assets/outils/moteurs/invest.js";
import * as Ls from "../assets/outils/moteurs/leasing.js";
import * as AE from "../assets/outils/moteurs/autoevaluation.js";
import * as BP from "../assets/outils/moteurs/business-plan.js";
import { radar } from "../assets/outils/commun/graphique.js";

const proche = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const sansNaN = (r) => { const j = JSON.stringify(r); assert.ok(!j.includes("NaN") && !j.includes("Infinity"), j.slice(0, 300)); };

// ---------- Cash Flow ----------
const ligne = (x) => ({ libelle: "x", sens: "depense", frequence: "ponctuelle", montant: 0, moisDebut: 1, moisFin: null, delaiJours: 0, variation: 0, ...x });

test("Cash Flow : initial 1000, mois 1 −1500, mois 2 +1000 → −500 puis 500 ; manque 500 au seuil 0", () => {
  const r = CF.calculer({ horizon: 3, soldeInitial: 1000, seuil: 0, lignes: [ligne({ sens: "depense", montant: 1500, moisDebut: 1 }), ligne({ sens: "recette", montant: 1000, moisDebut: 2 })] });
  assert.deepEqual(r.output.mois.slice(0, 2).map((m) => m.solde), [-500, 500]);
  assert.equal(r.output.manque, 500);
  assert.deepEqual(r.output.moisSousSeuil, [1]);
  sansNaN(r);
});

test("Cash Flow : délais clients et retard simulé décalent les encaissements", () => {
  const e = { horizon: 6, soldeInitial: 0, seuil: 0, lignes: [ligne({ sens: "recette", montant: 100, moisDebut: 1, delaiJours: 60 })] };
  const r = CF.calculer(e);
  assert.equal(r.output.mois[2].encaissements, 100); // mois 3
  const r2 = CF.calculer({ ...e, retardClients: 2 });
  assert.equal(r2.output.mois[4].encaissements, 100); // mois 5
  const r3 = CF.calculer({ ...e, horizon: 3, retardClients: 2 });
  assert.equal(r3.output.horsHorizon.length, 1);
});

test("Cash Flow : flux récurrents, variation et scénarios", () => {
  const r = CF.calculer({ horizon: 12, soldeInitial: 0, seuil: 0, lignes: [
    ligne({ sens: "depense", frequence: "mensuelle", montant: 100, moisDebut: 1 }),
    ligne({ sens: "depense", frequence: "trimestrielle", montant: 300, moisDebut: 1 }),
    ligne({ sens: "recette", frequence: "mensuelle", montant: 100, moisDebut: 1, variation: 0.1 }),
  ], scenarios: { pessimiste: { recettes: -0.5, depenses: 0 }, optimiste: { recettes: 0, depenses: 0 } } });
  assert.equal(r.output.mois[0].decaissements, 400);
  assert.equal(r.output.mois[1].decaissements, 100);
  proche(r.output.mois[1].encaissements, 110);
  assert.ok(r.output.scenarios.pessimiste.soldeFinal < r.output.soldeFinal);
  assert.equal(CF.calculer({ horizon: 5, soldeInitial: 0, seuil: 0, lignes: [] }).ok, false);
});

// ---------- Credit ----------
const cr = (x) => ({ nom: "A", montant: 1200, tauxAnnuel: 0, dureeMois: 12, type: "constantes", fraisDossier: 0, assuranceMensuelle: 0, autresFrais: 0, revision: null, anticipe: null, ...x });

test("Credit : 1200 à 0 % sur 12 mois → 100 par mois, solde final nul", () => {
  const r = Cr.calculer({ credits: [cr()] }).output.credits[0];
  proche(r.premiereEcheance, 100);
  proche(r.lignes[11].solde, 0);
  proche(r.coutTotal, 0);
});

test("Credit : mensualité constante, capital constant et in fine", () => {
  const c = Cr.calculer({ credits: [cr({ montant: 10000, tauxAnnuel: 0.06, dureeMois: 24 })] }).output.credits[0];
  const i = 0.005;
  proche(c.premiereEcheance, 10000 * i / (1 - (1 + i) ** -24));
  proche(c.lignes.reduce((s, l) => s + l.capital, 0), 10000);
  const k = Cr.calculer({ credits: [cr({ montant: 1200, tauxAnnuel: 0.12, type: "capital" })] }).output.credits[0];
  proche(k.lignes[0].capital, 100);
  proche(k.premiereEcheance, 112);
  proche(k.derniereEcheance, 101);
  const f = Cr.calculer({ credits: [cr({ montant: 1000, tauxAnnuel: 0.12, type: "infine" })] }).output.credits[0];
  proche(f.premiereEcheance, 10);
  proche(f.derniereEcheance, 1010);
  proche(f.interets, 120);
});

test("Credit : TAEG indicatif = taux effectif sans frais, plus élevé avec frais", () => {
  const sans = Cr.calculer({ credits: [cr({ montant: 10000, tauxAnnuel: 0.06, dureeMois: 24 })] }).output.credits[0];
  proche(sans.taeg, (1 + 0.005) ** 12 - 1, 1e-7);
  const avec = Cr.calculer({ credits: [cr({ montant: 10000, tauxAnnuel: 0.06, dureeMois: 24, fraisDossier: 200, assuranceMensuelle: 5 })] }).output.credits[0];
  assert.ok(avec.taeg > sans.taeg);
  proche(avec.coutTotal, avec.interets + 200 + 5 * 24);
});

test("Credit : remboursement anticipé, indemnité, révision de taux", () => {
  const a = Cr.calculer({ credits: [cr({ montant: 12000, tauxAnnuel: 0.06, dureeMois: 24, anticipe: { mois: 6, montant: 3000, indemnite: 0.01 } })] }).output.credits[0];
  proche(a.indemnite, 30);
  proche(a.lignes[a.lignes.length - 1].solde, 0);
  const base = Cr.calculer({ credits: [cr({ montant: 12000, tauxAnnuel: 0.06, dureeMois: 24 })] }).output.credits[0];
  assert.ok(a.interets < base.interets);
  const rv = Cr.calculer({ credits: [cr({ montant: 12000, tauxAnnuel: 0.03, dureeMois: 24, revision: { mois: 13, tauxAnnuel: 0.06 } })] }).output.credits[0];
  assert.ok(rv.lignes[12].echeance > rv.lignes[11].echeance);
  proche(rv.lignes[23].solde, 0);
});

test("Credit : budget disponible et validation", () => {
  const b = Cr.budgetDisponible({ revenus: 3000, charges: 1500, part: 0.3, tauxAnnuel: 0, dureeMois: 60 });
  proche(b.mensualite, 450);
  proche(b.capital, 27000);
  assert.equal(Cr.calculer({ credits: [cr({ dureeMois: 0 })] }).ok, false);
  assert.equal(Cr.calculer({ credits: [] }).ok, false);
  sansNaN(Cr.calculer({ credits: [cr({ tauxAnnuel: 0.2, fraisDossier: 100 })] }));
});

// ---------- Invest ----------
test("Invest : −1000, +1100 à 10 % → VAN 0, TRI 10 % ; perte ; taux nul", () => {
  const r = Iv.calculer({ taux: 0.1, projets: [{ nom: "A", flux: [-1000, 1100] }, { nom: "Perte", flux: [-1000, 500, 300] }] });
  const a = r.output.projets[0].intermediaire;
  proche(a.van, 0);
  proche(a.tri, 0.1, 1e-7);
  const p = r.output.projets[1].intermediaire;
  assert.ok(p.van < 0);
  assert.equal(p.delai, null);
  proche(Iv.calculer({ taux: 0, projets: [{ flux: [-100, 60, 60] }] }).output.projets[0].intermediaire.van, 20);
});

test("Invest : scénarios, placement réel, 50 ans maximum", () => {
  const r = Iv.calculer({ taux: 0.05, projets: [{ flux: [-1000, 600, 600] }], placement: { capital: 1000, versementAnnuel: 0, rendement: 0.05, inflation: 0.02, annees: 2 } });
  const pr = r.output.projets[0];
  assert.ok(pr.pessimiste.van < pr.intermediaire.van && pr.intermediaire.van < pr.optimiste.van);
  proche(r.output.placement.final, 1102.5);
  proche(r.output.placement.rendementReel, 1.05 / 1.02 - 1);
  proche(r.output.placement.reel, 1102.5 / 1.02 ** 2);
  assert.equal(Iv.calculer({ taux: 0.05, projets: [], placement: { capital: 1, versementAnnuel: 0, rendement: 0, inflation: 0, annees: 51 } }).ok, false);
});

// ---------- Leasing ----------
const off = (x) => ({ nom: "L", type: "leasing", dureeMois: 24, prix: 3000, apport: 0, mensualite: 100, fraisMensuels: 0, fraisInitiaux: 0, option: { montant: 500 }, leverOption: true, revente: 0, ...x });

test("Leasing : 24 × 100 + option 500 = 2900 ; sans levée d'option 2400", () => {
  const r = Ls.calculer({ tauxActualisation: 0, offres: [off(), off({ nom: "Sans", leverOption: false })] });
  assert.equal(r.output.offres[0].coutTotal, 2900);
  assert.equal(r.output.offres[1].coutTotal, 2400);
  assert.equal(r.output.offres[1].proprietaire, false);
});

test("Leasing : achat comptant avec revente, option en %, actualisation", () => {
  const r = Ls.calculer({ tauxActualisation: 0.05, offres: [
    off({ type: "achat", prix: 3000, mensualite: 0, option: null, leverOption: false, revente: 1000, fraisMensuels: 10 }),
    off({ option: { pourcentage: 0.1 } }),
  ] });
  const a = r.output.offres[0];
  proche(a.coutTotal, 3000 + 240 - 1000);
  proche(r.output.offres[1].option, 300);
  const i = 1.05 ** (1 / 12) - 1;
  let va = 3000;
  for (let m = 1; m <= 24; m++) va += 10 / (1 + i) ** m;
  va -= 1000 / (1 + i) ** 24;
  proche(a.valeurActuelle, va); // la revente actualisée pèse moins : VA > coût non actualisé ici
  assert.equal(r.output.offres.filter((o) => o.moinsCher).length >= 1, true);
  assert.equal(Ls.calculer({ tauxActualisation: 0, offres: [off({ dureeMois: 0 })] }).ok, false);
});

// ---------- Auto-évaluation ----------
test("Business Check : réponses 2 et 4 → 60 % ; thème vide non évalué", () => {
  const r = AE.evaluer("business-check", { organisation: [2, 4, null, null] });
  const org = r.output.themes.find((t) => t.cle === "organisation");
  proche(org.indicateur, 0.6);
  proche(org.couverture, 0.5);
  assert.equal(r.output.themes.find((t) => t.cle === "clientele").indicateur, null);
  assert.ok(r.output.nonEvalues.includes("Clientèle"));
  assert.equal(AE.evaluer("business-check", { organisation: [7] }).ok, false);
});

test("Entrepreneur : points forts, à approfondir, radar valide", () => {
  const r = AE.evaluer("entrepreneur", { motivation: [5, 5, 4, 4], marche: [1, 2, 2, 1] });
  assert.ok(r.output.pointsForts.includes("motivation"));
  assert.ok(r.output.aApprofondir.includes("marche"));
  const svg = radar(r.output.themes.map((t) => ({ libelle: t.libelle, valeur: t.indicateur })), "Radar");
  assert.ok(svg.startsWith("<svg") && !svg.includes("NaN"));
  for (const q of Object.values(AE.QUESTIONNAIRES)) for (const t of Object.values(q.themes)) assert.ok(t.questions.length > 0 && t.ressources.length > 0);
});

// ---------- Business Plan ----------
test("Business Plan : CA = volumes × prix, budget, avancement", () => {
  const b = BP.budget({ ventes: [{ libelle: "A", volume: 100, prix: 50 }, { libelle: "B", volume: 10, prix: 200 }], depenses: [{ libelle: "Loyer", montant: 4000 }] });
  assert.equal(b.ca, 7000);
  assert.equal(b.resultat, 3000);
  assert.equal(BP.budget({ ventes: [{ volume: -1, prix: 1 }] }).ok, false);
  const av = BP.avancement({ textes: { projet: { nom: "X", resume: "Y" } }, budget: { ventes: [{ volume: 1, prix: 1 }] } });
  proche(av.find((c) => c.id === "projet").part, 2 / 3);
  assert.equal(av.find((c) => c.id === "budget").part, 1);
});

test("Business Plan : brouillon exporté puis relu à l'identique, fichier étranger refusé", () => {
  const d = { textes: { projet: { nom: "Bougies", resume: "Atelier" } }, budget: { ventes: [{ libelle: "A", volume: 10, prix: 5 }], depenses: [{ libelle: "B", montant: 3 }] } };
  const r = BP.importerBrouillon(BP.exporterBrouillon(d));
  assert.equal(r.ok, true);
  assert.equal(r.donnees.textes.projet.nom, "Bougies");
  assert.deepEqual(r.donnees.budget.ventes, d.budget.ventes);
  assert.equal(BP.importerBrouillon("{}").ok, false);
  assert.equal(BP.importerBrouillon("pas du json").ok, false);
  const pollue = BP.importerBrouillon(JSON.stringify({ format: "stell-business-plan", version: 1, donnees: { textes: { projet: { nom: 5, inconnu: "x" } }, budget: { ventes: [{ volume: "NaN" }] } } }));
  assert.equal(pollue.donnees.textes.projet.nom, undefined);
  assert.equal(pollue.donnees.budget.ventes[0].volume, 0);
});
