// Stell’ A-cademy — briques d'interface communes aux simulateurs.
// Aucune donnée n'est enregistrée ni envoyée : tout reste dans la page.
import { euros, nombre, pourcent, lireNombre } from "./format.js";
import { creerPDF, extraireBlocs } from "./pdf.js";

export { euros, nombre, pourcent, lireNombre };

export const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** Valeur brute d'un champ du formulaire. */
export function val(form, nom) {
  const el = form.elements[nom];
  if (!el) return "";
  if (el instanceof RadioNodeList) return el.value;
  if (el.type === "checkbox") return el.checked;
  return el.value;
}

/** Nombre saisi (null si vide, NaN si invalide). */
export function num(form, nom) {
  return lireNombre(val(form, nom));
}

/** Pourcentage saisi → fraction (null si vide). */
export function pct(form, nom) {
  const n = num(form, nom);
  return n == null || Number.isNaN(n) ? n : n / 100;
}

/**
 * Liste de lignes répétables (produits, dépenses, options…).
 * champs : [{ nom, libelle, type: 'nombre'|'texte'|'select'|'case', options?, suffixe?, aide?, defaut? }]
 */
export function listeDynamique({ conteneur, boutonAjouter, champs, max = 10, min = 1, titre = (i) => `Ligne ${i + 1}`, prefixeErreur, onChange }) {
  function ligne(i, valeurs = {}) {
    const d = document.createElement("div");
    d.className = "produit";
    d.innerHTML = `<p class="produit__titre">${esc(titre(i))}</p>` + champs.map((c) => {
      const v = valeurs[c.nom] ?? c.defaut ?? "";
      const idErr = `${prefixeErreur}-${i}-${c.nom}`;
      if (c.type === "select") {
        return `<label class="champ">${esc(c.libelle)}<select name="${c.nom}">${c.options.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(v) ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
      }
      if (c.type === "case") {
        return `<label class="case"><input type="checkbox" name="${c.nom}"${v === true || v === "1" ? " checked" : ""}> ${esc(c.libelle)}</label>`;
      }
      const input = `<input type="${c.type === "date" ? "date" : "text"}" ${c.type === "nombre" ? 'inputmode="decimal"' : ""} name="${c.nom}" value="${esc(v)}" aria-describedby="${idErr}" autocomplete="off">`;
      return `<label class="champ">${esc(c.libelle)}${c.aide ? ` <span class="champ__aide">${esc(c.aide)}</span>` : ""}
        ${c.suffixe ? `<span class="champ__unite">${input}<span aria-hidden="true">${esc(c.suffixe)}</span></span>` : input}
        <span class="champ__erreur" id="${idErr}" hidden></span></label>`;
    }).join("") + `<button type="button" class="bouton-lien" data-retirer>Retirer<span class="visuellement-cache"> ${esc(titre(i))}</span></button>`;
    return d;
  }
  function lireLigne(d) {
    const o = {};
    for (const c of champs) {
      const el = d.querySelector(`[name="${c.nom}"]`);
      o[c.nom] = c.type === "case" ? el.checked : el.value;
    }
    return o;
  }
  function etat() {
    const n = conteneur.children.length;
    if (boutonAjouter) boutonAjouter.disabled = n >= max;
    conteneur.querySelectorAll("[data-retirer]").forEach((b) => { b.hidden = n <= min; });
  }
  function remplir(liste) {
    conteneur.innerHTML = "";
    (liste.length ? liste : (min > 0 ? [{}] : [])).slice(0, max).forEach((v, i) => conteneur.appendChild(ligne(i, v)));
    etat();
  }
  function renumeroter() {
    const valeurs = lire();
    remplir(valeurs);
  }
  function lire() {
    return [...conteneur.children].map(lireLigne);
  }
  conteneur.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-retirer]");
    if (!b) return;
    b.closest(".produit").remove();
    renumeroter();
    onChange && onChange();
  });
  if (boutonAjouter) {
    boutonAjouter.addEventListener("click", () => {
      const n = conteneur.children.length;
      if (n >= max) return;
      conteneur.appendChild(ligne(n));
      etat();
      conteneur.lastElementChild.querySelector("input, select").focus();
      onChange && onChange();
    });
  }
  const api = { remplir, lire, nombre: () => conteneur.children.length };
  // Permet à « Enregistrer dans mon espace » de sauvegarder et de reprendre les lignes de la liste.
  conteneur.dataset.liste = "";
  conteneur.stellListe = api;
  return api;
}

/**
 * Affiche les erreurs du moteur à côté des champs.
 * resoudre(champ) → id de l'élément d'erreur (ou null : l'erreur va dans la zone générale).
 */
export function afficherErreurs(form, erreurs, resoudre, zoneGenerale) {
  form.querySelectorAll(".champ__erreur").forEach((s) => { s.hidden = true; s.textContent = ""; });
  form.querySelectorAll("[aria-invalid]").forEach((i) => i.removeAttribute("aria-invalid"));
  const generales = [];
  for (const er of erreurs) {
    const id = resoudre(er.champ);
    const s = id && document.getElementById(id);
    if (s) {
      s.hidden = false;
      s.textContent = er.message;
      const champ = form.querySelector(`[aria-describedby~="${s.id}"]`);
      if (champ) champ.setAttribute("aria-invalid", "true");
    } else {
      generales.push(er.message);
    }
  }
  if (zoneGenerale) {
    zoneGenerale.hidden = generales.length === 0;
    zoneGenerale.innerHTML = generales.map(esc).join("<br>");
  }
}

/** Carte de chiffre clé. */
export function chiffre(titre, valeur, detail = "", classe = "") {
  return `<div class="chiffre ${classe}"><dt>${titre}</dt><dd><span class="chiffre__valeur">${valeur}</span>${detail ? `<span class="chiffre__detail">${detail}</span>` : ""}</dd></div>`;
}

export function chiffres(cartes) {
  return `<dl class="chiffres">${cartes.join("")}</dl>`;
}

/** Tableau compact accessible. lignes : tableaux de cellules ; la 1re cellule est l'en-tête de ligne. */
export function tableau(entetes, lignes, { pied } = {}) {
  return `<div class="tableau-defile"><table class="tableau tableau--compact"><thead><tr>${entetes.map((e) => `<th scope="col">${e}</th>`).join("")}</tr></thead><tbody>${
    lignes.map((l) => `<tr>${l.map((c, i) => i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`).join("")}</tr>`).join("")
  }</tbody>${pied ? `<tfoot><tr>${pied.map((c, i) => i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`).join("")}</tr></tfoot>` : ""}</table></div>`;
}

export function messages(liste, type = "alerte") {
  if (!liste || !liste.length) return "";
  return `<ul class="messages">${liste.map((w) => `<li class="message message--${type}">${esc(w)}</li>`).join("")}</ul>`;
}

/** Barres horizontales accessibles (répartition). valeurs : [{ libelle, valeur }] */
export function barres(valeurs, format = euros, titre = "") {
  const max = Math.max(...valeurs.map((v) => Math.abs(v.valeur)), 0);
  return `<figure class="figure">${titre ? `<figcaption>${esc(titre)}</figcaption>` : ""}<ul class="barres">${valeurs.map((v) => {
    const l = max > 0 ? Math.round((Math.abs(v.valeur) / max) * 100) : 0;
    return `<li><span class="barres__libelle">${esc(v.libelle)}</span><span class="barres__piste" aria-hidden="true"><span class="barres__barre${v.valeur < 0 ? " barres__barre--negatif" : ""}${v.classe ? " " + v.classe : ""}" style="width:${l}%"></span></span><span class="barres__valeur">${format(v.valeur)}</span></li>`;
  }).join("")}</ul></figure>`;
}

/** Bloc « Comment c'est calculé » : étapes, formules, hypothèses, limites, version. */
export function blocCalcul(r, FORMULES, limites, version) {
  return `<details class="details details--ouvert-impression"><summary>Comment c’est calculé : formules, étapes et hypothèses</summary>
    ${r.etapes && r.etapes.length ? `<ol class="etapes">${r.etapes.map((e) => `<li><strong>${esc(FORMULES[e.formule].nom)}</strong> <span class="formule">${esc(e.calcul)}</span></li>`).join("")}</ol>` : ""}
    <dl class="formules">${r.formulaIds.map((id) => `<div><dt><span class="formule">${esc(FORMULES[id].formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl>
    <p><strong>Hypothèses du calcul :</strong></p><ul>${r.assumptions.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>
    <p><strong>Limites :</strong> ${esc(limites)}</p>
    <p class="note">Moteur ${esc(version)} · calcul du ${new Date().toLocaleDateString("fr-BE")}</p>
  </details>`;
}

/**
 * Bouton « Télécharger le PDF » : crée un vrai fichier PDF sur l'appareil (aucun envoi).
 * Un éventuel bouton #imprimer garde l'impression classique, avec les détails ouverts.
 */
/** Vrai quand la page est affichée dans un cadre (aperçu Claude) : téléchargement direct et impression y sont bloqués. */
const dansApercu = () => { try { return window.self !== window.top; } catch { return true; } };
// Aperçu Claude : téléchargements autorisés par la plateforme (capacité « downloads »), chargés en avance.
let telechargements = null;
try { if (dansApercu() && window.claude && typeof window.claude.use === "function") window.claude.use("downloads").then((d) => { telechargements = d; }).catch(() => {}); } catch { /* hors aperçu */ }
/** Affiche, sous les boutons, un message (remplace le précédent). */
function avisApercu(bouton, texte) {
  const zone = bouton.closest(".actions") || bouton.parentElement;
  if (!zone) return;
  let p = zone.nextElementSibling;
  if (!p || !p.classList.contains("avis-apercu")) {
    p = document.createElement("p");
    p.className = "message avis-apercu sans-impression";
    p.setAttribute("role", "status");
    zone.insertAdjacentElement("afterend", p);
  }
  p.textContent = texte;
}
const AVIS_BLOQUE = "Le téléchargement du PDF et l’impression ne sont pas disponibles dans cet aperçu. Ils fonctionneront normalement une fois le site en ligne à son adresse.";

/**
 * Enregistre un fichier généré (agenda .ics, tableur .csv…). Dans l'aperçu Claude, passe par la plateforme ;
 * ailleurs, téléchargement classique. message(texte) affiche le résultat près du bouton.
 */
export function enregistrerFichier(nom, contenu, type, message = () => {}) {
  if (dansApercu()) {
    // Formats acceptés par la plateforme dans l'aperçu (l'agenda .ics n'en fait pas partie).
    const ext = (nom.split(".").pop() || "").toLowerCase();
    if (!["pdf", "csv", "txt", "json", "md", "xlsx", "docx", "html", "zip", "png", "jpg", "svg"].includes(ext)) {
      message(ext === "ics" ? "L’export vers l’agenda n’est pas disponible dans l’aperçu Claude : utilisez l’export Excel (CSV) ou le PDF. Il fonctionnera normalement une fois le site en ligne à son adresse." : "Ce format n’est pas disponible dans l’aperçu Claude.");
      return;
    }
    if (!telechargements) { message(AVIS_BLOQUE.replace("du PDF et l’impression ne sont pas disponibles", "de fichiers n’est pas disponible").replace("Ils fonctionneront", "Il fonctionnera")); return; }
    telechargements.save({ filename: nom, data: new Blob([contenu], { type }) })
      .then(() => message("Fichier enregistré."))
      .catch((e) => { if (e && e.code === "declined") return; message(e && e.code === "host_unavailable" ? "Cette application ne permet pas d’enregistrer de fichier : ouvrez le site dans un navigateur." : "L’enregistrement n’a pas pu se faire ici."); });
    return;
  }
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  message("Fichier téléchargé.");
}

export function brancherPDF(bouton, nomOutil, version, { zones = ["res"], imprimer: idImprimer = "imprimer", entete = null } = {}) {
  const dateFR = () => new Date().toLocaleDateString("fr-BE");
  // Tout se fait sans attente dans le clic : Safari (iPad, iPhone) n'autorise un téléchargement
  // ou un nouvel onglet que pendant le geste de l'utilisateur.
  const produire = () => {
    const elements = zones.map((id) => document.getElementById(id)).filter((el) => el && !el.hidden);
    const avert = document.querySelector(".outil__resultats > .avertissement, #resultats > .avertissement");
    const octets = creerPDF({
      titre: nomOutil,
      date: dateFR(),
      // La mention « outil pédagogique et informatif » figure uniquement en pied de page.
      entete: entete ? [...entete] : [],
      blocs: elements.flatMap((el) => extraireBlocs(el)),
      pied: avert ? avert.textContent.replace(/\s+/g, " ").trim() : "Outil pédagogique et informatif.",
    });
    const slug = nomOutil.replace(/^Stell’\s*/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const nomFichier = `stell-${slug}-${new Date().toISOString().slice(0, 10)}.pdf`;
    return { nomFichier, fichier: new Blob([octets], { type: "application/pdf" }) };
  };
  /** Dans l'aperçu Claude : passe par la plateforme (confirmation, puis enregistrement ou menu Partager). */
  const enregistrerApercu = (source, apres = "") => {
    const { nomFichier, fichier } = produire();
    const annonce = document.getElementById("annonce");
    telechargements.save({ filename: nomFichier, data: fichier })
      .then(() => { avisApercu(source, "PDF enregistré." + apres); if (annonce) annonce.textContent = "PDF enregistré."; })
      .catch((e) => {
        const code = e && e.code;
        if (code === "declined") return;
        if (code === "rate_limited") return avisApercu(source, "Une demande d’enregistrement est déjà ouverte : répondez-y, puis réessayez.");
        if (code === "host_unavailable") return avisApercu(source, "Cette application ne permet pas d’enregistrer de fichier : ouvrez le site dans un navigateur ou sur un ordinateur.");
        avisApercu(source, AVIS_BLOQUE);
      });
  };
  bouton.addEventListener("click", () => {
    if (dansApercu()) {
      if (telechargements) return enregistrerApercu(bouton);
      avisApercu(bouton, AVIS_BLOQUE);
    }
    const { nomFichier, fichier } = produire();
    const url = URL.createObjectURL(fichier);
    const annonce = document.getElementById("annonce");
    const telechargerLien = () => {
      const a = Object.assign(document.createElement("a"), { href: url, download: nomFichier, rel: "noopener" });
      document.body.appendChild(a); a.click(); a.remove();
      if (annonce) annonce.textContent = "PDF téléchargé.";
    };
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    // iPad / iPhone (et tablettes) : menu « Partager » du système (Enregistrer dans Fichiers, Mail, AirDrop…).
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const pdfFichier = typeof File === "function" ? new File([fichier], nomFichier, { type: "application/pdf" }) : null;
    if (ios && pdfFichier && navigator.canShare && navigator.canShare({ files: [pdfFichier] })) {
      navigator.share({ files: [pdfFichier], title: nomOutil })
        .then(() => { if (annonce) annonce.textContent = "PDF partagé."; })
        .catch((e) => { if (e && e.name !== "AbortError") { const o = window.open(url, "_blank"); if (!o) telechargerLien(); } });
      return;
    }
    if (ios) { const o = window.open(url, "_blank"); if (o) { if (annonce) annonce.textContent = "PDF ouvert dans un nouvel onglet."; return; } }
    telechargerLien();
  });
  const imprimer = document.getElementById(idImprimer);
  if (imprimer) imprimer.addEventListener("click", () => {
    if (dansApercu()) {
      // L'impression directe est bloquée dans l'aperçu : on propose le PDF, à imprimer ensuite.
      if (telechargements) return enregistrerApercu(imprimer, " L’impression directe n’est pas disponible dans cet aperçu : ouvrez ce PDF pour l’imprimer.");
      avisApercu(imprimer, AVIS_BLOQUE);
    }
    const d = document.querySelector("[data-impression-date]");
    if (d) d.textContent = dateFR();
    window.print();
  });
  window.addEventListener("beforeprint", () => {
    document.querySelectorAll(".details--ouvert-impression").forEach((x) => { x.dataset.etaitOuvert = x.open ? "1" : ""; x.open = true; });
  });
  window.addEventListener("afterprint", () => {
    document.querySelectorAll(".details--ouvert-impression").forEach((x) => { x.open = x.dataset.etaitOuvert === "1"; });
  });
}

/** Remplit des champs simples à partir d'un objet { nom: valeur }. */
export function remplirChamps(form, valeurs) {
  for (const [k, v] of Object.entries(valeurs)) {
    const el = form.elements[k];
    if (!el) continue;
    if (el instanceof RadioNodeList) [...el].forEach((r) => { r.checked = r.value === v; });
    else if (el.type === "checkbox") el.checked = !!v;
    else el.value = v;
  }
}

/** Efface toutes les saisies texte après confirmation. */
export function confirmerEffacement() {
  // Dans l'aperçu Claude, les fenêtres de confirmation sont bloquées : on efface directement.
  if (dansApercu()) return true;
  return window.confirm("Effacer toutes vos saisies ?");
}
