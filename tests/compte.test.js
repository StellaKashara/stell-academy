// Tests des règles de l’espace membre (dates, prix, places, profil, messages).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  libelleDate, prixPour, libellePrix, libellePlaces, peutAnnuler, estPassee,
  emailValide, erreurMotDePasse, erreursProfil, messageErreur, trierInscriptions,
  outilsPour, OUTILS_PAR_PROFIL, OUTILS_PAR_DOMAINE, domainesPour, resumePermis, choisirProgression,
} from "../assets/js/compte/logique.js";

const { sessions } = JSON.parse(readFileSync(new URL("../_source/sessions.json", import.meta.url), "utf-8"));
const parId = Object.fromEntries(sessions.map((s) => [s.id, s]));
const NB = " ";

test("les sessions de février 2027 sont cohérentes", () => {
  assert.equal(sessions.length, 9);
  const ids = new Set();
  for (const s of sessions) {
    assert.ok(!ids.has(s.id), `identifiant en double : ${s.id}`);
    ids.add(s.id);
    assert.match(s.date, /^2027-02-\d\d$/);
    assert.ok([1, 2, 6].includes(s.pole));
    assert.ok(s.places > 0);
    assert.ok(s.prix >= 0);
    if (s.prix_membre != null) assert.ok(s.prix_membre <= s.prix, `${s.id} : prix membre plus cher`);
    if (s.prix_etudiant != null) assert.ok(s.prix_etudiant <= s.prix);
    const jour = new Date(s.date + "T12:00:00Z").getUTCDay();
    assert.ok(jour === 0 || jour === 6, `${s.id} n’est pas un week-end`);
  }
});

test("libellé de date et d’horaire", () => {
  assert.equal(libelleDate(parId["2027-02-06-p1-etudes"]), `Sam. 6${NB}février 2027 · 10${NB}h – 13${NB}h`);
  assert.equal(libelleDate(parId["2027-02-07-p2-brunch"]), `Dim. 7${NB}février 2027 · 10${NB}h${NB}30 – 13${NB}h`);
  assert.equal(libelleDate(parId["2027-02-20-p6-individuel"]), `Sam. 20${NB}février 2027 · sur rendez-vous`);
  assert.equal(libelleDate({ date: "2027-03-01", debut: null }), `Lun. 1er${NB}mars 2027 · sur rendez-vous`);
});

test("prix selon le profil et l’adhésion : le plus avantageux", () => {
  const atelier = parId["2027-02-06-p1-etudes"];
  assert.equal(prixPour(atelier), 45);
  assert.equal(prixPour(atelier, { profil: "etudiant" }), 25);
  assert.equal(prixPour(atelier, { membre: true }), 36);
  assert.equal(prixPour(atelier, { profil: "etudiant", membre: true }), 25);
  const ia = parId["2027-02-06-p6-premiers-pas"];
  assert.equal(prixPour(ia, { profil: "etudiant" }), 49);
  assert.equal(prixPour(ia, { membre: true }), 39);
  assert.equal(prixPour(parId["2027-02-07-p2-brunch"], { membre: true }), 0);
  assert.equal(prixPour({ prix: "x" }), 0);
});

test("libellés de prix et de places", () => {
  assert.equal(libellePrix(0), "Gratuit");
  assert.equal(libellePrix(45), `45${NB}€`);
  assert.equal(libellePrix(39.5), `39,50${NB}€`);
  assert.equal(libellePrix(NaN), "—");
  assert.equal(libellePlaces(0), "Complet");
  assert.equal(libellePlaces(-2), "Complet");
  assert.equal(libellePlaces(1), "Dernière place");
  assert.equal(libellePlaces(3), `Plus que 3${NB}places`);
  assert.equal(libellePlaces(12), `12${NB}places disponibles`);
  assert.equal(libellePlaces(null), "");
});

test("annulation jusqu’à la veille ; session passée", () => {
  const s = { date: "2027-02-06" };
  assert.equal(peutAnnuler(s, new Date("2027-02-05T22:00:00Z")), true);
  assert.equal(peutAnnuler(s, new Date("2027-02-06T08:00:00Z")), false);
  assert.equal(estPassee(s, new Date("2027-02-07T08:00:00Z")), true);
  assert.equal(estPassee(s, new Date("2027-02-06T08:00:00Z")), false);
});

