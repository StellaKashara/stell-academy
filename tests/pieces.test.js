// Tests de « Mes tickets et factures » (logique pure : accès, contrôles, fichier du mois, archive zip).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  accesPieces, ajouterMois, erreurFichier, erreursPiece, lignePiece, lireMontant, cheminPiece, parMois,
  nomDansArchive, recapitulatif, nomArchive, crc32, creerZip, fichiersDuMois, dimensionsReduites, libelleMois,
  libelleJour, montantEuros, libelleTaille, CATEGORIES,
} from "../assets/js/compte/pieces-logique.js";

const J = "2026-12-12";

test("accès : suivi en cours, adhésion Pro, lecture seule pendant 3 mois, puis plus rien", () => {
  assert.deepEqual(accesPieces({ suivi: { debut: "2026-11-01", fin: null }, aujourdhui: J }), { etat: "actif", suivi: true, peutAjouter: true, effacementLe: null });
  const pro = accesPieces({ adhesion: { formule: "professionnel", statut: "active", debut: "2026-01-01", fin: "2027-01-01" }, aujourdhui: J });
  assert.equal(pro.etat, "actif");
  assert.equal(pro.suivi, false);
  assert.equal(accesPieces({ adhesion: { formule: "entreprise", statut: "active", debut: "2026-01-01", fin: null }, aujourdhui: J }).etat, "aucun", "formule Entreprise : non");
  assert.equal(accesPieces({ adhesion: { formule: "professionnel", statut: "active", debut: "2026-01-01", fin: null }, profil: "salarie", aujourdhui: J }).etat, "aucun", "Pro mais salarié : non");
  assert.equal(accesPieces({ suivi: { debut: "2026-11-01", fin: null }, profil: "particulier", aujourdhui: J }).etat, "actif", "le suivi décide seul");
  assert.equal(accesPieces({ adhesion: { formule: "etudiant", statut: "active", debut: "2026-01-01", fin: null }, aujourdhui: J }).etat, "aucun");
  assert.equal(accesPieces({ adhesion: { formule: "professionnel", statut: "demandee" }, aujourdhui: J }).etat, "aucun");
  const lecture = accesPieces({ suivi: { debut: "2026-01-01", fin: "2026-11-30" }, aujourdhui: J });
  assert.deepEqual(lecture, { etat: "lecture", suivi: true, peutAjouter: false, effacementLe: "2027-02-28" });
  assert.equal(accesPieces({ suivi: { debut: "2026-01-01", fin: "2026-08-01" }, aujourdhui: J }).etat, "aucun");
  assert.equal(accesPieces({ aujourdhui: J }).etat, "aucun");
  assert.equal(accesPieces({ suivi: { debut: "2027-01-01", fin: null }, aujourdhui: J }).etat, "aucun", "suivi pas encore commencé");
});

test("ajout de mois comme PostgreSQL (fin de mois)", () => {
  assert.equal(ajouterMois("2026-11-30", 3), "2027-02-28");
  assert.equal(ajouterMois("2026-01-31", 1), "2026-02-28");
  assert.equal(ajouterMois("2027-11-30", 3), "2028-02-29");
  assert.equal(ajouterMois("2026-10-15", 3), "2027-01-15");
});

test("fichiers acceptés", () => {
  assert.equal(erreurFichier({ type: "image/jpeg", size: 5e6 }), null);
  assert.equal(erreurFichier({ type: "image/heic", size: 3e6 }), null, "photo d’iPhone : réduite en JPEG ensuite");
  assert.equal(erreurFichier({ type: "application/pdf", size: 2e6 }), null);
  assert.match(erreurFichier({ type: "application/pdf", size: 11e6 }), /10 Mo/);
  assert.match(erreurFichier({ type: "application/zip", size: 100 }), /photos/);
  assert.match(erreurFichier(null), /Choisissez/);
});

