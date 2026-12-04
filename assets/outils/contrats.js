// Stell’ A-cademy — « Stell’ Contrats » : comparer des offres de fournisseurs. Rien n'est enregistré ni envoyé.
import { val, listeDynamique, chiffre, chiffres, tableau, barres, brancherPDF, esc, euros, nombre, confirmerEffacement } from "./commun/ui.js";

const VERSION = "contrats 1.0.0";
const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const nb = (x, d = 0) => { const v = Number(String(x ?? "").replace(/\s/g, "").replace(",", ".")); return Number.isFinite(v) ? v : d; };
const NOTES = [["", "—"], ["1", "1 · Faible"], ["2", "2"], ["3", "3 · Correct"], ["4", "4"], ["5", "5 · Excellent"]];

const liste = listeDynamique({
  conteneur: document.getElementById("offres"), boutonAjouter: document.getElementById("ajouter"),
  max: 4, min: 2, prefixeErreur: "err-offre", titre: (i) => `Offre ${String.fromCharCode(65 + i)}`,
  champs: [
    { nom: "nom", libelle: "Fournisseur", type: "texte" },
    { nom: "mensuel", libelle: "Prix mensuel", type: "nombre", suffixe: "€" },
    { nom: "installation", libelle: "Frais de mise en place", type: "nombre", suffixe: "€" },
    { nom: "duree", libelle: "Durée d’engagement", type: "nombre", suffixe: "mois" },
    { nom: "preavis", libelle: "Préavis", type: "nombre", suffixe: "mois" },
    { nom: "indexation", libelle: "Hausse annuelle prévue", type: "nombre", suffixe: "%" },
    { nom: "qualite", libelle: "Qualité (avis, références)", type: "select", options: NOTES, defaut: "3" },
    { nom: "service", libelle: "Réactivité et service", type: "select", options: NOTES, defaut: "3" },
  ],
  onChange: () => recalculer(),
});
const EXEMPLE = [
  { nom: "Nettoyage A", mensuel: "480", installation: "0", duree: "36", preavis: "6", indexation: "3", qualite: "4", service: "3" },
  { nom: "Nettoyage B", mensuel: "430", installation: "250", duree: "24", preavis: "3", indexation: "4", qualite: "3", service: "4" },
  { nom: "Nettoyage C", mensuel: "395", installation: "0", duree: "48", preavis: "6", indexation: "3", qualite: "2", service: "2" },
];
function coutTotal(o, horizon) {
  let total = o.installation;
  for (let m = 0; m < horizon; m++) total += o.mensuel * Math.pow(1 + o.indexation / 100, Math.floor(m / 12));
  return total;
}
function recalculer() {
  const horizon = Math.min(120, Math.max(6, Math.round(nb(val(form, "horizon"), 36))));
  const poidsPrix = Math.min(100, Math.max(0, nb(val(form, "poids"), 60)));
  const offres = liste.lire().map((o, i) => ({
    lettre: String.fromCharCode(65 + i), nom: String(o.nom || "").trim().slice(0, 50) || `Offre ${String.fromCharCode(65 + i)}`,
    mensuel: Math.max(0, nb(o.mensuel, NaN)), installation: Math.max(0, nb(o.installation)), duree: Math.max(0, nb(o.duree)), preavis: Math.max(0, nb(o.preavis)),
    indexation: Math.min(30, Math.max(0, nb(o.indexation))), qualite: o.qualite ? Number(o.qualite) : null, service: o.service ? Number(o.service) : null,
  })).filter((o) => Number.isFinite(o.mensuel) && o.mensuel > 0);
  document.getElementById("poids-valeur").textContent = `${poidsPrix} % prix · ${100 - poidsPrix} % qualité`;
  if (offres.length < 2) { res.innerHTML = '<p class="note">Indiquez au moins deux offres avec leur prix mensuel.</p>'; annonce.textContent = ""; return; }
  offres.forEach((o) => {
    o.total = coutTotal(o, horizon);
    const notes = [o.qualite, o.service].filter((x) => x != null);
    o.noteQualite = notes.length ? notes.reduce((s, x) => s + x, 0) / notes.length : 3;
    o.engagementMax = Math.max(o.duree, o.preavis);
  });
  const min = Math.min(...offres.map((o) => o.total));
  offres.forEach((o) => { o.scorePrix = (min / o.total) * 100; o.scoreQualite = (o.noteQualite / 5) * 100; o.score = (poidsPrix / 100) * o.scorePrix + (1 - poidsPrix / 100) * o.scoreQualite; });
  const classe = [...offres].sort((a, b) => b.score - a.score);
  const best = classe[0], moinsCher = offres.find((o) => o.total === min);
  const h = [];
  h.push(chiffres([
    chiffre("Meilleur équilibre", esc(best.nom), `score ${nombre(best.score, 0)} / 100`, "chiffre--principal"),
    chiffre("Le moins cher", esc(moinsCher.nom), `${euros(moinsCher.total)} sur ${horizon} mois`),
    chiffre("Écart entre les offres", euros(Math.max(...offres.map((o) => o.total)) - min), `sur ${horizon} mois`),
  ]));
  h.push(barres(offres.map((o) => ({ libelle: o.nom, valeur: Math.round(o.total) })), euros, `Coût total sur ${horizon} mois`));
  h.push(`<h3 class="resultats__titre">Classement</h3>`);
  h.push(tableau(["Rang", "Offre", "Coût total", "Engagement", "Qualité", "Score"], classe.map((o, k) => [String(k + 1), esc(o.nom), euros(o.total), `${nombre(o.duree, 0)} mois · préavis ${nombre(o.preavis, 0)} mois`, `${nombre(o.noteQualite, 1)} / 5`, `<strong>${nombre(o.score, 0)}</strong>`])));
  const alertes = offres.filter((o) => o.duree > horizon).map((o) => `${o.nom} engage sur ${nombre(o.duree, 0)} mois, plus que la période comparée`);
  offres.filter((o) => o.preavis >= 6).forEach((o) => alertes.push(`${o.nom} demande un préavis de ${nombre(o.preavis, 0)} mois : notez la date limite de résiliation`));
  if (alertes.length) h.push(`<p class="message message--alerte"><strong>Points d’attention :</strong> ${alertes.map(esc).join(" ; ")}.</p>`);
  if (best !== moinsCher) h.push(`<p class="message message--ok"><strong>À retenir :</strong> l’offre la moins chère (${esc(moinsCher.nom)}) n’est pas la mieux classée avec vos critères. Pensez à négocier le prix de ${esc(best.nom)} en citant l’offre concurrente.</p>`);
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><ul><li>Coût total = frais de mise en place + prix mensuel sur la période, augmenté chaque année de la hausse prévue.</li><li>Score prix = coût le plus bas ÷ coût de l’offre × 100. Score qualité = moyenne de vos notes ÷ 5 × 100 (3/5 si pas de note).</li><li>Score final = score prix × ${poidsPrix} % + score qualité × ${100 - poidsPrix} %.</li></ul><p><strong>Limites :</strong> comparez des offres équivalentes (mêmes prestations, même TVA). Relisez les conditions générales : reconduction tacite, pénalités, révision de prix.</p><p class="note">Outil ${VERSION} · ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `Meilleur équilibre : ${best.nom}.`;
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { form.elements.horizon.value = "36"; form.elements.poids.value = "60"; liste.remplir(EXEMPLE); recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; liste.remplir([{}, {}]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Contrats", VERSION);
document.getElementById("exemple").click();