test("validation de l’e-mail et du profil", () => {
  assert.ok(emailValide("contact@stellacademy.com"));
  assert.ok(emailValide("  a.b@exemple.be "));
  assert.ok(!emailValide("contact@"));
  assert.ok(!emailValide("pas un e-mail"));
  assert.ok(!emailValide(undefined));
  assert.deepEqual(erreursProfil({ prenom: "Awa", nom: "K.", profil: "etudiant", domaine: "droit", accord: true }), {});
  const e = erreursProfil({ prenom: " ", nom: "", profil: "pirate", telephone: "abc", accord: false });
  assert.deepEqual(Object.keys(e).sort(), ["accord", "nom", "prenom", "profil", "telephone"]);
  assert.deepEqual(erreursProfil({ prenom: "A", nom: "B", profil: "independant", domaine: "beaute", metier: "Coiffeuse", telephone: "+32 470 12 34 56", accord: true }), {});
  assert.ok(erreursProfil({ prenom: "x".repeat(81), nom: "B", profil: "particulier", domaine: "retraite", accord: true }).prenom);
  // domaine obligatoire et cohérent avec le profil
  assert.match(erreursProfil({ prenom: "A", nom: "B", profil: "etudiant", accord: true }).domaine, /études/);
  assert.ok(erreursProfil({ prenom: "A", nom: "B", profil: "etudiant", domaine: "beaute", accord: true }).domaine);
  assert.ok(erreursProfil({ prenom: "A", nom: "B", profil: "independant", domaine: "retraite", accord: true }).domaine);
  assert.deepEqual(erreursProfil({ prenom: "A", nom: "B", profil: "particulier", domaine: "retraite", accord: true }), {});
  assert.ok(erreursProfil({ prenom: "A", nom: "B", profil: "particulier", domaine: "autre", metier: "x".repeat(121), accord: true }).metier);
});

test("messages d’erreur compréhensibles", () => {
  assert.match(messageErreur({ message: "complet" }), /complète/);
  assert.match(messageErreur(new Error("ERROR: trop_tard")), /veille/);
  assert.match(messageErreur("n’importe quoi"), /Réessayez/);
  assert.match(messageErreur(undefined), /Réessayez/);
});

test("tri des inscriptions : à venir, passées, annulées", () => {
  const liste = [
    { id: "a", session_id: "2027-02-13-p1-budget", statut: "annulee" },
    { id: "b", session_id: "2027-02-20-p6-individuel", statut: "inscrite" },
    { id: "c", session_id: "2027-02-06-p1-etudes", statut: "inscrite" },
  ];
  const ordre = trierInscriptions(liste, parId, new Date("2027-02-10T10:00:00Z")).map((i) => i.id);
  assert.deepEqual(ordre, ["b", "c", "a"]);
});

test("mot de passe : 8 caractères, pas d’espace aux bords", () => {
  assert.equal(erreurMotDePasse("abcdefgh"), "");
  assert.equal(erreurMotDePasse("Stell2027!"), "");
  assert.match(erreurMotDePasse("court"), /8/);
  assert.match(erreurMotDePasse(""), /Indiquez/);
  assert.match(erreurMotDePasse(undefined), /Indiquez/);
  assert.match(erreurMotDePasse(" abcdefgh"), /espace/);
});

test("erreurs de connexion traduites", () => {
  assert.match(messageErreur({ message: "Invalid login credentials" }), /incorrect/);
  assert.match(messageErreur(new Error("User already registered")), /existe déjà/);
  assert.match(messageErreur({ message: "Email not confirmed" }), /Confirmez/);
  assert.match(messageErreur({ message: "Password should be at least 8 characters." }), /8/);
  assert.match(messageErreur({ message: "email rate limit exceeded" }), /Patientez/);
  assert.match(messageErreur({ message: "For security purposes, you can only request this after 42 seconds." }), /Patientez/);
});

