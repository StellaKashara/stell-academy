// Grille des simulateurs payants : le site, la fonction « creer-paiement » et « stripe-webhook » doivent rester d’accord.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { NIVEAUX, OUTILS_PAR_NIVEAU, PASS, JOURS_OUTIL, niveauDe, prixOutil } from "../assets/js/outils-offres.js";

const creer = readFileSync(new URL("../_source/supabase/fonctions/creer-paiement/index.ts", import.meta.url), "utf8");
const webhook = readFileSync(new URL("../_source/supabase/fonctions/stripe-webhook/index.ts", import.meta.url), "utf8");

test("chaque simulateur publié a un niveau de prix, et un seul", () => {
  const dossier = new URL("../outils/", import.meta.url);
  const outils = readdirSync(dossier).filter((n) => statSync(new URL(n, dossier)).isDirectory());
  for (const s of outils) assert.ok(niveauDe(s), `outil sans prix : ${s}`);
  const tous = Object.values(OUTILS_PAR_NIVEAU).flat();
  assert.equal(new Set(tous).size, tous.length, "un outil est classé deux fois");
});

test("les outils bien-être restent gratuits", () => {
  for (const s of ["boussole", "respiration", "vide-tete", "trousse"]) assert.equal(prixOutil(s), 0);
  assert.equal(prixOutil("inconnu"), null);
});

test("creer-paiement : mêmes prix et mêmes listes que le site", () => {
  for (const [n, { prix }] of Object.entries(NIVEAUX)) {
    if (!prix) continue;
    assert.match(creer, new RegExp(`${n}: ${prix}[,\\s}]`), `prix du niveau ${n}`);
  }
  for (const [n, liste] of Object.entries(OUTILS_PAR_NIVEAU)) {
    if (n === "gratuit") continue;
    const bloc = creer.match(new RegExp(`\\n  ${n}: \\[([^\\]]*)\\]`));
    assert.ok(bloc, `liste ${n} absente de creer-paiement`);
    assert.deepEqual([...bloc[1].matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]), liste, `liste ${n}`);
  }
  for (const p of PASS) assert.match(creer, new RegExp(`${p.id}: \\{[^}]*prix: ${p.prix}`), `prix de ${p.id}`);
});

test("stripe-webhook : mêmes durées que le site", () => {
  assert.match(webhook, new RegExp(`outil: \\{ jours: ${JOURS_OUTIL}, portee: "outil" \\}`));
  for (const p of PASS) assert.match(webhook, new RegExp(`${p.id}: \\{ jours: ${p.jours}, portee: "tous" \\}`), `durée de ${p.id}`);
});
