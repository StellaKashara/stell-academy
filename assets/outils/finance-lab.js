// Interface « Stell’ Finance Lab » (cas fictifs). Rien n'est enregistré ni envoyé.
import * as M from "./moteurs/finance-lab.js";
import { val, num, pct, lireNombre, chiffre, chiffres, tableau, messages, brancherPDF, euros, nombre, pourcent, esc, remplirChamps } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const zoneErr = document.getElementById("err-general");
const F = M.FORMULES;
const formule = (id) => `<p class="note"><span class="formule">${esc(F[id].formule)}</span> — ${esc(F[id].explication)}</p>`;

function afficherChamps() {
  const c = val(form, "calcul");
  form.querySelectorAll("[data-calc]").forEach((el) => { el.hidden = !el.dataset.calc.split(" ").includes(c); });
  form.querySelector("[data-lib-capital]").textContent = c === "emprunt" ? "Montant emprunté" : "Capital de départ";
}

function erreur(msg) {
  zoneErr.hidden = !msg;
  zoneErr.textContent = msg || "";
  if (msg) { res.innerHTML = '<p class="message message--alerte">Vérifiez les données : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; }
}

function recalculer() {
  afficherChamps();
  const c = val(form, "calcul");
  const h = [];
  const P = num(form, "P"), C = num(form, "C"), r = pct(form, "r"), t = num(form, "t");
  const bad = (...xs) => xs.some((x) => x == null || Number.isNaN(x));
  if (c === "interets") {
    if (bad(P, r, t)) return vide("Indiquez le capital, le taux et la durée.");
    if (P < 0 || t < 0 || r <= -1) return erreur("Capital et durée positifs, taux supérieur à −100 %.");
    erreur("");
    const s = M.interetsSimples(P, r, t), k = M.interetsComposes(P, r, t);
    h.push(chiffres([chiffre("Intérêts composés", euros(k), `intérêts : ${euros(k - P)}`, "chiffre--principal"), chiffre("Intérêts simples", euros(s), `intérêts : ${euros(s - P)}`), chiffre("Différence", euros(k - s), "effet des intérêts composés")]));
    h.push(formule("FL-01"), formule("FL-02"));
    h.push(`<ol class="etapes"><li><span class="formule">${P} × (1 + ${r} × ${t}) = ${nombre(s, 2)}</span></li><li><span class="formule">${P} × (1 + ${r})^${t} = ${nombre(k, 2)}</span></li></ol>`);
    annonce.textContent = `Capital final : ${euros(k)} en intérêts composés, ${euros(s)} en intérêts simples.`;
  } else if (c === "actualisation") {
    if (bad(C, r, t)) return vide("Indiquez la somme future, le taux et la durée.");
    if (r <= -1 || t < 0) return erreur("Taux supérieur à −100 % et durée positive.");
    erreur("");
    const va = M.valeurActuelle(C, r, t);
    h.push(chiffres([chiffre("Valeur actuelle", euros(va), `de ${euros(C)} dans ${nombre(t)} an(s)`, "chiffre--principal")]));
    h.push(formule("FL-03"), `<ol class="etapes"><li><span class="formule">${C} ÷ (1 + ${r})^${t} = ${nombre(va, 2)}</span></li></ol>`);
    annonce.textContent = `Valeur actuelle : ${euros(va)}.`;
  } else if (c === "emprunt") {
    if (bad(P, r, t)) return vide("Indiquez le montant emprunté, le taux et la durée.");
    if (P <= 0 || r < 0 || !Number.isInteger(t) || t < 1 || t > 50) return erreur("Montant positif, taux positif ou nul, durée entière de 1 à 50 ans.");
    erreur("");
    const tab = M.tableauEmprunt(P, r, t);
    h.push(chiffres([chiffre("Annuité constante", euros(tab.annuite), "par an", "chiffre--principal"), chiffre("Total des intérêts", euros(tab.totalInterets), ""), chiffre("Total remboursé", euros(P + tab.totalInterets), "")]));
    h.push(formule("FL-04"));
    h.push(tableau(["Année", "Annuité", "Intérêts", "Capital remboursé", "Capital restant"], tab.lignes.map((l) => [l.periode, euros(l.annuite), euros(l.interet), euros(l.capital), euros(l.solde)])));
    annonce.textContent = `Annuité : ${euros(tab.annuite)}.`;
  } else if (c === "projet") {
    const flux = String(val(form, "flux")).split(/[;|]/).map((x) => x.trim()).filter(Boolean).map((x) => { const n = lireNombre(x.replace(/[−–]/g, "-")); return n == null ? NaN : n; });
    const taux = pct(form, "taux");
    if (!flux.length || taux == null) return vide("Indiquez les flux et le taux d’actualisation.");
    const a = M.analyserProjet(flux, taux);
    if (!a.ok) return erreur(a.erreurs.map((x) => x.message).join(" "));
    erreur("");
    h.push(chiffres([
      chiffre("VAN", euros(a.van), `au taux de ${pourcent(taux)}`, "chiffre--principal" + (a.van < 0 ? " chiffre--negatif" : "")),
      chiffre("TRI", a.tri == null ? "Non calculable" : pourcent(a.tri), a.statutTri === "multiple-possible" ? "attention : plusieurs TRI possibles" : a.statutTri === "inexistant" ? "aucun changement de signe" : ""),
      chiffre("Délai de récupération", a.delai == null ? "Non atteint" : `${a.delai} an(s)`, "sans actualisation"),
      chiffre("ROI", a.roi == null ? "—" : pourcent(a.roi), "gains − investissement, rapportés à l’investissement"),
    ]));
    if (a.statutTri === "multiple-possible") h.push(messages(["Les flux changent plusieurs fois de signe : le TRI peut ne pas être unique. Fiez-vous plutôt à la VAN."]));
    h.push(formule("FL-05"), formule("FL-06"), formule("FL-07"));
    h.push(tableau(["Année", "Flux", "Flux actualisé"], a.actualises.map((x) => [x.periode, euros(x.flux), euros(x.actualise)]), { pied: ["VAN", "", euros(a.van)] }));
    annonce.textContent = `VAN ${euros(a.van)}, TRI ${a.tri == null ? "non calculable" : pourcent(a.tri)}.`;
  } else {
    const v = ["ac", "pc", "resultat", "ca", "dettes", "cp"].map((n) => num(form, n));
    if (v.some((x) => Number.isNaN(x))) return erreur("Les montants doivent être des nombres.");
    erreur("");
    const [ac, pc, rs, ca, de, cp] = v;
    const R = (a, b) => (a == null || b == null ? null : M.ratio(a, b));
    const liq = R(ac, pc), marge = R(rs, ca), endet = R(de, cp);
    const aff = (x, fmt) => (x == null ? "Non calculable" : fmt(x));
    h.push(chiffres([
      chiffre("Liquidité", aff(liq, (x) => nombre(x, 2)), "actif courant ÷ passif courant", "chiffre--principal"),
      chiffre("Marge nette", aff(marge, pourcent), "résultat ÷ chiffre d’affaires"),
      chiffre("Endettement", aff(endet, (x) => nombre(x, 2)), "dettes ÷ capitaux propres"),
    ]));
    h.push(formule("FL-08"));
    h.push(`<p class="note">« Non calculable » : une donnée manque ou le dénominateur est nul. Ces ratios simplifiés s’appliquent à une entreprise fictive ; ils ne constituent pas une analyse de comptes réels.</p>`);
    annonce.textContent = `Liquidité ${aff(liq, (x) => nombre(x, 2))}.`;
  }
  h.push(`<p class="note">Moteur ${M.VERSION_MOTEUR} · calcul du ${new Date().toLocaleDateString("fr-BE")}</p>`);
  res.innerHTML = h.join("\n");
}
function vide(msg) { erreur(""); res.innerHTML = `<p class="note">${esc(msg)}</p>`; annonce.textContent = ""; }

const EXEMPLES = {
  interets: { P: "1000", r: "5", t: "2" },
  actualisation: { C: "1102,5", r: "5", t: "2" },
  emprunt: { P: "10000", r: "5", t: "5" },
  projet: { flux: "-1000 ; 400 ; 500 ; 400", taux: "8" },
  ratios: { ac: "45000", pc: "30000", resultat: "12000", ca: "150000", dettes: "60000", cp: "40000" },
};
function exemple() { remplirChamps(form, EXEMPLES[val(form, "calcul")]); recalculer(); }
form.addEventListener("input", recalculer);
form.addEventListener("change", (ev) => { if (ev.target.name === "calcul") exemple(); else recalculer(); });
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
brancherPDF(document.getElementById("pdf"), "Stell’ Finance Lab", M.VERSION_MOTEUR);
exemple();

// ---------- Exercices ----------
const $ = (id) => document.getElementById(id);
$("ex-modele").innerHTML = M.MODELES.map((m) => `<option value="${m.id}">${esc(m.titre)} · ${esc(m.niveau)}</option>`).join("");
let ex = null, tentes = 0, reussis = 0, dejaCompte = false;
function nouveau() {
  ex = M.genererExercice($("ex-modele").value, Math.floor(Math.random() * 1e9));
  $("ex-niveau").textContent = `${ex.titre} · niveau ${ex.niveau.toLowerCase()}`;
  $("ex-enonce").textContent = ex.enonce;
  $("ex-reponse").value = ""; $("ex-retour").hidden = true; $("ex-etapes").hidden = true; dejaCompte = false;
}
$("ex-nouveau").addEventListener("click", () => { nouveau(); $("ex-reponse").focus(); });
$("ex-modele").addEventListener("change", nouveau);
$("ex-verifier").addEventListener("click", () => {
  const rep = lireNombre($("ex-reponse").value);
  const c = M.corriger(ex, rep);
  const m = $("ex-retour");
  m.hidden = false;
  if (rep == null || Number.isNaN(rep)) { m.className = "message message--alerte"; m.textContent = "Indiquez une réponse numérique."; return; }
  if (!dejaCompte) { tentes += 1; if (c.juste) reussis += 1; dejaCompte = true; }
  $("ex-score").textContent = `${reussis} / ${tentes}`;
  m.className = "message " + (c.juste ? "message--ok" : "message--alerte");
  m.textContent = c.juste ? "Bonne réponse !" : `Pas tout à fait. Réponse attendue : ${nombre(c.attendu, 2)}${ex.unite ? " " + ex.unite : ""}. Consultez la correction.`;
});
$("ex-solution").addEventListener("click", () => {
  $("ex-etapes").hidden = false;
  $("ex-etapes").innerHTML = `<li><strong>${esc(F[ex.formule].nom)}</strong> : <span class="formule">${esc(F[ex.formule].formule)}</span></li>` + ex.etapes.map((s) => `<li><span class="formule">${esc(s)}</span></li>`).join("");
});
nouveau();

// ---------- Bibliothèque ----------
$("bibliotheque").innerHTML = Object.entries(F).map(([id, f]) => `<div><dt><strong>${esc(f.nom)}</strong> <span class="formule">${esc(f.formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(f.explication)}</dd></div>`).join("");
