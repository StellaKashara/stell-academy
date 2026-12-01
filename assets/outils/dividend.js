// Interface « Stell’ Dividend ». Cas fictifs prédéfinis ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, CAS, REGIMES, reperesDisponibles } from "./moteurs/dividend.js";
import { num, val, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, pourcent, esc, barres, remplirChamps } from "./commun/ui.js";
import { aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const avecReperes = reperesDisponibles(aujourdhui());
form.elements.cas.innerHTML = CAS.map((c) => `<option value="${c.id}">${esc(c.titre)} — ${euros(c.montant)}</option>`).join("");
const CHAMPS = ["isoc", "ordinaire", "vvprbis", "cotisationLiquidation", "liquidation", "social", "ipp"];

function lire() {
  const taux = {};
  for (const k of CHAMPS) taux[k] = (num(form, k) ?? NaN) / 100;
  return { cas: val(form, "cas"), taux, aujourdhui: aujourdhui() };
}

function recalculer() {
  const r = calculer(lire());
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => "err-" + c);
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Complétez les taux hypothétiques du cas fictif : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const h = [];
  h.push(`<p class="note"><strong>${esc(o.cas.titre)}</strong> (cas fictif) : ${esc(o.cas.texte)}</p>`);
  h.push(chiffres(o.voies.map((v, i) => chiffre(esc(v.nom), euros(v.net), `net pour le dirigeant · ${pourcent(v.partNet)} des ${euros(o.cas.montant)}`, i === 0 ? "chiffre--principal" : ""))));
  h.push(messages(r.warnings));
  h.push(barres(o.voies.map((v) => ({ libelle: v.nom, valeur: v.net })), euros, "Ce qui arrive au dirigeant dans ce cas fictif"));
  h.push(tableau(["Voie", "Impôt de la société", "Cotisation distincte", "Précompte ou cotisations sociales", "Impôt des personnes physiques", "Net"],
    o.voies.map((v) => [esc(v.nom), v.impotSociete ? euros(v.impotSociete) : "—", v.autreSociete ? euros(v.autreSociete) : "—", euros(v.precompteOuSocial), v.impotPersonne ? euros(v.impotPersonne) : "—", euros(v.net)])));
  h.push(`<h3 class="resultats__titre">Les régimes, en bref${REGIMES.valide ? "" : " (repères à valider par un professionnel)"}</h3><ul>${["ordinaire", "vvprbis", "liquidation"].map((k) => `<li><strong>${esc(REGIMES[k].libelle)}</strong> : ${esc(REGIMES[k].note)}</li>`).join("")}</ul>
    <p class="note">Repères ${esc(REGIMES.version)}, vérifiés le ${REGIMES.verifieLe.split("-").reverse().join("/")}. Avant toute distribution réelle : conditions du droit des sociétés (tests de solvabilité et de liquidité) et conseil d’un expert-comptable ou conseiller fiscal certifié ITAA.</p>`);
  h.push(blocCalcul(r, FORMULES, "comparaison chiffrée sur un cas fictif prédéfini ; aucune vérification des conditions, aucune recommandation, aucun avis fiscal personnalisé.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Cas ${o.cas.titre} : ${o.voies.map((v) => `${v.nom} ${euros(v.net)}`).join(", ")}.`;
}

function exemple() {
  const r = (x) => (avecReperes ? String(x * 100).replace(".", ",") : "");
  remplirChamps(form, { cas: "moyen", isoc: "20", ordinaire: r(REGIMES.ordinaire.precompte), vvprbis: r(REGIMES.vvprbis.precompte), cotisationLiquidation: r(REGIMES.liquidation.cotisation), liquidation: r(REGIMES.liquidation.precompte), social: "20", ipp: "40" });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
brancherPDF(document.getElementById("pdf"), "Stell’ Dividend", VERSION_MOTEUR);
exemple();
