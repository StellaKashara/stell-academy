// Espace admin : vue d’ensemble, sessions (inscrits, paiements, modification), adhésions, comptes,
// personnes ayant accepté d’être recontactées. Réservé à l’administratrice (vérifié par la base).
import { estConfigure } from "./config.js";
import { PROFILS, FORMULES, libelleDate, libellePrix, libelleDomaine } from "./logique.js";
import { POINTS, NIVEAUX } from "./bien-etre.js";
import {
  finAdhesion, aujourdhui, nomCompte, inscritsDe, resume, verifierSession, idSession, csv,
  STATUT_PAIEMENT, STATUT_ADHESION, STATUT_DEMANDE, SORTE_DEMANDE, libelleRemplissage,
} from "./admin-logique.js";
import { adminSupabase, adminDemo } from "./admin-service.js";

const $ = (sel, racine = document) => racine.querySelector(sel);
const $$ = (sel, racine = document) => [...racine.querySelectorAll(sel)];
const apercu = $("[data-admin-config]")?.dataset.apercu === "1";
const NB = "\u00a0";
const NOMS_POLES = {
  1: "Formation & Coaching", 2: "Réseautage & Mise en relation", 3: "Comptabilité, Fiscalité & Entrepreneuriat",
  4: "Project & Facility Management", 5: "Image & Créativité", 6: "Digitalisation & IA",
};

function h(balise, attributs = {}, ...enfants) {
  const el = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(attributs)) {
    if (valeur == null || valeur === false) continue;
    if (cle.startsWith("on")) el.addEventListener(cle.slice(2), valeur);
    else el.setAttribute(cle, valeur === true ? "" : valeur);
  }
  for (const enfant of enfants.flat()) {
    if (enfant == null || enfant === false) continue;
    el.append(enfant instanceof Node ? enfant : document.createTextNode(String(enfant)));
  }
  return el;
}

const dateCourte = (iso) => {
  if (!iso) return "—";
  const [a, m, j] = iso.slice(0, 10).split("-").map(Number);
  return `${String(j).padStart(2, "0")}/${String(m).padStart(2, "0")}/${a}`;
};

const sessionsPage = (() => {
  try { return JSON.parse($("#sessions-donnees")?.textContent || "[]"); } catch { return []; }
})();

let service = null;
let donnees = null;
const ouvertes = new Set();

function montrer(etat) {
  $$("[data-etat]").forEach((b) => { b.hidden = b.dataset.etat !== etat; });
}

function erreur(message) {
  const el = $("[data-erreur-admin]");
  el.textContent = message || "";
  el.hidden = !message;
  if (message) el.scrollIntoView({ block: "nearest" });
}

/** Exécute une modification, recharge les données et réaffiche (en gardant l’onglet et les sessions ouvertes). */
async function agir(bouton, action) {
  erreur("");
  if (bouton) bouton.disabled = true;
  try {
    await action();
    await charger();
  } catch (e) {
    console.error(e);
    erreur(String(e?.code) === "23505"
      ? "Cette session existe déjà (même date, même pôle, même titre)."
      : "La modification n’a pas pu être enregistrée. Vérifiez votre connexion et réessayez.");
    if (bouton) bouton.disabled = false;
  }
}

