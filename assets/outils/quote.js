// Interface « Stell’ Quote » : devis commercial. Le logo est lu localement et n'est jamais envoyé.
import { calculer, numero, statutEffectif, STATUTS, FORMULES, VERSION_MOTEUR, MAX_LIGNES } from "./moteurs/quote.js";
import { val, num, lireNombre, listeDynamique, afficherErreurs, messages, brancherPDF, euros, pourcent, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { telecharger, word, brancherBrouillon, texte, nombreSur, liste, aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
let logo = null; // data URL, uniquement en mémoire
const CHAMPS = ["em-nom", "em-adresse", "em-numero", "em-contact", "cl-nom", "cl-adresse", "cl-numero", "num-mode", "prefixe", "sequence", "numero", "date", "validite", "statut", "acompte", "delais", "conditions"];

const lignes = listeDynamique({ conteneur: document.getElementById("lignes"), boutonAjouter: document.getElementById("ajouter-lignes"), max: MAX_LIGNES,
  titre: (i) => `Ligne ${i + 1}`, prefixeErreur: "err-lignes", onChange: recalculer,
  champs: [{ nom: "designation", libelle: "Désignation", type: "texte" }, { nom: "type", libelle: "Type", type: "select", options: [["service", "Service"], ["produit", "Produit"]] },
    { nom: "quantite", libelle: "Quantité", type: "nombre", defaut: "1" }, { nom: "unite", libelle: "Unité", type: "texte", aide: "heure, pièce, jour…" }, { nom: "prix", libelle: "Prix unitaire HT", type: "nombre", suffixe: "€" },
    { nom: "remise", libelle: "Remise", type: "nombre", suffixe: "%", defaut: "0" }, { nom: "tva", libelle: "Taux de TVA", type: "nombre", suffixe: "%", aide: "à vérifier pour votre situation" }] });

const lireLignes = () => lignes.lire().map((l) => ({ designation: l.designation, type: l.type, unite: l.unite, quantite: lireNombre(l.quantite), prix: lireNombre(l.prix), remise: (lireNombre(l.remise) ?? 0) / 100, tva: lireNombre(l.tva) == null ? NaN : lireNombre(l.tva) / 100 }));
function numeroCourant() {
  if (val(form, "num-mode") === "manuel") return val(form, "numero").trim();
  const an = (val(form, "date") || aujourdhui()).slice(0, 4);
  return numero(val(form, "prefixe"), an, num(form, "sequence"));
}
function synchroNumero() {
  const auto = val(form, "num-mode") === "auto";
  form.elements.prefixe.closest(".champ").hidden = !auto;
  form.elements.sequence.closest(".champ").hidden = !auto;
  form.elements.numero.readOnly = auto;
  if (auto) form.elements.numero.value = numeroCourant();
}
const bloc = (t) => esc(t).replace(/\n/g, "<br>");

function devisHTML(r, pourWord = false) {
  const o = r.output;
  const s = statutEffectif(val(form, "statut"), val(form, "validite"), aujourdhui());
  const d = (x) => (x ? new Date(x + "T00:00:00").toLocaleDateString("fr-BE") : "—");
  return `<header class="devis__tete">${logo ? `<img class="devis__logo" src="${logo}" alt="Logo de ${esc(val(form, "em-nom"))}">` : ""}
    <div><strong>${esc(val(form, "em-nom") || "Votre nom")}</strong><br>${bloc(val(form, "em-adresse"))}${val(form, "em-numero") ? `<br>${esc(val(form, "em-numero"))}` : ""}${val(form, "em-contact") ? `<br>${esc(val(form, "em-contact"))}` : ""}</div>
    <div class="devis__client"><span class="note">Client</span><br><strong>${esc(val(form, "cl-nom") || "—")}</strong><br>${bloc(val(form, "cl-adresse"))}${val(form, "cl-numero") ? `<br>${esc(val(form, "cl-numero"))}` : ""}</div></header>
  <h3>Devis n° ${esc(numeroCourant() || "—")}</h3>
  <p>Date : ${d(val(form, "date"))} · Valable jusqu’au : ${d(val(form, "validite"))}${pourWord ? "" : ` · <span class="pastille">${esc(STATUTS[s])}</span>`}</p>
  <div class="tableau-defile"><table class="tableau tableau--compact"><thead><tr><th scope="col">Désignation</th><th scope="col">Qté</th><th scope="col">Prix HT</th><th scope="col">Remise</th><th scope="col">TVA</th><th scope="col">Total HT</th></tr></thead>
  <tbody>${o.lignes.map((l) => `<tr><th scope="row">${esc(l.designation || "—")}</th><td>${esc(String(l.quantite).replace(".", ","))} ${esc(l.unite || "")}</td><td>${euros(l.prix)}</td><td>${l.remise ? pourcent(l.remise) : "—"}</td><td>${pourcent(l.tva)}</td><td>${euros(l.ht)}</td></tr>`).join("")}</tbody></table></div>
  <table class="tableau tableau--compact devis__totaux"><tbody>
    ${o.remises ? `<tr><th scope="row">Dont remises</th><td>${euros(o.remises)}</td></tr>` : ""}
    <tr><th scope="row">Total HT</th><td>${euros(o.ht)}</td></tr>
    ${o.parTaux.map((t) => `<tr><th scope="row">TVA ${pourcent(t.taux)} sur ${euros(t.base)}</th><td>${euros(t.tva)}</td></tr>`).join("")}
    <tr><th scope="row"><strong>Total TTC</strong></th><td><strong>${euros(o.ttc)}</strong></td></tr>
    ${o.acompte ? `<tr><th scope="row">Acompte demandé</th><td>${euros(o.acompte)}</td></tr><tr><th scope="row">Reste à payer</th><td>${euros(o.reste)}</td></tr>` : ""}
  </tbody></table>
  ${val(form, "delais").trim() ? `<h4>Délais</h4><p>${bloc(val(form, "delais"))}</p>` : ""}
  ${val(form, "conditions").trim() ? `<h4>Conditions</h4><p>${bloc(val(form, "conditions"))}</p>` : ""}
  <p class="devis__signature">Bon pour accord, date et signature du client :</p>`;
}

function recalculer() {
  synchroNumero();
  const r = calculer({ lignes: lireLignes(), acompte: num(form, "acompte") ?? 0 });
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => "err-" + c.replace(/\./g, "-"), document.getElementById("err-lignes"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : le devis s’affiche dès que la saisie est complète.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  res.innerHTML = `<article class="document devis" id="document">${devisHTML(r)}</article>${messages(r.warnings)}
  <details class="details"><summary>Comment c’est calculé</summary><dl class="formules">${r.formulaIds.map((id) => `<div><dt><span class="formule">${esc(FORMULES[id].formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl><p><strong>Limites :</strong> devis commercial ; ni facture, ni comptabilité. Mentions et taux à vérifier avec votre comptable.</p><p class="note">Moteur ${VERSION_MOTEUR}</p></details>`;
  annonce.textContent = `Total TTC : ${euros(r.output.ttc)}.`;
}

document.getElementById("logo").addEventListener("change", (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 2000000) { ev.target.value = ""; window.alert("Image PNG, JPEG ou WebP de 2 Mo maximum."); return; }
  const lecteur = new FileReader();
  lecteur.onload = () => { logo = lecteur.result; document.getElementById("retirer-logo").hidden = false; recalculer(); };
  lecteur.readAsDataURL(f);
});
document.getElementById("retirer-logo").addEventListener("click", (ev) => { logo = null; document.getElementById("logo").value = ""; ev.target.hidden = true; recalculer(); });
document.getElementById("word").addEventListener("click", () => {
  const r = calculer({ lignes: lireLignes(), acompte: num(form, "acompte") ?? 0 });
  if (!r.ok) return;
  telecharger(`devis-${numeroCourant() || "sans-numero"}.doc`, word(`Devis ${numeroCourant()}`, devisHTML(r, true)), "application/msword");
});

const lire = () => ({ champs: Object.fromEntries(CHAMPS.map((c) => [c, val(form, c)])), lignes: lignes.lire() });
const ecrire = (d) => { remplirChamps(form, d.champs); lignes.remplir(d.lignes); };
const nettoyer = (x) => ({
  champs: Object.fromEntries(CHAMPS.map((c) => [c, texte(x.champs?.[c], 1000)]).filter(([c, v]) => c !== "num-mode" || ["auto", "manuel"].includes(v)).filter(([c, v]) => c !== "statut" || STATUTS[v])),
  lignes: liste(x.lignes, MAX_LIGNES).map((l) => ({ designation: texte(l?.designation, 300), type: l?.type === "produit" ? "produit" : "service", quantite: texte(l?.quantite, 20), unite: texte(l?.unite, 30), prix: texte(l?.prix, 20), remise: texte(l?.remise, 20), tva: texte(l?.tva, 20) })),
});
brancherBrouillon({ format: "stell-quote", version: 1, nomFichier: "devis", lire, ecrire, nettoyer, apres: recalculer });

function exemple() {
  const auj = aujourdhui();
  const dans30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  ecrire({ champs: { "em-nom": "Atelier Lumière (exemple fictif)", "em-adresse": "Rue de l’Exemple 1\n0000 Ville fictive", "em-numero": "", "em-contact": "", "cl-nom": "Boutique Cadeaux (fictive)", "cl-adresse": "", "cl-numero": "",
    "num-mode": "auto", prefixe: "DEV", sequence: "1", numero: "", date: auj, validite: dans30, statut: "brouillon", acompte: "50", delais: "Livraison sous 15 jours après acceptation.", conditions: "Exemple : solde payable à 30 jours. Rédigez vos propres conditions." },
    lignes: [{ designation: "Atelier de création de bougies", type: "service", quantite: "2", unite: "séance", prix: "100", remise: "10", tva: "21" }] });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { if (confirmerEffacement()) exemple(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; ecrire({ champs: Object.fromEntries(CHAMPS.map((c) => [c, ""])), lignes: [] }); remplirChamps(form, { "num-mode": "auto", prefixe: "DEV", sequence: "1", statut: "brouillon", date: aujourdhui() }); logo = null; recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Quote", VERSION_MOTEUR);
exemple();
