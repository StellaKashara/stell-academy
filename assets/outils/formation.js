// Interface « Stell’ Formation ». Tarifs provisoires ; rien n'est enregistré ni envoyé, aucune réservation en ligne.
import { devis, OFFRES, prixPack, FORMULES, VERSION_MOTEUR } from "./moteurs/formation.js";
import { num, val, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, nombre, esc, remplirChamps } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");

form.elements.offre.innerHTML = OFFRES.liste.map((o) => `<option value="${o.id}">${esc(o.nom)} — ${euros(o.prix)} / ${esc(o.unite)}</option>`).join("");
document.getElementById("grille").innerHTML = tableau(["Offre", "Format", "Prix", `Pack`, "Économie du pack"],
  OFFRES.liste.map((o) => [esc(o.nom), esc(o.format), `${euros(o.prix)} / ${esc(o.unite)}`, `${o.pack} séances : ${euros(prixPack(o))}`, euros(o.pack * o.prix - prixPack(o))]));

function recalculer() {
  const r = devis({ offre: val(form, "offre"), semaines: num(form, "semaines"), seancesParSemaine: num(form, "seancesParSemaine"), avecPacks: val(form, "avecPacks") });
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => "err-" + c);
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const h = [];
  h.push(chiffres([
    chiffre("Prix indicatif", euros(o.total), `${o.seances} séances · ${euros(o.parSeance)} par séance en moyenne`, "chiffre--principal"),
    chiffre("Durée totale", `${nombre(o.heures, 1)} h`, `${o.seances} × ${esc(o.offre.unite)}`),
    chiffre("Économie grâce aux packs", euros(o.economie), o.packs ? `${o.packs} pack${o.packs > 1 ? "s" : ""} de ${o.offre.pack} séances` : "aucun pack complet"),
  ]));
  h.push(messages(r.warnings));
  h.push(tableau(["", "Montant"], [["À l’unité", euros(o.prixUnite)], ...(o.packs ? [[`${o.packs} pack${o.packs > 1 ? "s" : ""} (${euros(o.prixPack)} chacun)`, euros(o.packs * o.prixPack)], ...(o.reste ? [[`${o.reste} séance${o.reste > 1 ? "s" : ""} à l’unité`, euros(o.reste * o.offre.prix)]] : [])] : [])], { pied: ["Total indicatif", euros(o.total)] }));
  h.push('<p class="message message--alerte">Tarifs provisoires, à confirmer lors de votre demande. La réservation et le paiement en ligne ne sont pas encore disponibles : contactez-nous ou réservez une consultation découverte.</p>');
  h.push(blocCalcul(r, FORMULES, "estimation selon les tarifs provisoires affichés ; le prix définitif est confirmé lors de votre demande.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Prix indicatif : ${euros(o.total)}.`;
}
function exemple() { remplirChamps(form, { offre: "ep-secondaire", semaines: "10", seancesParSemaine: "1", avecPacks: true }); recalculer(); }
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
brancherPDF(document.getElementById("pdf"), "Stell’ Formation", VERSION_MOTEUR);
exemple();
