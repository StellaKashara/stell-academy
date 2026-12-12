// Espace admin : vue d’ensemble, sessions (inscrits, paiements, modification), adhésions, comptes,
// personnes ayant accepté d’être recontactées. Réservé à l’administratrice (vérifié par la base).
import { estConfigure } from "./config.js";
import { communicationStructuree } from "./suivi.js";
import { initiales, PROFILS, FORMULES, libelleDate, libellePrix, libelleDomaine, nomCourt } from "./logique.js";
import { POINTS, NIVEAUX } from "./bien-etre.js";
import {
  finAdhesion, aujourdhui, nomCompte, inscritsDe, resume, verifierSession, idSession, csv,
  STATUT_PAIEMENT, STATUT_ADHESION, STATUT_DEMANDE, SORTE_DEMANDE, libelleRemplissage,
} from "./admin-logique.js";
import { adminSupabase, adminDemo } from "./admin-service.js";
import { parMois, libelleMois, montantEuros, fichiersDuMois, creerZip, nomArchive, libelleTaille, moisDe } from "./pieces-logique.js";
import { segmenterLiens, erreurMessage, regrouperConversations, texteRendezVous, horodatage, appliquerModele, insererModele } from "./messages-logique.js";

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
  for (const enfant of enfants.flat(Infinity)) {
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
  const attente = regrouperConversations(donnees.messages || []).filter((c) => c.enAttente).length;
  if (attente) afaire.push(h("li", {}, `${attente} conversation${attente > 1 ? "s" : ""} en attente de réponse`, " · ", h("button", { class: "bouton-lien", type: "button", onclick: () => ouvrirOnglet("messages") }, "Voir")));
  if (r.demandesNouvelles) afaire.push(h("li", {}, `${r.demandesNouvelles} nouvelle${r.demandesNouvelles > 1 ? "s" : ""} demande${r.demandesNouvelles > 1 ? "s" : ""}`, " · ", h("button", { class: "bouton-lien", type: "button", onclick: () => ouvrirOnglet("demandes") }, "Voir")));
  if (r.adhesionsEnAttente) afaire.push(h("li", {}, `${r.adhesionsEnAttente} demande${r.adhesionsEnAttente > 1 ? "s" : ""} d’adhésion à valider`, " · ", h("button", { class: "bouton-lien", type: "button", onclick: () => ouvrirOnglet("adhesions") }, "Voir")));
  const retractationsOuvertes = (donnees.retractations || []).filter((x) => x.statut === "recue");
  if (retractationsOuvertes.length) afaire.push(h("li", {}, `${retractationsOuvertes.length} rétractation${retractationsOuvertes.length > 1 ? "s" : ""} à traiter (rembourser si déjà payé)`));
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
    blocRetractations(),
    h("p", { class: "note" }, "Les dates, prix et places que vous modifiez ici se mettent à jour automatiquement sur les pages des pôles et dans « Mon espace »."),
  ];
}

