// Tests de la rubrique « Permis de conduire – Théorie » (recette P10 du cahier des charges,
// parties Pédagogie, Examens et Algorithmes ; comptes, IA et serveur : reportés).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { controleTechnique, publiable, questionsApplicables, corriger } from "../assets/permis/moteurs/validation.js";
import { statsSeance, couverture, scoreExamen } from "../assets/permis/moteurs/scoring.js";
import { distanceReaction, serie } from "../assets/permis/moteurs/distance.js";
import { apresErreur, apresReussite, aReviser } from "../assets/permis/moteurs/revision.js";
import { plusFortsRestes, serieAdaptative, serieSimple } from "../assets/permis/moteurs/adaptatif.js";
import { maitriseNotion, niveau, indicePreparation, tresBonnePreparation, planRevision, recompenses } from "../assets/permis/moteurs/progression.js";
import { controleScene, dessinerScene } from "../assets/permis/moteurs/scenes.js";

const lire = (f) => JSON.parse(fs.readFileSync(new URL(`../_source/permis/${f}`, import.meta.url), "utf8"));
const REF = lire("referentiel.json");
const PROFILS = lire("profils-examen.json").profils;
const DEMO = lire("questions/demo.json").questions;

// Générateur pseudo-aléatoire reproductible (tests déterministes)
function rng(graine = 42) {
  let s = graine;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

// Question FICTIVE complète, utilisée uniquement dans les tests pour vérifier le chemin de publication.
function qValide(n, extra = {}) {
  return {
    id: `BEL-B-TEST-${String(n).padStart(6, "0")}`, version: 1, country: "BE", regions: ["BRU", "WAL", "VLG"],
    licenseCategory: "B", chapter: `ch${n % 4}`, subchapter: null, topic: `notion-${n % 6}`, language: "fr-BE",
    type: "single_choice", question: `Question fictive ${n}`, difficulty: 1 + (n % 5), severity: "ordinary",
    options: [
      { id: "A", text: "a", isCorrect: true, explanation: "x" },
      { id: "B", text: "b", isCorrect: false, explanation: "y" },
    ],
    explanation: "Explication fictive", tip: null, scoring: null, illustration: null, video: null,
    sources: [{ reference: "Référence fictive de test", url: null, consulteLe: "2026-12-01" }],
    effectiveFrom: "2026-01-01", effectiveUntil: null, verifiedOn: "2026-12-01", validator: "Validateur de test",
    validation: { pedagogical: true, regulatory: true, linguistic: true }, status: "published", stats: null, variantGroup: null,
    ...extra,
  };
}

// ---------- Référentiel ----------
test("Référentiel : 20 chapitres, objectifs D1 = 1 000 questions, seule la catégorie B active, NL inactif", () => {
  assert.equal(REF.chapitres.length, 20);
  assert.equal(REF.chapitres.reduce((s, c) => s + c.objectif_questions, 0), 1000);
  assert.deepEqual(REF.categories.filter((c) => c.active).map((c) => c.code), ["B"]);
  assert.deepEqual(REF.regions.map((r) => r.code), ["BRU", "WAL", "VLG"]);
  assert.equal(REF.langues.find((l) => l.code === "nl-BE").active, false);
});

test("Profils d'examen : aucun profil non vérifié ne peut activer le mode strict", () => {
  assert.equal(PROFILS.length, 3);
  for (const p of PROFILS) {
    assert.equal(p.verifie, false, `${p.id} : valeurs de référence à reconfirmer`);
    assert.equal(p.sources.length, 0);
  }
});

// ---------- Pédagogie ----------
test("Démonstration : les questions de démonstration sont techniquement correctes mais JAMAIS publiables", () => {
  assert.ok(DEMO.length >= 40);
  for (const q of DEMO) {
    assert.deepEqual(controleTechnique(q), [], q.id);
    const p = publiable(q);
    assert.equal(p.ok, false);
    assert.ok(p.raisons.some((r) => r.includes("démonstration")));
    assert.ok(p.raisons.some((r) => r.includes("source officielle manquante")));
  }
  assert.equal(new Set(DEMO.map((q) => q.id)).size, DEMO.length, "identifiants uniques");
});

test("Publication : une question complète et validée passe ; chaque manque la bloque", () => {
  assert.deepEqual(publiable(qValide(1)), { ok: true, raisons: [] });
  const cas = [
    { sources: [] }, { validator: null }, { verifiedOn: null }, { status: "review" }, { status: "suspended" },
    { severity: "pending_review" }, { validation: { pedagogical: true, regulatory: false, linguistic: true } },
    { demo: true }, { effectiveFrom: null },
  ];
  for (const extra of cas) assert.equal(publiable(qValide(1, extra)).ok, false, JSON.stringify(extra));
  const sansExplication = qValide(1);
  sansExplication.options[1].explanation = "";
  assert.equal(publiable(sansExplication).ok, false);
});

test("Contrôle technique : une seule bonne réponse en QCM simple, champs E5 présents", () => {
  const deux = qValide(1);
  deux.options[1].isCorrect = true;
  assert.ok(controleTechnique(deux).some((x) => x.includes("exactement une bonne réponse")));
  const incomplet = qValide(2);
  delete incomplet.variantGroup;
  assert.ok(controleTechnique(incomplet).some((x) => x.includes("variantGroup")));
});

test("Applicables : non validées, autres régions, obsolètes et futures exclues", () => {
  const qs = [
    qValide(1),
    qValide(2, { regions: ["VLG"] }),
    qValide(3, { effectiveUntil: "2026-06-30" }), // obsolète
    qValide(4, { effectiveFrom: "2027-01-01" }), // règle future : pas encore en vigueur
    qValide(5, { status: "draft" }),
    qValide(6, { language: "nl-BE" }),
    ...DEMO,
  ];
  const ids = questionsApplicables(qs, { aujourdhui: "2026-12-02", region: "BRU" }).map((q) => q.id);
  assert.deepEqual(ids, ["BEL-B-TEST-000001"]);
  assert.deepEqual(questionsApplicables(qs, { aujourdhui: "2026-12-02", region: "VLG" }).map((q) => q.id), ["BEL-B-TEST-000001", "BEL-B-TEST-000002"]);
  // Changement de règle à minuit : la question future devient applicable le jour J
  assert.ok(questionsApplicables(qs, { aujourdhui: "2027-01-01", region: "WAL" }).some((q) => q.id === "BEL-B-TEST-000004"));
});

test("Correction : bonne réponse reconnue, mauvaise signalée, ignorée comptée à part", () => {
  const q = qValide(1);
  assert.equal(corriger(q, "A").etat, "correcte");
  assert.equal(corriger(q, "B").etat, "incorrecte");
  assert.deepEqual(corriger(q, "B").attendues, ["A"]);
  assert.equal(corriger(q, null).etat, "ignoree");
  const multi = qValide(2, { type: "multiple_choice", options: [
    { id: "A", text: "a", isCorrect: true, explanation: "x" }, { id: "B", text: "b", isCorrect: true, explanation: "x" },
    { id: "C", text: "c", isCorrect: false, explanation: "x" }] });
  assert.equal(corriger(multi, ["B", "A"]).etat, "correcte");
  assert.equal(corriger(multi, ["A"]).etat, "incorrecte");
});

// ---------- Formules F7 ----------
test("F7 : pourcentages, temps moyen hors pauses, « données insuffisantes » si dénominateur nul", () => {
  const r = statsSeance({ correctes: 7, incorrectes: 2, ignorees: 1, tempsActifMs: 90000 }).output;
  assert.equal(r.N, 10);
  assert.equal(r.reussite, 70);
  assert.equal(r.erreur, 20);
  assert.equal(r.ignorees, 10);
  assert.equal(r.tempsMoyenMs, 10000);
  const vide = statsSeance({ correctes: 0, incorrectes: 0, ignorees: 0, tempsActifMs: 0 }).output;
  assert.equal(vide.reussite, null);
  assert.equal(vide.tempsMoyenMs, null);
  assert.equal(statsSeance({ correctes: 0, incorrectes: 0, ignorees: 3 }).output.tempsMoyenMs, null);
  assert.equal(couverture(5, 20), 25);
  assert.equal(couverture(0, 0), null);
  assert.equal(statsSeance({ correctes: -1, incorrectes: 0, ignorees: 0 }).ok, false);
});

// ---------- Examens G3 / G6 ----------
const PROFIL_TEST = { nombre_questions: 50, seuil_reussite: 41, penalite_ordinaire: 1, penalite_aggravee: 5, penalite_omission: null, score_plancher: null, verifie: true };

test("G3 : les 9 cas chiffrés du cahier des charges", () => {
  const cas = [[0, 0, 50, true], [5, 0, 45, true], [9, 0, 41, true], [10, 0, 40, false], [0, 1, 45, true],
    [4, 1, 41, true], [5, 1, 40, false], [0, 2, 40, false], [5, 2, 35, false]];
  for (const [o, a, score, ok] of cas) {
    const r = scoreExamen({ bonnes: 50 - o - a, ordinaires: o, aggravees: a }, PROFIL_TEST);
    assert.equal(r.output.score, score, `${o} ordinaires, ${a} aggravées`);
    assert.equal(r.output.reussi, ok);
  }
});

test("G6 : 46 bonnes, 3 ordinaires, 1 aggravée = 42/50, 84 % du score mais 92 % de bonnes réponses", () => {
  const r = scoreExamen({ bonnes: 46, ordinaires: 3, aggravees: 1 }, PROFIL_TEST).output;
  assert.equal(r.score, 42);
  assert.equal(r.pointsPerdus, 8);
  assert.equal(r.pourcentageScore, 84);
  assert.equal(r.pourcentageBonnes, 92);
});

test("Omissions : pénalité du profil sans double comptage ; profil inconnu signalé", () => {
  const vlg = { ...PROFIL_TEST, penalite_omission: 1 };
  const r = scoreExamen({ bonnes: 45, ordinaires: 2, aggravees: 0, omises: 3 }, vlg).output;
  assert.equal(r.score, 45); // 50 − 2 − 3
  const inconnu = scoreExamen({ bonnes: 45, ordinaires: 2, aggravees: 0, omises: 3 }, PROFIL_TEST);
  assert.equal(inconnu.output.score, 48);
  assert.ok(inconnu.warnings.some((w) => w.includes("pas encore vérifié")));
  // Total incohérent refusé ; score brut négatif conservé ; plancher seulement si le profil en prévoit un
  assert.equal(scoreExamen({ bonnes: 40, ordinaires: 0, aggravees: 0 }, PROFIL_TEST).ok, false);
  const pire = scoreExamen({ bonnes: 0, ordinaires: 0, aggravees: 50 }, PROFIL_TEST).output;
  assert.equal(pire.scoreBrut, -200);
  assert.equal(scoreExamen({ bonnes: 0, ordinaires: 0, aggravees: 50 }, { ...PROFIL_TEST, score_plancher: 0 }).output.score, 0);
});

test("Profils réels non vérifiés : avertissement « non comparable » toujours affiché", () => {
  for (const p of PROFILS) {
    const r = scoreExamen({ bonnes: 50, ordinaires: 0, aggravees: 0 }, p);
    assert.ok(r.warnings.some((w) => w.includes("non comparable")));
  }
});

// ---------- I5 ----------
test("I5 : 50 km/h pendant 1 s = 13,9 m ; bornes et paliers respectés", () => {
  assert.equal(distanceReaction(50, 1).output.distance.toFixed(1), "13.9");
  assert.equal(distanceReaction(120, 3).output.distance, 100);
  assert.equal(distanceReaction(55, 1).ok, false);
  assert.equal(distanceReaction(50, 4).ok, false);
  assert.equal(serie(1).length, 12);
});

// ---------- F5 ----------
test("F5 : rappels J1, J3, J7, J14, J30 ; retour au début après une nouvelle erreur", () => {
  let e = apresErreur("2026-12-01");
  assert.equal(e.prochaine, "2026-12-02");
  const attendus = ["2026-12-05", "2026-12-12", "2026-12-26", "2027-01-25"];
  let jour = "2026-12-02";
  for (const a of attendus) {
    e = apresReussite(e, jour);
    assert.equal(e.prochaine, a);
    jour = a;
  }
  e = apresReussite(e, jour);
  assert.equal(e.terminee, true);
  assert.equal(apresErreur("2027-02-01").etape, 0);
  const etats = { q1: { etape: 0, prochaine: "2026-12-02", terminee: false }, q2: { etape: 1, prochaine: "2026-12-01", terminee: false }, q3: { etape: 2, prochaine: "2026-12-09", terminee: false } };
  assert.deepEqual(aReviser(etats, "2026-12-02"), ["q2", "q1"]);
});

// ---------- F4 ----------
test("Plus forts restes : total exact, 40/25/20/15", () => {
  for (const n of [5, 10, 20, 30, 50, 100, 7, 13]) {
    const r = plusFortsRestes(n, { faibles: 0.4, erreurs: 0.25, nouvelles: 0.2, revision: 0.15 });
    assert.equal(Object.values(r).reduce((a, b) => a + b, 0), n);
  }
  assert.deepEqual(plusFortsRestes(20, { faibles: 0.4, erreurs: 0.25, nouvelles: 0.2, revision: 0.15 }), { faibles: 8, erreurs: 5, nouvelles: 4, revision: 3 });
});

test("Adaptatif : répartition exacte, sans doublon ni variante, redistribution, série plus courte si stock insuffisant", () => {
  const qs = Array.from({ length: 120 }, (_, i) => qValide(i + 1, { variantGroup: i < 10 ? "groupe-x" : null }));
  const h = {
    notionsFaibles: new Set(["notion-0"]),
    erreurs: new Set(qs.slice(30, 50).map((q) => q.id)),
    vues: new Set(qs.slice(30, 100).map((q) => q.id)),
  };
  const r = serieAdaptative(qs, 20, h, { rng: rng(1) }).output;
  assert.equal(r.questions.length, 20);
  assert.equal(new Set(r.questions.map((q) => q.id)).size, 20);
  assert.ok(r.questions.filter((q) => q.variantGroup === "groupe-x").length <= 1);
  assert.deepEqual(r.repartition, { faibles: 8, erreurs: 5, nouvelles: 4, revision: 3 });
  // Sans historique : tout en « nouvelles », chapitres équilibrés
  const s = serieAdaptative(qs.slice(10), 20, {}, { rng: rng(2) }).output;
  assert.equal(s.repartition.nouvelles, 20);
  const parCh = {};
  for (const q of s.questions) parCh[q.chapter] = (parCh[q.chapter] || 0) + 1;
  assert.deepEqual(Object.values(parCh).sort(), [5, 5, 5, 5]);
  // Aucune erreur précédente : places redistribuées
  const sansErreur = serieAdaptative(qs.slice(10), 20, { notionsFaibles: new Set(["notion-1"]), vues: new Set() }, { rng: rng(3) }).output;
  assert.equal(sansErreur.questions.length, 20);
  assert.equal(sansErreur.repartition.erreurs, 0);
  // Stock insuffisant
  const court = serieAdaptative(qs.slice(10, 16), 10, {}, { rng: rng(4) });
  assert.equal(court.output.questions.length, 6);
  assert.equal(court.warnings.length, 1);
});

test("Série simple : filtre par chapitre, pas de doublon", () => {
  const qs = Array.from({ length: 40 }, (_, i) => qValide(i + 1));
  const r = serieSimple(qs, 10, (q) => q.chapter === "ch1", { rng: rng(5) }).output.questions;
  assert.equal(r.length, 10);
  assert.ok(r.every((q) => q.chapter === "ch1"));
  assert.equal(new Set(r.map((q) => q.id)).size, 10);
});

// ---------- J3 à J7 ----------
test("J3 : maîtrise pondérée par la récence, minimum 5 questions, dernière réponse par variante", () => {
  const rep = (id, correct, date, g = null) => ({ questionId: id, variantGroup: g, correct, date });
  assert.equal(maitriseNotion([rep("a", true, "2026-12-01")], "2026-12-02"), null);
  assert.equal(niveau(null), "Données insuffisantes");
  const memeJour = ["a", "b", "c", "d", "e"].map((id, i) => rep(id, i < 4, "2026-12-02"));
  assert.equal(maitriseNotion(memeJour, "2026-12-02"), 80);
  // Une erreur ancienne (30 jours) pèse deux fois moins
  const r = maitriseNotion([...["a", "b", "c", "d"].map((id) => rep(id, true, "2026-12-02")), rep("e", false, "2026-11-02")], "2026-12-02");
  assert.ok(Math.abs(r - (100 * 4) / 4.5) < 1e-9);
  // Deux variantes du même groupe : seule la dernière compte
  const v = [...["a", "b", "c", "d"].map((id) => rep(id, true, "2026-12-02")), rep("v1", false, "2026-12-01", "g"), rep("v2", true, "2026-12-02", "g")];
  assert.equal(maitriseNotion(v, "2026-12-02"), 100);
  assert.equal(niveau(39.9), "Découverte");
  assert.equal(niveau(75), "Bien maîtrisé");
  assert.equal(niveau(90), "Maîtrisé");
});

test("J4 : indice calculé seulement si toutes les composantes existent", () => {
  const base = { simulations: [{ score: 45, sur: 50 }], maitrises: [80, null, 60], reussiteAggravees: 90, notionsEtudiees: 50, notionsApplicables: 100, joursRevision: 7, objectifJours: 14 };
  const r = indicePreparation(base).output;
  // E = 90, M = 70, G = 90, C = 50, R = 50
  assert.ok(Math.abs(r.indice - (0.35 * 90 + 0.25 * 70 + 0.2 * 90 + 0.15 * 50 + 0.05 * 50)) < 1e-9);
  assert.equal(indicePreparation({ ...base, simulations: [] }).output.indice, null);
  assert.deepEqual(indicePreparation({ ...base, reussiteAggravees: null }).output.manquantes, ["G"]);
  assert.equal(indicePreparation({ ...base, joursRevision: 30 }).output.composantes.R, 100);
});

test("J5 : « Très bonne préparation » seulement si toutes les conditions sont réunies", () => {
  const sim = (score, aggravees = 0) => ({ score, sur: 50, reussi: score >= 41, aggravees });
  const ok = { indice: 88, simulations: [sim(46), sim(47), sim(45), sim(48), sim(46)], couvertureNotions: 92, maitriseAggravees: 96, maitrisesChapitres: Array(20).fill(80) };
  assert.equal(tresBonnePreparation(ok).atteint, true);
  assert.equal(tresBonnePreparation({ ...ok, indice: 84.9 }).atteint, false);
  assert.equal(tresBonnePreparation({ ...ok, simulations: [sim(46), sim(47), sim(45), sim(48, 1), sim(46)] }).atteint, false);
  assert.equal(tresBonnePreparation({ ...ok, simulations: [sim(44), sim(44), sim(45), sim(45), sim(46)] }).atteint, false);
  assert.equal(tresBonnePreparation({ ...ok, maitrisesChapitres: [...Array(19).fill(80), null] }).atteint, false);
});

test("J6 : récompenses individuelles", () => {
  const r = recompenses({ seances: 1, chapitresEtudies: 5, joursConsecutifs: 2, meilleureSerie: 20, simulationsReussies: 0 });
  assert.deepEqual(r.filter((x) => x.obtenue).map((x) => x.id), ["premier-pas", "explorateur", "precision"]);
});

test("J7 : temps total conservé après arrondi, avertissement si pas de bloc de simulation", () => {
  const r = planRevision({ jours: 7, minutesParJour: 45, niveau: "intermediaire" });
  assert.equal(r.output.total, 315);
  assert.equal(Object.values(r.output.minutes).reduce((a, b) => a + b, 0), 315);
  const court = planRevision({ jours: 3, minutesParJour: 15, niveau: "debutant" });
  assert.equal(Object.values(court.output.minutes).reduce((a, b) => a + b, 0), 45);
  assert.equal(court.output.simulationsPossibles, 0);
  assert.equal(court.warnings.length, 2);
  assert.equal(planRevision({ jours: 7, minutesParJour: 20, niveau: "avance" }).ok, false);
});

// ---------- Construction du site : aucune fuite de question non validée ----------
test("Construction : le site public ne contient aucune question non publiable ; l'aperçu marque la démonstration", async () => {
  const { execFileSync } = await import("node:child_process");
  const os = await import("node:os");
  const path = await import("node:path");
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "apercu-permis-"));
  try {
    execFileSync("python3", ["_source/construire.py", "--apercu", dossier], { cwd: new URL("..", import.meta.url), stdio: "ignore" });
    const html = fs.readFileSync(path.join(dossier, "permis/entrainement/index.html"), "utf8");
    const json = JSON.parse(html.match(/<script type="application\/json" id="permis-donnees">([\s\S]*?)<\/script>/)[1]);
    for (const q of json.questions) assert.equal(publiable(q).ok, true, `${q.id} ne devrait pas être publiée`);
    for (const q of json.demo) assert.equal(q.demo, true);
  } finally {
    fs.rmSync(dossier, { recursive: true, force: true });
  }
  // Site public : tant que la rubrique est en relecture, ni page ni lien de menu
  const statut = REF.rubrique.statut;
  const racine = new URL("../", import.meta.url);
  const accueil = fs.readFileSync(new URL("index.html", racine), "utf8");
  if (!REF.rubrique.statuts_publies.includes(statut)) {
    assert.equal(fs.existsSync(new URL("permis/index.html", racine)), false);
    assert.equal(accueil.includes('href="permis/"'), false);
  } else {
    const pub = fs.readFileSync(new URL("permis/entrainement/index.html", racine), "utf8");
    const d = JSON.parse(pub.match(/id="permis-donnees">([\s\S]*?)<\/script>/)[1]);
    assert.equal(d.demo.length, 0, "jamais de démonstration sur le site public");
    for (const q of d.questions) assert.equal(publiable(q).ok, true);
  }
});

