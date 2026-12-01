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