const STATUTS_RETRACTATION = { recue: "Reçue — à traiter", remboursee: "Remboursée", traitee: "Traitée (rien à rembourser)" };
function blocRetractations() {
  const liste = donnees.retractations || [];
  return h("section", { class: "admin__bloc" }, h("h2", {}, "Rétractations ", h("em", {}, "(14 jours).")),
    liste.length
      ? h("ul", { class: "admin__liste" }, liste.map((x) => h("li", {},
        h("strong", {}, x.nom), ` — ${x.libelle} · reçue le ${horodatage(x.recue_le)} · ${x.email}`,
        x.accuse_envoye_le ? " · accusé envoyé" : " · accusé pas encore envoyé ",
        x.accuse_envoye_le ? null : h("button", { class: "bouton bouton--trait", type: "button",
          onclick: (ev) => agir(ev.target, () => service.renvoyerAccuse(x.id)) }, "Renvoyer l’e-mail"),
        " ",
        h("select", { "aria-label": `Suivi de la rétractation de ${x.nom}`, onchange: (ev) => agir(ev.target, () => service.majRetractation(x.id, { statut: ev.target.value })) },
          Object.entries(STATUTS_RETRACTATION).map(([v, l]) => h("option", { value: v, selected: v === x.statut }, l))))))
      : h("p", { class: "note" }, "Aucune rétractation. Quand quelqu’un utilise « Renoncer au contrat ici », elle apparaît ici et son inscription ou son adhésion est annulée automatiquement."));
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
  const present = h("label", { class: "case case--petite" }, h("input", {
    type: "checkbox", checked: i.present === true,
    onchange: (ev) => agir(ev.target, () => service.majInscription(i.id, { present: ev.target.checked })),
  }), h("span", {}, "Présent·e"));
  return h("tr", {},
    h("td", {}, h("strong", {}, nomCompte(c)), h("br"), h("span", { class: "note" }, libelleProfil(c))),
    h("td", {}, c?.email ? h("a", { href: `mailto:${c.email}` }, c.email) : "—", c?.telephone ? [h("br"), h("a", { href: `tel:${c.telephone.replace(/\s/g, "")}` }, c.telephone)] : null),
    h("td", {}, libellePrix(Number(i.montant)), Number(i.montant) > 0 ? [h("br"), h("span", { class: "note" }, communicationStructuree(i.id))] : null),
    h("td", {}, select),
    h("td", {}, present),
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
          h("thead", {}, h("tr", {}, ["Personne", "Contact", "Montant", "Paiement", "Présence", ""].map((t) => h("th", { scope: "col" }, t)))),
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

// --- Messages ------------------------------------------------------------------------------------
let conversationOuverte = null;
const brouillons = {};

const texteAvecLiens = (texte) => segmenterLiens(texte).map((m) => (m.lien ? h("a", { href: m.lien, target: "_blank", rel: "noopener" }, m.lien) : m.texte));

/** « STELL’ » en petites capitales devant le nom d’un outil, dans une ligne de texte. */
const nomSigneLigne = (nom) => (nomCourt(nom) === nom ? nom : [h("span", { class: "marque-outil marque-outil--ligne" }, "Stell’"), " ", nomCourt(nom)]);

function bulleAdmin(m, nom) {
  const sim = m.simulation;
  return h("li", { class: `fil__message${m.de_admin ? " fil__message--envoye" : " fil__message--recu"}` },
    h("p", { class: "fil__auteur" }, m.de_admin ? "Vous (Stell’ A-cademy)" : nom, " · ", h("time", { datetime: m.cree_le }, horodatage(m.cree_le)),
      !m.de_admin && !m.lu ? h("span", { class: "pastille" }, "Nouveau") : null),
    m.outil ? h("p", { class: "fil__outil" }, "Outil : ", nomSigneLigne(m.outil)) : null,
    sim ? h("p", { class: "fil__simulation" }, "Simulation jointe : ", nomSigneLigne(sim.titre),
      Array.isArray(sim.resume) && sim.resume.length ? [h("br"), sim.resume.map(([t, v]) => `${t} : ${v}`).join(" · ")] : null) : null,
    h("p", { class: "fil__texte" }, texteAvecLiens(m.texte)));
}

function ouvrirConversation(utilisateur) {
  conversationOuverte = utilisateur;
  ouvrirOnglet("messages");
}

function panneauMessages() {
  const parId = comptesParId();
  const conversations = regrouperConversations(donnees.messages || [], parId);
  if (conversationOuverte && !conversations.some((c) => c.utilisateur === conversationOuverte)) {
    conversations.unshift({ utilisateur: conversationOuverte, compte: parId[conversationOuverte] || null, messages: [], nonLus: 0, dernier: null, enAttente: false });
  }
  if (!conversationOuverte && conversations.length && window.matchMedia("(min-width: 900px)").matches) conversationOuverte = conversations[0].utilisateur;
  const active = conversations.find((c) => c.utilisateur === conversationOuverte) || null;

  const liste = h("ul", { class: "admin__conversations" }, conversations.map((c) => h("li", {},
    h("button", { type: "button", class: `admin__conversation${c === active ? " admin__conversation--active" : ""}`, "aria-current": c === active ? "true" : null,
      onclick: () => { conversationOuverte = c.utilisateur; afficher(); } },
      h("span", { class: "admin__conversation-nom" }, h("span", { class: "avatar-initiales avatar-initiales--petit", "aria-hidden": "true" }, initiales(c.compte?.prenom, c.compte?.nom)), nomCompte(c.compte), c.nonLus ? h("span", { class: "pastille" }, String(c.nonLus)) : null),
      c.dernier ? h("span", { class: "note" }, `${c.dernier.de_admin ? "Vous : " : ""}${c.dernier.texte.slice(0, 70)}${c.dernier.texte.length > 70 ? "…" : ""}`) : h("span", { class: "note" }, "Nouvelle conversation"),
      c.dernier ? h("span", { class: "note" }, horodatage(c.dernier.cree_le), c.enAttente ? " · en attente de réponse" : "") : null))));

  let fil = h("p", { class: "note" }, conversations.length ? "Choisissez une conversation." : "Pas encore de message. Les questions posées depuis « Mon espace » arriveront ici.");
  if (active) {
    const c = active.compte;
    if (active.nonLus) {
      service.marquerLus(active.utilisateur).catch(() => {});
      donnees.messages = donnees.messages.map((m) => (m.utilisateur === active.utilisateur && !m.de_admin ? { ...m, lu: true } : m));
      setTimeout(majBadges, 0);
    }
    const zone = h("textarea", { rows: "4", maxlength: "4000", "aria-label": `Réponse à ${nomCompte(c)}`, placeholder: "Votre réponse…" });
    zone.value = brouillons[active.utilisateur] || "";
    zone.addEventListener("input", () => { brouillons[active.utilisateur] = zone.value; });
    const erreurZone = h("p", { class: "formulaire__erreur", role: "alert", hidden: true });
    const lienRdv = new URL(`../consultation-decouverte/${apercu ? "index.html" : ""}`, window.location.href).href;
    const form = h("form", { class: "formulaire fil__formulaire", novalidate: true }, zone,
      h("div", { class: "formulaire__pied" },
        h("button", { class: "bouton bouton--trait", type: "button", onclick: () => { zone.value = insererModele(zone.value, texteRendezVous(lienRdv)); brouillons[active.utilisateur] = zone.value; zone.focus(); } }, "Proposer un rendez-vous"),
        h("button", { class: "bouton bouton--plein", type: "submit" }, "Envoyer")), erreurZone);
    const inserer = (r) => {
      zone.value = insererModele(zone.value, appliquerModele(r.texte, c));
      brouillons[active.utilisateur] = zone.value;
      zone.focus();
      zone.setSelectionRange(zone.value.length, zone.value.length);
    };
    const modeles = (donnees.reponsesTypes || []).length
      ? h("div", { class: "admin__modeles" }, h("span", { class: "note" }, "Réponses types :"),
        donnees.reponsesTypes.map((r) => h("button", { class: "admin__modele", type: "button", onclick: () => inserer(r) }, r.titre)))
      : null;
    form.prepend(modeles || "");
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const probleme = erreurMessage(zone.value);
      erreurZone.textContent = probleme; erreurZone.hidden = !probleme;
      if (probleme) return;
      const bouton = form.querySelector("[type=submit]");
      bouton.disabled = true;
      try {
        const ligne = await service.repondre(active.utilisateur, zone.value.trim());
        if (!donnees.messages.some((m) => m.id === ligne.id)) donnees.messages = [ligne, ...donnees.messages];
        brouillons[active.utilisateur] = "";
        afficher();
        $(".admin__fil textarea")?.focus();
      } catch (e) {
        console.error(e);
        erreurZone.textContent = "La réponse n’a pas pu partir. Vérifiez votre connexion et réessayez.";
        erreurZone.hidden = false;
        bouton.disabled = false;
      }
    });
    const bulles = h("ol", { class: "fil" }, active.messages.length ? active.messages.map((m) => bulleAdmin(m, nomCompte(c)))
      : h("li", { class: "fil__vide" }, "Écrivez le premier message : il apparaîtra dans l’espace de la personne."));
    fil = h("div", { class: "admin__fil" },
      h("div", { class: "admin__fil-entete" },
        h("button", { class: "bouton-lien admin__retour", type: "button", onclick: () => { conversationOuverte = null; afficher(); } }, "← Conversations"),
        h("h2", {}, nomCompte(c)),
        h("p", { class: "note" }, [libelleProfil(c), c?.domaine ? libelleDomaine(c.profil, c.domaine) : ""].filter(Boolean).join(" · "),
          c?.email ? [" · ", h("a", { href: `mailto:${c.email}` }, c.email)] : null)),
      bulles, form);
    setTimeout(() => { bulles.scrollTop = bulles.scrollHeight; }, 0);
  }
  return [
    h("p", { class: "note" }, "Les réponses apparaissent dans « Mon espace » de la personne, en direct si elle est connectée. Pour une analyse détaillée, utilisez « Proposer un rendez-vous »."),
    h("div", { class: `admin__messagerie${active ? " admin__messagerie--ouverte" : ""}` }, liste, fil),
    gestionReponsesTypes(),
  ];
}