// ---------- Examens blancs G1, G4 ----------
import { composerExamen, bilanReponses } from "../assets/permis/moteurs/examens.js";
const PROFIL_BRU = PROFILS.find((p) => p.region === "BRU");

test("Examens : 50 questions, séries fixes reproductibles, dynamiques variées, strict refusé si profil non vérifié", () => {
  const qs = Array.from({ length: 120 }, (_, i) => qValide(i + 1));
  const a = composerExamen(qs, PROFIL_BRU, { serie: 3 });
  const b = composerExamen([...qs].reverse(), PROFIL_BRU, { serie: 3 });
  assert.equal(a.output.questions.length, 50);
  assert.equal(new Set(a.output.questions.map((q) => q.id)).size, 50);
  assert.deepEqual(a.output.instantane.questions, b.output.instantane.questions);
  assert.notDeepEqual(composerExamen(qs, PROFIL_BRU, { serie: 4 }).output.instantane.questions, a.output.instantane.questions);
  assert.equal(composerExamen(qs, PROFIL_BRU, { mode: "strict" }).ok, false);
  assert.equal(composerExamen(qs, { ...PROFIL_BRU, verifie: true }, { mode: "strict" }).ok, true);
  const prog = composerExamen(qs, PROFIL_BRU, { mode: "progressif" }).output.questions.map((q) => q.difficulty);
  assert.deepEqual(prog, [...prog].sort((x, y) => x - y));
  const court = composerExamen(qs.slice(0, 30), PROFIL_BRU, {});
  assert.equal(court.ok, false);
  assert.equal(court.disponibles, 30);
});

