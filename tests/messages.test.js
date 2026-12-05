// Tests des règles de la messagerie.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  segmenterLiens, erreurMessage, debutQuestion, regrouperConversations, texteRendezVous, horodatage, MESSAGE_MAX,
} from "../assets/js/compte/messages-logique.js";

test("liens dans un message : détectés sans la ponctuation finale", () => {
  assert.deepEqual(segmenterLiens("Réservez ici : https://exemple.be/rdv/. Merci"), [
    { texte: "Réservez ici : " }, { lien: "https://exemple.be/rdv/" }, { texte: ". Merci" },
  ]);
  assert.deepEqual(segmenterLiens("Pas de lien"), [{ texte: "Pas de lien" }]);
  assert.deepEqual(segmenterLiens("javascript:alert(1) <b>x</b>"), [{ texte: "javascript:alert(1) <b>x</b>" }]);
  assert.deepEqual(segmenterLiens(""), []);
});

test("message vide ou trop long refusé", () => {
  assert.equal(erreurMessage("   "), "Écrivez votre message.");
  assert.match(erreurMessage("x".repeat(MESSAGE_MAX + 1)), /trop long/);
  assert.equal(erreurMessage("Bonjour"), "");
});

test("début de question selon l’origine", () => {
  assert.match(debutQuestion({ aide: "montrer", outil: "Stell’ Budget" }), /utiliser l’outil « Stell’ Budget »/);
  assert.match(debutQuestion({ aide: "comparer", outil: "Crédit" }), /deux résultats/);
  assert.equal(debutQuestion({ aide: "simulation", titre: "Budget de janvier" }), "Ma question sur ma simulation « Budget de janvier » : ");
  assert.equal(debutQuestion({}), "");
});

test("conversations : non lues d’abord, puis les plus récentes", () => {
  const m = (id, u, date, de_admin = false, lu = false) => ({ id, utilisateur: u, cree_le: date, de_admin, lu });
  const liste = regrouperConversations([
    m(1, "a", "2026-12-01T10:00:00Z", false, true), m(2, "a", "2026-12-01T11:00:00Z", true, true),
    m(3, "b", "2026-11-30T09:00:00Z"), m(4, "c", "2026-12-02T09:00:00Z", false, true),
  ], { a: { prenom: "Ana" } });
  assert.deepEqual(liste.map((c) => c.utilisateur), ["b", "c", "a"]);
  assert.equal(liste[0].nonLus, 1);
  assert.equal(liste[2].enAttente, false);
  assert.equal(liste[1].enAttente, true);
  assert.equal(liste[2].compte.prenom, "Ana");
});

test("réponse « rendez-vous » avec le lien", () => {
  assert.match(texteRendezVous("https://x.be/consultation/"), /https:\/\/x\.be\/consultation\//);
});

test("horodatage", () => {
  const maintenant = new Date(2026, 11, 5, 18, 0);
  assert.equal(horodatage(new Date(2026, 11, 5, 9, 7).toISOString(), maintenant), "09:07");
  assert.equal(horodatage(new Date(2026, 11, 4, 9, 7).toISOString(), maintenant), "04/12 09:07");
});

import { appliquerModele, insererModele } from "../assets/js/compte/messages-logique.js";

test("réponse type : prénom remplacé, ou retiré proprement", () => {
  assert.equal(appliquerModele("Bonjour {prenom},\nMerci", { prenom: "Amina" }), "Bonjour Amina,\nMerci");
  assert.equal(appliquerModele("Bonjour {prenom},\nMerci", null), "Bonjour,\nMerci");
  assert.equal(appliquerModele("Merci {prenom} !", {}), "Merci !");
});

test("réponse type ajoutée à la suite du texte déjà écrit", () => {
  assert.equal(insererModele("", "B"), "B");
  assert.equal(insererModele("A  \n", "B"), "A\n\nB");
});
