// Stell’ A-cademy — interface du simulateur « Stell’ Break Even ».
// Tout est calculé dans le navigateur. Rien n'est enregistré ni envoyé (pas de stockage, pas de réseau).
import {
  calculer, calculerScenarios, donneesGraphique, VERSION_MOTEUR, FORMULES, UNITES, PERIODES, MOIS, MAX_PRODUITS,
} from "./moteurs/break-even.js";
import { euros, nombre, pourcent, lireNombre } from "./commun/format.js";
import { graphiqueDroites } from "./commun/graphique.js";

const form = document.getElementById("be-form");
const zone = document.getElementById("be-resultats");
const annonce = document.getElementById("be-annonce");
const conteneurProduits = document.getElementById("be-produits");
const grilleSaison = form.querySelector("[data-saison-grille]");

/** Exemple fictif (cas de référence du cahier des charges). */
const EXEMPLE = {
  mode: "simple", periode: "mois", unite: "unites", chargesFixes: "2500",
  prix: "100", coutVariable: "30", volumePrevu: "60", objectif: "3000", capacite: "",
  "pess-volume": "-20", "pess-prix": "0", "pess-cout": "5",
  "opt-volume": "20", "opt-prix": "0", "opt-cout": "0",
  produits: [
    { nom: "Bougie parfumée", prix: "100", coutVariable: "30", volumePrevu: "60" },
    { nom: "Coffret cadeau", prix: "45", coutVariable: "20", volumePrevu: "20" },
  ],
};

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- Construction des champs dynamiques ----------

function ligneProduit(i, p = {}) {
  const d = document.createElement("div");
  d.className = "produit";
  d.dataset.index = i;
  d.innerHTML = `
    <p class="produit__titre">Produit ${i + 1}</p>
    <label class="champ">Nom <input type="text" name="p-nom" value="${esc(p.nom || "")}" autocomplete="off"></label>
    <label class="champ">Prix HT <span class="champ__unite"><input type="text" inputmode="decimal" name="p-prix" value="${esc(p.prix || "")}" aria-describedby="err-av-produits-${i}-prix" autocomplete="off"><span aria-hidden="true">€</span></span>
      <span class="champ__erreur" id="err-av-produits-${i}-prix" hidden></span></label>
    <label class="champ">Coût variable HT <span class="champ__unite"><input type="text" inputmode="decimal" name="p-cout" value="${esc(p.coutVariable || "")}" aria-describedby="err-av-produits-${i}-coutVariable" autocomplete="off"><span aria-hidden="true">€</span></span>
      <span class="champ__erreur" id="err-av-produits-${i}-coutVariable" hidden></span></label>
    <label class="champ">Volume prévu <input type="text" inputmode="decimal" name="p-volume" value="${esc(p.volumePrevu || "")}" aria-describedby="err-av-produits-${i}-volumePrevu" autocomplete="off">
      <span class="champ__erreur" id="err-av-produits-${i}-volumePrevu" hidden></span></label>
    <button type="button" class="bouton-lien" data-retirer>Retirer<span class="visuellement-cache"> le produit ${i + 1}</span></button>`;
  return d;
}

function renumeroter() {
  [...conteneurProduits.children].forEach((d, i) => {
    const neuf = ligneProduit(i, lireLigne(d));
    conteneurProduits.replaceChild(neuf, d);
  });
  const n = conteneurProduits.children.length;
  document.getElementById("be-ajouter").disabled = n >= MAX_PRODUITS;
  conteneurProduits.querySelectorAll("[data-retirer]").forEach((b) => { b.hidden = n <= 1; });
}

function lireLigne(d) {
  const v = (n) => d.querySelector(`[name="${n}"]`).value;
  return { nom: v("p-nom"), prix: v("p-prix"), coutVariable: v("p-cout"), volumePrevu: v("p-volume") };
}

function remplirProduits(liste) {
  conteneurProduits.innerHTML = "";
  liste.forEach((p, i) => conteneurProduits.appendChild(ligneProduit(i, p)));
  renumeroter();
}

function construireSaison() {
  grilleSaison.innerHTML = MOIS.map((m, i) => `<label class="champ champ--mini">${m}
    <input type="text" inputmode="decimal" name="m${i}" value="1" autocomplete="off"></label>`).join("");
}

// ---------- Lecture du formulaire ----------

function val(nom) {
  const el = form.elements[nom];
  return el ? el.value : "";
}