test("Examens : bilan des réponses (ordinaires, aggravées, omises) puis score G3", () => {
  const journal = [
    ...Array(46).fill({ q: { severity: "ordinary" }, etat: "correcte" }),
    ...Array(3).fill({ q: { severity: "ordinary" }, etat: "incorrecte" }),
    { q: { severity: "aggravated" }, etat: "incorrecte" },
  ];
  const b = bilanReponses(journal);
  assert.deepEqual(b, { bonnes: 46, ordinaires: 3, aggravees: 1, omises: 0 });
  assert.equal(scoreExamen(b, PROFIL_TEST).output.score, 42);
});

// ---------- Brouillons réels : structure correcte, jamais publiables avant validation ----------
test("Brouillons : chaque fichier de questions est techniquement correct et rien n'est publiable sans validation", () => {
  const dossier = new URL("../_source/permis/questions/", import.meta.url);
  const ids = new Set();
  for (const f of fs.readdirSync(dossier).filter((x) => x.endsWith(".json"))) {
    const qs = JSON.parse(fs.readFileSync(new URL(f, dossier), "utf8")).questions;
    for (const q of qs) {
      assert.deepEqual(controleTechnique(q), [], `${f} ${q.id}`);
      assert.equal(ids.has(q.id), false, `identifiant en double : ${q.id}`);
      ids.add(q.id);
      if (q.status !== "published") assert.equal(publiable(q).ok, false, q.id);
      if (q.demo !== true) assert.ok(q.sources.length > 0 && q.sources.every((s) => s.reference && s.url && s.consulteLe), `${q.id} : source exacte obligatoire`);
    }
  }
});

