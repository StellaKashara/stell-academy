// Interface « Stell’ Business Plan ». Les textes restent sur l'appareil : seule sauvegarde = brouillon téléchargé.
import { CHAPITRES, FORMULES, VERSION_MOTEUR, budget, avancement, exporterBrouillon, importerBrouillon } from "./moteurs/business-plan.js";
import { lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, brancherPDF, euros, pourcent, esc, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const info = document.getElementById("brouillon-info");
const n0 = (x) => { const n = lireNombre(x); return n == null ? 0 : n; };

// Chapitres texte (le chapitre budget a son propre atelier)
document.getElementById("chapitres").innerHTML = CHAPITRES.filter((c) => c.champs.length).map((c) => `<fieldset class="groupe" id="chap-${c.id}"><legend>${esc(c.titre)}</legend>${c.champs.map(([k, l]) => `
  <label class="champ">${esc(l)}<textarea name="${c.id}.${k}" rows="${k === "nom" ? 1 : 3}" maxlength="5000"${k === "nom" ? ' class="court"' : ""}></textarea></label>`).join("")}</fieldset>`).join("");
// L'atelier budgétaire vient après le chapitre 4
document.getElementById("chap-offre").after(document.getElementById("atelier"));

const ventes = listeDynamique({ conteneur: document.getElementById("ventes"), boutonAjouter: document.getElementById("ajouter-vente"), max: 20, min: 0,
  titre: (i) => `Vente ${i + 1}`, prefixeErreur: "err-ventes", onChange: recalculer,
  champs: [{ nom: "libelle", libelle: "Produit ou service", type: "texte" }, { nom: "volume", libelle: "Volume", type: "nombre" }, { nom: "prix", libelle: "Prix unitaire", type: "nombre", suffixe: "€" }] });
const depenses = listeDynamique({ conteneur: document.getElementById("depenses"), boutonAjouter: document.getElementById("ajouter-depense"), max: 30, min: 0,
  titre: (i) => `Dépense ${i + 1}`, prefixeErreur: "err-depenses", onChange: recalculer,
  champs: [{ nom: "libelle", libelle: "Poste", type: "texte" }, { nom: "montant", libelle: "Montant annuel", type: "nombre", suffixe: "€" }] });

function lire() {
  const textes = {};
  for (const c of CHAPITRES) { textes[c.id] = {}; for (const [k] of c.champs) textes[c.id][k] = form.elements[`${c.id}.${k}`].value; }
  return {
    textes,
    budget: {
      ventes: ventes.lire().filter((v) => v.libelle || v.volume || v.prix).map((v) => ({ libelle: v.libelle, volume: n0(v.volume), prix: n0(v.prix) })),
      depenses: depenses.lire().filter((d) => d.libelle || d.montant).map((d) => ({ libelle: d.libelle, montant: n0(d.montant) })),
    },
  };
}
function ecrire(d) {
  for (const c of CHAPITRES) for (const [k] of c.champs) form.elements[`${c.id}.${k}`].value = d.textes?.[c.id]?.[k] || "";
  ventes.remplir((d.budget?.ventes || []).map((v) => ({ libelle: v.libelle, volume: String(v.volume).replace(".", ","), prix: String(v.prix).replace(".", ",") })));
  depenses.remplir((d.budget?.depenses || []).map((x) => ({ libelle: x.libelle, montant: String(x.montant).replace(".", ",") })));
}

const para = (t) => esc(t).split(/\n+/).map((x) => `<p>${x}</p>`).join("");

function recalculer() {
  const d = lire();
  const b = budget(d.budget);
  afficherErreurs(form, b.ok ? [] : b.erreurs, (c) => "err-" + c.replace(/\./g, "-"));
  const av = avancement(d);
  const total = av.reduce((s, c) => s + c.remplis, 0), max = av.reduce((s, c) => s + c.total, 0);
  const h = [];
  h.push(chiffres([
    chiffre("Avancement", pourcent(max ? total / max : 0), `${total} rubriques sur ${max}`, "chiffre--principal"),
    ...(b.ok ? [chiffre("Chiffre d’affaires hypothétique", euros(b.ca), "année 1"), chiffre("Résultat prévu", euros(b.resultat), "recettes − dépenses prévues", b.resultat < 0 ? "chiffre--negatif" : "")] : []),
  ]));
  h.push(`<ul class="progression-chapitres">${av.map((c) => `<li><span>${esc(c.titre)}</span><progress max="${c.total}" value="${c.remplis}" aria-label="${esc(c.titre)} : ${c.remplis} sur ${c.total}"></progress> <span class="note">${c.remplis}/${c.total}</span></li>`).join("")}</ul>`);
  if (!b.ok) h.push('<p class="message message--alerte">Vérifiez les montants signalés dans l’atelier budgétaire.</p>');
  // Document
  const doc = [`<article class="document" id="document"><h3>${esc(d.textes.projet.nom.trim() || "Mon projet")}</h3>`];
  for (const c of CHAPITRES) {
    if (c.id === "budget") {
      if (b.ok && (b.ventes.length || d.budget.depenses.length)) {
        doc.push(`<h4>${esc(c.titre)}</h4>`);
        if (b.ventes.length) doc.push(tableau(["Vente", "Volume", "Prix", "Chiffre d’affaires"], b.ventes.map((v) => [esc(v.libelle || "—"), esc(String(v.volume)), euros(v.prix), euros(v.ca)]), { pied: ["Total", "", "", euros(b.ca)] }));
        if (d.budget.depenses.length) doc.push(tableau(["Dépense", "Montant"], d.budget.depenses.map((x) => [esc(x.libelle || "—"), euros(x.montant)]), { pied: ["Total", euros(b.depenses)] }));
        doc.push(`<p><strong>Résultat prévu (hypothèse) :</strong> ${euros(b.resultat)}</p>`);
      }
      continue;
    }
    const remplis = c.champs.filter(([k]) => k !== "nom" && d.textes[c.id][k].trim());
    if (!remplis.length) continue;
    doc.push(`<h4>${esc(c.titre)}</h4>${remplis.map(([k, l]) => `<h5>${esc(l)}</h5>${para(d.textes[c.id][k])}`).join("")}`);
  }
  doc.push(`<p class="note">Document de travail réalisé avec Stell’ Business Plan. Il ne constitue pas un plan financier légal et ne certifie pas la viabilité du projet.</p></article>`);
  h.push(`<h3 class="resultats__titre">Votre document</h3>`, doc.join(""));
  h.push(`<div class="actions"><button type="button" class="bouton bouton--trait bouton--petit" id="word">Télécharger en Word</button></div>`);
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><dl class="formules">${Object.entries(FORMULES).map(([id, f]) => `<div><dt><span class="formule">${esc(f.formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(f.explication)}</dd></div>`).join("")}</dl>
    <p><strong>Limites :</strong> document de travail ; les chiffres sont vos hypothèses, sans validation comptable ni fiscale.</p><p class="note">Moteur ${VERSION_MOTEUR}</p></details>`);
  res.innerHTML = h.join("\n");
  document.getElementById("word").addEventListener("click", telechargerWord);
  annonce.textContent = `Avancement : ${pourcent(max ? total / max : 0)}.`;
}

function telecharger(nom, contenu, type) {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function telechargerWord() {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Business plan</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px}h3{font-size:20pt}h4{font-size:14pt;margin-top:18pt}h5{font-size:11pt;margin-bottom:0}.visuellement-cache{display:none}</style></head><body>${document.getElementById("document").innerHTML}</body></html>`;
  telecharger("business-plan.doc", "﻿" + html, "application/msword");
}

document.getElementById("telecharger").addEventListener("click", () => {
  telecharger(`business-plan-brouillon-${new Date().toISOString().slice(0, 10)}.json`, exporterBrouillon(lire()), "application/json");
  info.textContent = "Brouillon téléchargé : gardez ce fichier pour reprendre votre travail plus tard.";
});
document.getElementById("reprendre").addEventListener("change", async (ev) => {
  const f = ev.target.files[0];
  ev.target.value = "";
  if (!f) return;
  if (f.size > 500000) { info.textContent = "Fichier trop volumineux pour un brouillon."; return; }
  const r = importerBrouillon(await f.text());
  if (!r.ok) { info.textContent = r.message; return; }
  ecrire(r.donnees);
  recalculer();
  info.textContent = "Brouillon repris.";
});

const EXEMPLE = {
  textes: {
    projet: { nom: "Atelier Lumière (fictif)", resume: "Un atelier de bougies artisanales vendues en ligne et sur les marchés.", porteur: "Une créatrice formée en artisanat, cinq ans d’expérience en vente." },
    valeur: { probleme: "Trouver des bougies naturelles, fabriquées localement.", proposition: "Des bougies en cire végétale, coulées à la main, parfums personnalisables.", segments: "Particuliers 25-45 ans ; boutiques cadeaux.", canaux: "Boutique en ligne, marchés, dépôts-vente.", relations: "", revenus: "Ventes à l’unité et coffrets.", ressources: "", activites: "", partenaires: "", couts: "Matières premières, emballages, stand." },
    marche: { cible: "Particuliers sensibles au fait-main.", concurrence: "Grandes enseignes, autres artisans.", positionnement: "", enquete: "" },
    offre: { prix: "Entre 18 et 35 € selon la taille.", vente: "", communication: "Réseaux sociaux et marchés." },
    swot: { forces: "Savoir-faire, produit local.", faiblesses: "Capacité de production limitée.", opportunites: "", menaces: "Hausse du prix de la cire.", risques: "" },
    actions: { objectifs: "Vendre 1 500 bougies la première année.", etapes: "", indicateurs: "" },
  },
  budget: { ventes: [{ libelle: "Bougies", volume: 1200, prix: 22 }, { libelle: "Coffrets", volume: 150, prix: 45 }], depenses: [{ libelle: "Matières premières", montant: 7500 }, { libelle: "Emballages", montant: 1800 }, { libelle: "Marchés et stand", montant: 2400 }] },
};
form.addEventListener("input", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { if (confirmerEffacement()) { ecrire(EXEMPLE); recalculer(); } });
document.getElementById("effacer").addEventListener("click", () => { if (confirmerEffacement()) { ecrire({}); recalculer(); } });
brancherPDF(document.getElementById("pdf"), "Stell’ Business Plan", VERSION_MOTEUR);
ecrire(EXEMPLE);
recalculer();