function telecharger(nom, contenu) {
  const url = URL.createObjectURL(new Blob([contenu], { type: "text/csv;charset=utf-8" }));
  const a = h("a", { href: url, download: nom });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const comptesParId = () => Object.fromEntries(donnees.comptes.map((c) => [c.id, c]));
const libelleProfil = (c) => (c?.profil ? PROFILS[c.profil] || c.profil : "Profil à compléter");

// --- Vue d’ensemble ------------------------------------------------------------------------------
function panneauApercu() {
  const r = resume(donnees);
  const jour = aujourdhui();
  const dans14 = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const proches = donnees.sessions.filter((s) => s.date >= jour && s.date <= dans14);
  const tuile = (chiffre, libelle, onglet) => h("button", { class: "admin__tuile", type: "button", onclick: () => ouvrirOnglet(onglet) },
    h("span", { class: "admin__chiffre" }, chiffre), h("span", {}, libelle));
  const afaire = [];
  if (r.demandesNouvelles) afaire.push(h("li", {}, `${r.demandesNouvelles} nouvelle${r.demandesNouvelles > 1 ? "s" : ""} demande${r.demandesNouvelles > 1 ? "s" : ""}`, " · ", h("button", { class: "bouton-lien", type: "button", onclick: () => ouvrirOnglet("demandes") }, "Voir")));
  if (r.adhesionsEnAttente) afaire.push(h("li", {}, `${r.adhesionsEnAttente} demande${r.adhesionsEnAttente > 1 ? "s" : ""} d’adhésion à valider`, " · ", h("button", { class: "bouton-lien", type: "button", onclick: () => ouvrirOnglet("adhesions") }, "Voir")));
  if (r.aPayer) afaire.push(h("li", {}, `${r.aPayer} inscription${r.aPayer > 1 ? "s" : ""} à encaisser (${libellePrix(r.montantAPayer)})`, " · ", h("button", { class: "bouton-lien", type: "button", onclick: () => ouvrirOnglet("sessions") }, "Voir")));
  return [
    h("div", { class: "admin__tuiles" },
      tuile(r.comptes, `comptes (${r.nouveaux7j} cette semaine)`, "comptes"),
      tuile(r.inscriptionsAVenir, "inscriptions aux sessions à venir", "sessions"),
      tuile(libellePrix(r.montantAPayer), "à encaisser", "sessions"),
      tuile(r.membresActifs, "membres actifs", "adhesions")),
    h("section", { class: "admin__bloc" }, h("h2", {}, "À ", h("em", {}, "faire.")),
      afaire.length ? h("ul", { class: "admin__liste" }, afaire) : h("p", { class: "note" }, "Rien en attente pour l’instant.")),
    h("section", { class: "admin__bloc" }, h("h2", {}, "Dans les ", h("em", {}, "15 prochains jours.")),
      proches.length
        ? h("ul", { class: "admin__liste" }, proches.map((s) => {
          const n = inscritsDe(s.id, donnees.inscriptions, {}).length;
          return h("li", {}, h("strong", {}, s.titre), ` — ${libelleDate(s)} · ${libelleRemplissage(n, s.places)}`);
        }))
        : h("p", { class: "note" }, "Aucune session dans les 15 prochains jours.")),
    h("p", { class: "note" }, "Les dates, prix et places que vous modifiez ici se mettent à jour automatiquement sur les pages des pôles et dans « Mon espace »."),
  ];
}

// --- Sessions --------------------------------------------------------------------------------------
const CHAMPS_SESSION = [
  ["titre", "Titre", "text"], ["format", "Format (atelier collectif, rencontre…)", "text"], ["lieu", "Lieu", "text"],
  ["jour", "Date", "date"], ["debut", "Début", "time"], ["fin", "Fin", "time"], ["places", "Places", "number"],
  ["prix", "Prix (€)", "text"], ["prix_membre", "Prix membres (€, vide si aucun)", "text"], ["prix_etudiant", "Prix étudiants (€, vide si aucun)", "text"],
];

function formulaireSession(s, { nouvelle = false, surFin }) {
  const valeur = (cle) => {
    if (!s) return cle === "places" ? "12" : "";
    if (cle === "jour") return s.date;
    const v = s[cle];
    return v == null ? "" : String(v).replace(".", ",");
  };
  const champs = CHAMPS_SESSION.map(([cle, libelle, type]) => h("label", { class: "champ" }, libelle,
    h("input", { type, name: cle, value: valeur(cle), inputmode: type === "text" && cle.startsWith("prix") ? "decimal" : null, min: type === "number" ? "0" : null, step: type === "number" ? "1" : null }),
    h("span", { class: "champ__erreur", "data-erreur": cle, hidden: true })));
  const pole = nouvelle ? h("label", { class: "champ" }, "Pôle",
    h("select", { name: "pole" }, h("option", { value: "" }, "Choisissez…"),
      Object.entries(NOMS_POLES).map(([n, nom]) => h("option", { value: n }, `${n} · ${nom}`))),
    h("span", { class: "champ__erreur", "data-erreur": "pole", hidden: true })) : null;
  const form = h("form", { class: "formulaire admin__form", novalidate: true },
    pole, h("div", { class: "admin__champs" }, champs),
    h("label", { class: "case" }, h("input", { type: "checkbox", name: "publiee", checked: !s || s.publiee !== false }),
      h("span", {}, "Visible sur le site (décochez pour masquer la session sans la supprimer)")),
    h("div", { class: "formulaire__pied" },
      h("button", { class: "bouton bouton--trait", type: "button", onclick: surFin }, "Annuler"),
      h("button", { class: "bouton bouton--plein", type: "submit" }, nouvelle ? "Ajouter la session" : "Enregistrer")));
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const v = Object.fromEntries(new FormData(form));
    v.publiee = form.publiee.checked;
    if (!nouvelle) delete v.pole;
    const { erreurs, ligne } = verifierSession(v);
    $$("[data-erreur]", form).forEach((el) => { el.textContent = erreurs[el.dataset.erreur] || ""; el.hidden = !erreurs[el.dataset.erreur]; });
    if (Object.keys(erreurs).length) return;
    const bouton = form.querySelector("[type=submit]");
    agir(bouton, async () => {
      if (nouvelle) {
        ligne.id = idSession(ligne);
        await service.creerSession(ligne);
        ouvertes.add(ligne.id);
      } else {
        await service.majSession(s.id, ligne);
      }
    });
  });
  return form;
}

