// Interface « Stell’ Social ». Simulation pédagogique ; rien n'est enregistré ni envoyé.
import { calculer, cotisationAnnuelle, FORMULES, VERSION_MOTEUR, PROFILS, BAREME_2026, ORGANISMES, baremeDisponible } from "./moteurs/social.js";
import { num, val, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, pourcent, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const jour = aujourdhui();
const officiel = baremeDisponible(jour);

form.elements.profil.innerHTML = Object.entries(PROFILS).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join("");
form.elements.bareme.innerHTML = (officiel ? `<option value="officiel">Barème INASTI ${BAREME_2026.annee}${BAREME_2026.valide ? "" : " (à valider)"}</option>` : "") + '<option value="perso">Barème personnalisé (hypothèse)</option>';
const zonePerso = document.getElementById("perso");

function lireBaremePerso() {
  const p = (n) => (num(form, n) ?? NaN) / 100, m = (n) => num(form, n) ?? NaN;
  return { taux1: p("taux1"), plafond1: m("plafond1"), taux2: p("taux2"), plafond2: m("plafond2"), revenuMinimumPrincipal: m("revenuMinimum"), seuilComplementaire: m("seuilComplementaire"), seuilEtudiant: m("seuilEtudiant"), plafondEtudiant: m("plafondEtudiant") };
}
function lire() {
  const prov = num(form, "provisoires");
  return {
    profil: val(form, "profil"), revenu: num(form, "revenu"), aujourdhui: jour,
    provisoiresPayes: prov == null ? null : prov * (val(form, "periodeProv") === "trimestre" ? 4 : 1),
    fraisGestion: (num(form, "frais") ?? 0) / 100, comparer: val(form, "comparer"),
    bareme: val(form, "bareme") === "officiel" ? "officiel" : lireBaremePerso(),
  };
}

function recalculer() {
  zonePerso.hidden = val(form, "bareme") === "officiel";
  const e = lire();
  if (e.revenu == null) {
    afficherErreurs(form, [], (c) => "err-" + c);
    res.innerHTML = '<p class="note">Indiquez votre revenu professionnel estimé.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => "err-" + c);
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output, c = o.resultat;
  const h = [];
  h.push(chiffres([
    chiffre("Cotisations estimées par trimestre", euros(c.trimestre), `${euros(c.annuel)} par an · ${esc(c.regle)}`, "chiffre--principal"),
    ...(c.tauxEffectif != null ? [chiffre("Part du revenu", pourcent(c.tauxEffectif), "taux moyen, frais compris")] : []),
    ...(o.regularisation != null ? [chiffre(o.regularisation >= 0 ? "Régularisation à prévoir" : "Remboursement possible", euros(Math.abs(o.regularisation)), "définitif estimé − provisoires payés", o.regularisation > 0 ? "chiffre--negatif" : "")] : []),
  ]));
  h.push(messages(r.warnings));
  if (o.comparaison) {
    h.push('<h3 class="resultats__titre">Comparaison des profils, pour le même revenu</h3>');
    h.push(tableau(["Profil", "Par an", "Par trimestre", "Règle appliquée"], o.comparaison.map((x) => [esc(x.libelle), euros(x.annuel), euros(x.trimestre), esc(x.regle)])));
  }
  const niveaux = [5000, 10000, 20000, 40000, 80000, 120000];
  h.push('<h3 class="resultats__titre">Comment la cotisation évolue avec le revenu</h3>');
  h.push(tableau(["Revenu annuel", "Cotisation annuelle (hors frais)", "Part du revenu"], niveaux.map((n) => { const m = cotisationAnnuelle(n, e.profil, o.bareme).montant; return [euros(n), euros(m), pourcent(m / n)]; })));
  if (e.bareme === "officiel") h.push(`<p class="note">Barème ${esc(BAREME_2026.version)} : ${pourcent(BAREME_2026.taux1)} jusqu’à ${euros(BAREME_2026.plafond1)}, ${pourcent(BAREME_2026.taux2)} jusqu’à ${euros(BAREME_2026.plafond2)} ; revenu minimum de calcul ${euros(BAREME_2026.revenuMinimumPrincipal)}. Sources : ${BAREME_2026.sources.map((s) => `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.titre)}</a>`).join(" · ")}.</p>`);
  h.push(`<h3 class="resultats__titre">Organismes et liens officiels</h3><ul>${ORGANISMES.map((x) => `<li><a href="${esc(x.url)}" rel="noopener" target="_blank">${esc(x.nom)}</a></li>`).join("")}</ul>`);
  h.push(blocCalcul(r, FORMULES, "simulation pédagogique ; le montant réel des cotisations est fixé par votre caisse d’assurances sociales, selon votre situation.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Cotisations estimées : ${euros(c.trimestre)} par trimestre.`;
}

const PERSO_DEFAUT = { taux1: "", plafond1: "", taux2: "", plafond2: "", revenuMinimum: "", seuilComplementaire: "", seuilEtudiant: "", plafondEtudiant: "" };
function exemple() {
  remplirChamps(form, { profil: "principal", revenu: "30000", bareme: officiel ? "officiel" : "perso", provisoires: "1400", periodeProv: "trimestre", frais: "", comparer: true, ...PERSO_DEFAUT });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; remplirChamps(form, { revenu: "", provisoires: "", frais: "", ...PERSO_DEFAUT }); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Social", VERSION_MOTEUR);
exemple();