function lireEntrees() {
  const mode = val("mode");
  const n = (x) => lireNombre(x);
  let produits;
  if (mode === "avance") {
    produits = [...conteneurProduits.children].map((d) => {
      const l = lireLigne(d);
      return { nom: l.nom, prix: n(l.prix), coutVariable: n(l.coutVariable), volumePrevu: n(l.volumePrevu) };
    });
  } else {
    produits = [{ prix: n(val("prix")), coutVariable: n(val("coutVariable")), volumePrevu: n(val("volumePrevu")) }];
  }
  const saisonActive = mode === "avance" && form.elements.saison.checked && val("periode") === "annee";
  const pct = (x) => { const v = n(x); return v == null || Number.isNaN(v) ? 0 : v / 100; };
  return {
    entrees: {
      chargesFixes: n(val("chargesFixes")),
      periode: val("periode"),
      unite: val("unite"),
      produits,
      objectif: n(val("objectif")),
      capacite: n(val("capacite")),
      saisonnalite: saisonActive ? MOIS.map((_, i) => n(val(`m${i}`)) ?? 0) : null,
    },
    variations: mode === "avance" ? {
      pessimiste: { volume: pct(val("pess-volume")), prix: pct(val("pess-prix")), coutVariable: pct(val("pess-cout")) },
      intermediaire: {},
      optimiste: { volume: pct(val("opt-volume")), prix: pct(val("opt-prix")), coutVariable: pct(val("opt-cout")) },
    } : {
      pessimiste: { volume: -0.2, coutVariable: 0.05 }, intermediaire: {}, optimiste: { volume: 0.2 },
    },
    mode,
  };
}

/** Champ vide → null ; on n'affiche pas d'erreur tant que l'utilisateur n'a rien saisi. */
function estVideRequis(e) {
  return e.chargesFixes == null || e.produits.some((p) => p.prix == null || p.coutVariable == null || p.volumePrevu == null);
}

// ---------- Affichage ----------

function afficherErreurs(erreurs) {
  form.querySelectorAll(".champ__erreur").forEach((s) => { s.hidden = true; s.textContent = ""; });
  form.querySelectorAll("[aria-invalid]").forEach((i) => i.removeAttribute("aria-invalid"));
  for (const er of erreurs) {
    const prefixe = val("mode") === "avance" && er.champ.startsWith("produits.") ? "err-av-" : "err-";
    const id = prefixe + er.champ.replace(/\./g, "-");
    const s = document.getElementById(id) || document.getElementById("err-" + er.champ.split(".")[0]);
    if (s) {
      s.hidden = false;
      s.textContent = er.message;
      const champ = form.querySelector(`[aria-describedby="${s.id}"]`);
      if (champ) champ.setAttribute("aria-invalid", "true");
    }
  }
}

function libelleUnite(r) {
  return UNITES[r.output.unite].libelle;
}

function vol(x, r) {
  if (x == null) return "—";
  return UNITES[r.output.unite].divisible ? nombre(x, 2) : nombre(x, 0);
}

function chiffre(titre, valeur, detail = "", classe = "") {
  return `<div class="chiffre ${classe}"><dt>${titre}</dt><dd><span class="chiffre__valeur">${valeur}</span>${detail ? `<span class="chiffre__detail">${detail}</span>` : ""}</dd></div>`;
}