function ligneInscrit(i) {
  const c = i.compte;
  const select = h("select", { "aria-label": `Paiement de ${nomCompte(c)}`, onchange: (ev) => agir(ev.target, () => service.majInscription(i.id, { paiement: ev.target.value })) },
    Object.entries(STATUT_PAIEMENT).map(([v, l]) => h("option", { value: v, selected: v === i.paiement }, l)));
  const annuler = h("button", { class: "bouton-lien", type: "button" }, "Annuler l’inscription");
  annuler.addEventListener("click", () => {
    if (annuler.dataset.confirmer) {
      agir(annuler, () => service.majInscription(i.id, { statut: "annulee" }));
    } else {
      annuler.dataset.confirmer = "1";
      annuler.textContent = "Confirmer l’annulation ?";
    }
  });
  return h("tr", {},
    h("td", {}, h("strong", {}, nomCompte(c)), h("br"), h("span", { class: "note" }, libelleProfil(c))),
    h("td", {}, c?.email ? h("a", { href: `mailto:${c.email}` }, c.email) : "—", c?.telephone ? [h("br"), h("a", { href: `tel:${c.telephone.replace(/\s/g, "")}` }, c.telephone)] : null),
    h("td", {}, libellePrix(Number(i.montant))),
    h("td", {}, select),
    h("td", {}, annuler));
}

function carteSessionAdmin(s) {
  const inscrits = inscritsDe(s.id, donnees.inscriptions, comptesParId());
  const passee = s.date < aujourdhui();
  const details = h("details", { class: "admin__session", open: ouvertes.has(s.id) || null });
  details.addEventListener("toggle", () => { if (details.open) ouvertes.add(s.id); else ouvertes.delete(s.id); });
  const emails = inscrits.map((i) => i.compte?.email).filter(Boolean);
  const zoneForm = h("div", {});
  const modifier = h("button", { class: "bouton bouton--trait", type: "button" }, "Modifier la session");
  modifier.addEventListener("click", () => {
    zoneForm.replaceChildren(formulaireSession(s, { surFin: () => { zoneForm.replaceChildren(); modifier.hidden = false; } }));
    modifier.hidden = true;
  });
  details.append(
    h("summary", {},
      h("span", { class: "admin__session-date" }, dateCourte(s.date)),
      h("span", { class: "admin__session-titre" }, h("strong", {}, s.titre), h("br"), h("span", { class: "note" }, `Pôle ${s.pole} · ${s.format}`)),
      h("span", { class: "pastille" }, libelleRemplissage(inscrits.length, s.places)),
      s.publiee === false ? h("span", { class: "pastille pastille--en-attente" }, "Masquée") : null,
      passee ? h("span", { class: "pastille" }, "Passée") : null),
    h("div", { class: "admin__session-corps" },
      h("p", { class: "note" }, `${libelleDate(s)} · ${s.lieu || "lieu à préciser"} · ${libellePrix(s.prix)}`,
        s.prix_membre != null ? ` · membres ${libellePrix(s.prix_membre)}` : "", s.prix_etudiant != null ? ` · étudiants ${libellePrix(s.prix_etudiant)}` : ""),
      inscrits.length
        ? h("div", { class: "tableau-defile" }, h("table", { class: "tableau tableau--compact admin__table" },
          h("thead", {}, h("tr", {}, ["Personne", "Contact", "Montant", "Paiement", ""].map((t) => h("th", { scope: "col" }, t)))),
          h("tbody", {}, inscrits.map(ligneInscrit))))
        : h("p", { class: "note" }, "Aucun inscrit pour l’instant."),
      h("div", { class: "espace__actions" },
        emails.length ? h("a", { class: "bouton bouton--trait", href: `mailto:contact@stellacademy.com?bcc=${emails.map(encodeURIComponent).join(",")}&subject=${encodeURIComponent(s.titre)}` }, "Écrire aux inscrits") : null,
        modifier),
      zoneForm));
  return details;
}

