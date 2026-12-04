// Tests des outils « Bien-être » : Boussole, Vide-tête, Trousse, Respiration.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as boussole from "../assets/outils/moteurs/boussole.js";
import * as videTete from "../assets/outils/moteurs/vide-tete.js";
import * as trousse from "../assets/outils/moteurs/trousse.js";
import * as respiration from "../assets/outils/moteurs/respiration.js";

test("boussole : pistes classées par la personne, points d’attention, questions", () => {
  const r = boussole.calculer({
    aime: "le contact humain\n- aider\n", forces: "écouter", valeurs: "", pese: "les maths", contraintes: "pas plus de 3 ans",
    pistes: [
      { nom: "Assistant·e social·e", envie: "5", forces: "4", faisable: "4", pas: "Contacter une haute école" },
      { nom: "Médecine", envie: "4", forces: "3", faisable: "1", pas: "" },
      { nom: "", envie: "", forces: "", faisable: "" },
    ],
  });
  assert.ok(r.ok);
  assert.deepEqual(r.output.reflexion.aime, ["le contact humain", "aider"]);
  assert.deepEqual(r.output.pistes.map((p) => [p.nom, p.total]), [["Assistant·e social·e", 13], ["Médecine", 8]]);
  assert.deepEqual(r.output.pistes[1].attention, ["faisable"]);
  assert.ok(r.output.questions.some((q) => /renseigner/.test(q)));
  assert.ok(r.output.questions.length <= 3);
});

test("boussole : erreurs et réflexion seule", () => {
  assert.ok(!boussole.calculer({}).ok);
  const notes = boussole.calculer({ aime: "x", pistes: [{ nom: "A", envie: "6", forces: "2,5", faisable: "3" }] });
  assert.deepEqual(notes.erreurs.map((x) => x.champ), ["pistes.0.envie", "pistes.0.forces"]);
  const seule = boussole.calculer({ aime: "dessiner", forces: "patience" });
  assert.ok(seule.ok);
  assert.equal(seule.output.pistes.length, 0);
  assert.ok(seule.output.questions.some((q) => /pistes/.test(q)));
  const longues = boussole.calculer({ aime: Array(10).fill("x").join("\n"), forces: "y" });
  assert.equal(longues.output.reflexion.aime.length, boussole.MAX_LIGNES);
});

test("vide-tête : tri en trois cases et une seule priorité", () => {
  const r = videTete.calculer({
    elements: [
      { texte: "Rendre le travail de groupe", case: "agir" },
      { texte: "La météo", case: "lacher" },
      { texte: "Mon loyer en retard", case: "aide" },
      { texte: "Ranger mon kot", case: "agir" },
      { texte: "", case: "" },
    ],
    priorite: "0", pas: "Ouvrir le document et écrire le plan",
  });
  assert.ok(r.ok);
  assert.equal(r.output.total, 4);
  assert.equal(r.output.parCase.agir.length, 2);
  assert.deepEqual(r.output.priorite, { texte: "Rendre le travail de groupe", pas: "Ouvrir le document et écrire le plan" });
  assert.equal(r.output.demanderAide, true);
  // priorité choisie hors « agir » : ignorée
  const r2 = videTete.calculer({ elements: [{ texte: "A", case: "lacher" }, { texte: "B", case: "agir" }], priorite: "0" });
  assert.equal(r2.output.priorite, null);
  assert.equal(r2.output.aChoisir, true);
  assert.ok(!videTete.calculer({ elements: [] }).ok);
  assert.ok(!videTete.calculer({ elements: [{ texte: "A", case: "x" }] }).ok);
});

test("trousse : rubriques, rubriques vides, aucune personne notée", () => {
  const r = trousse.calculer({ cinqMinutes: "Musique\nThé", phrases: "Un pas à la fois" });
  assert.ok(r.ok);
  assert.equal(r.output.total, 3);
  assert.deepEqual(r.output.vides, ["activites", "personnes", "lieux"]);
  assert.equal(r.output.sansPersonne, true);
  assert.ok(!trousse.calculer({}).ok);
});

test("respiration : plan et phase à chaque instant", () => {
  const p = respiration.plan("equilibre", 2);
  assert.equal(p.cycle, 10);
  assert.equal(p.cycles, 12);
  assert.equal(p.dureeTotale, 120);
  assert.deepEqual(respiration.phaseA(p, 0).phase, "inspire");
  assert.deepEqual(respiration.phaseA(p, 4.9).phase, "inspire");
  assert.deepEqual(respiration.phaseA(p, 5).phase, "expire");
  assert.equal(respiration.phaseA(p, 12).cycle, 2);
  assert.equal(respiration.phaseA(p, 120).fini, true);
  const carre = respiration.plan("carre", 1);
  assert.deepEqual(carre.phases.map((x) => x[0]), ["inspire", "retenue", "expire", "pause"]);
  assert.equal(respiration.phaseA(carre, 5).phase, "retenue");
  assert.equal(respiration.phaseA(carre, 13).phase, "pause");
  assert.equal(respiration.plan("inconnu", 7).minutes, 2);
});