test("montants saisis", () => {
  assert.equal(lireMontant("12,50"), 12.5);
  assert.equal(lireMontant("1 234,5 €"), 1234.5);
  assert.equal(lireMontant("1.234,56"), 1234.56);
  assert.equal(lireMontant(""), null);
  assert.ok(Number.isNaN(lireMontant("12,345")));
  assert.ok(Number.isNaN(lireMontant("-3")));
  assert.ok(Number.isNaN(lireMontant("abc")));
});

test("contrôle des informations d’une pièce", () => {
  const ok = { jour: "2026-12-03", montant: "45,90", categorie: "carburant", compte: "pro", fournisseur: "Station" };
  assert.deepEqual(erreursPiece(ok, J), {});
  const e = erreursPiece({ jour: "", montant: "", categorie: "x", compte: "" }, J);
  assert.deepEqual(Object.keys(e).sort(), ["categorie", "compte", "jour", "montant"]);
  assert.ok(erreursPiece({ ...ok, jour: "2027-03-01" }, J).jour, "trop loin dans le futur");
  assert.ok(erreursPiece({ ...ok, jour: "1999-12-31" }, J).jour);
  assert.ok(erreursPiece({ ...ok, note: "x".repeat(501) }, J).note);
  assert.deepEqual(lignePiece({ ...ok, fournisseur: "  Station   X ", note: "" }), {
    jour: "2026-12-03", montant: 45.9, categorie: "carburant", compte: "pro", fournisseur: "Station X", note: null,
  });
});

test("chemin de stockage : dossier du compte puis du mois", () => {
  assert.equal(cheminPiece("u1", "abc", "image/jpeg", "2026-12-03"), "u1/2026-12/abc.jpg");
  assert.equal(cheminPiece("u1", "abc", "application/pdf", "2026-11-30"), "u1/2026-11/abc.pdf");
});

const PIECES = [
  { id: 1, jour: "2026-12-03", montant: 45.9, categorie: "carburant", compte: "pro", fournisseur: "Station Énergie", type_fichier: "image/jpeg", cree_le: "1" },
  { id: 2, jour: "2026-12-10", montant: 12.5, categorie: "repas", compte: "prive", fournisseur: null, note: "Client; « Dupont »", type_fichier: "application/pdf", cree_le: "2", envoye_le: "x" },
  { id: 3, jour: "2026-11-28", montant: 300, categorie: "facture-vente", compte: "pro", fournisseur: "=CMD()", type_fichier: "image/png", cree_le: "3", envoye_le: "x" },
];

test("regroupement par mois, totaux et envois", () => {
  const g = parMois(PIECES);
  assert.deepEqual(g.map((x) => x.mois), ["2026-12", "2026-11"]);
  assert.deepEqual(g[0].pieces.map((p) => p.id), [2, 1]);
  assert.equal(g[0].total, 58.4);
  assert.equal(g[0].envoye, false);
  assert.equal(g[0].nbEnvoyees, 1);
  assert.equal(g[1].envoye, true);
});