function panneauSessions() {
  const zoneNouvelle = h("div", {});
  const ajouter = h("button", { class: "bouton bouton--plein", type: "button" }, "+ Ajouter une session");
  ajouter.addEventListener("click", () => {
    zoneNouvelle.replaceChildren(h("div", { class: "espace__carte" }, h("h2", {}, "Nouvelle ", h("em", {}, "session.")),
      formulaireSession(null, { nouvelle: true, surFin: () => { zoneNouvelle.replaceChildren(); ajouter.hidden = false; } })));
    ajouter.hidden = true;
  });
  const jour = aujourdhui();
  const aVenir = donnees.sessions.filter((s) => s.date >= jour);
  const passees = donnees.sessions.filter((s) => s.date < jour).reverse();
  return [
    h("div", { class: "espace__actions" }, ajouter),
    zoneNouvelle,
    h("p", { class: "note" }, "Touchez une session pour voir les inscrits, noter les paiements ou la modifier."),
    aVenir.length ? aVenir.map(carteSessionAdmin) : h("p", { class: "note" }, "Aucune session à venir."),
    passees.length ? h("details", { class: "admin__archives" }, h("summary", {}, `Sessions passées (${passees.length})`), passees.map(carteSessionAdmin)) : null,
  ];
}

// --- Demandes (formulaires du site) ---------------------------------------------------------------
let filtreDemandes = "a-traiter";

function carteDemande(d) {
  const statut = h("select", { "aria-label": `Statut de la demande de ${d.nom}`, onchange: (ev) => agir(ev.target, () => service.majDemande(d.id, { statut: ev.target.value })) },
    Object.entries(STATUT_DEMANDE).map(([v, l]) => h("option", { value: v, selected: v === d.statut }, l)));
  const note = h("textarea", { rows: "2", maxlength: "5000", placeholder: "Note pour vous (rappel, rendez-vous fixé…)" }, d.note_admin || "");
  const sujet = `Votre demande${d.outil ? ` sur ${d.outil}` : ""} — Stell’ A-cademy`;
  const corps = `Bonjour ${d.nom.split(" ")[0]},\n\nMerci pour votre message.\n\n\n\n— Votre message —\n${d.message}`;
  return h("article", { class: `espace__carte admin__demande${d.statut === "nouvelle" ? " admin__demande--nouvelle" : ""}` },
    h("p", { class: "surtitre" }, `${dateCourte(d.cree_le)} · ${SORTE_DEMANDE[d.sorte] || d.sorte}`,
      d.pole && d.pole !== "autre" ? ` · Pôle ${d.pole}` : ""),
    h("h3", {}, d.nom, d.statut === "nouvelle" ? h("span", { class: "pastille" }, "Nouvelle") : null),
    h("p", {}, h("a", { href: `mailto:${d.email}` }, d.email), d.activite ? [h("br"), h("span", { class: "note" }, d.activite)] : null),
    d.outil ? h("p", {}, h("strong", {}, "Outil : "), d.outil) : null,
    h("p", { class: "admin__message" }, d.message),
    h("div", { class: "admin__demande-pied" },
      h("label", { class: "champ" }, "Statut", statut),
      h("label", { class: "champ" }, "Note interne", note)),
    h("div", { class: "espace__actions" },
      h("a", { class: "bouton bouton--plein", href: `mailto:${d.email}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`,
        onclick: () => { if (d.statut === "nouvelle") service.majDemande(d.id, { statut: "en_cours" }).then(charger).catch(() => {}); } }, "Répondre par e-mail"),
      h("button", { class: "bouton bouton--trait", type: "button", onclick: (ev) => agir(ev.target, () => service.majDemande(d.id, { note_admin: note.value.trim() || null })) }, "Enregistrer la note"),
      d.statut !== "traitee" ? h("button", { class: "bouton-lien", type: "button", onclick: (ev) => agir(ev.target, () => service.majDemande(d.id, { statut: "traitee" })) }, "Marquer comme traitée") : null));
}

