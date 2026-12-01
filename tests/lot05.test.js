// Tests des moteurs du lot 05 (cas de référence du cahier des charges + cas limites).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as SW from "../assets/outils/moteurs/swot.js";
import * as CV from "../assets/outils/moteurs/canvas.js";
import * as QT from "../assets/outils/moteurs/quote.js";
import * as AC from "../assets/outils/moteurs/action.js";
import * as PJ from "../assets/outils/moteurs/project.js";
import * as MK from "../assets/outils/moteurs/market.js";
import * as MT from "../assets/outils/moteurs/methods.js";
import * as TP from "../assets/outils/moteurs/templates.js";
import { csv, ics, lireBrouillon, brouillon } from "../assets/outils/commun/export.js";

const proche = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test("SWOT : priorité = importance × impact, tri décroissant, quadrants vides signalés", () => {
  const r = SW.analyser({ forces: [{ texte: "A", importance: 2, impact: 2 }, { texte: "B", importance: 5, impact: 4 }], faiblesses: [], opportunites: [{ texte: "O", importance: 3, impact: 3 }], menaces: [{ texte: "  " }] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.output.quadrants.forces.map((f) => [f.texte, f.priorite]), [["B", 20], ["A", 4]]);
  assert.deepEqual(r.output.tows.SO[0], ["B", "O"]);
  assert.deepEqual(r.output.vides, ["faiblesses", "menaces"]);
  assert.equal(SW.analyser({ forces: [{ texte: "x", importance: 7 }] }).ok, false);
  assert.equal(SW.analyser({}).output.total, 0);
});

test("Canvas : neuf blocs BMC, avancement, duplication sans perte", () => {
  assert.equal(CV.MODELES.bmc.blocs.length, 9);
  const a = CV.avancement("bmc", { valeur: "x", segments: " " });
  assert.equal(a.remplis, 1); assert.equal(a.total, 9);
  const v = [{ nom: "V1", modele: "bmc", blocs: { valeur: "Offre" } }];
  const d = CV.dupliquer(v, 0);
  assert.equal(d.versions.length, 2);
  d.versions[1].blocs.valeur = "Changée";
  assert.equal(v[0].blocs.valeur, "Offre");
  assert.deepEqual(CV.nettoyer({ versions: [{ nom: "X", modele: "bmc", blocs: { valeur: "ok", pirate: "<script>" } }, { modele: "inconnu" }] }), [{ nom: "X", modele: "bmc", blocs: { valeur: "ok" } }]);
});

test("Quote : 2 × 100, remise 10 %, TVA 21 % → 217,80 ; acompte 50 → 167,80", () => {
  const r = QT.calculer({ lignes: [{ designation: "Prestation", quantite: 2, prix: 100, remise: 0.1, tva: 0.21 }], acompte: 50 });
  assert.equal(r.ok, true);
  assert.equal(r.output.ht, 180); assert.equal(r.output.tva, 37.8); assert.equal(r.output.ttc, 217.8); assert.equal(r.output.reste, 167.8);
  assert.equal(QT.calculer({ lignes: [{ designation: "x", quantite: 0, prix: 1, remise: 0, tva: 0 }] }).ok, false);
  assert.equal(QT.calculer({ lignes: [] }).ok, false);
  assert.equal(QT.numero("DEV", 2026, 7), "DEV-2026-007");
  assert.equal(QT.statutEffectif("envoye", "2026-11-30", "2026-12-01"), "expire");
  assert.equal(QT.statutEffectif("accepte", "2026-11-30", "2026-12-01"), "accepte");
});

test("Action : 3/4 = 75 % ; OKR, cible décroissante, cible = départ non calculable", () => {
  assert.equal(AC.progressionTaches([{ nom: "a", terminee: true }, { nom: "b", terminee: true }, { nom: "c", terminee: true }, { nom: "d" }]).part, 0.75);
  proche(AC.okr({ depart: 0, cible: 10, actuel: 5 }).part, 0.5);
  proche(AC.okr({ depart: 10, cible: 4, actuel: 7 }).part, 0.5);
  assert.equal(AC.okr({ depart: 3, cible: 3, actuel: 3 }).calculable, false);
  assert.equal(AC.caseEisenhower(true, true), "faire");
  assert.equal(AC.caseEisenhower(false, false), "abandonner");
});

test("Project : cycle refusé, dates incohérentes signalées, budget et progression", () => {
  const t = (x) => ({ nom: "T", statut: "afaire", deps: [], ...x });
  const c = PJ.analyser([t({ deps: [1] }), t({ deps: [2] }), t({ deps: [0] })]);
  assert.equal(c.ok, false); assert.match(c.erreurs[0].message, /boucle/);
  assert.equal(PJ.analyser([t({ deps: [0] })]).ok, false);
  assert.equal(PJ.analyser([t({ debut: "2026-12-10", fin: "2026-12-01" })]).ok, false);
  const r = PJ.analyser([t({ nom: "A", debut: "2026-12-01", fin: "2026-12-05", statut: "termine", budgetPrevu: 100, budgetReel: 150 }), t({ nom: "B", debut: "2026-12-03", fin: "2026-12-08", deps: [0] })], "2026-12-20");
  assert.equal(r.ok, true);
  assert.equal(r.output.progression, 0.5); assert.equal(r.output.budget.ecart, 50);
  assert.equal(r.output.gantt.duree, 8);
  assert.ok(r.warnings.some((w) => /commence avant/.test(w)));
  assert.deepEqual(r.output.enRetard, ["B"]);
  assert.deepEqual(PJ.lireDependances("1, 3 3"), [0, 2]);
});

test("Market : 20/50 = 40 % ; zéro répondant non calculable ; moyenne pondérée", () => {
  const f = MK.frequences([{ libelle: "Oui", effectif: 20 }, { libelle: "Non", effectif: 30 }]);
  proche(f.lignes[0].part, 0.4);
  assert.equal(MK.frequences([{ libelle: "Oui", effectif: 0 }]).ok, false);
  const m = MK.moyennePonderee([{ valeur: 2, effectif: 1 }, { valeur: 4, effectif: 3 }]);
  proche(m.moyenne, 3.5);
  assert.equal(MK.moyennePonderee([]), null);
  assert.match(MK.questionnaireTexte("T", "", [{ texte: "Q ?", type: "choix", options: "A; B" }]), /☐ B/);
});

test("Methods : Pareto 60/30/10 → 60/90/100 % ; minuteur pause et reprise", () => {
  const p = MT.pareto([{ libelle: "b", valeur: 30 }, { libelle: "a", valeur: 60 }, { libelle: "c", valeur: 10 }]);
  assert.deepEqual(p.lignes.map((l) => Math.round(l.cumul * 100)), [60, 90, 100]);
  assert.equal(p.nb80, 2);
  let m = MT.demarrer(MT.minuteur(1000), 0);
  m = MT.pause(m, 300);
  assert.equal(MT.restant(m, 5000), 700);
  m = MT.demarrer(m, 6000);
  assert.equal(MT.restant(m, 6200), 500);
  assert.equal(MT.restant(m, 99999), 0);
  assert.equal(MT.filtrer("pareto").length, 1);
  assert.equal(MT.METHODES.length, 12);
});

test("Templates : chaque modèle produit un fichier vierge et un exemple", () => {
  for (const m of TP.MODELES) for (const ex of [false, true]) {
    const f = TP.fichier(m.id, ex);
    assert.ok(f.contenu.length > 20, m.id);
    if (m.format === "excel") assert.ok(f.contenu.startsWith("﻿") && f.contenu.includes(";"));
    else assert.match(f.contenu, /<html/);
  }
  assert.ok(TP.filtrer("budget").length >= 1);
});

test("Exports : CSV échappé, ICS valide (journée entière, lignes ≤ 75 octets)", () => {
  assert.equal(csv([["a;b", 1.5, 'x"y']]), '﻿"a;b";1,5;"x""y"\r\n');
  const t = ics([{ date: "2026-12-31", titre: "Fin d'année, bilan; " + "x".repeat(120) }, { date: "pas une date", titre: "ignoré" }]);
  assert.match(t, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
  assert.equal((t.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(t.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75));
  assert.ok(t.replace(/\r\n /g, "").includes("Fin d'année\\, bilan\\;"));
  assert.equal(lireBrouillon(brouillon("f", 1, { a: 1 }), "f", 1).donnees.a, 1);
  assert.equal(lireBrouillon("{}", "f", 1).ok, false);
});