function rendre(r, scenarios, mode) {
  const o = r.output;
  const u = libelleUnite(r);
  const per = PERIODES[o.periode].libelle;
  const h = [];

  // Chiffres clés
  const s = o.seuil;
  h.push('<dl class="chiffres">');
  h.push(chiffre("Seuil de rentabilité", s.atteignable ? `${vol(s.volume, r)} ${u}` : "Non atteignable",
    s.atteignable ? `par ${per}` : "le prix ne couvre pas le coût variable", "chiffre--principal"));
  h.push(chiffre("Chiffre d’affaires au seuil", s.atteignable ? euros(s.ca) : "—", "HT, valeur théorique"));
  h.push(chiffre("Résultat prévu", euros(o.resultatPrevu), `avant impôt, pour ${vol(o.volumeTotalPrevu, r)} ${u}`,
    o.resultatPrevu < 0 ? "chiffre--negatif" : ""));
  if (o.margeSecurite) {
    h.push(chiffre("Marge de sécurité", euros(o.margeSecurite.montant),
      o.margeSecurite.part == null ? "" : `soit ${pourcent(o.margeSecurite.part)} du CA prévu`,
      o.margeSecurite.montant < 0 ? "chiffre--negatif" : ""));
  }
  if (o.objectif) {
    h.push(chiffre(`Pour un résultat de ${euros(o.objectif.montant)}`,
      o.objectif.atteignable ? `${vol(o.objectif.volume, r)} ${u}` : "Non atteignable",
      o.objectif.atteignable ? `soit ${euros(o.objectif.ca)} de CA HT` : ""));
  }
  h.push(chiffre("Contribution par vente", euros(o.contributionMoyenne), `soit ${pourcent(o.tauxContribution)} du prix`));
  h.push("</dl>");

  if (o.capacite) {
    const c = o.capacite;
    h.push(`<p class="message ${c.suffisantePourSeuil ? "message--ok" : "message--alerte"}">${c.suffisantePourSeuil
      ? `Capacité suffisante : le seuil utilise ${pourcent(c.utilisationAuSeuil)} de votre capacité maximale (${vol(c.valeur, r)} ${u}).`
      : `Capacité insuffisante : il faut ${vol(s.volume, r)} ${u} pour atteindre le seuil, pour une capacité de ${vol(c.valeur, r)}.`}
      Résultat maximal possible à pleine capacité : ${euros(c.resultatMaximal)}.</p>`);
  }
  if (r.warnings.length) {
    h.push(`<ul class="messages">${r.warnings.map((w) => `<li class="message message--alerte">${esc(w)}</li>`).join("")}</ul>`);
  }

  // Graphique + alternative textuelle
  const g = donneesGraphique(r);
  h.push(`<figure class="figure"><figcaption>Chiffre d’affaires et coûts totaux selon le volume vendu (par ${per})</figcaption>`);
  h.push(graphiqueDroites(g, {
    titre: s.atteignable
      ? `Graphique : les droites du chiffre d'affaires et des coûts totaux se croisent au seuil de ${vol(s.volumeTheorique, r)} ${u}, soit ${euros(s.ca)}.`
      : "Graphique : la droite du chiffre d'affaires reste sous celle des coûts totaux, aucun seuil n'est atteint.",
    libelleX: `Volume (${u})`, formatX: (x) => nombre(x, 0), formatY: (y) => nombre(y, 0),
  }));
  h.push(`<ul class="legende"><li class="legende__ca">Chiffre d’affaires</li><li class="legende__couts">Coûts totaux</li><li class="legende__fixes">Charges fixes</li></ul>`);
  const pas = [0, 0.25, 0.5, 0.75, 1].map((f) => f * g.xMax);
  if (g.intersection) pas.push(g.intersection.x);
  pas.sort((a, b) => a - b);
  h.push(`<details class="details"><summary>Voir les données du graphique</summary><table class="tableau tableau--compact">
    <thead><tr><th scope="col">Volume</th><th scope="col">Chiffre d’affaires</th><th scope="col">Coûts totaux</th><th scope="col">Résultat</th></tr></thead><tbody>
    ${pas.map((x) => { const ca = o.prixMoyen * x; const ct = o.chargesFixes + o.coutVariableMoyen * x; return `<tr><td>${nombre(x, 2)}</td><td>${euros(ca)}</td><td>${euros(ct)}</td><td>${euros(ca - ct)}</td></tr>`; }).join("")}
    </tbody></table></details></figure>`);

  // Scénarios
  h.push(`<h3 class="resultats__titre">Trois scénarios</h3>`);
  h.push(`<div class="tableau-defile"><table class="tableau tableau--compact"><thead><tr><th scope="col">Scénario</th><th scope="col">Seuil</th><th scope="col">CA au seuil</th><th scope="col">Résultat prévu</th><th scope="col">Marge de sécurité</th></tr></thead><tbody>`);
  for (const [cle, nom] of [["pessimiste", "Pessimiste"], ["intermediaire", "Intermédiaire (vos hypothèses)"], ["optimiste", "Optimiste"]]) {
    const sc = scenarios[cle];
    if (!sc.ok) { h.push(`<tr><th scope="row">${nom}</th><td colspan="4">Variations impossibles avec ces valeurs.</td></tr>`); continue; }
    const so = sc.output;
    h.push(`<tr><th scope="row">${nom}</th><td>${so.seuil.atteignable ? `${vol(so.seuil.volume, sc)} ${u}` : "non atteignable"}</td><td>${so.seuil.atteignable ? euros(so.seuil.ca) : "—"}</td><td>${euros(so.resultatPrevu)}</td><td>${so.margeSecurite ? euros(so.margeSecurite.montant) : "—"}</td></tr>`);
  }
  h.push(`</tbody></table></div>`);
  if (mode !== "avance") h.push(`<p class="note">Variations par défaut : pessimiste −20 % de volume et +5 % de coût variable ; optimiste +20 % de volume. Modifiables en mode avancé.</p>`);

  // Détail par produit
  if (o.produits.length > 1 && s.atteignable) {
    h.push(`<h3 class="resultats__titre">Détail par produit</h3><div class="tableau-defile"><table class="tableau tableau--compact"><thead><tr><th scope="col">Produit</th><th scope="col">Part des ventes</th><th scope="col">Contribution</th><th scope="col">Volume au seuil</th>${o.objectif && o.objectif.atteignable ? '<th scope="col">Volume pour l’objectif</th>' : ""}</tr></thead><tbody>`);
    o.produits.forEach((p, i) => {
      h.push(`<tr><th scope="row">${esc(p.nom)}</th><td>${pourcent(p.part)}</td><td>${euros(p.contribution)}</td><td>${vol(s.parProduit[i].volume, r)}</td>${o.objectif && o.objectif.atteignable ? `<td>${vol(o.objectif.parProduit[i].volume, r)}</td>` : ""}</tr>`);
    });
    h.push(`</tbody></table></div>`);
  }

  // Saisonnalité
  if (o.saisonnalite) {
    const sa = o.saisonnalite;
    h.push(`<h3 class="resultats__titre">Mois par mois</h3><p>${sa.moisPointMort ? `Le résultat cumulé devient positif en <strong>${sa.moisPointMort}</strong>.` : "Le résultat cumulé reste négatif sur l’année."}</p>`);
    h.push(`<div class="tableau-defile"><table class="tableau tableau--compact"><thead><tr><th scope="col">Mois</th><th scope="col">Chiffre d’affaires</th><th scope="col">Résultat du mois</th><th scope="col">Résultat cumulé</th></tr></thead><tbody>${sa.mois.map((m) => `<tr><th scope="row">${m.mois}</th><td>${euros(m.ca)}</td><td>${euros(m.resultat)}</td><td>${euros(m.cumul)}</td></tr>`).join("")}</tbody></table></div>`);
    h.push(`<p class="note">Les charges fixes annuelles sont réparties à parts égales sur les 12 mois.</p>`);
  }

  // Vue annuelle
  if (o.parAn) {
    h.push(`<p class="note">Sur un an, si chaque ${per} est identique : charges fixes ${euros(o.parAn.chargesFixes)}, chiffre d’affaires prévu ${euros(o.parAn.caPrevu)}, résultat prévu ${euros(o.parAn.resultatPrevu)}${o.parAn.caSeuil != null ? `, chiffre d’affaires au seuil ${euros(o.parAn.caSeuil)}` : ""}.</p>`);
  }

  // Comment c'est calculé
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé : formules, étapes et hypothèses</summary>`);
  h.push(`<ol class="etapes">${r.etapes.map((e) => `<li><strong>${FORMULES[e.formule].nom}</strong> <span class="formule">${esc(e.calcul)}</span></li>`).join("")}</ol>`);
  h.push(`<dl class="formules">${r.formulaIds.map((id) => `<div><dt><span class="formule">${FORMULES[id].formule}</span> <span class="formule__id">${id}</span></dt><dd>${FORMULES[id].explication}</dd></div>`).join("")}</dl>`);
  h.push(`<p><strong>Hypothèses du calcul :</strong></p><ul>${r.assumptions.map((a) => `<li>${a}</li>`).join("")}</ul>`);
  h.push(`<p><strong>Limites :</strong> outil pédagogique ; il ne tient compte ni de l’impôt, ni de la TVA, ni des délais de paiement, ni de la trésorerie. Les arrondis affichés sont des arrondis de présentation.</p>`);
  h.push(`<p class="note">Moteur ${VERSION_MOTEUR} · calcul du ${new Date().toLocaleDateString("fr-BE")}</p>`);
  h.push(`</details>`);

  // Rappel des saisies (utile pour le PDF)
  h.push(`<details class="details details--ouvert-impression"><summary>Vos hypothèses saisies</summary><dl class="recap">
    <div><dt>Période</dt><dd>par ${per}</dd></div>
    <div><dt>Charges fixes</dt><dd>${euros(o.chargesFixes)}</dd></div>
    ${o.produits.map((p) => `<div><dt>${esc(p.nom)}</dt><dd>prix ${euros(p.prix)} · coût variable ${euros(p.coutVariable)} · volume prévu ${vol(p.volumePrevu, r)} ${u}</dd></div>`).join("")}
    ${o.objectif ? `<div><dt>Objectif</dt><dd>${euros(o.objectif.montant)}</dd></div>` : ""}
    ${o.capacite ? `<div><dt>Capacité maximale</dt><dd>${vol(o.capacite.valeur, r)} ${u}</dd></div>` : ""}
  </dl></details>`);

  zone.innerHTML = h.join("\n");
  annonce.textContent = s.atteignable
    ? `Seuil de rentabilité : ${vol(s.volume, r)} ${u} par ${per}, soit ${euros(s.ca)} de chiffre d'affaires. Résultat prévu : ${euros(o.resultatPrevu)}.`
    : "Aucun seuil de rentabilité atteignable avec ces hypothèses.";
}