test("Période : règles actuelles jusqu'au 31 mai 2027, nouvelles règles à partir du 1er juin 2027", async () => {
  const { dansPeriode } = await import("../assets/permis/moteurs/validation.js");
  const ancien = qValide(1, { effectiveFrom: null, effectiveUntil: "2027-06-01" });
  const nouveau = qValide(2, { effectiveFrom: "2027-06-01" });
  const ids = (jour) => dansPeriode([ancien, nouveau], { aujourdhui: jour, region: "BRU" }).map((q) => q.id);
  assert.deepEqual(ids("2026-12-02"), [ancien.id]);
  assert.deepEqual(ids("2027-05-31"), [ancien.id]);
  assert.deepEqual(ids("2027-06-01"), [nouveau.id]);
  // Une question en relecture n'est jamais publiable, même dans sa période
  assert.equal(publiable(qValide(3, { status: "review" })).ok, false);
});

test("Examens : ordre des réponses mélangé mais reproductible ; la bonne réponse n'est pas toujours la première", async () => {
  const { ordreReponses } = await import("../assets/permis/moteurs/examens.js");
  const qs = Array.from({ length: 60 }, (_, i) => qValide(i + 1, { options: [
    { id: "A", text: "a", isCorrect: true, explanation: "x" }, { id: "B", text: "b", isCorrect: false, explanation: "y" },
    { id: "C", text: "c", isCorrect: false, explanation: "z" }] }));
  for (const q of qs) assert.deepEqual(ordreReponses(q).map((o) => o.id), ordreReponses(q).map((o) => o.id));
  const premieres = qs.filter((q) => ordreReponses(q)[0].isCorrect).length;
  assert.ok(premieres > 5 && premieres < 40, `bonne réponse en premier : ${premieres}/60`);
  const vf = qValide(99, { type: "true_false", options: [{ id: "A", text: "Vrai", isCorrect: true, explanation: "x" }, { id: "B", text: "Faux", isCorrect: false, explanation: "y" }] });
  assert.deepEqual(ordreReponses(vf).map((o) => o.text), ["Vrai", "Faux"]);
});