function panneauDemandes() {
  const toutes = donnees.demandes || [];
  const liste = filtreDemandes === "a-traiter" ? toutes.filter((d) => d.statut !== "traitee") : toutes;
  const filtre = (valeur, libelle) => h("label", {}, h("input", { type: "radio", name: "filtre-demandes", value: valeur, checked: filtreDemandes === valeur,
    onchange: () => { filtreDemandes = valeur; afficher(); } }), h("span", {}, libelle));
  return [
    h("p", { class: "note" }, "Tous les messages envoyés depuis le site : contact, devis, consultation et questions sur les outils. « Répondre par e-mail » ouvre votre messagerie avec un brouillon et passe la demande « En cours »."),
    h("fieldset", { class: "segment" }, h("legend", { class: "visuellement-cache" }, "Afficher"),
      h("span", {}, filtre("a-traiter", `À traiter (${toutes.filter((d) => d.statut !== "traitee").length})`), filtre("toutes", `Toutes (${toutes.length})`))),
    liste.length ? h("div", { class: "admin__cartes admin__cartes--larges" }, liste.map(carteDemande)) : h("p", { class: "note" }, "Aucune demande à traiter. 🎉"),
  ];
}

// --- Adhésions -------------------------------------------------------------------------------------
function panneauAdhesions() {
  const parId = comptesParId();
  const jour = aujourdhui();
  const attente = donnees.adhesions.filter((a) => a.statut === "demandee");
  const actives = donnees.adhesions.filter((a) => a.statut === "active");
  const prix = (a) => FORMULES[a.formule]?.[a.rythme];
  const carte = (a) => {
    const c = parId[a.utilisateur];
    const valider = h("button", { class: "bouton bouton--plein", type: "button", onclick: (ev) => agir(ev.target, () => service.majAdhesion(a.id, { statut: "active", paiement: "paye", debut: jour, fin: finAdhesion(jour, a.rythme) })) }, "Paiement reçu : activer");
    const offrir = h("button", { class: "bouton bouton--trait", type: "button", onclick: (ev) => agir(ev.target, () => service.majAdhesion(a.id, { statut: "active", paiement: "offert", debut: jour, fin: finAdhesion(jour, a.rythme) })) }, "Offrir");
    const refuser = h("button", { class: "bouton-lien", type: "button" }, "Refuser la demande");
    refuser.addEventListener("click", () => {
      if (refuser.dataset.confirmer) agir(refuser, () => service.majAdhesion(a.id, { statut: "annulee" }));
      else { refuser.dataset.confirmer = "1"; refuser.textContent = "Confirmer le refus ?"; }
    });
    return h("article", { class: "espace__carte admin__adhesion" },
      h("p", { class: "surtitre" }, `Demandée le ${dateCourte(a.cree_le)}`),
      h("h3", {}, nomCompte(c)),
      h("p", {}, `${FORMULES[a.formule]?.nom || a.formule} · ${a.rythme === "mensuel" ? "mensuel" : "annuel"} · ${prix(a) != null ? libellePrix(prix(a)) : "—"}`,
        h("br"), c?.email ? h("a", { href: `mailto:${c.email}` }, c.email) : "—"),
      h("p", { class: "note" }, `Une fois activée : membre jusqu’au ${dateCourte(finAdhesion(jour, a.rythme))}.`),
      h("div", { class: "espace__actions" }, valider, offrir, refuser));
  };
  const ligneActive = (a) => {
    const c = parId[a.utilisateur];
    const finir = h("button", { class: "bouton-lien", type: "button" }, "Mettre fin");
    finir.addEventListener("click", () => {
      if (finir.dataset.confirmer) agir(finir, () => service.majAdhesion(a.id, { statut: "expiree", fin: jour }));
      else { finir.dataset.confirmer = "1"; finir.textContent = "Confirmer ?"; }
    });
    const expiree = a.fin && a.fin < jour;
    return h("tr", {},
      h("td", {}, h("strong", {}, nomCompte(c)), h("br"), h("span", { class: "note" }, c?.email || "")),
      h("td", {}, `${FORMULES[a.formule]?.nom || a.formule} (${a.rythme})`),
      h("td", {}, `${dateCourte(a.debut)} → ${dateCourte(a.fin)}`, expiree ? h("span", { class: "pastille pastille--en-attente" }, "échue") : null),
      h("td", {}, STATUT_PAIEMENT[a.paiement] || a.paiement),
      h("td", {}, finir));
  };
  return [
    h("section", { class: "admin__bloc" }, h("h2", {}, "Demandes ", h("em", {}, "à valider.")),
      h("p", { class: "note" }, "Activez l’adhésion quand le virement est arrivé : le tarif membre s’applique aussitôt aux inscriptions de la personne."),
      attente.length ? h("div", { class: "admin__cartes" }, attente.map(carte)) : h("p", { class: "note" }, "Aucune demande en attente.")),
    h("section", { class: "admin__bloc" }, h("h2", {}, "Membres ", h("em", {}, "actifs.")),
      actives.length
        ? h("div", { class: "tableau-defile" }, h("table", { class: "tableau tableau--compact admin__table" },
          h("thead", {}, h("tr", {}, ["Membre", "Formule", "Période", "Paiement", ""].map((t) => h("th", { scope: "col" }, t)))),
          h("tbody", {}, actives.map(ligneActive))))
        : h("p", { class: "note" }, "Pas encore de membre actif.")),
  ];
}