// ---------- Boucle principale ----------

function mettreAJourAffichageMode() {
  const avance = val("mode") === "avance";
  form.querySelectorAll("[data-avance]").forEach((f) => { f.hidden = !avance; });
  form.querySelectorAll("[data-simple]").forEach((f) => { f.hidden = avance; });
  const annuel = val("periode") === "annee";
  form.elements.saison.disabled = !annuel;
  grilleSaison.hidden = !(annuel && form.elements.saison.checked);
  const lib = val("unite") === "heures" ? "par heure" : val("unite") === "clients" ? "par client" : val("unite") === "prestations" ? "par prestation" : "par unité";
  form.querySelectorAll("[data-libelle-unite]").forEach((s) => { s.textContent = lib; });
}

function recalculer() {
  mettreAJourAffichageMode();
  const { entrees, variations, mode } = lireEntrees();
  if (estVideRequis(entrees)) {
    afficherErreurs([]);
    zone.innerHTML = '<p class="note">Les résultats s’affichent ici dès que les charges fixes, le prix, le coût variable et le volume prévu sont renseignés (0 est accepté).</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(entrees);
  if (!r.ok) {
    afficherErreurs(r.erreurs);
    zone.innerHTML = `<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>`;
    annonce.textContent = "Saisie à corriger.";
    return;
  }
  afficherErreurs([]);
  rendre(r, calculerScenarios(entrees, variations), mode);
}

function chargerExemple() {
  for (const [k, v] of Object.entries(EXEMPLE)) {
    if (k === "produits") continue;
    const el = form.elements[k];
    if (!el) continue;
    if (el instanceof RadioNodeList) { [...el].forEach((r) => { r.checked = r.value === v; }); } else el.value = v;
  }
  form.elements.saison.checked = false;
  construireSaison();
  remplirProduits(EXEMPLE.produits);
  recalculer();
}

function toutEffacer() {
  if (!window.confirm("Effacer toutes vos saisies ?")) return;
  form.querySelectorAll('input[type="text"]').forEach((i) => { i.value = ""; });
  form.elements.saison.checked = false;
  construireSaison();
  remplirProduits([{}]);
  recalculer();
}

// Passage du mode simple au mode avancé : le produit simple devient le premier produit.
form.addEventListener("change", (ev) => {
  if (ev.target.name === "mode" && ev.target.value === "avance") {
    const premier = conteneurProduits.children[0];
    if (premier) {
      const l = lireLigne(premier);
      if (!l.prix && !l.coutVariable && !l.volumePrevu) {
        premier.replaceWith(ligneProduit(0, { prix: val("prix"), coutVariable: val("coutVariable"), volumePrevu: val("volumePrevu") }));
        renumeroter();
      }
    }
  }
  recalculer();
});
form.addEventListener("input", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
conteneurProduits.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-retirer]");
  if (!b) return;
  b.closest(".produit").remove();
  renumeroter();
  recalculer();
});
document.getElementById("be-ajouter").addEventListener("click", () => {
  const n = conteneurProduits.children.length;
  if (n >= MAX_PRODUITS) return;
  conteneurProduits.appendChild(ligneProduit(n));
  renumeroter();
  conteneurProduits.lastElementChild.querySelector("input").focus();
});
document.getElementById("be-exemple").addEventListener("click", chargerExemple);
document.getElementById("be-effacer").addEventListener("click", toutEffacer);
document.getElementById("be-pdf").addEventListener("click", () => {
  document.querySelector("[data-impression-date]").textContent =
    `Simulation du ${new Date().toLocaleDateString("fr-BE")} · moteur ${VERSION_MOTEUR} · document pédagogique, non certifié`;
  window.print();
});

chargerExemple();

// Pour le PDF : ouvrir les détails utiles avant l'impression, puis les refermer.
window.addEventListener("beforeprint", () => {
  document.querySelectorAll(".details--ouvert-impression").forEach((d) => {
    d.dataset.etaitOuvert = d.open ? "1" : "";
    d.open = true;
  });
});
window.addEventListener("afterprint", () => {
  document.querySelectorAll(".details--ouvert-impression").forEach((d) => { d.open = d.dataset.etaitOuvert === "1"; });
});