test("Pages générées : une leçon par chapitre ayant des questions, bibliothèque des panneaux, aucun contenu non publié", async () => {
  const racine = new URL("../", import.meta.url);
  if (!REF.rubrique.statuts_publies.includes(REF.rubrique.statut)) return;
  const pub = JSON.parse(fs.readFileSync(new URL("permis/entrainement/index.html", racine), "utf8").match(/id="permis-donnees">([\s\S]*?)<\/script>/)[1]).questions;
  for (const c of REF.chapitres) {
    const existe = fs.existsSync(new URL(`permis/lecons/${c.slug}/index.html`, racine));
    assert.equal(existe, pub.some((q) => q.chapter === c.slug), c.slug);
  }
  const panneaux = fs.readFileSync(new URL("permis/panneaux/index.html", racine), "utf8");
  assert.ok((panneaux.match(/class="panneau"/g) || []).length >= 20);
  assert.equal(/Démonstration|demo/i.test(fs.readFileSync(new URL("permis/lecons/priorites/index.html", racine), "utf8")), false);
});

// ---------- Illustrations (carrefours) ----------
const SCENE = { scene: "carrefour", forme: "croix", description: "Carrefour en croix : A au sud, B à l’est.",
  vehicules: [{ id: "A", genre: "voiture", depuis: "sud", vers: "nord" }, { id: "B", genre: "voiture", depuis: "est", vers: "ouest" }] };
