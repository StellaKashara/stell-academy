// Interface « Stell’ Decision ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_OPTIONS, MAX_CRITERES } from "./moteurs/decision.js";
import { lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, barres, blocCalcul, brancherPDF, nombre, esc, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const matrice = document.getElementById("matrice");
let notes = {}; // clé "i-j" → texte saisi

const options = listeDynamique({
  conteneur: document.getElementById("options"), boutonAjouter: document.getElementById("ajouter-option"), max: MAX_OPTIONS, min: 2,
  titre: (i) => `Option ${i + 1}`, prefixeErreur: "err-opt", onChange: () => { construireMatrice(); recalculer(); },
  champs: [{ nom: "nom", libelle: "Nom", type: "texte" }],
});
const criteres = listeDynamique({
  conteneur: document.getElementById("criteres"), boutonAjouter: document.getElementById("ajouter-critere"), max: MAX_CRITERES,
  titre: (i) => `Critère ${i + 1}`, prefixeErreur: "err-criteres", onChange: () => { construireMatrice(); recalculer(); },
  champs: [
    { nom: "nom", libelle: "Nom", type: "texte" },
    { nom: "poids", libelle: "Poids", type: "nombre", defaut: "1" },
    { nom: "sens", libelle: "Sens", type: "select", options: [["max", "à maximiser"], ["min", "à minimiser"]] },
    { nom: "min", libelle: "Note minimale", type: "nombre", defaut: "0" },
    { nom: "max", libelle: "Note maximale", type: "nombre", defaut: "10" },
  ],
});

function construireMatrice() {
  const o = options.lire(), c = criteres.lire();
  matrice.innerHTML = `<div class="tableau-defile"><table class="tableau-saisie"><thead><tr><th scope="col">Option</th>${c.map((k, j) => `<th scope="col">${esc(k.nom || `Critère ${j + 1}`)}</th>`).join("")}</tr></thead><tbody>${
    o.map((op, i) => `<tr><th scope="row">${esc(op.nom || `Option ${i + 1}`)}</th>${c.map((k, j) => `<td><input type="text" inputmode="decimal" name="n-${i}-${j}" value="${esc(notes[`${i}-${j}`] ?? "")}" aria-label="${esc(op.nom || `Option ${i + 1}`)}, ${esc(k.nom || `Critère ${j + 1}`)}, note entre ${esc(k.min)} et ${esc(k.max)}"></td>`).join("")}</tr>`).join("")
  }</tbody></table></div>`;
}

function lire() {
  const o = options.lire(), c = criteres.lire();
  return {
    options: o.map((x) => x.nom),
    criteres: c.map((k) => ({ nom: k.nom, poids: lireNombre(k.poids), sens: k.sens, min: lireNombre(k.min), max: lireNombre(k.max) })),
    notes: o.map((_, i) => c.map((__, j) => lireNombre(notes[`${i}-${j}`] ?? ""))),
  };
}

function resoudre(champ) {
  if (champ.startsWith("notes.")) return "err-notes";
  if (champ.startsWith("criteres.") && champ.endsWith(".echelle")) return "err-criteres";
  return "err-" + champ.replace(/\./g, "-");
}

function recalculer() {
  const e = lire();
  if (e.notes.some((l) => l.some((n) => n == null))) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Remplissez toutes les notes du tableau pour obtenir le classement.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, [], resoudre);
  ["err-notes", "err-criteres", "err-options"].forEach((id) => { const z = document.getElementById(id); z.hidden = true; z.textContent = ""; });
  if (!r.ok) {
    for (const er of r.erreurs) {
      const id = resoudre(er.champ);
      const z = document.getElementById(id) || document.getElementById("err-criteres");
      z.hidden = false;
      if (!z.textContent.includes(er.message)) z.textContent += (z.textContent ? " " : "") + er.message;
    }
    res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>';
    annonce.textContent = "Saisie à corriger.";
    return;
  }
  const o = r.output;
  const premiers = o.classement.filter((c) => c.rang === 1);
  const h = [];
  h.push(chiffres([
    chiffre("En tête du classement", premiers.map((p) => esc(p.nom)).join(" = "), `score ${nombre(premiers[0].score, 2)}/10`, "chiffre--principal"),
    chiffre("Options comparées", String(o.classement.length), `${e.criteres.length} critères`),
  ]));
  h.push(messages(r.warnings));
  h.push(barres(o.classement.map((c) => ({ libelle: `${c.rang}. ${c.nom}`, valeur: c.score })), (x) => `${nombre(x, 2)}/10`, "Classement selon vos critères"));
  h.push(`<h3 class="resultats__titre">Test de sensibilité</h3><p>Qui serait en tête si l’on changeait le poids d’un seul critère&nbsp;?</p>`);
  h.push(tableau(["Critère", "Poids doublé", "Poids mis à zéro"], o.sensibilite.map((s) => [esc(s.critere), s.double ? esc(s.double.join(" = ")) : "—", s.zero ? esc(s.zero.join(" = ")) : "calcul impossible"])));
  h.push(blocCalcul(r, FORMULES, "classement mathématique selon vos critères et vos notes ; ce n’est pas une recommandation.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `En tête : ${premiers.map((p) => p.nom).join(" et ")}, ${nombre(premiers[0].score, 2)} sur 10.`;
}

form.addEventListener("input", (ev) => {
  const m = ev.target.name && ev.target.name.match(/^n-(\d+)-(\d+)$/);
  if (m) notes[`${m[1]}-${m[2]}`] = ev.target.value;
  else if (ev.target.closest("#options, #criteres") && ["nom", "min", "max"].includes(ev.target.name)) {
    // met à jour les intitulés du tableau sans perdre la saisie en cours
    const actif = document.activeElement;
    construireMatrice();
    if (actif) actif.focus();
  }
  recalculer();
});
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());

function exemple() {
  options.remplir([{ nom: "Local en centre-ville" }, { nom: "Local en périphérie" }, { nom: "Travail à domicile" }]);
  criteres.remplir([
    { nom: "Loyer mensuel (€)", poids: "3", sens: "min", min: "0", max: "2000" },
    { nom: "Visibilité", poids: "2", sens: "max", min: "0", max: "10" },
    { nom: "Accessibilité", poids: "2", sens: "max", min: "0", max: "10" },
  ]);
  notes = { "0-0": "1400", "0-1": "9", "0-2": "8", "1-0": "700", "1-1": "5", "1-2": "7", "2-0": "0", "2-1": "2", "2-2": "4" };
  construireMatrice();
  recalculer();
}
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => {
  if (!confirmerEffacement()) return;
  notes = {}; options.remplir([{}, {}]); criteres.remplir([{}]); construireMatrice(); recalculer();
});
brancherPDF(document.getElementById("pdf"), "Stell’ Decision", VERSION_MOTEUR);
exemple();
