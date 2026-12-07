// Tests du droit de rétractation (« Renoncer au contrat ici »).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  dateBruxelles, finDelai, dansLeDelai, contratsRenoncables, erreursDeclaration, texteAccuse, jourEnLettres, horodatageLettres,
} from "../assets/js/compte/retractation.js";

test("le délai finit 14 jours après le jour de la conclusion, heure de Bruxelles", () => {
  assert.equal(finDelai("2026-12-07T10:00:00Z"), "2026-12-21");
  // 23 h 30 UTC le 7 = 0 h 30 le 8 à Bruxelles
  assert.equal(dateBruxelles("2026-12-07T23:30:00Z"), "2026-12-08");
  assert.equal(finDelai("2026-12-07T23:30:00Z"), "2026-12-22");
  // passage d’un mois et d’une année
  assert.equal(finDelai("2026-12-25T09:00:00Z"), "2027-01-08");
});

test("le dernier jour est inclus, le lendemain non", () => {
  const conclu = "2026-12-07T10:00:00Z";
  assert.ok(dansLeDelai(conclu, new Date("2026-12-21T22:59:00Z"))); // 23 h 59 à Bruxelles le 21
  assert.ok(!dansLeDelai(conclu, new Date("2026-12-21T23:01:00Z"))); // 0 h 01 le 22
});

test("seuls les contrats actifs et dans le délai sont proposés", () => {
  const maintenant = new Date("2026-12-10T12:00:00Z");
  const sessions = { s1: { id: "s1", titre: "Atelier", date: "2027-02-06", debut: "10:00", fin: "13:00" } };
  const inscriptions = [
    { id: "i1", session_id: "s1", statut: "inscrite", montant: 45, cree_le: "2026-12-08T10:00:00Z" },
    { id: "i2", session_id: "s1", statut: "annulee", montant: 45, cree_le: "2026-12-09T10:00:00Z" },
    { id: "i3", session_id: "s1", statut: "inscrite", montant: 0, cree_le: "2026-11-01T10:00:00Z" },
  ];
  const adhesion = { id: "a1", formule: "etudiant", rythme: "annuel", statut: "demandee", cree_le: "2026-12-09T10:00:00Z" };
  const liste = contratsRenoncables({ inscriptions, adhesion, sessions, maintenant });
  assert.deepEqual(liste.map((c) => c.id), ["a1", "i1"]);
  assert.equal(liste[1].fin, "2026-12-22");
  assert.match(liste[1].libelle, /« Atelier »/);
  assert.match(liste[0].libelle, /Adhésion Membre Étudiant/);
  assert.equal(contratsRenoncables({ adhesion: { ...adhesion, statut: "annulee" }, maintenant }).length, 0);
});

test("la déclaration demande un nom et un contrat", () => {
  assert.deepEqual(Object.keys(erreursDeclaration({ nom: " ", contrat: null })).sort(), ["contrat", "nom"]);
  assert.deepEqual(erreursDeclaration({ nom: "Eve", contrat: { id: "x" } }), {});
});

test("l’accusé reprend le contrat, le nom, l’e-mail, la date et l’heure", () => {
  const lignes = texteAccuse({ recue_le: "2026-12-07T14:42:00Z", libelle: "Inscription : « Atelier »", nom: "Eve", email: "eve@x.be" });
  const tout = lignes.join(" ");
  assert.match(tout, /7 décembre 2026 à 15 h 42/);
  assert.match(tout, /Inscription : « Atelier »/);
  assert.match(tout, /Eve \(eve@x\.be\)/);
  assert.equal(jourEnLettres("2026-12-21"), "21 décembre 2026");
  assert.match(horodatageLettres("2026-07-01T08:05:00Z"), /10 h 05/); // heure d’été
});

test("la page et le pied de page mènent au bouton, avec les bons libellés", () => {
  const espace = readFileSync(new URL("../assets/js/compte/espace.js", import.meta.url), "utf-8");
  assert.ok(espace.includes("Renoncer au contrat ici"));
  assert.ok(espace.includes("Confirmer la rétractation"));
  const page = readFileSync(new URL("../_source/pages/mon-espace.html", import.meta.url), "utf-8");
  assert.ok(page.includes('id="renoncer"'));
  const gabarit = readFileSync(new URL("../_source/gabarit.html", import.meta.url), "utf-8");
  assert.ok(gabarit.includes("mon-espace/#renoncer"));
});
