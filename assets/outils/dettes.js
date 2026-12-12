// Stell’ A-cademy — interface « Stell’ Dettes ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_DETTES, METHODES } from "./moteurs/dettes.js";
import { val, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, brancherPDF, euros, nombre, esc, confirmerEffacement } from "./commun/ui.js";
import { brancherMonnaie } from "./commun/monnaie.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");

const liste = listeDynamique({
  conteneur: document.getElementById("dettes"),
  boutonAjouter: document.getElementById("ajouter"),
  max: MAX_DETTES, min: 1, prefixeErreur: "err-dette",
  titre: (i) => `Dette ${i + 1}`,
  champs: [
    { nom: "nom", libelle: "Nom", type: "texte" },
    { nom: "solde", libelle: "Reste à rembourser", type: "nombre", suffixe: "€" },
    { nom: "taux", libelle: "Taux annuel", type: "nombre", suffixe: "%", aide: "(TAEG, 0 si sans intérêt)" },
    { nom: "minimum", libelle: "Mensualité minimale", type: "nombre", suffixe: "€" },
  ],
  onChange: () => recalculer(),
});

const EXEMPLE = {
  budget: "450", methode: "avalanche",
  dettes: [
    { nom: "Carte de crédit", solde: "2400", taux: "17", minimum: "80" },
    { nom: "Prêt voiture", solde: "7800", taux: "5,9", minimum: "190" },
    { nom: "Achat électroménager à crédit", solde: "650", taux: "9,5", minimum: "35" },
    { nom: "Prêt d’un proche", solde: "500", taux: "0", minimum: "25" },
  ],
};

const duree = (mois) => {
  if (mois == null) return "plus de 50 ans";
  const a = Math.floor(mois / 12), m = mois % 12;
  return [a ? `${a} an${a > 1 ? "s" : ""}` : "", m ? `${m} mois` : ""].filter(Boolean).join(" et ") || "0 mois";
};
const dateFin = (mois) => {
  if (mois == null) return "—";
  const d = new Date();
  d.setMonth(d.getMonth() + mois);
  return d.toLocaleDateString("fr-BE", { month: "long", year: "numeric" });
};

function lire() {
  return { budget: val(form, "budget"), methode: form.querySelector("input[name=methode]:checked")?.value, dettes: liste.lire() };
}
function ecrire(d) {
  form.elements.budget.value = d.budget;
  form.querySelectorAll("input[name=methode]").forEach((r) => { r.checked = r.value === d.methode; });
  liste.remplir(d.dettes);
}

function recalculer() {
  const r = calculer(lire());
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => {
    const m = /^dettes\.(\d+)\.(\w+)$/.exec(c);
    return m ? `err-dette-${m[1]}-${m[2]}` : (c === "dettes" ? null : `err-${c}`);
  }, document.getElementById("erreurs"));
  if (!r.ok) { res.innerHTML = '<p class="note">Complétez vos dettes et votre budget mensuel pour voir votre plan.</p>'; annonce.textContent = ""; return; }
  const o = r.output;
  const p = o.plan;
  const h = [];
  h.push(chiffres([
    chiffre("Libéré·e de vos dettes", p.termine ? dateFin(p.mois) : "—", p.termine ? `dans ${duree(p.mois)}` : "budget insuffisant", "chiffre--principal"),
    chiffre("Intérêts à payer", euros(p.interets), `sur ${euros(o.totalDu)} restant dû`),
    chiffre("Économie d’intérêts", o.economie != null ? euros(o.economie) : "—", o.moisGagnes != null ? `et ${duree(o.moisGagnes)} de moins qu’en payant seulement les minimums` : "les minimums seuls ne suffisent pas à tout rembourser"),
    chiffre("Votre effort en plus", euros(o.supplement), `par mois, au-dessus des minimums (${euros(o.sommeMinimums)})`),
  ]));
  if (r.alertes.length) h.push(messages(r.alertes, "alerte"));
  h.push(`<h3 class="resultats__titre">Dans quel ordre rembourser</h3>`);
  h.push(`<p class="note">${esc(METHODES[p.methode])}. Payez le minimum partout, et mettez tout le reste sur la dette en tête de liste. Quand elle est soldée, passez à la suivante.</p>`);
  const parNom = Object.fromEntries(p.dettes.map((d) => [d.nom, d]));
  h.push(tableau(["Ordre", "Dette", "Soldée en", "Intérêts payés"], p.ordre.map((nom, k) => {
    const d = parNom[nom];
    return [String(k + 1), esc(nom), d.finMois != null ? `${esc(dateFin(d.finMois))} (${duree(d.finMois)})` : "—", euros(d.interets)];
  })));
  h.push(`<h3 class="resultats__titre">Comparer les méthodes</h3>`);
  const ligne = (titre, s) => [titre, s.termine ? duree(s.mois) : "plus de 50 ans", euros(s.interets), s.termine ? euros(s.totalPaye) : "—"];
  const avalanche = p.methode === "avalanche" ? p : o.autre;
  const boule = p.methode === "boule" ? p : o.autre;
  h.push(tableau(["Méthode", "Durée", "Intérêts", "Total payé"], [
    ligne("Avalanche (taux le plus élevé d’abord)", avalanche),
    ligne("Boule de neige (plus petite dette d’abord)", boule),
    ligne("Payer seulement les minimums", o.minimums),
  ]));
  if (o.ecartMethodes != null && Math.abs(o.ecartMethodes) >= 1) {
    h.push(`<p class="message message--ok">${o.ecartMethodes > 0
      ? `La méthode choisie vous fait économiser ${euros(o.ecartMethodes)} d’intérêts par rapport à l’autre.`
      : `L’autre méthode coûterait ${euros(-o.ecartMethodes)} d’intérêts en moins, mais celle-ci peut vous motiver davantage : à vous de choisir.`}</p>`);
  }
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><dl class="formules">${r.formulaIds.map((id) => `<div><dt><span class="formule">${esc(FORMULES[id].formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl>
    <p><strong>Limites :</strong> simulation pédagogique avec des taux fixes, sans frais, pénalités ni changement de mensualité. Vérifiez toujours les conditions de vos contrats auprès de votre prêteur.</p><p class="note">Moteur ${VERSION_MOTEUR} · calcul du ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = p.termine ? `Libéré de vos dettes en ${duree(p.mois)}.` : "Budget insuffisant pour rembourser.";
}

form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { ecrire(EXEMPLE); recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; ecrire({ budget: "", methode: "avalanche", dettes: [] }); recalculer(); });
brancherMonnaie({ outil: "dettes", form: document.getElementById("form"), zone: document.querySelector(".outil"), onChange: recalculer });
brancherPDF(document.getElementById("pdf"), "Stell’ Dettes", VERSION_MOTEUR);
ecrire(EXEMPLE);
recalculer();