let reponsesTypesOuvert = false;
function gestionReponsesTypes() {
  const formulaireModele = (r) => {
    const f = h("form", { class: "formulaire admin__modele-form", novalidate: true },
      h("label", { class: "champ" }, "Titre (le nom du bouton)", h("input", { name: "titre", maxlength: "80", value: r?.titre || "" })),
      h("label", { class: "champ" }, "Texte", h("span", { class: "champ__aide" }, " — écrivez {prenom} pour insérer le prénom de la personne"),
        h("textarea", { name: "texte", rows: "6", maxlength: "4000" }, r?.texte || "")),
      h("div", { class: "formulaire__pied" },
        r ? h("button", { class: "bouton-lien", type: "button", onclick: (ev) => {
          const b = ev.currentTarget;
          if (b.dataset.confirmer) agir(b, () => service.supprimerReponseType(r.id));
          else { b.dataset.confirmer = "1"; b.textContent = "Confirmer la suppression ?"; }
        } }, "Supprimer") : null,
        h("button", { class: "bouton bouton--plein", type: "submit" }, r ? "Enregistrer" : "Ajouter cette réponse type")),
      h("p", { class: "formulaire__erreur", role: "alert", hidden: true }));
    f.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const titre = f.titre.value.trim();
      const texte = f.texte.value.trim();
      const err = f.querySelector(".formulaire__erreur");
      err.textContent = !titre ? "Indiquez un titre." : !texte ? "Écrivez le texte." : "";
      err.hidden = !err.textContent;
      if (err.textContent) return;
      agir(f.querySelector("[type=submit]"), () => service.enregistrerReponseType({ id: r?.id, titre, texte, ordre: r?.ordre ?? 100 }));
    });
    return f;
  };
  const bloc = h("details", { class: "admin__archives", open: reponsesTypesOuvert || null },
    h("summary", {}, `Gérer mes réponses types (${(donnees.reponsesTypes || []).length})`),
    h("div", { class: "admin__session-corps" },
      h("p", { class: "note" }, "Écrivez une fois les réponses que vous donnez souvent : elles s’insèrent ensuite en un clic sous chaque conversation, et vous les adaptez avant d’envoyer."),
      (donnees.reponsesTypes || []).map((r) => h("details", { class: "admin__session" }, h("summary", {}, h("strong", {}, r.titre)), h("div", { class: "admin__session-corps" }, formulaireModele(r)))),
      h("details", { class: "admin__session" }, h("summary", {}, h("strong", {}, "+ Nouvelle réponse type")), h("div", { class: "admin__session-corps" }, formulaireModele(null)))));
  bloc.addEventListener("toggle", () => { reponsesTypesOuvert = bloc.open; });
  return bloc;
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
    d.outil ? h("p", {}, h("strong", {}, "Outil : "), nomSigneLigne(d.outil)) : null,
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


