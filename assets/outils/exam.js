// Interface « Stell’ Exam ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR } from "./moteurs/exam.js";
import { val, num, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, nombre, pourcent, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");

const evaluations = listeDynamique({
  conteneur: document.getElementById("evaluations"), boutonAjouter: document.getElementById("ajouter"), max: 60,
  titre: (i) => `Évaluation ${i + 1}`, prefixeErreur: "err-ev", onChange: recalculer,
  champs: [
    { nom: "matiere", libelle: "Matière", type: "texte" },
    { nom: "credits", libelle: "Crédits (ou poids) de la matière", type: "nombre" },
    { nom: "nom", libelle: "Évaluation", type: "texte" },
    { nom: "poids", libelle: "Poids dans la matière", type: "nombre", suffixe: "%" },
    { nom: "note", libelle: "Note obtenue", type: "nombre", aide: "vide = à venir" },
    { nom: "sur", libelle: "Sur", type: "nombre" },
  ],
});

/** Regroupe les lignes par matière et garde la correspondance ligne → (matière, évaluation) pour les erreurs. */
function lire() {
  const lignes = evaluations.lire();
  const ordre = [];
  const map = new Map();
  const position = [];
  lignes.forEach((l, k) => {
    const cle = (l.matiere || "").trim() || "Matière";
    if (!map.has(cle)) { map.set(cle, { nom: cle, credits: lireNombre(l.credits), evaluations: [] }); ordre.push(cle); }
    const m = map.get(cle);
    if (m.credits == null) m.credits = lireNombre(l.credits);
    position.push({ i: ordre.indexOf(cle), j: m.evaluations.length, k });
    m.evaluations.push({ nom: l.nom, poids: lireNombre(l.poids), note: lireNombre(l.note), sur: lireNombre(l.sur) });
  });
  const h = (n) => num(form, n);
  return {
    e: {
      bareme: Number(val(form, "bareme")), objectif: num(form, "objectif"),
      matieres: ordre.map((c) => map.get(c)),
      hypotheses: { pessimiste: h("h-pessimiste"), intermediaire: h("h-intermediaire"), optimiste: h("h-optimiste") },
    },
    position,
  };
}

function recalculer() {
  const { e, position } = lire();
  const hyp = e.hypotheses;
  if ([hyp.pessimiste, hyp.intermediaire, hyp.optimiste].every((x) => x == null)) e.hypotheses = null;
  if (e.objectif == null || e.matieres.some((m) => m.credits == null || m.evaluations.some((v) => v.poids == null || v.sur == null))) {
    afficherErreurs(form, [], () => null);
    res.innerHTML = '<p class="note">Indiquez votre objectif, puis pour chaque évaluation la matière, ses crédits, le poids et le barème (la note peut rester vide).</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  const resoudre = (c) => {
    const m = c.match(/^matieres\.(\d+)\.evaluations\.(\d+)\.(\w+)$/);
    if (m) { const p = position.find((x) => x.i === +m[1] && x.j === +m[2]); return p ? `err-ev-${p.k}-${m[3]}` : null; }
    const c2 = c.match(/^matieres\.(\d+)\.credits$/);
    if (c2) { const p = position.find((x) => x.i === +c2[1]); return p ? `err-ev-${p.k}-credits` : null; }
    return "err-" + c.replace(/\./g, "-");
  };
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-matieres"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const B = o.bareme;
  const sur = (x) => x == null ? "—" : `${nombre(x, 2)}/${B}`;
  const nec = (n) => n.etat === "atteint" ? "Déjà atteint" : n.etat === "impossible" ? "Hors d’atteinte" : sur(n.note);
  const h = [];
  h.push(chiffres([
    chiffre("Note nécessaire (moyenne générale)", nec(o.necessaireGlobal), "sur les évaluations à venir, pour l’objectif", o.necessaireGlobal.etat === "impossible" ? "chiffre--principal chiffre--negatif" : "chiffre--principal"),
    chiffre("Moyenne actuelle", sur(o.moyenneActuelle), "sur les évaluations déjà notées"),
    chiffre("Objectif", sur(o.objectif), `${nombre(o.creditsTotal)} crédits au total`),
  ]));
  h.push(messages(r.warnings));
  h.push(`<h3 class="resultats__titre">Par matière</h3>`);
  h.push(tableau(["Matière", "Crédits", "Avancement", "Moyenne actuelle", "Note nécessaire sur le reste"],
    o.matieres.map((m) => [esc(m.nom), nombre(m.credits), pourcent(m.avancement), sur(m.moyenneActuelle), nec(m.necessaire)])));
  if (o.scenarios) {
    h.push(`<h3 class="resultats__titre">Trois scénarios pour les évaluations à venir</h3>`);
    const k = ["pessimiste", "intermediaire", "optimiste"];
    h.push(tableau(["", ...k.map((x) => `${x === "intermediaire" ? "Intermédiaire" : x[0].toUpperCase() + x.slice(1)} (${sur(o.scenarios[x].hypothese)})`)],
      [["Moyenne générale", ...k.map((x) => `<strong>${sur(o.scenarios[x].moyenneGenerale)}</strong>`)],
       ...o.matieres.map((m, i) => [esc(m.nom), ...k.map((x) => sur(o.scenarios[x].matieres[i].moyenne))])]));
  }
  h.push(blocCalcul(r, FORMULES, "les règles de votre établissement (seuils, compensations, arrondis) priment ; cet outil ne prend aucune décision de réussite.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Moyenne actuelle ${sur(o.moyenneActuelle)}. Note nécessaire : ${nec(o.necessaireGlobal)}.`;
}

function exemple() {
  remplirChamps(form, { bareme: "20", objectif: "10", "h-pessimiste": "8", "h-intermediaire": "11", "h-optimiste": "14" });
  evaluations.remplir([
    { matiere: "Comptabilité", credits: "5", nom: "Interrogation", poids: "40", note: "12", sur: "20" },
    { matiere: "Comptabilité", credits: "5", nom: "Examen", poids: "60", note: "", sur: "20" },
    { matiere: "Économie", credits: "4", nom: "Travail", poids: "30", note: "15", sur: "20" },
    { matiere: "Économie", credits: "4", nom: "Examen", poids: "70", note: "", sur: "20" },
    { matiere: "Anglais", credits: "3", nom: "Oral", poids: "100", note: "62", sur: "100" },
  ]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => {
  if (!confirmerEffacement()) return;
  remplirChamps(form, { objectif: "", "h-pessimiste": "", "h-intermediaire": "", "h-optimiste": "" }); evaluations.remplir([{}]); recalculer();
});
brancherPDF(document.getElementById("pdf"), "Stell’ Exam", VERSION_MOTEUR);
exemple();
