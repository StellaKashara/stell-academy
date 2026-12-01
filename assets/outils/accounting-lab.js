// Interface « Stell’ Accounting Lab » (entreprise fictive). Rien n'est enregistré ni envoyé.
import { EXERCICES, COMPTES, verifier, syntheses, VERSION_MOTEUR, FORMULES } from "./moteurs/accounting-lab.js";
import { lireNombre, tableau, brancherPDF, euros, esc, confirmerEffacement } from "./commun/ui.js";

const $ = (id) => document.getElementById(id);
const corps = $("ecriture").querySelector("tbody");
const optionsComptes = `<option value="">— choisir —</option>` + Object.entries(COMPTES).map(([n, c]) => `<option value="${n}">${n} · ${esc(c.nom)}</option>`).join("");
let validees = [];
let indicesVus = 0;

$("exercice").innerHTML = EXERCICES.map((x, i) => `<option value="${x.id}">${i + 1}. ${esc(x.theme)} (${esc(x.niveau.toLowerCase())})</option>`).join("");

function ligne() {
  const n = corps.children.length + 1;
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><select aria-label="Ligne ${n}, compte" data-c>${optionsComptes}</select></td>
    <td><input type="text" inputmode="decimal" aria-label="Ligne ${n}, débit" data-d></td>
    <td><input type="text" inputmode="decimal" aria-label="Ligne ${n}, crédit" data-k></td>
    <td><button type="button" class="bouton-lien" data-retirer><span aria-hidden="true">✕</span><span class="visuellement-cache">Retirer la ligne ${n}</span></button></td>`;
  corps.appendChild(tr);
}
function lireLignes() {
  return [...corps.children].map((tr) => ({ compte: tr.querySelector("[data-c]").value, debit: lireNombre(tr.querySelector("[data-d]").value) ?? undefined, credit: lireNombre(tr.querySelector("[data-k]").value) ?? undefined }));
}
function totaux() {
  const l = lireLignes();
  const d = l.reduce((s, x) => s + (Number.isFinite(x.debit) ? x.debit : 0), 0);
  const c = l.reduce((s, x) => s + (Number.isFinite(x.credit) ? x.credit : 0), 0);
  $("totaux").textContent = `Total débit : ${euros(d)} · total crédit : ${euros(c)}${d === 0 && c === 0 ? "" : Math.abs(d - c) < 0.005 ? " · équilibrée" : " · pas encore équilibrée"}`;
}
function charger() {
  const ex = EXERCICES.find((x) => x.id === $("exercice").value);
  $("enonce").textContent = ex.enonce;
  corps.innerHTML = ""; ligne(); ligne();
  $("indices").innerHTML = ""; indicesVus = 0; $("indice").hidden = false;
  $("retour").innerHTML = "";
  totaux();
}
function exerciceCourant() { return EXERCICES.find((x) => x.id === $("exercice").value); }

$("indice").addEventListener("click", () => {
  const ex = exerciceCourant();
  if (indicesVus < ex.indices.length) {
    $("indices").insertAdjacentHTML("beforeend", `<li class="message">Indice ${indicesVus + 1} : ${esc(ex.indices[indicesVus])}</li>`);
    indicesVus += 1;
  }
  if (indicesVus >= ex.indices.length) $("indice").hidden = true;
});
$("ajouter-ligne").addEventListener("click", () => { ligne(); corps.lastElementChild.querySelector("select").focus(); });
corps.addEventListener("click", (ev) => { if (ev.target.closest("[data-retirer]") && corps.children.length > 1) { ev.target.closest("tr").remove(); totaux(); } });
corps.addEventListener("input", totaux);
corps.addEventListener("change", totaux);
$("exercice").addEventListener("change", charger);

$("verifier").addEventListener("click", () => {
  const ex = exerciceCourant();
  const l = lireLignes();
  const v = verifier(ex.id, l);
  if (v.valide) {
    $("retour").innerHTML = `<p class="message message--ok"><strong>Bravo, écriture correcte.</strong> ${esc(v.explication)}</p>`;
    if (!validees.some((x) => x.id === ex.id)) {
      validees.push({ id: ex.id, libelle: ex.theme + " – " + ex.enonce.slice(0, 60) + "…", lignes: l.filter((x) => x.compte) });
      rendreDossier();
    }
  } else {
    $("retour").innerHTML = `<ul class="messages">${v.erreurs.map((e) => `<li class="message message--alerte">${esc(e)}</li>`).join("")}</ul>`;
  }
});
$("solution").addEventListener("click", () => {
  const ex = exerciceCourant();
  $("retour").innerHTML = `<p class="message"><strong>Solution :</strong> ${esc(ex.explication)}</p>` +
    tableau(["Compte", "Débit", "Crédit"], ex.solution.map((s) => [`${s.compte} · ${esc(COMPTES[s.compte].nom)}`, s.debit ? euros(s.debit) : "", s.credit ? euros(s.credit) : ""]));
});

function rendreDossier() {
  if (!validees.length) { $("dossier").innerHTML = '<p class="note">Aucune écriture validée pour l’instant.</p>'; return; }
  const s = syntheses(validees);
  const h = [];
  h.push(`<dl class="chiffres"><div class="chiffre chiffre--principal"><dt>Résultat fictif</dt><dd><span class="chiffre__valeur">${euros(s.resultat)}</span><span class="chiffre__detail">produits ${euros(s.produits)} − charges ${euros(s.charges)}</span></dd></div><div class="chiffre"><dt>Écritures validées</dt><dd><span class="chiffre__valeur">${validees.length}</span><span class="chiffre__detail">sur ${EXERCICES.length}</span></dd></div></dl>`);
  h.push(`<h3 class="resultats__titre">Journal</h3>`);
  h.push(tableau(["N°", "Compte", "Débit", "Crédit"], s.journal.flatMap((j) => j.lignes.map((l, k) => [k === 0 ? String(j.numero) : "", `${l.compte} · ${esc(COMPTES[l.compte].nom)}`, Number.isFinite(l.debit) ? euros(l.debit) : "", Number.isFinite(l.credit) ? euros(l.credit) : ""]))));
  h.push(`<h3 class="resultats__titre">Balance</h3>`);
  h.push(tableau(["Compte", "Débit", "Crédit", "Solde"], s.balance.map((c) => [`${c.compte} · ${esc(c.nom)}`, euros(c.debit), euros(c.credit), `${euros(Math.abs(c.solde))} ${c.solde > 0 ? "débiteur" : c.solde < 0 ? "créditeur" : ""}`]),
    { pied: ["Totaux", euros(s.totalDebit), euros(s.totalCredit), s.equilibree ? "équilibrée" : "déséquilibrée"] }));
  h.push(`<p class="note"><span class="formule">${esc(FORMULES["AL-03"].formule)}</span> · moteur ${VERSION_MOTEUR}</p>`);
  $("dossier").innerHTML = h.join("\n");
}
$("recommencer").addEventListener("click", () => { if (!confirmerEffacement()) return; validees = []; rendreDossier(); charger(); });
brancherPDF($("pdf"), "Stell’ Accounting Lab", VERSION_MOTEUR, { zones: ["dossier"] });

$("comptes").innerHTML = tableau(["Compte", "Intitulé", "Classe"], Object.entries(COMPTES).map(([n, c]) => [n, esc(c.nom), String(c.classe)]));
charger();
rendreDossier();
$("form").addEventListener("submit", (ev) => ev.preventDefault());