// --- Tickets et factures des clients du suivi administratif ------------------------------------------
function enregistrerZip(octets, nom) {
  const url = URL.createObjectURL(new Blob([octets], { type: "application/zip" }));
  const a = h("a", { href: url, download: nom });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}

function panneauSuivis() {
  if (donnees.suivis == null) {
    return [h("p", { class: "note" }, "Cette rubrique fonctionnera dès que le fichier pieces.sql sera installé dans Supabase.")];
  }
  const parId = comptesParId();
  const jour = aujourdhui();
  const enCours = donnees.suivis.filter((x) => x.debut <= jour && (!x.fin || x.fin >= jour));
  const termines = donnees.suivis.filter((x) => x.fin && x.fin < jour);
  const piecesDe = (u) => donnees.pieces.filter((p) => p.utilisateur === u);

  const blocMoisAdmin = (x, g) => {
    const u = x.utilisateur;
    const c = parId[u];
    const nomPersonne = nomCompte(c);
    const zone = h("div", { class: "espace__actions" });
    const preparer = h("button", { class: "bouton bouton--trait bouton--petit", type: "button" }, "Préparer le fichier (.zip)");
    preparer.addEventListener("click", async () => {
      preparer.disabled = true; preparer.textContent = "Préparation…";
      try {
        const fichiers = await fichiersDuMois(g.pieces, async (p) => new Uint8Array(await (await service.fichierPiece(p)).arrayBuffer()), { nom: nomPersonne });
        const zip = creerZip(fichiers);
        const nom = nomArchive(g.mois, nomPersonne);
        preparer.replaceWith(h("button", { class: "bouton bouton--plein bouton--petit", type: "button", onclick: () => enregistrerZip(zip, nom) }, `Télécharger (${libelleTaille(zip.length)})`));
      } catch (e) {
        console.error(e);
        preparer.disabled = false; preparer.textContent = "Préparer le fichier (.zip)";
        erreur("Le fichier n’a pas pu être préparé. Vérifiez votre connexion et réessayez.");
      }
    });
    zone.append(preparer,
      g.envoye
        ? h("button", { class: "bouton-lien", type: "button", onclick: (ev) => agir(ev.target, () => service.marquerEnvoye(u, g.mois, false)) }, "Annuler « envoyé »")
        : h("button", { class: "bouton bouton--trait bouton--petit", type: "button", onclick: (ev) => agir(ev.target, () => service.marquerEnvoye(u, g.mois, true)) }, "Marquer comme envoyé au comptable"),
      h("a", { class: "bouton-lien", href: `mailto:${encodeURIComponent(x.comptable_email || "")}?subject=${encodeURIComponent(`Tickets et factures ${libelleMois(g.mois)} — ${nomPersonne}`)}&body=${encodeURIComponent(`Bonjour,\n\nVous trouverez en pièce jointe les tickets et factures de ${libelleMois(g.mois).toLowerCase()} de ${nomPersonne} (${g.pieces.length} pièce${g.pieces.length > 1 ? "s" : ""}, ${montantEuros(g.total)}), avec le tableau récapitulatif.\n\nBien à vous,\nStell’ A-cademy`)}` }, "Préparer l’e-mail au comptable"));
    return h("li", { class: "espace__ligne admin__mois" },
      h("div", {},
        h("p", { class: "statut" }, g.envoye ? "Envoyé au comptable" : g.nbEnvoyees ? `${g.nbEnvoyees} sur ${g.pieces.length} envoyées` : h("span", { class: "pastille pastille--en-attente" }, "à envoyer")),
        h("h4", {}, libelleMois(g.mois)),
        h("p", { class: "note" }, `${g.pieces.length}${NB}pièce${g.pieces.length > 1 ? "s" : ""} · ${montantEuros(g.total)}`)),
      zone);
  };

  const carteClient = (x, termine = false) => {
    const c = parId[x.utilisateur];
    const groupes = parMois(piecesDe(x.utilisateur));
    const arreter = h("button", { class: "bouton-lien", type: "button" }, "Arrêter le suivi");
    arreter.addEventListener("click", () => {
      if (arreter.dataset.confirmer) agir(arreter, () => service.arreterSuivi(x.utilisateur, jour));
      else { arreter.dataset.confirmer = "1"; arreter.textContent = "Confirmer : arrêter aujourd’hui ?"; }
    });
    const champComptable = h("input", { type: "email", value: x.comptable_email || "", placeholder: "adresse du comptable", "aria-label": `E-mail du comptable de ${nomCompte(c)}`, maxlength: "200" });
    const enregistrerComptable = h("button", { class: "bouton-lien", type: "button", onclick: (ev) => {
      const v = champComptable.value.trim();
      if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { erreur("Cette adresse e-mail ne semble pas correcte."); return; }
      agir(ev.target, () => service.majSuivi(x.utilisateur, { comptable_email: v || null }));
    } }, "Enregistrer");
    return h("article", { class: "espace__carte admin__suivi" },
      h("p", { class: "surtitre" }, termine ? `Suivi terminé le ${dateCourte(x.fin)}` : `Suivi depuis le ${dateCourte(x.debut)}`),
      h("h3", {}, nomCompte(c)),
      c?.email ? h("p", {}, h("a", { href: `mailto:${c.email}` }, c.email)) : null,
      termine ? null : h("label", { class: "champ admin__comptable" }, "Comptable (pour préparer l’e-mail)", h("span", { class: "espace__actions" }, champComptable, enregistrerComptable)),
      groupes.length
        ? h("ul", { class: "espace__liste" }, groupes.map((g) => blocMoisAdmin(x, g)))
        : h("p", { class: "note" }, "Aucune pièce déposée pour l’instant."),
      termine ? h("p", { class: "note" }, "La personne peut encore télécharger ses pièces pendant 3 mois après la fin du suivi.") : h("div", { class: "espace__actions" }, arreter));
  };

  // Ajouter un client : comptes sans suivi en cours (indépendants d’abord)
  const dejaSuivis = new Set(enCours.map((x) => x.utilisateur));
  const candidats = donnees.comptes.filter((c) => c.prenom && !dejaSuivis.has(c.id))
    .sort((a, b) => Number(b.profil === "independant") - Number(a.profil === "independant") || nomCompte(a).localeCompare(nomCompte(b), "fr"));
  const choix = h("select", {}, h("option", { value: "" }, "Choisissez un compte…"),
    candidats.map((c) => h("option", { value: c.id }, `${nomCompte(c)} · ${libelleProfil(c)}`)));
  const debut = h("input", { type: "date", value: jour });
  const ajouter = h("button", { class: "bouton bouton--plein", type: "button", onclick: (ev) => {
    if (!choix.value) { erreur("Choisissez d’abord le compte à ajouter."); return; }
    agir(ev.target, () => service.activerSuivi(choix.value, debut.value || jour));
  } }, "Activer le suivi");

  const menage = (donnees.aEffacer || []).length
    ? h("section", { class: "admin__bloc" }, h("h2", {}, "À effacer ", h("em", {}, "(3 mois passés).")),
      h("p", { class: "note" }, "Ces personnes n’ont plus d’accès depuis plus de 3 mois : leurs tickets et factures doivent être effacés, comme annoncé."),
      h("ul", {}, donnees.aEffacer.map((x) => h("li", {}, `${[x.prenom, x.nom].filter(Boolean).join(" ") || "Compte"} · ${x.nb} pièce${x.nb > 1 ? "s" : ""} · accès terminé le ${dateCourte(x.fin_acces)}`))),
      h("div", { class: "espace__actions" }, h("button", { class: "bouton bouton--trait", type: "button", onclick: (ev) => agir(ev.target, () => service.menagePieces(donnees.aEffacer.map((x) => x.utilisateur))) }, "Tout effacer définitivement")))
    : null;

  return [
    h("p", { class: "note" }, "Ici, seulement les clients du suivi administratif (pôle 3). Les membres Professionnel rangent leurs pièces eux-mêmes : vous ne les voyez pas."),
    h("section", { class: "admin__bloc" }, h("h2", {}, "Clients ", h("em", {}, "du suivi.")),
      enCours.length ? h("div", { class: "admin__cartes admin__cartes--larges" }, enCours.map((x) => carteClient(x))) : h("p", { class: "note" }, "Aucun client du suivi pour l’instant.")),
    h("section", { class: "admin__bloc" }, h("h2", {}, "Ajouter ", h("em", {}, "un client.")),
      h("p", { class: "note" }, "La personne doit d’abord avoir créé son compte. Dès l’activation, la rubrique « Mes tickets et factures » apparaît dans son espace."),
      h("div", { class: "admin__ajout-suivi" },
        h("label", { class: "champ" }, "Compte", choix),
        h("label", { class: "champ" }, "Début du suivi", debut),
        h("div", { class: "espace__actions" }, ajouter))),
    termines.length ? h("section", { class: "admin__bloc" }, h("h2", {}, "Suivis ", h("em", {}, "terminés.")),
      h("div", { class: "admin__cartes admin__cartes--larges" }, termines.map((x) => carteClient(x, true)))) : null,
    menage,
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
      h("thead", {}, h("tr", {}, ["Personne", "Profil", "Créé le", "Actualités", ""].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", {}, comptes.map((c) => h("tr", {},
        h("td", {}, c.prenom ? [h("strong", {}, nomCompte(c)), h("br")] : null, h("a", { href: `mailto:${c.email}` }, c.email), c.confirme === false ? h("span", { class: "pastille pastille--en-attente" }, "e-mail non confirmé") : null),
        h("td", {}, libelleProfil(c), c.domaine ? [h("br"), h("span", { class: "note" }, libelleDomaine(c.profil, c.domaine))] : null, c.metier ? [h("br"), h("span", { class: "note" }, c.metier)] : null),
        h("td", {}, dateCourte(c.cree_le)),
        h("td", {}, c.newsletter ? "Oui" : "Non"),
        h("td", {}, h("button", { class: "bouton-lien", type: "button", onclick: () => ouvrirConversation(c.id) }, "Message"))))))),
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
const PANNEAUX = { apercu: panneauApercu, messages: panneauMessages, demandes: panneauDemandes, sessions: panneauSessions, adhesions: panneauAdhesions, suivis: panneauSuivis, comptes: panneauComptes, "bien-etre": panneauBienEtre };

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
  majBadges();
}