test("scènes : une scène correcte donne un SVG accessible", () => {
  assert.deepEqual(controleScene(SCENE), []);
  const svg = dessinerScene(SCENE);
  assert.match(svg, /^<svg/);
  assert.match(svg, /role="img" aria-label="Carrefour en croix/);
  assert.match(svg, /data-vehicule="A"/);
});
test("scènes : refus des descriptions incohérentes", () => {
  assert.ok(controleScene({ ...SCENE, description: "" }).length);
  assert.ok(controleScene({ ...SCENE, forme: "T", vehicules: [{ id: "A", genre: "voiture", depuis: "nord" }] }).length, "bras nord absent d'un T");
  assert.ok(controleScene({ ...SCENE, panneaux: { sud: "Z9" } }).length, "panneau non dessinable");
  assert.ok(controleScene({ ...SCENE, vehicules: [{ id: "A", genre: "voiture", depuis: "sud", vers: "sud" }] }).length, "demi-tour non dessiné");
  assert.equal(dessinerScene({ ...SCENE, description: "" }), "");
});
test("scènes : une question avec une illustration invalide échoue au contrôle technique", () => {
  const q = { ...lire("questions/lot01.json").questions[0], illustration: { ...SCENE, forme: "losange" } };
  assert.ok(controleTechnique(q).some((x) => x.startsWith("illustration")));
});
test("scènes : toutes les illustrations publiées sont valides", () => {
  for (const f of fs.readdirSync(new URL("../_source/permis/questions/", import.meta.url)).filter((x) => x.startsWith("lot"))) {
    for (const q of lire(`questions/${f}`).questions) if (q.illustration) assert.deepEqual(controleScene(q.illustration), [], q.id);
  }
});
test("scènes : tronçon de route (bandes, bretelle, bande d'arrêt d'urgence)", () => {
  const r = { scene: "route", description: "Autoroute à deux bandes.", voiesD: 2, bau: true, vehicules: [{ id: "A", genre: "voiture", voie: 1, x: 120 }, { id: "B", genre: "camion", voie: 0, x: 220, vers: "tout-droit" }] };
  assert.deepEqual(controleScene(r), []);
  assert.match(dessinerScene(r), /bande d’arrêt d’urgence/);
  assert.ok(controleScene({ ...r, vehicules: [{ id: "A", genre: "voiture", voie: 2, x: 120 }] }).length, "bande inexistante");
  assert.ok(controleScene({ ...r, vehicules: [{ id: "A", genre: "voiture", voie: "bretelle", x: 120 }] }).length, "pas de bretelle dessinée");
  assert.ok(controleScene({ ...r, bretelle: true }).length, "bretelle et bande d'arrêt d'urgence ensemble");
  assert.ok(controleScene({ ...r, vehicules: [{ id: "A", genre: "voiture", voie: 0, x: 120, vers: "insertion" }] }).length, "insertion hors bretelle");
});

// ---------- Images des panneaux ----------
test("panneaux : chaque image de la correspondance existe et ne contient pas de script", () => {
  const carte = lire("panneaux-images.json");
  for (const per of ["1975", "cvp"]) for (const [code, f] of Object.entries(carte[per])) {
    const svg = fs.readFileSync(new URL(`../assets/permis/panneaux/${f}.svg`, import.meta.url), "utf8");
    assert.match(svg, /^<svg/, code);
    assert.doesNotMatch(svg, /<script|\son[a-z]+=|javascript:/i, code);
  }
});
test("panneaux : pas d'image pour un code dont le sens change et ne correspond pas au dessin", () => {
  const carte = lire("panneaux-images.json");
  for (const c of ["A27", "C22", "C23", "D10", "D11", "D13"]) assert.equal(carte["1975"][c], undefined, `1975 ${c}`);
  for (const c of ["A9", "A29"]) assert.equal(carte.cvp[c], undefined, `CVP ${c}`);
});

test("leçons : chaque point a une illustration, et chaque image existe", () => {
  const dossier = new URL("../permis/lecons/", import.meta.url);
  let n = 0;
  for (const slug of fs.readdirSync(dossier)) {
    const f = new URL(`${slug}/index.html`, dossier);
    if (!fs.existsSync(f)) continue;
    const html = fs.readFileSync(f, "utf8");
    for (const carte of html.match(/<article class="lecon-regle[^"]*"/g) || []) {
      n++;
      assert.match(carte, /lecon-regle--(scene|panneau|signal|picto)"/, `${slug} : point sans illustration`);
    }
    for (const [, chemin] of html.matchAll(/src="(?:\.\.\/)+(assets\/permis\/(?:pictos|panneaux)\/[^"]+)"/g)) {
      assert.ok(fs.existsSync(new URL(`../${chemin}`, import.meta.url)), `${slug} : image manquante ${chemin}`);
    }
  }
  assert.ok(n > 0);
});

test("exercices : l'image du sujet ne donne jamais la réponse (vitesse : compteur général, jamais un chiffre)", () => {
  const html = fs.readFileSync(new URL("../permis/entrainement/index.html", import.meta.url), "utf8");
  const D = JSON.parse(html.match(/<script type="application\/json" id="permis-donnees">([\s\S]*?)<\/script>/)[1]);
  let n = 0;
  for (const q of D.questions) {
    if (q.illustration) continue;
    n++;
    assert.ok(q.picto || q.plaque, `${q.id} sans image`);
    if (q.chapter === "vitesse") assert.ok(["vitesse-generale", "vitesse-pas"].includes(q.picto), `${q.id} : ${q.picto}`);
    if (q.picto) assert.ok(fs.existsSync(new URL(`../assets/permis/pictos/${q.picto}.svg`, import.meta.url)), q.picto);
  }
  assert.ok(n > 0);
});