test("raccourcis d’outils : seulement des outils publiés, pour chaque profil", () => {
  const registre = JSON.parse(readFileSync(new URL("../_source/outils.json", import.meta.url), "utf-8"));
  const publies = Object.fromEntries(registre.outils.filter((o) => registre.statuts_publies.includes(o.statut)).map((o) => [o.slug, o.nom]));
  for (const [profil, slugs] of Object.entries(OUTILS_PAR_PROFIL)) {
    for (const slug of slugs) assert.ok(registre.outils.some((o) => o.slug === slug), `${profil} : outil inconnu ${slug}`);
    assert.ok(outilsPour(profil, publies).length >= 4, `${profil} : trop peu d’outils publiés`);
  }
  for (const [domaine, slugs] of Object.entries(OUTILS_PAR_DOMAINE)) {
    for (const slug of slugs) assert.ok(registre.outils.some((o) => o.slug === slug), `${domaine} : outil inconnu ${slug}`);
  }
  for (const profil of ["etudiant", "particulier", "independant", "entreprise"]) {
    for (const domaine of Object.keys(domainesPour(profil).choix)) {
      const liste = outilsPour(profil, publies, domaine);
      assert.ok(liste.length >= 4 && liste.length <= 6, `${profil}/${domaine} : ${liste.length} outils`);
      assert.equal(new Set(liste).size, liste.length);
    }
  }
  assert.deepEqual(outilsPour("etudiant", publies, "compta-finance").slice(0, 3), ["accounting-lab", "finance-lab", "diagnostic"]);
  // le Diagnostic (test de comptabilité) n’est proposé qu’aux domaines où il a du sens
  for (const [domaine, slugs] of Object.entries(OUTILS_PAR_DOMAINE)) if (slugs.includes("diagnostic")) assert.ok(["compta-finance", "eco-gestion"].includes(domaine), domaine);
  assert.ok(!OUTILS_PAR_PROFIL.etudiant.includes("diagnostic"));
  assert.deepEqual(outilsPour("etudiant", { budget: "B" }), ["budget"]);
  assert.deepEqual(outilsPour("inconnu", { budget: "B" }), ["budget"]);
});

test("résumé de la progression Permis (démo exclue)", () => {
  const d = {
    reponses: [
      { chapter: "bases", correct: true }, { chapter: "bases", correct: false },
      { chapter: "feux", correct: true }, { chapter: "feux", correct: true, demo: true },
    ],
    examens: [{ score: 38, sur: 50, reussi: false, complet: true }, { score: 44, sur: 50, reussi: true, complet: true }, { score: 10, sur: 50, complet: false }],
  };
  assert.deepEqual(resumePermis(d), { questions: 3, reussite: 67, chapitres: 2, examens: 2, examensReussis: 1, dernierScore: "44/50" });
  assert.deepEqual(resumePermis(null), { questions: 0, reussite: null, chapitres: 0, examens: 0, examensReussis: 0, dernierScore: null });
});

test("progression Permis : on garde la plus fournie", () => {
  const petite = { reponses: [{}], examens: [] };
  const grande = { reponses: [{}, {}, {}], examens: [{}] };
  assert.equal(choisirProgression(petite, null).source, "appareil");
  assert.equal(choisirProgression(null, grande).source, "compte");
  assert.equal(choisirProgression({ reponses: [] }, grande).source, "compte");
  assert.equal(choisirProgression(petite, grande).source, "compte");
  assert.equal(choisirProgression(grande, petite).source, "appareil");
});

import { POINTS, pointPour, confirmationDue, batterieDuJour, niveauAide, NIVEAUX, CONSEIL_BAS, AIDE, OUTILS_BATTERIE } from "../assets/js/compte/bien-etre.js";