function majBadges() {
  const attente = donnees.adhesions.filter((a) => a.statut === "demandee").length;
  $("[data-badge=adhesions]").textContent = attente ? `(${attente})` : "";
  const nouvelles = (donnees.demandes || []).filter((d) => d.statut === "nouvelle").length;
  $("[data-badge=demandes]").textContent = nouvelles ? `(${nouvelles})` : "";
  const nonLus = (donnees.messages || []).filter((m) => !m.de_admin && !m.lu).length;
  $("[data-badge=messages]").textContent = nonLus ? `(${nonLus})` : "";
  // Mois déjà terminés dont les pièces ne sont pas encore envoyées au comptable
  const moisCourant = aujourdhui().slice(0, 7);
  const aEnvoyer = new Set((donnees.pieces || []).filter((p) => !p.envoye_le && moisDe(p.jour) < moisCourant).map((p) => `${p.utilisateur}/${moisDe(p.jour)}`)).size;
  $("[data-badge=suivis]").textContent = aEnvoyer ? `(${aEnvoyer})` : "";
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
    service.ecouter((m) => {
      if (!donnees || donnees.messages.some((x) => x.id === m.id)) return;
      donnees.messages = [m, ...donnees.messages];
      if (ongletActif() === "messages" && !$(".admin__fil textarea:focus")) afficher(); else majBadges();
    });
  } catch (e) {
    console.error(e);
    montrer("tableau");
    erreur("Les données n’ont pas pu être chargées. Si c’est la première fois, vérifiez que le fichier admin.sql a bien été installé dans Supabase.");
  }
}

demarrer();