// --- Comptes ---------------------------------------------------------------------------------------
const COLONNES_CSV = [
  { titre: "Prénom", valeur: (c) => c.prenom }, { titre: "Nom", valeur: (c) => c.nom }, { titre: "E-mail", valeur: (c) => c.email },
  { titre: "Profil", valeur: (c) => (c.profil ? PROFILS[c.profil] : "") }, { titre: "Domaine", valeur: (c) => libelleDomaine(c.profil, c.domaine) || "" },
  { titre: "Métier ou études", valeur: (c) => c.metier }, { titre: "Téléphone", valeur: (c) => c.telephone },
  { titre: "Actualités acceptées", valeur: (c) => (c.newsletter ? "oui" : "non") }, { titre: "Compte créé le", valeur: (c) => dateCourte(c.cree_le) },
];

function panneauComptes() {
  const comptes = donnees.comptes;
  const abonnes = comptes.filter((c) => c.newsletter);
  return [
    h("div", { class: "espace__actions" },
      h("button", { class: "bouton bouton--trait", type: "button", onclick: () => telecharger(`comptes-stell-academy-${aujourdhui()}.csv`, csv(comptes, COLONNES_CSV)) }, "Télécharger la liste (Excel)"),
      abonnes.length ? h("button", { class: "bouton bouton--trait", type: "button", onclick: () => telecharger(`actualites-stell-academy-${aujourdhui()}.csv`, csv(abonnes, COLONNES_CSV)) }, `Inscrits aux actualités (${abonnes.length})`) : null),
    h("p", { class: "note" }, "La liste « actualités » contient seulement les personnes qui ont coché la case : c’est celle à importer dans Klaviyo."),
    h("div", { class: "tableau-defile" }, h("table", { class: "tableau tableau--compact admin__table" },
      h("thead", {}, h("tr", {}, ["Personne", "Profil", "Créé le", "Actualités"].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, comptes.map((c) => h("tr", {},
        h("td", {}, c.prenom ? [h("strong", {}, nomCompte(c)), h("br")] : null, h("a", { href: `mailto:${c.email}` }, c.email), c.confirme === false ? h("span", { class: "pastille pastille--en-attente" }, "e-mail non confirmé") : null),
        h("td", {}, libelleProfil(c), c.domaine ? [h("br"), h("span", { class: "note" }, libelleDomaine(c.profil, c.domaine))] : null, c.metier ? [h("br"), h("span", { class: "note" }, c.metier)] : null),
        h("td", {}, dateCourte(c.cree_le)),
        h("td", {}, c.newsletter ? "Oui" : "Non")))))),
  ];
}

// --- À recontacter (avec l’accord des personnes) ---------------------------------------------------
function panneauBienEtre() {
  const parId = comptesParId();
  const dernier = (liste, id) => liste.find((x) => x.utilisateur === id);
  const personnes = donnees.comptes.filter((c) => c.recontact || c.partage_batterie);
  const lignes = personnes.map((c) => {
    const p = c.recontact ? dernier(donnees.points, c.id) : null;
    const b = c.partage_batterie ? dernier(donnees.batteries, c.id) : null;
    const reponse = p ? POINTS[c.profil]?.reponses?.[p.reponse]?.libelle || p.reponse : null;
    return { c, p, b, reponse, alerte: b && b.niveau <= 2 };
  }).sort((x, y) => Number(y.alerte) - Number(x.alerte));
  return [
    h("p", { class: "note" }, "Seules les personnes qui ont accepté d’être recontactées, ou de partager leur batterie, apparaissent ici. Ces informations sont confidentielles : ne les transmettez à personne."),
    lignes.length
      ? h("div", { class: "admin__cartes" }, lignes.map(({ c, p, b, reponse, alerte }) => h("article", { class: `espace__carte${alerte ? " admin__alerte" : ""}` },
        h("h3", {}, nomCompte(parId[c.id])),
        h("p", { class: "note" }, libelleProfil(c)),
        reponse ? h("p", {}, h("strong", {}, "Point de situation : "), reponse, h("span", { class: "note" }, ` (${dateCourte(p.cree_le)})`)) : null,
        b ? h("p", {}, h("strong", {}, "Batterie : "), `${NIVEAUX[b.niveau]?.libelle || b.niveau}`, h("span", { class: "note" }, ` (${dateCourte(b.cree_le)})`)) : null,
        alerte ? h("p", { class: "note" }, "Batterie basse : un petit message bienveillant peut faire du bien.") : null,
        h("div", { class: "espace__actions" }, h("a", { class: "bouton bouton--trait", href: `mailto:${c.email}` }, "Écrire"),
          c.telephone ? h("a", { class: "bouton bouton--trait", href: `tel:${c.telephone.replace(/\s/g, "")}` }, "Appeler") : null))))
      : h("p", { class: "note" }, "Personne pour l’instant."),
  ];
}

// --- Onglets et chargement -------------------------------------------------------------------------
const PANNEAUX = { apercu: panneauApercu, demandes: panneauDemandes, sessions: panneauSessions, adhesions: panneauAdhesions, comptes: panneauComptes, "bien-etre": panneauBienEtre };

function ongletActif() { return $("input[name=onglet]:checked")?.value || "apercu"; }

function ouvrirOnglet(nom) {
  const radio = $(`input[name=onglet][value="${nom}"]`);
  if (radio) radio.checked = true;
  afficher();
  window.scrollTo({ top: $("[data-etat=tableau]").getBoundingClientRect().top + window.scrollY - 24, behavior: "smooth" });
}

function afficher() {
  if (!donnees) return;
  const actif = ongletActif();
  $$("[data-panneau]").forEach((p) => {
    p.hidden = p.dataset.panneau !== actif;
    if (!p.hidden) p.replaceChildren(...PANNEAUX[p.dataset.panneau]().flat().filter(Boolean));
  });
  const attente = donnees.adhesions.filter((a) => a.statut === "demandee").length;
  $("[data-badge=adhesions]").textContent = attente ? `(${attente})` : "";
  const nouvelles = (donnees.demandes || []).filter((d) => d.statut === "nouvelle").length;
  $("[data-badge=demandes]").textContent = nouvelles ? `(${nouvelles})` : "";
}

async function charger() {
  donnees = await service.tout();
  afficher();
}

async function demarrer() {
  if (apercu) {
    service = adminDemo(sessionsPage);
    $("[data-demo]").hidden = false;
  } else if (estConfigure()) {
    service = await adminSupabase();
  } else {
    montrer("bientot");
    return;
  }
  if (!(await service.utilisateur())) { montrer("connexion"); return; }
  if (!(await service.estAdmin())) { montrer("refuse"); return; }
  $$("input[name=onglet]").forEach((r) => r.addEventListener("change", afficher));
  try {
    await charger();
    montrer("tableau");
  } catch (e) {
    console.error(e);
    montrer("tableau");
    erreur("Les données n’ont pas pu être chargées. Si c’est la première fois, vérifiez que le fichier admin.sql a bien été installé dans Supabase.");
  }
}

demarrer();