test("noms dans l’archive et récapitulatif pour le comptable", () => {
  assert.equal(nomDansArchive(PIECES[0], 1), "01_2026-12-03_station-energie_45-90.jpg");
  assert.equal(nomDansArchive(PIECES[1], 2), "02_2026-12-10_repas-et-restaurant_12-50.pdf");
  assert.equal(nomDansArchive({ ...PIECES[2], fournisseur: null }, 3), "03_2026-11-28_facture-de-vente_300-00.png");
  const t = recapitulatif(PIECES.slice(0, 2), { nom: "Gaby Suivi" });
  const lignes = t.replace(/^﻿/, "").split("\r\n");
  assert.equal(lignes[0], "N°;Date;Fournisseur ou client;Catégorie;Montant TVAC (EUR);Payé avec;Note;Fichier");
  assert.match(lignes[1], /^1;2026-12-03;Station Énergie;Carburant;45,90;Compte professionnel;;01_2026-12-03_station-energie_45-90\.jpg$/);
  assert.match(lignes[2], /"Client; « Dupont »"/);
  assert.match(lignes[3], /Total — Gaby Suivi;;58,40/);
  assert.match(recapitulatif([PIECES[2]]), /'=CMD\(\)/, "formule neutralisée");
  assert.equal(nomArchive("2026-12", "Gaby Süivi"), "tickets-factures_2026-12_gaby-suivi.zip");
  assert.equal(nomArchive("2026-12"), "tickets-factures_2026-12.zip");
});

test("archive zip valide (CRC, signatures, noms UTF-8)", async () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xCBF43926);
  const fichiers = await fichiersDuMois(PIECES.slice(0, 2), async (p) => new Uint8Array([p.id, 1, 2, 3]), { nom: "Gaby" });
  assert.deepEqual(fichiers.map((f) => f.nom), ["recapitulatif.csv", "01_2026-12-03_station-energie_45-90.jpg", "02_2026-12-10_repas-et-restaurant_12-50.pdf"]);
  const zip = creerZip(fichiers, new Date(2026, 11, 12, 9, 30, 0));
  const v = new DataView(zip.buffer);
  assert.equal(v.getUint32(0, true), 0x04034b50);
  const fin = zip.length - 22;
  assert.equal(v.getUint32(fin, true), 0x06054b50);
  assert.equal(v.getUint16(fin + 10, true), 3);
  const debutCentral = v.getUint32(fin + 16, true);
  assert.equal(v.getUint32(debutCentral, true), 0x02014b50);
  assert.equal(v.getUint16(debutCentral + 8, true) & 0x0800, 0x0800, "noms en UTF-8");
  assert.equal(v.getUint32(14, true), crc32(fichiers[0].octets));
});

test("photo réduite, libellés", () => {
  assert.deepEqual(dimensionsReduites(4032, 3024), { l: 1800, h: 1350 });
  assert.deepEqual(dimensionsReduites(800, 600), { l: 800, h: 600 });
  assert.equal(libelleMois("2026-12"), "Décembre 2026");
  assert.equal(libelleJour("2026-12-03"), "3 décembre 2026");
  assert.equal(montantEuros(1234.5), "1 234,50 €");
  assert.equal(libelleTaille(340 * 1024), "340 ko");
  assert.equal(libelleTaille(1.25 * 1024 * 1024), "1,3 Mo");
  assert.equal(Object.keys(CATEGORIES).length, 14);
});

test("résumé du mois, recherche, mois court, miniature", async () => {
  const { resumePieces, chercherPieces, moisCourt, miniatureValide } = await import("../assets/js/compte/pieces-logique.js");
  const r = resumePieces(PIECES);
  assert.equal(r.nb, 3);
  assert.equal(r.total, 358.4);
  assert.equal(r.pro, 345.9);
  assert.equal(r.prive, 12.5);
  assert.deepEqual(r.categories.map((c) => [c.categorie, c.total]), [["facture-vente", 300], ["carburant", 45.9], ["repas", 12.5]]);
  assert.deepEqual(chercherPieces(PIECES, "station").map((p) => p.id), [1]);
  assert.deepEqual(chercherPieces(PIECES, "energie").map((p) => p.id), [1], "sans accent");
  assert.deepEqual(chercherPieces(PIECES, "dupont").map((p) => p.id), [2], "dans la note");
  assert.deepEqual(chercherPieces(PIECES, "carburant 45,90").map((p) => p.id), [1], "catégorie et montant");
  assert.deepEqual(chercherPieces(PIECES, "").map((p) => p.id), [1, 2, 3]);
  assert.equal(moisCourt("2026-12"), "Déc. 2026");
  assert.equal(miniatureValide("data:image/jpeg;base64,AAAA"), true);
  assert.equal(miniatureValide("javascript:alert(1)"), false);
  assert.equal(miniatureValide("data:image/jpeg;base64," + "A".repeat(30000)), false);
});
