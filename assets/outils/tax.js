// Interface « Stell’ Tax ». Pédagogie de l'impôt progressif ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_TRANCHES, BAREME_FICTIF, BAREMES_OFFICIELS, CAS_FICTIFS, OUTILS_OFFICIELS } from "./moteurs/tax.js";
import { num, val, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, pourcent, nombre, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { graphiqueDroites } from "./commun/graphique.js";
import { aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const f = (x) => lireNombre(x);

form.elements.cas.innerHTML = CAS_FICTIFS.map((c) => `<option value="${c.id}">${esc(c.titre)}</option>`).join("") + '<option value="libre">Base libre (hypothèse)</option>';
form.elements.bareme.innerHTML = `<option value="fictif">${esc(BAREME_FICTIF.nom)}</option><option value="libre">Barème libre (vos tranches)</option>` + BAREMES_OFFICIELS.map((b) => `<option value="${esc(b.id)}">${esc(b.nom)}</option>`).join("");
document.getElementById("officiel-note").textContent = BAREMES_OFFICIELS.length ? "" : "Barème officiel belge : il sera proposé ici après validation par un expert-comptable certifié ITAA. En attendant, utilisez Tax-Calc du SPF Finances pour une estimation officielle.";

const tranches = listeDynamique({
  conteneur: document.getElementById("tranches"), boutonAjouter: document.getElementById("ajouter"), max: MAX_TRANCHES,
  titre: (i) => `Tranche ${i + 1}`, prefixeErreur: "err-tranches", onChange: recalculer,
  champs: [
    { nom: "jusqua", libelle: "Jusqu’à", type: "nombre", suffixe: "€", aide: "vide pour la dernière tranche" },
    { nom: "taux", libelle: "Taux", type: "nombre", suffixe: "%" },
  ],
});

function bareme() {
  const b = val(form, "bareme");
  if (b === "fictif") return BAREME_FICTIF;
  const off = BAREMES_OFFICIELS.find((x) => x.id === b);
  if (off) return off;
  return { id: "libre", nom: "Barème libre", tranches: tranches.lire().map((t) => ({ jusqua: f(t.jusqua), taux: (f(t.taux) ?? NaN) / 100 })) };
}
function lire() {
  const cas = CAS_FICTIFS.find((c) => c.id === val(form, "cas"));
  return { base: cas ? cas.base : num(form, "base"), cas, bareme: bareme(), exonere: num(form, "exonere"), additionnel: (num(form, "additionnel") ?? 0) / 100, aujourdhui: aujourdhui() };
}

function recalculer() {
  document.getElementById("zone-base").hidden = val(form, "cas") !== "libre";
  document.getElementById("zone-tranches").hidden = val(form, "bareme") !== "libre";
  const e = lire();
  if (e.base == null) { res.innerHTML = '<p class="note">Indiquez une base imposable.</p>'; annonce.textContent = ""; return; }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => "err-" + c.replace(/\./g, "-"), document.getElementById("err-tranches"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const h = [];
  if (e.cas) h.push(`<p class="note"><strong>${esc(e.cas.titre)}</strong> (cas fictif) : base de ${euros(e.cas.base)}. ${esc(e.cas.texte)}</p>`);
  h.push(chiffres([
    chiffre("Impôt du cas fictif", euros(o.total), `pour une base de ${euros(o.base)}`, "chiffre--principal"),
    chiffre("Taux moyen", o.tauxMoyen == null ? "—" : pourcent(o.tauxMoyen), "impôt ÷ base"),
    chiffre("Taux marginal", pourcent(o.tauxMarginal), "sur le prochain euro"),
  ]));
  h.push(messages(r.warnings));
  h.push(tableau(["Tranche", "Taux", "Part de la base", "Impôt de la tranche"], o.detail.map((d) => [`${euros(d.de)} à ${d.a == null ? "…" : euros(d.a)}`, pourcent(d.taux), euros(d.part), euros(d.impot)]),
    { pied: ["Total", "", euros(o.base), euros(o.impotBrut)] }));
  if (o.reduction || e.additionnel) h.push(`<p class="note">Impôt du barème ${euros(o.impotBrut)}${o.reduction ? ` − réduction pour montant exonéré ${euros(o.reduction)}` : ""}${e.additionnel ? ` puis + ${pourcent(e.additionnel)} de taxes additionnelles` : ""} = <strong>${euros(o.total)}</strong>.</p>`);
  const xm = o.courbe.at(-1).base;
  h.push(`<figure class="figure"><figcaption>Taux moyen et taux marginal selon la base (barème choisi, sans réduction)</figcaption>`);
  h.push(graphiqueDroites({ xMax: xm, yMax: Math.max(0.01, ...o.courbe.map((c) => c.marginal)), yMin: 0,
    droites: [{ id: "ca", libelle: "Taux moyen", points: o.courbe.map((c) => [c.base, c.moyen]) }, { id: "couts", libelle: "Taux marginal", points: o.courbe.map((c) => [c.base, c.marginal]) }], intersection: null, reperes: [] },
    { titre: `Taux moyen et marginal : pour ${euros(o.base)}, taux moyen ${o.tauxMoyen == null ? "non défini" : pourcent(o.tauxMoyen)} et taux marginal ${pourcent(o.tauxMarginal)}.`, libelleX: "Base imposable (€)", formatX: (x) => nombre(x, 0), formatY: (y) => pourcent(y) }));
  h.push('<ul class="legende"><li class="legende__ca">Taux moyen</li><li class="legende__couts">Taux marginal</li></ul></figure>');
  h.push(`<h3 class="resultats__titre">Outils officiels</h3><ul>${OUTILS_OFFICIELS.map((x) => `<li><a href="${esc(x.url)}" rel="noopener" target="_blank">${esc(x.titre)}</a></li>`).join("")}</ul>`);
  h.push(blocCalcul(r, FORMULES, "explication du mécanisme sur un cas fictif ; ce n’est ni un calcul de votre impôt, ni une déclaration, ni une optimisation fiscale.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Impôt du cas : ${euros(o.total)}.`;
}

function exemple() {
  remplirChamps(form, { cas: "salariee", base: "", bareme: "fictif", exonere: "", additionnel: "" });
  tranches.remplir([{ jusqua: "10000", taux: "10" }, { jusqua: "", taux: "20" }]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; exemple(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Tax", VERSION_MOTEUR);
exemple();
