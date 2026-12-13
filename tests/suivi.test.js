import { test } from "node:test";
import assert from "node:assert/strict";
import { aFaire, versUtc, fichierIcs, lienGoogleAgenda, attestationDisponible, dureeSession, documentAttestation, dansCombien } from "../assets/js/compte/suivi.js";

const sessions = {
  a: { id: "a", titre: "Organiser ses études", date: "2027-02-06", debut: "10:00", fin: "13:00", lieu: "En ligne" },
  b: { id: "b", titre: "Séance individuelle", date: "2027-02-20", debut: null, fin: null, lieu: null },
  passee: { id: "passee", titre: "Atelier passé", date: "2027-01-10", debut: "14:00", fin: "17:00" },
};

test("à faire : session proche, messages, paiement, adhésion", () => {
  const liste = aFaire({
    inscriptions: [
      { id: "1", session_id: "a", statut: "inscrite", paiement: "a_payer", montant: 25 },
      { id: "2", session_id: "b", statut: "inscrite", paiement: "paye", montant: 60 },
      { id: "3", session_id: "passee", statut: "inscrite", paiement: "a_payer", montant: 45 },
    ],
    sessions, nonLus: 2,
    adhesion: { statut: "active", fin: "2027-02-25", formule: "etudiant" },
    maintenant: new Date("2027-02-04T09:00:00Z"),
  });
  assert.deepEqual(liste.map((x) => x.cle), ["messages", "bientot-1", "paiement-1", "adhesion-fin"]);
  assert.match(liste[1].texte, /dans 2 jours à 10 h\./);
  assert.match(liste[2].texte, /25/);
  assert.equal(aFaire({ maintenant: new Date() }).length, 0);
  assert.equal(dansCombien(0), "aujourd’hui");
  assert.equal(dansCombien(1), "demain");
});

test("agenda : heure de Bruxelles convertie en UTC, été comme hiver", () => {
  assert.equal(versUtc("2027-02-06", "10:00"), "20270206T090000Z");
  assert.equal(versUtc("2027-07-06", "10:00"), "20270706T080000Z");
  const ics = fichierIcs(sessions.a, { maintenant: new Date("2026-12-08T10:00:00Z") });
  assert.match(ics, /DTSTART:20270206T090000Z\r\n/);
  assert.match(ics, /DTEND:20270206T120000Z\r\n/);
  assert.match(ics, /TRIGGER:-P1D/);
  assert.match(ics, /LOCATION:En ligne/);
  const journee = fichierIcs(sessions.b);
  assert.match(journee, /DTSTART;VALUE=DATE:20270220/);
  assert.match(journee, /DTEND;VALUE=DATE:20270221/);
  const g = lienGoogleAgenda(sessions.a);
  assert.ok(g.startsWith("https://calendar.google.com/calendar/render?"));
  assert.ok(new URL(g).searchParams.get("dates") === "20270206T090000Z/20270206T120000Z");
});

test("attestation : seulement après la session et si la présence est notée", () => {
  const i = { statut: "inscrite", present: true };
  const apres = new Date("2027-01-11T10:00:00Z");
  assert.ok(attestationDisponible(i, sessions.passee, apres));
  assert.ok(!attestationDisponible({ ...i, present: null }, sessions.passee, apres));
  assert.ok(!attestationDisponible(i, sessions.a, apres));
  assert.ok(!attestationDisponible({ ...i, statut: "annulee" }, sessions.passee, apres));
  assert.equal(dureeSession(sessions.a), "3 heures");
  assert.equal(dureeSession({ debut: "14:00", fin: "15:30" }), "1 h 30");
  const doc = documentAttestation({ prenom: "Eve", nom: "Exemple", session: sessions.passee, numero: "ABC" });
  assert.ok(doc.blocs.some((b) => /Eve Exemple/.test(b.texte || "")));
});

import { communicationStructuree, communicationValide } from "../assets/js/compte/suivi.js";
test("communication structurée : format belge et chiffres de contrôle", () => {
  const c = communicationStructuree("3f2a9c1e-7b44-4d2a-9e10-55aa0c1b2d3e");
  assert.match(c, /^\+\+\+\d{3}\/\d{4}\/\d{5}\+\+\+$/);
  assert.ok(communicationValide(c));
  assert.equal(c, communicationStructuree("3f2a9c1e-7b44-4d2a-9e10-55aa0c1b2d3e"));
  assert.notEqual(c, communicationStructuree("3f2a9c1e-7b44-4d2a-9e10-55aa0c1b2d3f"));
  assert.ok(communicationValide("+++090/9337/55493+++"));
  assert.ok(!communicationValide("+++090/9337/55494+++"));
});

import { initiales } from "../assets/js/compte/logique.js";
test("initiales de l’avatar", () => {
  assert.equal(initiales("Stella", "Kashara"), "SK");
  assert.equal(initiales("élodie", "  "), "É");
  assert.equal(initiales("Jean-Marc", ""), "JM");
  assert.equal(initiales("", ""), "?");
});

import { creerCertificat } from "../assets/js/compte/certificat.js";
test("certificat : PDF paysage avec le nom et la session", () => {
  const octets = creerCertificat({ prenom: "Élodie", nom: "Exemple", session: sessions.passee, numero: "STELL-X" });
  const texte = String.fromCharCode(...octets);
  assert.ok(texte.startsWith("%PDF-1.4"));
  assert.match(texte, /MediaBox \[0 0 841\.89 595\.28\]/);
  assert.match(texte, /\(\xC9lodie Exemple\)/);
  assert.match(texte, /Atelier pass/);
  assert.match(texte, /startxref\n\d+\n%%EOF/);
});

test("pôles à dates à confirmer : même liste dans config.js et sessions.json", async () => {
  const { readFileSync } = await import("node:fs");
  const { POLES_DATES_A_CONFIRMER } = await import("../assets/js/compte/config.js");
  const donnees = JSON.parse(readFileSync(new URL("../_source/sessions.json", import.meta.url), "utf-8"));
  assert.deepEqual([...POLES_DATES_A_CONFIRMER].sort(), [...(donnees.poles_dates_a_confirmer || [])].sort());
});
