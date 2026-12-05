// Tests des règles de l’espace admin et des cellules des tableaux de sessions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  finAdhesion, nomCompte, inscritsDe, resume, verifierSession, idSession, csv, libelleRemplissage,
} from "../assets/js/compte/admin-logique.js";
import { celluleDate, cellulePrix } from "../assets/js/compte/logique.js";

const NB = "\u00a0";
const { sessions } = JSON.parse(readFileSync(new URL("../_source/sessions.json", import.meta.url), "utf-8"));

test("fin d’adhésion : un an ou un mois, moins un jour", () => {
  assert.equal(finAdhesion("2026-12-05", "annuel"), "2027-12-04");
  assert.equal(finAdhesion("2026-12-05", "mensuel"), "2027-01-04");
  assert.equal(finAdhesion("2027-01-31", "mensuel"), "2027-03-02");
  assert.equal(finAdhesion("2028-02-29", "annuel"), "2029-02-28");
});

test("nom d’un compte", () => {
  assert.equal(nomCompte({ prenom: "Amina", nom: "Diallo", email: "a@b.be" }), "Amina Diallo");
  assert.equal(nomCompte({ email: "a@b.be" }), "a@b.be");
  assert.equal(nomCompte(null), "Compte supprimé");
});

test("inscrits d’une session : seulement les inscriptions actives, triés par nom", () => {
  const comptes = { x: { prenom: "Zoé", nom: "A" }, y: { prenom: "Ali", nom: "B" } };
  const ins = [
    { id: 1, session_id: "s", utilisateur: "x", statut: "inscrite" },
    { id: 2, session_id: "s", utilisateur: "y", statut: "inscrite" },
    { id: 3, session_id: "s", utilisateur: "z", statut: "annulee" },
    { id: 4, session_id: "t", utilisateur: "x", statut: "inscrite" },
  ];
  assert.deepEqual(inscritsDe("s", ins, comptes).map((i) => i.id), [2, 1]);
});

test("vue d’ensemble : chiffres", () => {
  const r = resume({
    comptes: [{ cree_le: "2026-12-04T10:00:00Z" }, { cree_le: "2026-11-01T10:00:00Z" }],
    sessions: [{ id: "a", date: "2027-02-06" }, { id: "b", date: "2026-11-01" }],
    inscriptions: [
      { session_id: "a", statut: "inscrite", paiement: "a_payer", montant: 25 },
      { session_id: "a", statut: "inscrite", paiement: "paye", montant: 45 },
      { session_id: "b", statut: "inscrite", paiement: "a_payer", montant: 10 },
      { session_id: "a", statut: "annulee", paiement: "a_payer", montant: 99 },
    ],
    adhesions: [{ statut: "demandee" }, { statut: "active", fin: "2027-12-01" }, { statut: "active", fin: "2026-01-01" }],
    demandes: [{ statut: "nouvelle" }, { statut: "en_cours" }, { statut: "nouvelle" }, { statut: "traitee" }],
  }, "2026-12-05");
  assert.deepEqual(r, { comptes: 2, nouveaux7j: 1, inscriptionsAVenir: 2, aPayer: 2, montantAPayer: 35, adhesionsEnAttente: 1, membresActifs: 1, demandesNouvelles: 2 });
});

test("formulaire de session : valeurs correctes acceptées, prix avec virgule", () => {
  const { erreurs, ligne } = verifierSession({
    titre: " Atelier budget ", format: "Atelier collectif", lieu: "", jour: "2027-03-06", debut: "10:00", fin: "13:00",
    places: "12", prix: "45", prix_membre: "36,5", prix_etudiant: "", publiee: true, pole: "1",
  });
  assert.deepEqual(erreurs, {});
  assert.equal(ligne.titre, "Atelier budget");
  assert.equal(ligne.lieu, null);
  assert.equal(ligne.prix_membre, 36.5);
  assert.equal(ligne.prix_etudiant, null);
  assert.equal(ligne.pole, 1);
});

test("formulaire de session : erreurs claires", () => {
  const { erreurs } = verifierSession({ titre: "", format: "", jour: "", debut: "14:00", fin: "", places: "-1", prix: "", prix_membre: "abc", pole: "9" });
  assert.deepEqual(Object.keys(erreurs).sort(), ["fin", "format", "jour", "places", "pole", "prix", "prix_membre", "titre"]);
  assert.ok(verifierSession({ titre: "a", format: "b", jour: "2027-01-01", debut: "14:00", fin: "13:00", places: "3", prix: "0" }).erreurs.fin);
  assert.deepEqual(verifierSession({ titre: "a", format: "b", jour: "2027-01-01", places: "3", prix: "0" }).erreurs, {});
});

test("identifiant d’une nouvelle session", () => {
  assert.equal(idSession({ jour: "2027-03-06", pole: 1, titre: "Gérer son budget d’étudiant" }), "2027-03-06-p1-gerer-son");
  assert.equal(idSession({ jour: "2027-03-06", pole: 2, titre: "À" }), "2027-03-06-p2-session");
});

test("export CSV : point-virgule, guillemets, protection des formules", () => {
  const texte = csv([{ a: "=SOMME(1)", b: "x;y" }, { a: "Zoé \"Z\"", b: null }], [
    { titre: "A", valeur: (l) => l.a }, { titre: "B", valeur: (l) => l.b },
  ]);
  assert.equal(texte, "﻿A;B\r\n'=SOMME(1);\"x;y\"\r\n\"Zoé \"\"Z\"\"\";");
});

test("remplissage", () => {
  assert.equal(libelleRemplissage(1, 12), `1/12${NB}inscrit`);
  assert.equal(libelleRemplissage(3, 12), `3/12${NB}inscrits`);
});

test("cellules des tableaux de sessions (identiques au tableau écrit dans la page)", () => {
  const s = sessions.find((x) => x.id === "2027-02-06-p1-etudes");
  assert.deepEqual(celluleDate(s), { jour: `Sam.${NB}6${NB}février`, detail: `2027 · 10${NB}h – 13${NB}h` });
  assert.deepEqual(cellulePrix(s), { prix: `45${NB}€`, details: `étudiants${NB}: 25${NB}€ · membres${NB}: 36${NB}€` });
  assert.deepEqual(celluleDate({ date: "2027-02-01", debut: null }), { jour: `Lun.${NB}1er${NB}février`, detail: "2027 · sur rendez-vous" });
  assert.equal(cellulePrix({ prix: 0, prix_membre: 0 }).details, "gratuit pour les membres");
});
