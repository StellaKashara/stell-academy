// Tests du générateur de PDF commun (assets/outils/commun/pdf.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { creerPDF, versWinAnsi, couper, largeur } from "../assets/outils/commun/pdf.js";

const texte = (octets) => String.fromCharCode(...octets);

test("PDF : en-tête, fin de fichier, table xref aux bonnes positions", () => {
  const o = creerPDF({ titre: "Stell’ Test", entete: ["Ligne d’en-tête"], blocs: [{ type: "texte", texte: "Bonjour" }], pied: "Outil pédagogique." });
  const s = texte(o);
  assert.ok(s.startsWith("%PDF-1.4\n"));
  assert.ok(s.trimEnd().endsWith("%%EOF"));
  const xref = Number(s.match(/startxref\n(\d+)/)[1]);
  assert.equal(s.slice(xref, xref + 4), "xref");
  const lignes = s.slice(xref).split("\n");
  const n = Number(lignes[1].split(" ")[1]);
  for (let k = 1; k < n; k++) {
    const pos = Number(lignes[2 + k].slice(0, 10));
    assert.equal(s.slice(pos, pos + `${k} 0 obj`.length), `${k} 0 obj`, `objet ${k}`);
  }
  // Longueur exacte des flux
  for (const m of s.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) {
    const debut = m.index + m[0].length;
    assert.equal(s.slice(debut + Number(m[1]), debut + Number(m[1]) + 10), "\nendstream");
  }
});

test("PDF : accents, euro et apostrophe courbe en WinAnsi ; caractères absents remplacés", () => {
  const s = versWinAnsi("Été 1 234,56 € — l’outil « ok » − 3 ≥ 2");
  assert.equal(s.charCodeAt(0), 0xC9);
  assert.ok(s.includes("\x80"));
  assert.ok(s.includes("\x92"));
  assert.ok(s.includes("\x97"));
  assert.ok(s.includes("- 3 >= 2"));
  assert.ok([...s].every((c) => c.charCodeAt(0) < 256));
});

test("PDF : découpage des lignes dans la largeur, pagination de longs contenus", () => {
  const lignes = couper(versWinAnsi("mot ".repeat(200).trim()), 10, 300);
  assert.ok(lignes.length > 5);
  assert.ok(lignes.every((l) => largeur(l, 10) <= 300));
  const long = creerPDF({ titre: "Long", blocs: Array.from({ length: 300 }, (_, i) => ({ type: "puce", texte: `Ligne ${i}` })) });
  const s = texte(long);
  const pages = Number(s.match(/\/Count (\d+)/)[1]);
  assert.ok(pages >= 4);
  assert.ok(s.includes(`Page ${pages} sur ${pages}`));
});

test("PDF : parenthèses et barres obliques inverses échappées", () => {
  const s = texte(creerPDF({ titre: "T", blocs: [{ type: "texte", texte: "a (b) c\\d" }] }));
  assert.ok(s.includes("(a \\(b\\) c\\\\d) Tj"));
});