test("point de situation : une question par profil, des suggestions qui existent", () => {
  const registre = JSON.parse(readFileSync(new URL("../_source/outils.json", import.meta.url), "utf-8"));
  const slugs = new Set(registre.outils.map((o) => o.slug));
  for (const profil of ["etudiant", "particulier", "independant", "entreprise"]) {
    const p = POINTS[profil];
    assert.ok(p.titre.endsWith("?"));
    assert.equal(Object.keys(p.reponses).length, 5, profil);
    assert.ok("bien" in p.reponses);
    for (const [cle, r] of Object.entries(p.reponses)) {
      assert.match(cle, /^[a-z]+$/);
      assert.ok(r.libelle && r.message, `${profil}/${cle}`);
      for (const slug of r.outils) assert.ok(slugs.has(slug), `${profil}/${cle} : ${slug}`);
      assert.ok(!r.outils.includes("diagnostic") && !r.outils.includes("formation"), `${profil}/${cle} : outil hors sujet`);
      if (r.pole) assert.ok(r.pole >= 1 && r.pole <= 6);
    }
    assert.ok(CONSEIL_BAS[profil]);
  }
  assert.equal(pointPour("inconnu"), POINTS.particulier);
  for (const [niveau, liste] of Object.entries(OUTILS_BATTERIE)) {
    assert.ok(niveau in NIVEAUX && liste.length >= 2);
    for (const slug of liste) assert.ok(slugs.has(slug), `batterie ${niveau} : ${slug}`);
  }
  // l’orientation renvoie vers la Boussole
  for (const cle of ["hesite", "difficulte", "reorientation"]) assert.ok(POINTS.etudiant.reponses[cle].outils.includes("boussole"), cle);
});

test("rappel au plus une fois par semaine ; batterie une fois par jour", () => {
  const maintenant = new Date("2027-02-10T12:00:00");
  assert.equal(confirmationDue(null, maintenant), false);
  assert.equal(confirmationDue({ cree_le: "2027-02-05T12:00:00" }, maintenant), false);
  assert.equal(confirmationDue({ cree_le: "2027-02-03T11:00:00" }, maintenant), true);
  const h = [{ niveau: 4, cree_le: "2027-02-10T08:00:00" }, { niveau: 2, cree_le: "2027-02-09T20:00:00" }];
  assert.equal(batterieDuJour(h, maintenant).niveau, 4);
  assert.equal(batterieDuJour(h, new Date("2027-02-11T09:00:00")), null);
  assert.equal(batterieDuJour([], maintenant), null);
});

test("aide proposée selon la batterie", () => {
  const b = (niveau, jour) => ({ niveau, cree_le: `2027-02-${jour}T09:00:00` });
  assert.equal(niveauAide([]), "aucune");
  assert.equal(niveauAide([b(1, 10)]), "soutien");
  assert.equal(niveauAide([b(2, 10), b(4, 9)]), "douce");
  assert.equal(niveauAide([b(2, 10), b(2, 9), b(1, 8)]), "soutien");
  assert.equal(niveauAide([b(2, 8), b(2, 9), b(2, 10)]), "soutien");
  assert.equal(niveauAide([b(5, 10), b(1, 9), b(1, 8)]), "aucune");
  assert.equal(Object.keys(NIVEAUX).length, 5);
  assert.deepEqual(AIDE.map((a) => a.tel), ["107", "0800 32 123", "112"]);
});

test("droits des étudiants : chaque règle a une source officielle et une date", () => {
  const d = JSON.parse(readFileSync(new URL("../_source/droits-etudiants.json", import.meta.url), "utf-8"));
  assert.deepEqual(Object.keys(d.onglets), ["ue", "hors-ue"]);
  assert.match(d.verifie_le, /^\d{4}-\d{2}-\d{2}$/);
  const ids = new Set();
  for (const x of d.droits) {
    assert.ok(!ids.has(x.id), `doublon ${x.id}`); ids.add(x.id);
    assert.ok(x.pour.length && x.pour.every((p) => p in d.onglets), x.id);
    assert.ok(x.titre && x.texte && x.theme, x.id);
    assert.ok(x.texte.length <= 600, `${x.id} : texte trop long pour un téléphone`);
    assert.match(x.verifie_le, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(x.verifie_le <= d.verifie_le, `${x.id} : date postérieure à la vérification générale`);
    assert.ok(x.sources.length >= 1, x.id);
    for (const s of x.sources) assert.match(s.url, /^https:\/\//, `${x.id} : ${s.url}`);
  }
  for (const cle of Object.keys(d.onglets)) assert.ok(d.droits.filter((x) => x.pour.includes(cle)).length >= 6, cle);
});

import { nomCourt } from "../assets/js/compte/logique.js";
test("nom court d’un outil pour les listes", () => {
  assert.equal(nomCourt("Stell’ Budget"), "Budget");
  assert.equal(nomCourt("Stell’ Maturité numérique"), "Maturité numérique");
  assert.equal(nomCourt("Autre"), "Autre");
});
