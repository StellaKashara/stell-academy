// Espace membre : connexion par lien e-mail, profil, inscriptions aux sessions, adhésion.
import { estConfigure, VIREMENT, virementPret, POLES_DATES_A_CONFIRMER, paiementEnLignePret as stripeActif } from "./config.js";
import {
  initiales, PROFILS, FORMULES, libelleDate, prixPour, libellePrix, libellePlaces, peutAnnuler, estPassee,
  emailValide, erreurMotDePasse, erreursProfil, messageErreur, trierInscriptions,
  outilsPour, resumePermis, choisirProgression, domainesPour, libelleDomaine, nomCourt,
} from "./logique.js";
import { serviceSupabase, serviceDemo } from "./service.js";
import { TEXTES as MEDITATIONS, indexDuJour } from "../../outils/moteurs/meditations-du-jour.js";
import { telechargerMeditation } from "../../outils/meditation-image.js";
import { segmenterLiens, erreurMessage, debutQuestion, horodatage } from "./messages-logique.js";
import { communicationStructuree, aFaire, fichierIcs, lienGoogleAgenda, attestationDisponible, AVANTAGES, libelleFormule } from "./suivi.js";
import { creerCertificat } from "./certificat.js";
import { contratsRenoncables, erreursDeclaration, texteAccuse, jourEnLettres, horodatageLettres } from "./retractation.js";
import { blocPieces } from "./pieces.js";
import { pointPour, confirmationDue, batterieDuJour, niveauAide, NIVEAUX, CONSEIL_BAS, AIDE, OUTILS_BATTERIE } from "./bien-etre.js";

const $ = (sel, racine = document) => racine.querySelector(sel);
const $$ = (sel, racine = document) => [...racine.querySelectorAll(sel)];
const config = $("[data-espace-config]");
const apercu = config?.dataset.apercu === "1";
const NB = " ";
const POLES = {
  1: "Formation & Coaching", 2: "Réseautage & Mise en relation", 6: "Digitalisation & Intelligence Artificielle",
};

/** Lien vers une autre page du site (en aperçu, les pages se terminent par index.html). */
const lienSite = (chemin) => `../${chemin}${apercu ? "index.html" : ""}`;

/** Crée un élément : h("p", { class: "note" }, "texte", autreElement). Le texte est toujours échappé. */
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

/** « STELL’ » en petit au-dessus du nom de l’outil (comme dans le catalogue). */
const nomSigne = (nom) => (nomCourt(nom) === nom ? nom : [h("span", { class: "marque-outil" }, "Stell’"), " ", nomCourt(nom)]);
/** Même chose dans une ligne de texte (« Outil : STELL’ Budget ») : signature en petites capitales sur la ligne. */
const nomSigneLigne = (nom) => (nomCourt(nom) === nom ? nom : [h("span", { class: "marque-outil marque-outil--ligne" }, "Stell’"), " ", nomCourt(nom)]);

const outilsVisibles = (() => {
  try { return JSON.parse($("#outils-visibles")?.textContent || "{}"); } catch { return {}; }
})();
const droitsEtudiants = (() => {
  try { return JSON.parse($("#droits-etudiants")?.textContent || "null"); } catch { return null; }
})();
const CLE_PERMIS = "stell-permis-v1";
const lirePermisLocal = () => {
  try { return JSON.parse(localStorage.getItem(CLE_PERMIS) || "null"); } catch { return null; }
};
const ecrirePermisLocal = (d) => {
  try { localStorage.setItem(CLE_PERMIS, JSON.stringify(d)); return true; } catch { return false; }
};

const sessionsPage = (() => {
  try { return JSON.parse($("#sessions-donnees")?.textContent || "[]"); } catch { return []; }
})();

const parametres = new URLSearchParams(window.location.search);
let enAttente = parametres.get("inscription");
// Question venue d’un outil : « …/mon-espace/?question=montrer&outil=Stell’ Budget#messages »
let questionEnAttente = parametres.get("question")
  ? { aide: parametres.get("question"), outil: (parametres.get("outil") || "").slice(0, 120) || null } : null;
// Retour depuis l’e-mail « mot de passe oublié » (lu avant que la bibliothèque ne nettoie l’adresse)
const retourRecuperation = /type=recovery/.test(window.location.hash);
let service = null;
let profilCourant = null;

// --- Affichage des états -------------------------------------------------------------------------
function montrer(etat) {
  $$("[data-etat]").forEach((bloc) => { bloc.hidden = bloc.dataset.etat !== etat; });
  document.documentElement.classList.toggle("espace-connecte", etat === "tableau");
}
// Sur tablette et ordinateur, certaines parties repliées sur téléphone s’ouvrent d’emblée.
if (window.matchMedia && !window.matchMedia("(max-width: 640px)").matches) {
  $$("[data-ouvert-hors-telephone]").forEach((d) => { d.open = true; });
}

function erreurs(form, liste) {
  $$("[data-erreur]", form).forEach((el) => {
    const message = liste[el.dataset.erreur];
    el.hidden = !message;
    el.textContent = message || "";
  });
  const premier = Object.keys(liste)[0];
  if (premier) form.querySelector(`[name="${premier}"]`)?.focus();
}

function erreurGenerale(form, message) {
  const el = $("[data-erreur-generale]", form);
  el.textContent = message || "";
  el.hidden = !message;
}

function oublierAttente() {
  enAttente = null;
  parametres.delete("inscription");
  const requete = parametres.toString();
  history.replaceState(null, "", window.location.pathname + (requete ? `?${requete}` : "") + window.location.hash);
}

function carteSession(s, { places, prix, enfants = [] } = {}) {
  return h("article", { class: "session-carte" },
    h("p", { class: "surtitre" }, `Pôle ${s.pole} · ${POLES[s.pole] || ""}`),
    h("h3", {}, s.titre),
    h("p", { class: "session-carte__infos" },
      libelleDate(s), h("br"), `${s.format} · ${s.lieu || "lieu communiqué bientôt"}`),
    h("p", { class: "session-carte__prix" },
      prix != null ? libellePrix(prix) : null,
      places != null ? h("span", { class: places <= 0 ? "places places--complet" : "places" }, libellePlaces(places)) : null),
    enfants);
}

const titreInitial = $("[data-titre]").innerHTML;
const introInitiale = $("[data-intro]").textContent;

// --- Connexion -------------------------------------------------------------------------------------
function afficherConnexion({ garderTitre = false } = {}) {
  if (!garderTitre) {
    $("[data-titre]").innerHTML = titreInitial;
    $("[data-intro]").textContent = introInitiale;
  }
  const modeParDefaut = $("input[name=mode-connexion][value=connexion]");
  if (modeParDefaut && !modeParDefaut.checked) { modeParDefaut.checked = true; }
  if (typeof appliquerMode === "function") appliquerMode();
  const rappel = $("[data-rappel-session]");
  const s = sessionsPage.find((x) => x.id === enAttente);
  rappel.replaceChildren();
  rappel.hidden = !s && !questionEnAttente;
  if (!s && questionEnAttente) {
    const q = questionEnAttente;
    const requete = new URLSearchParams({ aide: q.aide, ...(q.outil ? { outil: q.outil } : {}) });
    rappel.append(h("p", { class: "note" },
      `Pour poser votre question${q.outil ? ` sur « ${q.outil} »` : ""} et suivre la réponse dans votre espace, connectez-vous ou créez votre compte gratuit. `,
      "Vous préférez ne pas créer de compte ? ", h("a", { href: `${lienSite("contact/")}?${requete}#rendez-vous` }, "Écrivez-nous par le formulaire"), "."));
  }
  if (s) {
    rappel.append(
      h("p", { class: "note" }, "Pour vous inscrire à cette session, connectez-vous ou créez votre compte gratuit :"),
      carteSession(s, { prix: s.prix }),
    );
  }
  montrer("connexion");
}

const formConnexion = $("[data-form-connexion]");
const urlRetour = () => window.location.origin + window.location.pathname
  + (enAttente ? `?inscription=${encodeURIComponent(enAttente)}` : "")
  + (!enAttente && questionEnAttente ? `?${new URLSearchParams({ question: questionEnAttente.aide, ...(questionEnAttente.outil ? { outil: questionEnAttente.outil } : {}) })}#messages` : "");
const modeConnexion = () => $("input[name=mode-connexion]:checked")?.value || "connexion";

function appliquerMode() {
  const creation = modeConnexion() === "creation";
  formConnexion.mdp.autocomplete = creation ? "new-password" : "current-password";
  $("[data-libelle-mdp]").textContent = creation ? "Choisissez un mot de passe" : "Mot de passe";
  $("[data-aide-mdp]").hidden = !creation;
  $("[data-mdp-oublie]").hidden = creation;
  $("[data-bouton-connexion]").textContent = creation ? "Créer mon compte" : "Se connecter";
  erreurs(formConnexion, {});
  erreurGenerale(formConnexion, "");
}
$$("input[name=mode-connexion]").forEach((r) => r.addEventListener("change", appliquerMode));

function lienEnvoye(email, titreHtml, texte) {
  $("[data-titre-envoye]").innerHTML = titreHtml;
  $("[data-texte-envoye]").textContent = texte;
  $("[data-email-envoye]").textContent = email.trim();
  montrer("lien-envoye");
  $("[data-etat=lien-envoye]").focus();
}

/** Vérifie l’e-mail du formulaire ; renvoie l’adresse ou null. */
function emailSaisi() {
  const email = formConnexion.email.value;
  if (!emailValide(email)) {
    erreurs(formConnexion, { email: "Indiquez une adresse e-mail complète, par exemple prenom@exemple.be." });
    return null;
  }
  return email;
}

async function occupe(bouton, action) {
  erreurGenerale(formConnexion, "");
  bouton.disabled = true;
  try { await action(); } catch (e) { erreurGenerale(formConnexion, messageErreur(e)); } finally { bouton.disabled = false; }
}

// Connexion ou création de compte avec mot de passe
formConnexion.addEventListener("submit", (evenement) => {
  evenement.preventDefault();
  const email = emailSaisi();
  const mdp = formConnexion.mdp.value;
  const erreurMdp = erreurMotDePasse(mdp);
  if (!email || erreurMdp) {
    erreurs(formConnexion, { ...(email ? {} : { email: "Indiquez une adresse e-mail complète, par exemple prenom@exemple.be." }), ...(erreurMdp ? { mdp: erreurMdp } : {}) });
    return;
  }
  erreurs(formConnexion, {});
  occupe(formConnexion.querySelector("[data-bouton-connexion]"), async () => {
    if (modeConnexion() === "creation") {
      const aConfirmer = await service.creerCompte(email, mdp, urlRetour());
      if (aConfirmer) {
        lienEnvoye(email, "Confirmez <em>votre adresse.</em>", "Pour activer votre compte, touchez le lien que nous venons d’envoyer à");
        return;
      }
    } else {
      await service.connexionMotDePasse(email, mdp);
    }
    formConnexion.mdp.value = "";
    await afficher();
  });
});

// Connexion sans mot de passe : lien par e-mail
$("[data-lien-magique]").addEventListener("click", (evenement) => {
  const email = emailSaisi();
  if (!email) return;
  erreurs(formConnexion, {});
  occupe(evenement.currentTarget, async () => {
    await service.envoyerLien(email, urlRetour());
    if (service.demo) await afficher();
    else lienEnvoye(email, "Votre lien de connexion <em>est parti.</em>", "Nous venons d’écrire à");
  });
});

// Mot de passe oublié : lien pour en choisir un nouveau
$("[data-mdp-oublie]").addEventListener("click", (evenement) => {
  const email = emailSaisi();
  if (!email) return;
  erreurs(formConnexion, {});
  occupe(evenement.currentTarget, async () => {
    await service.motDePasseOublie(email, window.location.origin + window.location.pathname);
    lienEnvoye(email, "Réinitialisez <em>votre mot de passe.</em>",
      service.demo ? "Démonstration : aucun e-mail n’est envoyé. En vrai, nous écririons à" : "Si un compte existe, nous venons d’envoyer un lien pour choisir un nouveau mot de passe à");
  });
});

$("[data-autre-email]").addEventListener("click", () => afficherConnexion());

// Nouveau mot de passe (après « mot de passe oublié », ou depuis le profil)
const formNouveauMdp = $("[data-form-nouveau-mdp]");
function afficherNouveauMdp() {
  formNouveauMdp.reset();
  erreurs(formNouveauMdp, {});
  erreurGenerale(formNouveauMdp, "");
  montrer("nouveau-mdp");
  formNouveauMdp.mdp.focus();
}
formNouveauMdp.addEventListener("submit", async (evenement) => {
  evenement.preventDefault();
  const mdp = formNouveauMdp.mdp.value;
  const erreurMdp = erreurMotDePasse(mdp);
  erreurs(formNouveauMdp, erreurMdp ? { mdp: erreurMdp } : {});
  if (erreurMdp) return;
  const bouton = formNouveauMdp.querySelector("button[type=submit]");
  bouton.disabled = true;
  try {
    await service.changerMotDePasse(mdp);
    await afficher();
    $("[data-confirmation]").prepend(h("div", { class: "espace__carte espace__carte--succes" },
      h("p", {}, h("strong", {}, "Votre mot de passe est enregistré."), " Vous pourrez l’utiliser à votre prochaine connexion.")));
  } catch (e) {
    erreurGenerale(formNouveauMdp, messageErreur(e));
  } finally {
    bouton.disabled = false;
  }
});

// --- Profil ----
const formProfil = $("[data-form-profil]");
function majDomaines(valeur = null) {
  const profil = formProfil.querySelector("input[name=profil]:checked")?.value;
  const champ = $("[data-champ-domaine]");
  const select = formProfil.domaine;
  const garde = valeur ?? select.value;
  champ.hidden = !profil;
  if (!profil) return;
  const { libelle, choix } = domainesPour(profil);
  $("[data-libelle-domaine]").textContent = libelle;
  select.replaceChildren(h("option", { value: "" }, "Choisissez…"),
    ...Object.entries(choix).map(([cle, nom]) => h("option", { value: cle, selected: cle === garde }, nom)));
}
$$("input[name=profil]", formProfil).forEach((r) => r.addEventListener("change", () => majDomaines()));
// ---
function afficherProfil(modification = false) {
  const form = $("[data-form-profil]");
  erreurs(form, {});
  erreurGenerale(form, "");
  $("[data-titre-profil]").innerHTML = modification ? "Modifier mon <em>profil.</em>" : "Faisons <em>connaissance.</em>";
  $("[data-intro-profil]").hidden = modification;
  $("[data-annuler-profil]").hidden = !modification;
  const p = profilCourant || {};
  form.prenom.value = p.prenom || "";
  form.nom.value = p.nom || "";
  form.telephone.value = p.telephone || "";
  $("[data-champ-telephone]").hidden = !modification && !p.telephone;
  form.newsletter.checked = Boolean(p.newsletter);
  form.accord.checked = modification;
  $$("input[name=profil]", form).forEach((r) => { r.checked = r.value === p.profil; });
  form.metier.value = p.metier || "";
  majDomaines(p.domaine || "");
  montrer("profil");
  form.prenom.focus();
}

$("[data-form-profil]").addEventListener("submit", async (evenement) => {
  evenement.preventDefault();
  const form = evenement.currentTarget;
  const donnees = {
    prenom: form.prenom.value.trim(),
    nom: form.nom.value.trim(),
    profil: form.querySelector("input[name=profil]:checked")?.value || "",
    domaine: form.domaine.value,
    metier: form.metier.value.trim(),
    telephone: form.telephone.value.trim(),
    accord: form.accord.checked,
  };
  const liste = erreursProfil(donnees);
  erreurs(form, liste);
  if (Object.keys(liste).length) return;
  const bouton = form.querySelector("button[type=submit]");
  bouton.disabled = true;
  try {
    await service.enregistrerProfil({
      prenom: donnees.prenom, nom: donnees.nom, profil: donnees.profil,
      domaine: donnees.domaine || null, metier: donnees.metier || null,
      telephone: donnees.telephone || null, newsletter: form.newsletter.checked,
    });
    await afficher();
  } catch (e) {
    erreurGenerale(form, messageErreur(e));
  } finally {
    bouton.disabled = false;
  }
});

$("[data-annuler-profil]").addEventListener("click", () => afficher());
$("[data-modifier-profil]").addEventListener("click", () => afficherProfil(true));
$("[data-changer-mdp]").addEventListener("click", () => afficherNouveauMdp());
$("[data-deconnexion]").addEventListener("click", async () => {
  await service.deconnexion();
  profilCourant = null;
  await afficher();
});

// --- Suppression du compte (confirmation dans la page, sans fenêtre surgissante) -------------------
$("[data-supprimer]").addEventListener("click", () => {
  $("[data-confirmer-suppression]").hidden = false;
  $("[data-supprimer-non]").focus();
});
$("[data-supprimer-non]").addEventListener("click", () => { $("[data-confirmer-suppression]").hidden = true; });
$("[data-supprimer-oui]").addEventListener("click", async (evenement) => {
  evenement.currentTarget.disabled = true;
  try {
    await service.supprimerCompte();
    profilCourant = null;
    $("[data-confirmer-suppression]").hidden = true;
    $("[data-titre]").innerHTML = "Votre compte <em>est supprimé.</em>";
    $("[data-intro]").textContent = "Toutes vos données ont été effacées. Vous pouvez recréer un compte à tout moment.";
    afficherConnexion({ garderTitre: true });
  } catch (e) {
    evenement.currentTarget.disabled = false;
    $("[data-confirmer-suppression]").append(h("p", { class: "formulaire__erreur", role: "alert" }, messageErreur(e)));
  }
});

// --- Tableau de bord -------------------------------------------------------------------------------
function texteAdhesion(a) {
  const f = FORMULES[a.formule];
  const prix = a.rythme === "mensuel" ? `${f.mensuel}${NB}€ par mois` : `${f.annuel}${NB}€ par an`;
  return `${f.nom} · ${prix}`;
}

const montantAdhesion = (a) => { const f = FORMULES[a.formule]; return f ? (a.rythme === "mensuel" ? f.mensuel : f.annuel) : 0; };

function blocAdhesion(adhesion, rafraichir) {
  if (adhesion && adhesion.statut === "active") {
    const date = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" });
    const joursRestants = adhesion.fin ? Math.round((Date.parse(`${adhesion.fin}T12:00:00`) - Date.now()) / 86400000) : null;
    const bientotFini = joursRestants !== null && joursRestants <= 30;
    return h("div", { class: "carte-membre" },
      h("div", { class: "carte-membre__haut" }, h("p", { class: "carte-membre__marque" }, "Stell’\u00a0A-cademy · Le Cercle"), avatarInitiales(profilCourant, "avatar-initiales--clair")),
      h("p", { class: "carte-membre__nom" }, `${profilCourant.prenom} ${profilCourant.nom}`),
      h("p", { class: "carte-membre__formule" }, libelleFormule(adhesion), " · ", adhesion.rythme === "mensuel" ? "au mois" : "à l’année"),
      h("p", { class: "carte-membre__dates" },
        adhesion.debut ? `Depuis le ${date(adhesion.debut)}` : "Adhésion active",
        adhesion.fin ? ` · jusqu’au ${date(adhesion.fin)}` : ""),
      h("ul", { class: "carte-membre__avantages" }, (AVANTAGES[adhesion.formule] || []).map((t) => h("li", {}, t))),
      h("p", { class: "note" }, "Vos tarifs membre s’appliquent automatiquement à vos inscriptions."),
      bientotFini ? h("div", { class: "espace__actions" },
        h("button", { class: "bouton bouton--plein", type: "button", onclick: () => {
          brouillon = { texte: `Bonjour, je souhaite renouveler mon adhésion (${libelleFormule(adhesion)}). Merci !`, outil: null, simulation: null };
          dessinerMessages();
          $("#messages")?.scrollIntoView({ behavior: "smooth", block: "start" });
        } }, "Renouveler mon adhésion")) : null);
  }
  if (adhesion && adhesion.statut === "demandee") {
    return h("div", { class: "espace__carte espace__carte--douce" },
      h("p", { class: "statut" }, "Demande reçue"),
      h("p", {}, h("strong", {}, texteAdhesion(adhesion))),
      (virementPret() || paiementEnLignePret()) && adhesion.paiement === "a_payer" && adhesion.id
        ? [h("p", { class: "texte-2" }, "Votre adhésion est activée dès réception du paiement, et vos tarifs membre s’appliquent alors automatiquement."),
          boutonPayer("adhesion", adhesion.id, montantAdhesion(adhesion)),
          blocVirement(montantAdhesion(adhesion), adhesion.id)]
        : h("p", { class: "texte-2" }, "Nous vous envoyons par e-mail les informations de paiement. Votre adhésion est activée dès réception, et vos tarifs membre s’appliquent alors automatiquement."));
  }
  const form = h("form", { class: "formulaire adhesion-choix" },
    h("fieldset", {},
      h("legend", {}, "Choisissez votre formule"),
      h("div", { class: "choix-grille" },
        Object.entries(FORMULES).map(([cle, f]) => h("label", { class: "choix" },
          h("input", { type: "radio", name: "formule", value: cle, checked: cle === "etudiant" && profilCourant?.profil === "etudiant" }),
          h("span", {}, f.nom, h("br"), h("small", {}, f.mensuel ? `${f.mensuel}${NB}€/mois ou ${f.annuel}${NB}€/an` : `${f.annuel}${NB}€/an`)))))),
    h("fieldset", {},
      h("legend", {}, "Paiement"),
      h("div", { class: "choix-grille" },
        h("label", { class: "choix" }, h("input", { type: "radio", name: "rythme", value: "annuel", checked: true }), h("span", {}, "À l’année")),
        h("label", { class: "choix" }, h("input", { type: "radio", name: "rythme", value: "mensuel" }), h("span", {}, "Au mois")))),
    h("p", { class: "note" }, "Sans reconduction automatique. La formule Entreprise se règle à l’année. Vous pouvez changer d’avis pendant 14 jours (« Renoncer au contrat ici »). ",
      h("a", { href: `${lienSite("poles/reseautage-mise-en-relation/")}#adhesion` }, "Voir le détail des formules")),
    h("div", { class: "formulaire__pied" }, h("button", { class: "bouton bouton--plein", type: "submit" }, "Demander mon adhésion")),
    h("p", { class: "formulaire__erreur", role: "alert", hidden: true }));
  form.addEventListener("submit", async (evenement) => {
    evenement.preventDefault();
    const formule = form.querySelector("input[name=formule]:checked")?.value;
    const rythme = form.querySelector("input[name=rythme]:checked")?.value || "annuel";
    const erreur = form.querySelector(".formulaire__erreur");
    if (!formule) { erreur.textContent = "Choisissez une formule."; erreur.hidden = false; return; }
    try {
      await service.demanderAdhesion(formule, formule === "entreprise" ? "annuel" : rythme);
      await rafraichir();
    } catch (e) { erreur.textContent = messageErreur(e); erreur.hidden = false; }
  });
  return h("div", {}, h("p", { class: "texte-2" }, "Rejoignez le Cercle Stell’ A-cademy : rencontres réseau gratuites, tarifs membre sur les ateliers, mises en relation offertes."), form);
}

function libellePaiement(i) {
  if (i.statut === "annulee") return "Annulée";
  if (i.paiement === "offert") return "Gratuit";
  if (i.paiement === "paye") return `Payé · ${libellePrix(Number(i.montant))}`;
  return `À régler · ${libellePrix(Number(i.montant))}`;
}

/** Ordinateur et iPad (deux colonnes) : « Prochaines sessions » et l’adhésion passent dans la colonne de gauche ;
 *  sur un écran étroit, elles reprennent leur place d’origine. */
function placerSectionsAGauche() {
  const gauche = $("[data-gauche]");
  if (!gauche) return;
  const sections = [...document.querySelectorAll("[data-a-gauche]")];
  sections.forEach((sec) => {
    if (!sec.repere) { sec.repere = document.createComment("place d’origine"); sec.before(sec.repere); }
  });
  const large = window.matchMedia("(min-width: 901px)");
  const appliquer = () => sections.forEach((sec) => {
    if (large.matches) gauche.append(sec);
    else sec.repere.after(sec);
  });
  appliquer();
  large.addEventListener?.("change", appliquer);
}
placerSectionsAGauche();

/** Téléphone et iPad à la verticale : le profil s’affiche en haut, juste sous « Bonjour », avant le résumé ;
 */
function placerProfil() {
  const profil = $("#profil");
  const resume = $("[data-resume]");
  if (!profil || !resume) return;
  const repere = document.createComment("place d’origine du profil");
  profil.before(repere);
  const etroit = window.matchMedia("(max-width: 900px)");
  const appliquer = () => {
    if (etroit.matches) {
      resume.before(profil); profil.classList.add("espace__profil-haut");
    } else {
      repere.after(profil); profil.classList.remove("espace__profil-haut");
    }
  };
  appliquer();
  etroit.addEventListener?.("change", appliquer);
}
placerProfil();

/** Sur tous les écrans : l’accueil montre le profil, « À faire », les outils bien-être et « Mes inscriptions ».
 *  Un lien de « Aller directement à » ouvre la partie choisie comme une nouvelle page à droite (seule, avec « Retour »).
 *  Sur un écran étroit, toutes les parties restent affichées les unes sous les autres. */
const ONGLET_PAR_DEFAUT = "inscriptions";
let ongletOuvert = ONGLET_PAR_DEFAUT;
let enPage = false;
// Téléphone : « Prochaines sessions » et l’adhésion s’ouvrent aussi comme une page (sur grand écran, elles sont à gauche).
const ecranEtroit = window.matchMedia("(max-width: 900px)");
function sectionsOnglets() {
  const exclure = ecranEtroit.matches ? "" : ":not([data-a-gauche])";
  return [...document.querySelectorAll(`[data-etat="tableau"] > .espace__section:not(.espace__section--premiere):not(.espace__section--toujours)${exclure}`)];
}
function boutonRetour() {
  let b = $("[data-retour-espace]");
  if (!b) {
    b = h("button", { class: "bouton-lien espace__retour", type: "button", "data-retour-espace": "" }, "← Retour à mon espace");
    b.addEventListener("click", () => history.state?.ongletEspace ? history.back() : ouvrirOnglet(ONGLET_PAR_DEFAUT, { page: false }));
  }
  return b;
}
function ouvrirOnglet(cible, { page = false, historique = false } = {}) {
  const sections = sectionsOnglets();
  const section = typeof cible === "string" ? sections.find((sec) => sec.id === cible || sec.querySelector(`#${CSS.escape(cible)}`)) : cible;
  if (!section) return false;
  ongletOuvert = section.id;
  enPage = page;
  const tableau = $('[data-etat="tableau"]');
  tableau.classList.toggle("espace--page", page);
  document.body.classList.toggle("espace-en-page", page); // téléphone : la page prend tout l’écran
  sections.forEach((sec) => sec.classList.toggle("est-ouvert", sec === section));
  if (page) {
    section.prepend(boutonRetour());
    section.classList.remove("espace__apparition");
    void section.offsetWidth; // relance l’animation d’ouverture
    section.classList.add("espace__apparition");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (historique) history.pushState({ ongletEspace: section.id }, "", `#${section.id}`);
  } else {
    $("[data-retour-espace]")?.remove();
  }
  document.querySelectorAll(".espace__resume-liens a").forEach((a) => {
    const id = a.getAttribute("href").slice(1);
    a.toggleAttribute("aria-current", page && Boolean(section.id === id || section.querySelector(`#${CSS.escape(id)}`)));
  });
  return true;
}
function brancherOnglets() {
  const tableau = $('[data-etat="tableau"]');
  if (!tableau || tableau.dataset.onglets) return;
  tableau.dataset.onglets = "1";
  sectionsOnglets().forEach((sec) => { if (!sec.id) sec.id = sec.getAttribute("aria-labelledby").replace(/^titre-/, ""); });
  tableau.classList.add("espace--onglets");
  ouvrirOnglet(ongletOuvert, { page: enPage });
  // Un lien vers « Prochaines sessions » ouvre la partie repliée.
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href="#titre-a-venir"]');
    const repli = $("[data-repli-sessions]");
    if (a && repli) repli.open = true;
  });
  // Tout lien interne vers une partie (raccourcis, « À faire », « Renoncer au contrat ici »…) l’ouvre comme une page.
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href").slice(1);
    if (id && ouvrirOnglet(id, { page: true, historique: true })) e.preventDefault();
  });
  // Bouton « précédent » du navigateur : revient à la partie d’avant, ou à l’accueil de l’espace.
  window.addEventListener("popstate", (e) => {
    if (e.state?.ongletEspace) ouvrirOnglet(e.state.ongletEspace, { page: true });
    else ouvrirOnglet(ONGLET_PAR_DEFAUT, { page: false });
  });
  const depuisAdresse = location.hash.slice(1);
  if (depuisAdresse && ouvrirOnglet(depuisAdresse, { page: true })) history.replaceState({ ongletEspace: ongletOuvert }, "", location.hash);
}

/** La méditation du jour, lue directement dans l’espace (même présentation que dans Stell’ Méditation). */
const typo = (t) => t.replace(/« /g, "«\u00a0").replace(/ (»|:|;|\?|!)/g, "\u00a0$1");
function boutonTelecharger(m) {
  return h("p", { class: "texte-du-jour__actions" }, h("button", { type: "button", class: "bouton bouton--trait", onclick: async (e) => {
    const b = e.currentTarget; b.disabled = true; b.textContent = "Préparation…";
    try { await telechargerMeditation(m); } finally { b.disabled = false; b.textContent = "⬇ Télécharger la méditation"; }
  } }, "⬇ Télécharger la méditation"));
}
/** « Bonjour Prénom. » toujours sur une seule ligne : la taille diminue si le prénom est long. */
function ajusterBonjour() {
  const titre = $("[data-titre]");
  if (!titre) return;
  titre.style.fontSize = "";
  let taille = parseFloat(getComputedStyle(titre).fontSize);
  const place = () => Math.min(titre.clientWidth, titre.parentElement?.clientWidth || Infinity);
  while (titre.scrollWidth > place() + 1 && taille > 14) {
    taille -= 1;
    titre.style.fontSize = `${taille}px`;
  }
}
window.addEventListener("resize", () => ajusterBonjour());
document.fonts?.ready?.then(() => ajusterBonjour());

function blocMeditationJour() {
  const m = MEDITATIONS[indexDuJour()];
  if (!m) return h("p", { class: "note" }, "La méditation du jour arrive bientôt.");
  return h("div", {},
    h("p", { class: "note" }, new Date().toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long" })),
    boutonTelecharger(m),
    h("article", { class: "texte-du-jour" },
      h("div", { class: "texte-du-jour__tete" },
        h("p", { class: "texte-du-jour__theme" }, m.theme),
        h("p", { class: "texte-du-jour__signature" }, h("span", { class: "texte-du-jour__by" }, "by"), " Stella K.")),
      h("h3", { class: "texte-du-jour__titre" }, typo(m.titre)),
      h("p", { class: "texte-du-jour__situation" }, typo(m.situation)),
      h("div", { class: "texte-du-jour__regard" }, h("h4", {}, "Un autre regard"), h("p", {}, typo(m.regard))),
      h("div", { class: "texte-du-jour__lecon" }, h("h4", {}, "À retenir"), h("p", {}, typo(m.lecon)))),
    h("p", {}, h("a", { class: "lien-fleche", href: lienSite("outils/meditation/") }, "Méditer quelques minutes avec Stell’ Méditation")));
}

/** Colonne de gauche (ordinateur et iPad) : l’essentiel en un coup d’œil, des raccourcis et la méditation du jour. */
function blocResume(inscriptions, parId, adhesion) {
  const aVenir = inscriptions
    .filter((i) => i.statut === "inscrite" && parId[i.session_id] && !estPassee(parId[i.session_id]))
    .sort((a, b) => String(parId[a.session_id].jour).localeCompare(String(parId[b.session_id].jour)));
  const prochaine = aVenir[0] && parId[aVenir[0].session_id];
  const ligne = (titre, ...contenu) => h("li", {}, h("span", { class: "espace__resume-titre" }, titre), h("span", {}, ...contenu));
  const lien = (texte, ancre) => h("a", { href: ancre }, texte);
  const nbAFaire = document.querySelectorAll("[data-a-faire] li").length;
  return [
    h("div", { class: "espace__resume-bloc" },
      h("p", { class: "surtitre" }, "En un coup d’œil"),
      h("ul", { class: "espace__resume-liste" },
        ligne("Prochaine séance", prochaine ? [`${libelleDate(prochaine)}`, h("br"), h("strong", {}, prochaine.titre)] : ["Aucune séance prévue"]),
        // L’adhésion figure dans le profil (souhait de la fondatrice), pas ici
        )),
    h("nav", { class: "espace__resume-bloc", "aria-label": "Aller à une partie de mon espace" },
      h("p", { class: "surtitre" }, "Aller directement à\u00a0:"),
      // Raccourcis classés par thème
      [["Au quotidien", [[nbAFaire ? `À faire (${nbAFaire})` : "À faire", "#titre-a-faire"], ["Méditation du jour", "#titre-meditation-jour"],
          ["Comment allez-vous\u00a0?", "#titre-point"]]],
        ["Ateliers et sessions", [["Mes inscriptions", "#titre-inscriptions"], ["Prochaines sessions", "#titre-a-venir"]]],
        ["Mes outils", [["Mes simulations", "#titre-simulations"], ["Mes outils", "#titre-mes-outils"],
          ["Ma progression Permis", "#titre-permis"], ["Mes ressources", "#titre-ressources"]]],
        ["Échanges et documents", [["Mes messages", "#titre-messages"],
          ...($("[data-raccourci-pieces]") && !$("[data-raccourci-pieces]").hidden ? [["Tickets et factures", "#titre-pieces"]] : []),
          ...($("[data-section-droits]") && !$("[data-section-droits]").hidden ? [["Mes droits d’étudiant/e", "#titre-droits"]] : []),
          ["Renoncer à un contrat", "#titre-renoncer"]]]]
        .map(([groupe, liens]) => h("div", { class: "espace__resume-groupe" },
          h("p", { class: "espace__resume-groupe-titre" }, groupe),
          h("ul", { class: "espace__resume-liens" }, liens.map(([t, a]) => h("li", {}, lien(t, a))))))),
    h("a", { class: "bouton bouton--nude espace__rdv", href: lienSite("consultation-decouverte/") }, "Prendre un rendez-vous"),
  ].filter(Boolean);
}

// Outils bien-être gratuits, proposés dans chaque espace (décision de la fondatrice du 25/12/2026).
const OUTILS_BIEN_ETRE = ["meditation", "respiration", "vide-tete", "boussole", "trousse"];

function blocBienEtre() {
  const bienEtre = OUTILS_BIEN_ETRE.filter((slug) => slug in outilsVisibles);
  const modeles = $("#cartes-outils-modeles")?.content;
  const cartes = modeles ? bienEtre.map((slug) => modeles.querySelector(`[data-slug="${slug}"]`)?.cloneNode(true)).filter(Boolean) : [];
  return cartes.length
    ? h("ul", { class: "cartes-outils cartes-outils--espace" }, cartes)
    : h("ul", { class: "raccourcis" }, bienEtre.map((slug) => h("li", {}, h("a", { href: lienSite(`outils/${slug}/`) }, nomSigne(outilsVisibles[slug])))));
}

function blocOutils() {
  const slugs = outilsPour(profilCourant.profil, outilsVisibles, profilCourant.domaine).filter((slug) => !OUTILS_BIEN_ETRE.includes(slug));
  const modeles = $("#cartes-outils-modeles")?.content;
  const cartes = modeles ? slugs.map((slug) => modeles.querySelector(`[data-slug="${slug}"]`)?.cloneNode(true)).filter(Boolean) : [];
  return h("div", {},
    h("p", { class: "texte-2" }, "Les simulateurs qui vous correspondent le plus, selon votre profil."),
    cartes.length
      ? h("ul", { class: "cartes-outils cartes-outils--espace" }, cartes)
      : h("ul", { class: "raccourcis" }, slugs.map((slug) =>
        h("li", {}, h("a", { href: lienSite(`outils/${slug}/`) }, nomSigne(outilsVisibles[slug]))))),
    h("p", {}, h("a", { class: "lien-fleche", href: lienSite("outils/") }, "Voir tous les simulateurs et outils")));
}

/** Résumé d’une simulation enregistrée, joint à un message. */
const resumeSimulation = (sim) => ({
  id: sim.id, outil: sim.outil, titre: sim.titre,
  resume: Array.isArray(sim.resume) ? sim.resume.slice(0, 6).map(([t, v]) => [String(t).slice(0, 80), String(v).slice(0, 80)]) : [],
});

// --- Messagerie ----------------------------------------------------------------------------------
let messagesCourants = [];
let brouillon = { texte: "", outil: null, simulation: null };
let arretEcoute = null;

function texteAvecLiens(texte) {
  return segmenterLiens(texte).map((m) => (m.lien ? h("a", { href: m.lien, target: "_blank", rel: "noopener" }, m.lien) : m.texte));
}

function bulle(m) {
  const sim = m.simulation;
  return h("li", { class: `fil__message${m.de_admin ? " fil__message--recu" : " fil__message--envoye"}` },
    h("p", { class: "fil__auteur" }, m.de_admin ? "Stell’ A-cademy" : "Vous", " · ", h("time", { datetime: m.cree_le }, horodatage(m.cree_le))),
    m.outil ? h("p", { class: "fil__outil" }, "Outil : ", nomSigneLigne(m.outil)) : null,
    sim ? h("p", { class: "fil__simulation" }, "Simulation jointe : ", nomSigneLigne(sim.titre),
      Array.isArray(sim.resume) && sim.resume.length ? [h("br"), sim.resume.map(([t, v]) => `${t} : ${v}`).join(" · ")] : null) : null,
    h("p", { class: "fil__texte" }, texteAvecLiens(m.texte)));
}

function dessinerMessages() {
  const zone = $("[data-messages]");
  if (!zone) return;
  const fil = h("ol", { class: "fil", "aria-label": "Conversation avec Stell’ A-cademy" },
    messagesCourants.length ? messagesCourants.map(bulle)
      : h("li", { class: "fil__vide" }, "Pas encore de message. Posez votre première question ci-dessous."));
  const zoneTexte = h("textarea", { name: "message", rows: "4", maxlength: "4000", "aria-label": "Votre message", placeholder: "Votre question…" });
  zoneTexte.value = brouillon.texte;
  zoneTexte.addEventListener("input", () => { brouillon.texte = zoneTexte.value; });
  const jointe = brouillon.simulation || brouillon.outil
    ? h("p", { class: "fil__jointe" }, brouillon.simulation ? ["Simulation jointe : ", nomSigneLigne(brouillon.simulation.titre)] : ["Outil : ", nomSigneLigne(brouillon.outil)], " ",
      h("button", { class: "bouton-lien", type: "button", onclick: () => { brouillon.simulation = null; brouillon.outil = null; dessinerMessages(); } }, "Retirer"))
    : null;
  const erreurZone = h("p", { class: "formulaire__erreur", role: "alert", hidden: true });
  const form = h("form", { class: "formulaire fil__formulaire", novalidate: true }, jointe, zoneTexte,
    h("div", { class: "formulaire__pied" }, h("button", { class: "bouton bouton--plein", type: "submit" }, "Envoyer")), erreurZone);
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const probleme = erreurMessage(zoneTexte.value);
    erreurZone.textContent = probleme; erreurZone.hidden = !probleme;
    if (probleme) return;
    const bouton = form.querySelector("[type=submit]");
    bouton.disabled = true;
    try {
      const envoye = await service.envoyerMessage({ texte: zoneTexte.value.trim(), outil: brouillon.simulation ? (outilsVisibles[brouillon.simulation.outil] || brouillon.outil) : brouillon.outil, simulation: brouillon.simulation });
      if (!messagesCourants.some((m) => m.id === envoye.id)) messagesCourants.push(envoye);
      brouillon = { texte: "", outil: null, simulation: null };
      dessinerMessages();
      $("[data-messages] textarea")?.focus();
    } catch (e) {
      erreurZone.textContent = /trop_de_messages/.test(String(e?.message)) ? "Beaucoup de messages en peu de temps : réessayez dans un moment." : "Le message n’a pas pu partir. Vérifiez votre connexion et réessayez.";
      erreurZone.hidden = false;
      bouton.disabled = false;
    }
  });
  zone.replaceChildren(fil, form);
  fil.scrollTop = fil.scrollHeight;
  const nonLus = messagesCourants.filter((m) => m.de_admin && !m.lu).length;
  const badge = $("[data-badge-messages]");
  badge.hidden = !nonLus;
  badge.textContent = nonLus ? `${nonLus} nouveau${nonLus > 1 ? "x" : ""}` : "";
  const raccourci = $("[data-badge-raccourci]");
  if (raccourci) { raccourci.hidden = !nonLus; raccourci.textContent = nonLus ? String(nonLus) : ""; }
}

/** Ouvre la messagerie avec une question préparée (outil, simulation). */
function poserQuestion({ aide, outil = null, titre = null, simulation = null }) {
  brouillon = { texte: debutQuestion({ aide, outil, titre }), outil, simulation };
  dessinerMessages();
  const zone = $("#messages");
  zone?.scrollIntoView({ behavior: "smooth", block: "start" });
  const t = $("[data-messages] textarea");
  if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); }
}

async function chargerMessages() {
  messagesCourants = await service.mesMessages().catch(() => []);
  dessinerMessages();
  if (messagesCourants.some((m) => m.de_admin && !m.lu)) {
    // Marqués lus côté base ; le badge reste visible pour cette visite.
    service.marquerMessagesLus().catch(() => {});
  }
  if (!arretEcoute) {
    arretEcoute = await service.ecouterMessages((m) => {
      if (messagesCourants.some((x) => x.id === m.id)) return;
      messagesCourants.push(m);
      dessinerMessages();
      if (m.de_admin) service.marquerMessagesLus().catch(() => {});
    }).catch(() => null);
  }
}

function blocSimulations(liste, rafraichir) {
  if (!liste.length) {
    return h("p", { class: "texte-2" }, "Aucune simulation enregistrée pour le moment. Dans chaque outil, touchez « Enregistrer dans mon espace » pour retrouver vos calculs ici, sur tous vos appareils.");
  }
  return h("ul", { class: "espace__liste" }, liste.map((sim) => {
    const supprimer = h("button", {
      class: "bouton-lien", type: "button",
      onclick: async (evenement) => {
        evenement.currentTarget.disabled = true;
        await service.supprimerSimulation(sim.id);
        await rafraichir();
      },
    }, "Supprimer", h("span", { class: "visuellement-cache" }, ` ${sim.titre}`));
    const resume = Array.isArray(sim.resume) && sim.resume.length
      ? h("p", { class: "note" }, sim.resume.slice(0, 3).map(([t, v]) => `${t} : ${v}`).join(" · "))
      : null;
    return h("li", { class: "espace__ligne" },
      h("div", {}, h("h3", {}, nomSigne(sim.titre)), resume),
      h("div", { class: "espace__ligne-droite" },
        h("a", { class: "bouton bouton--trait", href: `${lienSite(`outils/${sim.outil}/`)}?reprendre=${encodeURIComponent(sim.id)}` }, "Reprendre"),
        h("button", { class: "bouton-lien", type: "button", onclick: () => poserQuestion({ aide: "simulation", outil: outilsVisibles[sim.outil] || null, titre: sim.titre, simulation: resumeSimulation(sim) }) },
          "Poser une question", h("span", { class: "visuellement-cache" }, ` sur ${sim.titre}`)),
        supprimer));
  }));
}

async function blocPermis() {
  const locale = lirePermisLocal();
  let compte = null;
  try { compte = (await service.permis())?.donnees || null; } catch { compte = null; }
  const choix = choisirProgression(locale, compte);
  let message = "";
  if (choix.donnees && choix.source === "compte" && ecrirePermisLocal(choix.donnees)) {
    message = "Votre progression enregistrée dans votre compte a été récupérée sur cet appareil.";
  } else if (choix.donnees && choix.source === "appareil" && resumePermis(choix.donnees).questions + resumePermis(choix.donnees).examens > 0) {
    try { await service.enregistrerPermis(choix.donnees); message = "Votre progression est sauvegardée dans votre compte : vous la retrouverez sur vos autres appareils."; } catch { message = ""; }
  }
  const r = resumePermis(choix.donnees);
  if (!r.questions && !r.examens) {
    return h("div", {},
      h("p", { class: "texte-2" }, "Vous n’avez pas encore commencé la théorie du permis. Leçons, exercices et examens blancs sont gratuits ; connecté/e, votre progression vous suit sur tous vos appareils."),
      h("a", { class: "bouton bouton--trait", href: lienSite("permis/") }, "Commencer la théorie du permis"));
  }
  return h("div", {},
    h("dl", { class: "chiffres chiffres--espace" },
      h("div", { class: "chiffre" }, h("dt", {}, "Questions répondues"), h("dd", {}, h("span", { class: "chiffre__valeur" }, String(r.questions)))),
      h("div", { class: "chiffre" }, h("dt", {}, "Bonnes réponses"), h("dd", {}, h("span", { class: "chiffre__valeur" }, r.reussite == null ? "—" : `${r.reussite}${NB}%`))),
      h("div", { class: "chiffre" }, h("dt", {}, "Chapitres travaillés"), h("dd", {}, h("span", { class: "chiffre__valeur" }, `${r.chapitres}/20`))),
      h("div", { class: "chiffre" }, h("dt", {}, "Examens blancs"), h("dd", {}, h("span", { class: "chiffre__valeur" }, String(r.examens)),
        r.dernierScore ? h("span", { class: "chiffre__detail" }, `dernier : ${r.dernierScore}`) : null))),
    message ? h("p", { class: "note" }, message) : null,
    h("div", { class: "espace__actions" },
      h("a", { class: "bouton bouton--trait", href: lienSite("permis/progression/") }, "Voir ma progression détaillée"),
      h("a", { class: "bouton-lien", href: lienSite("permis/entrainement/") }, "Continuer l’entraînement")));
}

function blocRessources(liste, inscriptions, parId) {
  const ouvertes = liste.filter((r) => !r.session_id);
  const ateliers = liste.filter((r) => r.session_id);
  const ligne = (r) => h("li", { class: "espace__ligne" },
    h("div", {}, h("h3", {}, r.titre), r.description ? h("p", { class: "note" }, r.description) : null,
      r.session_id && parId[r.session_id] ? h("p", { class: "statut" }, `Support · ${parId[r.session_id].titre}`) : null),
    h("div", { class: "espace__ligne-droite" }, h("a", { class: "bouton bouton--trait", href: r.lien }, "Ouvrir")));
  return h("div", {},
    h("p", { class: "texte-2" }, "Fiches, modèles et supports des ateliers. Les supports d’un atelier sont ajoutés ici après la séance, pour les participants et les membres."),
    ouvertes.length || ateliers.length ? h("ul", { class: "espace__liste" }, [...ateliers, ...ouvertes].map(ligne)) : null);
}

// --- Comment allez-vous ? (point de situation + batterie) ---------------------------------------
const plusTard = {
  lire: (cle) => { try { return sessionStorage.getItem(`stell-plus-tard-${cle}`) === "1"; } catch { return false; } },
  noter: (cle) => { try { sessionStorage.setItem(`stell-plus-tard-${cle}`, "1"); } catch { /* sans stockage */ } },
};
const dateCourte = (d) => new Date(d).toLocaleDateString("fr-BE", { day: "numeric", month: "long" });
const lienRdv = (pole, sujet) => `${lienSite("contact/")}?pole=${pole}&sujet=${encodeURIComponent(sujet)}#rendez-vous`;

function liensOutils(slugs) {
  const visibles = slugs.filter((slug) => slug in outilsVisibles);
  return visibles.length ? h("ul", { class: "raccourcis raccourcis--petits" }, visibles.map((slug) =>
    h("li", {}, h("a", { href: lienSite(`outils/${slug}/`) }, nomSigne(outilsVisibles[slug]))))) : null;
}

function formulairePoint(cfg, point, rafraichir) {
  const erreur = h("p", { class: "formulaire__erreur", role: "alert", hidden: true });
  const form = h("form", { class: "formulaire point-form" },
    h("fieldset", {},
      h("legend", {}, cfg.titre),
      h("div", { class: "choix-colonne" }, Object.entries(cfg.reponses).map(([cle, r]) =>
        h("label", { class: "choix" }, h("input", { type: "radio", name: "reponse", value: cle, checked: point?.reponse === cle }), h("span", {}, r.libelle))))),
    h("label", { class: "case" }, h("input", { type: "checkbox", name: "recontact", checked: Boolean(profilCourant.recontact) }),
      h("span", {}, "J’accepte que Stell’ A-cademy voie ma réponse pour me recontacter si besoin (facultatif).")),
    h("div", { class: "espace__actions" },
      h("button", { class: "bouton bouton--plein", type: "submit" }, "Enregistrer"),
      point ? h("button", { class: "bouton-lien", type: "button", onclick: () => rafraichir() }, "Annuler")
        : h("button", { class: "bouton-lien", type: "button", onclick: () => { plusTard.noter("point"); rafraichir(); } }, "Plus tard")),
    erreur);
  form.addEventListener("submit", async (evenement) => {
    evenement.preventDefault();
    const reponse = form.querySelector("input[name=reponse]:checked")?.value;
    if (!reponse) { erreur.textContent = "Choisissez la réponse qui vous correspond le mieux."; erreur.hidden = false; return; }
    try {
      const recontact = form.recontact.checked;
      if (recontact !== Boolean(profilCourant.recontact)) {
        await service.majAccords({ recontact });
        profilCourant = { ...profilCourant, recontact };
      }
      await service.enregistrerPoint(reponse);
      await rafraichir();
    } catch (e) { erreur.textContent = messageErreur(e); erreur.hidden = false; }
  });
  return h("div", { class: "espace__carte point" }, form);
}

function blocPoint(point, rafraichir) {
  const cfg = pointPour(profilCourant.profil);
  const r = point && cfg.reponses[point.reponse];
  if (!r) {
    if (plusTard.lire("point")) {
      return h("p", { class: "note" }, h("button", { class: "bouton-lien", type: "button", onclick: () => { try { sessionStorage.removeItem("stell-plus-tard-point"); } catch { /* */ } rafraichir(); } }, cfg.titre.replace(" ?", "") + " : répondre maintenant"));
    }
    return formulairePoint(cfg, null, rafraichir);
  }
  const zone = h("div", {});
  const changer = () => zone.replaceChildren(formulairePoint(cfg, point, rafraichir));
  const confirmation = confirmationDue(point) ? h("div", { class: "point__confirmer" },
    h("p", {}, h("strong", {}, "Est-ce toujours le cas ?")),
    h("div", { class: "espace__actions" },
      h("button", { class: "bouton bouton--trait", type: "button", onclick: async () => { await service.enregistrerPoint(point.reponse); await rafraichir(); } }, "Oui, toujours"),
      h("button", { class: "bouton bouton--trait", type: "button", onclick: changer }, "Ça a changé"))) : null;
  zone.append(h("div", { class: "espace__carte point" },
    h("p", { class: "statut statut--ok" }, `Votre situation · ${dateCourte(point.cree_le)}`),
    h("p", { class: "point__reponse" }, r.libelle),
    h("p", { class: "texte-2" }, r.message),
    liensOutils(r.outils),
    r.pole ? h("a", { class: "bouton bouton--plein", href: lienRdv(r.pole, cfg.rdv) }, `Prendre rendez-vous : ${cfg.rdv.charAt(0).toLowerCase()}${cfg.rdv.slice(1)}`) : null,
    confirmation || h("button", { class: "bouton-lien", type: "button", onclick: changer }, "Ma situation a changé")));
  return zone;
}

function blocAide(niveau) {
  const conseil = CONSEIL_BAS[profilCourant.profil] || CONSEIL_BAS.particulier;
  if (niveau === "douce") {
    return h("div", { class: "aide aide--douce" }, h("p", {}, conseil), h("a", { class: "bouton-lien", href: lienRdv(1, "Faire le point avec quelqu’un") }, "Prendre un moment pour en parler avec nous"));
  }
  return h("div", { class: "aide", role: "note" },
    h("p", {}, h("strong", {}, "Vous traversez peut-être une période difficile. Vous n’avez pas à la porter seul/e.")),
    h("p", {}, conseil),
    h("ul", { class: "aide__liste" }, AIDE.map((a) => h("li", {}, h("a", { href: `tel:${a.tel.replace(/\s/g, "")}` }, `${a.nom} : ${a.tel}`), ` · ${a.detail}`))),
    h("a", { class: "bouton bouton--trait", href: lienRdv(1, "Faire le point avec quelqu’un") }, "Demander un rendez-vous avec nous"));
}

function courbeBatterie(historique) {
  const points = [...historique].slice(0, 14).reverse();
  if (points.length < 2) return null;
  return h("figure", { class: "batterie__courbe" },
    h("div", { class: "batterie__barres", role: "img", "aria-label": `Vos ${points.length} derniers niveaux : ${points.map((b) => NIVEAUX[b.niveau].libelle.toLowerCase()).join(", ")}` },
      points.map((b) => h("span", { class: `batterie__barre batterie__barre--${b.niveau}`, style: `height:${b.niveau * 20}%`, title: `${dateCourte(b.cree_le)} : ${NIVEAUX[b.niveau].libelle}` }))),
    h("figcaption", { class: "note" }, "Vos derniers niveaux, du plus ancien au plus récent."));
}

function blocBatterie(historique, rafraichir) {
  const p = profilCourant;
  if (!p.accord_batterie) {
    if (plusTard.lire("batterie")) return null;
    // D’abord les batteries, ensuite seulement les accords (souhait de la fondatrice, 08/12/2026).
    let choisi = null;
    const erreur = h("p", { class: "formulaire__erreur", role: "alert", hidden: true });
    const boutons = Object.entries(NIVEAUX).map(([n, info]) => h("button", {
      class: `batterie__bouton batterie__bouton--${n}`, type: "button", "aria-pressed": "false",
      onclick: () => {
        choisi = Number(n);
        boutons.forEach((b) => b.setAttribute("aria-pressed", String(b === boutons[Number(n) - 1])));
        erreur.hidden = true;
      },
    }, h("span", { class: "batterie__icone", "aria-hidden": "true" }, h("span", { style: `width:${n * 20}%` })), info.libelle));
    const form = h("form", { class: "formulaire batterie__accords" },
      h("label", { class: "case" }, h("input", { type: "checkbox", name: "accord" }),
        h("span", {}, "J’accepte que mon niveau d’énergie soit enregistré dans mon compte. Je peux l’effacer à tout moment.")),
      h("label", { class: "case" }, h("input", { type: "checkbox", name: "partage" }),
        h("span", {}, "J’accepte que Stell’ A-cademy voie mon niveau pour me proposer de l’aide (facultatif).")),
      h("div", { class: "espace__actions" },
        h("button", { class: "bouton bouton--trait", type: "submit" }, "Enregistrer mon niveau"),
        h("button", { class: "bouton-lien", type: "button", onclick: () => { plusTard.noter("batterie"); rafraichir(); } }, "Non merci")),
      erreur);
    form.addEventListener("submit", async (evenement) => {
      evenement.preventDefault();
      const dire = (t) => { erreur.textContent = t; erreur.hidden = false; };
      if (!choisi) return dire("Touchez d’abord la batterie qui vous ressemble aujourd’hui.");
      if (!form.accord.checked) return dire("Cochez la première case pour garder votre niveau.");
      const accords = { accord_batterie: new Date().toISOString(), partage_batterie: form.partage.checked };
      try {
        await service.majAccords(accords);
        profilCourant = { ...profilCourant, ...accords };
        await service.enregistrerBatterie(choisi);
        await rafraichir();
      } catch (e) { dire(messageErreur(e)); }
    });
    return h("div", { class: "espace__carte batterie" }, h("h3", {}, "Ma batterie"),
      h("p", { class: "texte-2" }, "Comment est votre batterie aujourd’hui ? Un geste suffit : vous suivez votre courbe, et nous vous proposons de l’aide quand ça ne va pas."),
      h("div", { class: "batterie__choix", role: "group", "aria-label": "Votre niveau d’énergie aujourd’hui" }, boutons),
      form);
  }
  const aujourdhui = batterieDuJour(historique);
  const choisir = h("div", { class: "batterie__choix", role: "group", "aria-label": "Votre niveau d’énergie aujourd’hui" },
    Object.entries(NIVEAUX).map(([n, info]) => h("button", {
      class: `batterie__bouton batterie__bouton--${n}`, type: "button", "aria-pressed": String(aujourdhui?.niveau === Number(n)),
      onclick: async (evenement) => {
        evenement.currentTarget.disabled = true;
        try { await service.enregistrerBatterie(Number(n)); await rafraichir(); } catch (e) { evenement.currentTarget.disabled = false; }
      },
    }, h("span", { class: "batterie__icone", "aria-hidden": "true" }, h("span", { style: `width:${n * 20}%` })), info.libelle)));
  const enfants = [h("h3", {}, "Ma batterie")];
  if (!aujourdhui) {
    if (plusTard.lire("batterie-jour")) {
      enfants.push(h("p", { class: "note" }, "Pas de niveau aujourd’hui. ", h("button", { class: "bouton-lien", type: "button", onclick: () => { try { sessionStorage.removeItem("stell-plus-tard-batterie-jour"); } catch { /* */ } rafraichir(); } }, "L’indiquer maintenant")));
    } else {
      enfants.push(h("p", { class: "texte-2" }, "Comment est votre batterie aujourd’hui ?"), choisir,
        h("button", { class: "bouton-lien", type: "button", onclick: () => { plusTard.noter("batterie-jour"); rafraichir(); } }, "Pas aujourd’hui"));
    }
  } else {
    const aide = niveauAide(historique);
    enfants.push(
      h("p", { class: "statut statut--ok" }, `Aujourd’hui · ${NIVEAUX[aujourdhui.niveau].libelle}`),
      h("p", { class: "texte-2" }, NIVEAUX[aujourdhui.niveau].message),
      aide !== "aucune" ? blocAide(aide) : null,
      liensOutils(OUTILS_BATTERIE[aujourdhui.niveau] || []),
      h("details", { class: "batterie__modifier" }, h("summary", {}, "Modifier mon niveau du jour"), choisir));
  }
  enfants.push(courbeBatterie(historique));
  const partage = h("label", { class: "case case--petite" }, h("input", {
    type: "checkbox", checked: Boolean(p.partage_batterie),
    onchange: async (evenement) => {
      const partage_batterie = evenement.currentTarget.checked;
      await service.majAccords({ partage_batterie });
      profilCourant = { ...profilCourant, partage_batterie };
    },
  }), h("span", {}, "Stell’ A-cademy peut voir mon niveau pour me proposer de l’aide"));
  enfants.push(h("div", { class: "batterie__reglages" }, partage,
    h("button", { class: "bouton-lien", type: "button", onclick: async () => { await service.effacerBatteries(); await rafraichir(); } }, "Effacer mon historique")));
  return h("div", { class: "espace__carte batterie" }, enfants);
}

// --- Mes droits d’étudiant/e (profil étudiant uniquement) -------------------------------------
function blocDroits() {
  const d = droitsEtudiants;
  if (!d || !Array.isArray(d.droits)) return null;
  const memo = (() => { try { return localStorage.getItem("stell-droits-onglet"); } catch { return null; } })();
  let actif = d.onglets[memo] ? memo : "ue";
  const date = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" });
  const panneau = h("div", { class: "droits__panneau", role: "tabpanel", id: "droits-panneau", tabindex: "0" });
  const onglets = Object.entries(d.onglets).map(([cle, nom]) => h("button", {
    class: "droits__onglet", type: "button", role: "tab", id: `droits-onglet-${cle}`, "aria-controls": "droits-panneau",
    onclick: () => choisir(cle),
    onkeydown: (evenement) => {
      if (evenement.key !== "ArrowRight" && evenement.key !== "ArrowLeft") return;
      const cles = Object.keys(d.onglets);
      const suivant = cles[(cles.indexOf(cle) + (evenement.key === "ArrowRight" ? 1 : cles.length - 1)) % cles.length];
      choisir(suivant);
      $(`#droits-onglet-${suivant}`).focus();
    },
  }, nom));
  function choisir(cle) {
    actif = cle;
    try { localStorage.setItem("stell-droits-onglet", cle); } catch { /* sans stockage */ }
    onglets.forEach((b) => {
      const oui = b.id === `droits-onglet-${cle}`;
      b.setAttribute("aria-selected", String(oui));
      b.tabIndex = oui ? 0 : -1;
    });
    panneau.setAttribute("aria-labelledby", `droits-onglet-${cle}`);
    panneau.replaceChildren(h("ul", { class: "droits__liste" }, d.droits.filter((x) => x.pour.includes(cle)).map((x) =>
      h("li", {}, h("details", { class: "droits__item" },
        h("summary", {}, h("span", { class: "statut" }, x.theme), h("span", { class: "droits__titre" }, x.titre)),
        h("p", {}, x.texte),
        h("p", { class: "note" }, "Source : ", ...x.sources.flatMap((s, i) => [i ? " · " : "", h("a", { href: s.url, rel: "noopener", target: "_blank" }, s.nom)]),
          ` · vérifié le ${date(x.verifie_le)}`))))));
  }
  choisir(actif);
  return h("div", { class: "droits" },
    h("p", { class: "texte-2" }, "Vos principaux droits, selon votre nationalité. Touchez un thème pour lire le détail."),
    h("div", { class: "droits__onglets", role: "tablist", "aria-label": "Votre situation" }, onglets),
    panneau,
    h("p", { class: "note droits__avertissement" },
      `${d.perimetre} Informations générales, vérifiées chaque semaine (dernière vérification : ${date(d.verifie_le)}). `,
      "Ce ne sont pas des conseils juridiques : votre établissement, votre commune ou l’organisme cité confirment votre situation."));
}

// --- Renoncer au contrat ici (droit de rétractation, 14 jours) ----------------------------------
let dernierAccuse = null;
const STATUT_RETRACTATION = { recue: "Reçue", remboursee: "Remboursée", traitee: "Traitée" };

function carteAccuse(r, envoi) {
  return h("div", { class: "espace__carte espace__carte--succes", tabindex: "-1", "data-accuse": "" },
    h("span", { class: "formulaire__merci-mot" }, "C’est noté."),
    h("h3", {}, "Votre rétractation est ", h("em", {}, "enregistrée.")),
    texteAccuse(r).map((l) => h("p", { class: "texte-2" }, l)),
    envoi === "ok"
      ? h("p", { class: "note" }, `Un accusé de réception vient de vous être envoyé par e-mail à ${r.email}.`)
      : h("p", { class: "note" }, "L’e-mail d’accusé de réception n’a pas pu partir tout de suite : gardez cette page (une capture d’écran suffit). Votre rétractation est bien enregistrée à l’heure indiquée, et nous vous envoyons l’accusé au plus vite."),
    service.demo ? h("p", { class: "note" }, "Démonstration : aucun e-mail n’est envoyé.") : null);
}

function declaration(contrat, emailCompte, surFin) {
  const nomParDefaut = profilCourant ? `${profilCourant.prenom} ${profilCourant.nom}` : "";
  const erreur = h("p", { class: "formulaire__erreur", role: "alert", hidden: true });
  const champNom = h("input", { type: "text", name: "nom", autocomplete: "name", value: nomParDefaut, required: true, maxlength: "160" });
  const form = h("form", { class: "formulaire renoncer__form", novalidate: true },
    h("p", { class: "surtitre" }, "Déclaration de rétractation"),
    h("label", { class: "champ" }, "Votre nom", champNom),
    h("dl", { class: "espace__profil" },
      h("dt", {}, "Contrat"), h("dd", {}, contrat.libelle),
      h("dt", {}, "Accusé de réception envoyé à"), h("dd", {}, emailCompte || "l’adresse de votre compte")),
    h("p", { class: "note" }, "En confirmant, vous renoncez à ce contrat. L’inscription ou l’adhésion est annulée."),
    h("div", { class: "formulaire__pied" },
      h("button", { class: "bouton bouton--trait", type: "button", onclick: surFin }, "Retour"),
      h("button", { class: "bouton bouton--plein", type: "submit" }, "Confirmer la rétractation")),
    erreur);
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const erreurs = erreursDeclaration({ nom: champNom.value, contrat });
    if (Object.keys(erreurs).length) { erreur.textContent = Object.values(erreurs)[0]; erreur.hidden = false; return; }
    const bouton = form.querySelector("[type=submit]");
    bouton.disabled = true;
    erreur.hidden = true;
    let r;
    try {
      r = await service.renoncer(contrat.sorte, contrat.id, champNom.value.trim());
    } catch (e) {
      bouton.disabled = false;
      erreur.textContent = messageErreur(e);
      erreur.hidden = false;
      return;
    }
    let envoi = "ok";
    if (!r.accuse_envoye_le) {
      try { await service.envoyerAccuse(r.id); } catch { envoi = "echec"; }
    }
    dernierAccuse = { r, envoi };
    await afficherTableau();
    $("[data-accuse]")?.focus();
  });
  return form;
}

async function blocRenoncer(inscriptions, adhesion, parId, retractations) {
  const emailCompte = (await service.utilisateur())?.email || "";
  const contrats = contratsRenoncables({ inscriptions, adhesion, sessions: parId });
  const zone = h("div", { class: "renoncer" });
  if (dernierAccuse) zone.append(carteAccuse(dernierAccuse.r, dernierAccuse.envoi));
  zone.append(h("p", { class: "texte-2" },
    "Vous avez 14 jours après une inscription ou une adhésion pour changer d’avis, sans donner de raison. ",
    h("a", { href: `${lienSite("conditions-generales/")}#retractation` }, "Vos droits en détail")));
  if (!contrats.length) {
    zone.append(h("p", { class: "note" }, "Aucun contrat en cours de délai de rétractation pour le moment. Vous pouvez aussi nous écrire à ",
      h("a", { href: "mailto:contact@stellacademy.com" }, "contact@stellacademy.com"), "."));
  } else {
    zone.append(h("ul", { class: "espace__liste" }, contrats.map((c) => {
      const ici = h("div", { class: "renoncer__declaration", hidden: true });
      const bouton = h("button", {
        class: "bouton bouton--trait", type: "button",
        onclick: () => {
          ici.replaceChildren(declaration(c, emailCompte, () => { ici.hidden = true; bouton.hidden = false; }));
          ici.hidden = false; bouton.hidden = true;
          ici.querySelector("input")?.focus();
        },
      }, "Renoncer au contrat ici");
      return h("li", { class: "espace__ligne renoncer__ligne" },
        h("div", {},
          h("h3", {}, c.libelle),
          h("p", { class: "note" }, `Possible jusqu’au ${jourEnLettres(c.fin)} inclus`, c.detail ? ` · ${c.detail}` : "")),
        h("div", { class: "espace__ligne-droite" }, bouton),
        ici);
    })));
  }
  if (retractations.length) {
    zone.append(h("details", { class: "renoncer__historique" },
      h("summary", {}, `Mes rétractations (${retractations.length})`),
      h("ul", { class: "espace__liste" }, retractations.map((r) => h("li", { class: "espace__ligne" },
        h("div", {}, h("h3", {}, r.libelle), h("p", { class: "note" }, `Reçue le ${horodatageLettres(r.recue_le)}`)),
        h("div", { class: "espace__ligne-droite" }, h("p", { class: "statut" }, STATUT_RETRACTATION[r.statut] || r.statut)))))));
  }
  return zone;
}

/** Après une inscription : propose (sans obliger) de laisser un numéro pour être joint le jour J. */
function demandeTelephone() {
  const champ = h("input", { type: "tel", name: "telephone", autocomplete: "tel", maxlength: "30" });
  const zone = h("form", { class: "formulaire espace__telephone", novalidate: true },
    h("label", { class: "champ" }, "Un numéro pour vous joindre le jour J ? ", h("span", { class: "champ__aide" }, "(facultatif)"), champ),
    h("div", { class: "formulaire__pied" }, h("button", { class: "bouton bouton--trait", type: "submit" }, "Enregistrer mon numéro")));
  zone.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const numero = champ.value.trim();
    if (!numero) return;
    const p = profilCourant;
    try {
      await service.enregistrerProfil({
        prenom: p.prenom, nom: p.nom, profil: p.profil, domaine: p.domaine || null, metier: p.metier || null,
        telephone: numero.slice(0, 30), newsletter: Boolean(p.newsletter),
      });
      profilCourant = { ...p, telephone: numero.slice(0, 30) };
      zone.replaceChildren(h("p", { class: "note" }, "Merci, votre numéro est enregistré (modifiable dans « Mon profil »)."));
    } catch (e) {
      zone.append(h("p", { class: "formulaire__erreur", role: "alert" }, messageErreur(e)));
    }
  });
  return zone;
}

// --- Fichiers à emporter (agenda, attestation) -------------------------------------------------
const surIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function telechargerFichier(contenu, nomFichier, type) {
  const fichier = new Blob([contenu], { type });
  const url = URL.createObjectURL(fichier);
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  if (surIOS()) {
    const f = typeof File === "function" ? new File([fichier], nomFichier, { type }) : null;
    if (type === "application/pdf" && f && navigator.canShare && navigator.canShare({ files: [f] })) {
      navigator.share({ files: [f], title: nomFichier }).catch(() => {});
      return;
    }
    if (type === "text/calendar") { window.location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(contenu)}`; return; }
    if (window.open(url, "_blank")) return;
  }
  const a = Object.assign(document.createElement("a"), { href: url, download: nomFichier, rel: "noopener" });
  document.body.appendChild(a); a.click(); a.remove();
}
const nomFichierSur = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

function boutonsAgenda(s) {
  const lien = window.location.href.split("#")[0].split("?")[0];
  return h("div", { class: "espace__agenda" },
    h("button", { class: "bouton-lien", type: "button", onclick: () => telechargerFichier(fichierIcs(s, { lien }), `stell-${nomFichierSur(s.titre)}.ics`, "text/calendar") }, "Ajouter à mon agenda"),
    h("a", { class: "bouton-lien", href: lienGoogleAgenda(s, { lien }), target: "_blank", rel: "noopener" }, "Google Agenda"));
}

function boutonAttestation(i, s) {
  return h("button", {
    class: "bouton bouton--trait", type: "button",
    onclick: () => {
      const octets = creerCertificat({ prenom: profilCourant.prenom, nom: profilCourant.nom, session: s, numero: `STELL-${s.date.replace(/-/g, "")}-${String(i.id).slice(0, 8).toUpperCase()}` });
      telechargerFichier(octets, `certificat-${nomFichierSur(s.titre)}.pdf`, "application/pdf");
    },
  }, "Mon certificat (PDF)");
}

const avatarInitiales = (p, classe = "") => h("span", { class: `avatar-initiales ${classe}`.trim(), "aria-hidden": "true" }, initiales(p?.prenom, p?.nom));

function blocAFaire(liste) {
  if (!liste.length) return h("p", { class: "texte-2" }, "Rien à faire pour le moment : tout est en ordre.");
  return h("div", { class: "espace__carte espace__a-faire" },
    h("ul", {}, liste.map((x) => h("li", {}, h("a", { href: x.ancre }, x.texte)))));
}

// Mode essai du paiement : tant que Stripe n’est pas activé pour tous, le bouton n’apparaît que sur l’appareil
// où l’on a ouvert une page avec « ?stripe-test=1 » dans l’adresse (« ?stripe-test=0 » pour l’enlever).
// Gardé ici (fichier versionné par la construction) pour ne pas dépendre d’un config.js resté en cache.
const CLE_ESSAI_STRIPE = "stell-stripe-test";
function essaiStripe() {
  try {
    const p = new URLSearchParams(location.search).get("stripe-test");
    if (p === "1") localStorage.setItem(CLE_ESSAI_STRIPE, "1");
    if (p === "0") localStorage.removeItem(CLE_ESSAI_STRIPE);
    return localStorage.getItem(CLE_ESSAI_STRIPE) === "1";
  } catch {
    return false;
  }
}
essaiStripe();
const paiementEnLignePret = () => stripeActif() || essaiStripe();

/** Bouton « Payer en ligne » (Bancontact ou carte) : ouvre la page de paiement Stripe. Caché tant que Stripe n’est pas activé. */
function boutonPayer(objet, id, montant) {
  if (!paiementEnLignePret() || !id || !(Number(montant) > 0)) return null;
  const message = h("p", { class: "formulaire__erreur", role: "alert", hidden: true });
  const bouton = h("button", { class: "bouton bouton--plein", type: "button", onclick: async () => {
    message.hidden = true;
    bouton.disabled = true;
    bouton.textContent = "Ouverture de la page de paiement…";
    try {
      window.location.href = await service.payerEnLigne(objet, id);
    } catch (e) {
      const code = String(e?.message || "").match(/^[a-z_0-9]+$/)?.[0];
      message.textContent = messageErreur(e) + (code ? ` (code : ${code})` : "");
      message.hidden = false;
      bouton.disabled = false;
      bouton.textContent = `Payer ${libellePrix(Number(montant))} en ligne`;
    }
  } }, `Payer ${libellePrix(Number(montant))} en ligne`);
  return h("div", { class: "paiement-en-ligne" },
    bouton,
    h("p", { class: "note" }, "Bancontact ou carte bancaire, sur la page sécurisée de notre prestataire de paiement."),
    message);
}

/** Message au retour de la page de paiement (?paiement=ok ou ?paiement=annule). */
function messageRetourPaiement() {
  const etat = new URLSearchParams(window.location.search).get("paiement");
  if (!etat) return null;
  history.replaceState(null, "", window.location.pathname + window.location.hash);
  return etat === "ok"
    ? h("p", { class: "message message--ok", role: "status" }, "Merci, votre paiement est bien reçu. Sa confirmation apparaît ici dans quelques secondes : rechargez la page si besoin.")
    : h("p", { class: "message", role: "status" }, "Le paiement a été annulé : rien n’a été débité. Vous pouvez réessayer quand vous voulez.");
}

/** Les informations de virement, avec un bouton « Copier » pour chacune (affichées seulement quand le compte est actif). */
function blocVirement(montant, id) {
  if (!virementPret() || !(Number(montant) > 0)) return null;
  const copier = (valeur) => h("button", { class: "bouton-lien", type: "button", onclick: async (ev) => {
    try { await navigator.clipboard.writeText(valeur); ev.currentTarget.textContent = "Copié ✓"; } catch { /* sans presse-papiers */ }
  } }, "Copier");
  const ligne = (cle, valeur, aCopier = valeur) => [h("dt", {}, cle), h("dd", {}, h("span", { class: "virement__valeur" }, valeur), " ", copier(aCopier))];
  const comm = communicationStructuree(id);
  return h("div", { class: "virement" },
    h("p", { class: "surtitre" }, "Paiement par virement"),
    h("dl", { class: "espace__profil" },
      ligne("Bénéficiaire", VIREMENT.beneficiaire),
      ligne("IBAN", VIREMENT.iban, VIREMENT.iban.replace(/\s/g, "")),
      VIREMENT.bic ? ligne("BIC", VIREMENT.bic) : null,
      ligne("Montant", libellePrix(Number(montant)), String(Number(montant)).replace(".", ",")),
      ligne("Communication", comm)),
    h("p", { class: "note" }, "Indiquez bien la communication : elle nous permet de reconnaître votre paiement."));
}

/** Retour au simulateur : la personne venait d’un outil payant et s’est connectée pour payer. */
function retourVersOutil() {
  try {
    const brut = localStorage.getItem("stell-retour-outil");
    if (!brut) return false;
    localStorage.removeItem("stell-retour-outil");
    const { url, ts } = JSON.parse(brut);
    if (typeof url !== "string" || !/^\/[a-z0-9/._-]*outils\/[a-z0-9-]+\/(index\.html)?$/.test(url) || Date.now() - ts > 2 * 60 * 60 * 1000) return false;
    window.location.href = url;
    return true;
  } catch {
    return false;
  }
}

async function afficherTableau() {
  if (retourVersOutil()) return;
  const [sessions, places, inscriptions, adhesion, simulations, ressources, point, batteries, retractations, suivi, pieces] = await Promise.all([
    service.sessions(), service.placesRestantes(), service.mesInscriptions(), service.monAdhesion(),
    service.mesSimulations().catch(() => []), service.ressources().catch(() => []),
    service.monPoint().catch(() => null), service.mesBatteries().catch(() => []),
    service.mesRetractations().catch(() => []),
    service.monSuivi().catch(() => null), service.mesPieces().catch(() => []),
  ]);
  const parId = Object.fromEntries(sessions.map((s) => [s.id, s]));
  const membre = adhesion?.statut === "active";
  const tarif = (s) => prixPour(s, { profil: profilCourant.profil, membre });
  const rafraichir = () => afficherTableau();

  $("[data-titre]").innerHTML = "";
  // Les initiales à côté de « Bonjour », et pas de petit titre « Mon espace » en double avec l’en-tête
  $("[data-titre]").classList.add("espace__bonjour");
  $("[data-titre]").append(avatarInitiales(profilCourant), h("span", {}, "Bonjour ", h("em", {}, `${profilCourant.prenom}.`)));
  const surtitreEspace = $(".espace__intro > .surtitre");
  if (surtitreEspace) surtitreEspace.hidden = true;
  ajusterBonjour();
  $("[data-intro]").textContent = "Vos outils, vos simulations, votre progression au permis et vos inscriptions, au même endroit.";

  // Confirmation d’une inscription demandée depuis un tableau de sessions
  const zone = $("[data-confirmation]");
  zone.replaceChildren();
  const retourPaiement = messageRetourPaiement();
  if (retourPaiement) zone.append(retourPaiement);
  const deja = inscriptions.find((i) => i.session_id === enAttente && i.statut === "inscrite");
  const cible = parId[enAttente];
  if (enAttente && deja) oublierAttente();
  else if (enAttente && !cible) {
    zone.append(h("p", { class: "formulaire__erreur", role: "alert" }, messageErreur("session_inconnue")));
    oublierAttente();
  } else if (cible) {
    const restantes = places[cible.id];
    const prix = tarif(cible);
    const erreur = h("p", { class: "formulaire__erreur", role: "alert", hidden: true });
    const confirmer = h("button", {
      class: "bouton bouton--plein", type: "button", disabled: restantes <= 0 || estPassee(cible),
      onclick: async (evenement) => {
        evenement.currentTarget.disabled = true;
        try {
          const ligne = await service.sInscrire(cible.id);
          oublierAttente();
          await afficherTableau();
          $("[data-confirmation]").append(h("div", { class: "espace__carte espace__carte--succes", tabindex: "-1" },
            h("span", { class: "formulaire__merci-mot" }, "C’est noté."),
            h("h2", {}, "Votre place est ", h("em", {}, "réservée.")),
            h("p", { class: "texte-2" }, `« ${cible.titre} » · ${libelleDate(cible)}.`),
            Number(ligne.montant) > 0
              ? (virementPret() || paiementEnLignePret()
                ? [boutonPayer("inscription", ligne.id, ligne.montant), blocVirement(ligne.montant, ligne.id)]
                : h("p", { class: "texte-2" }, `Montant : ${libellePrix(Number(ligne.montant))}. Nous vous envoyons par e-mail les informations de paiement par virement.`))
              : h("p", { class: "texte-2" }, "Cette session est gratuite pour vous."),
            cible.debut ? null : h("p", { class: "texte-2" }, "Séance individuelle : nous vous contactons pour fixer l’heure ensemble."),
            profilCourant?.telephone ? null : demandeTelephone(),
            h("p", { class: "note" }, "Vous pouvez changer d’avis pendant 14 jours : bouton « Renoncer au contrat ici », plus bas dans votre espace."),
            service.demo ? h("p", { class: "note" }, "Démonstration : aucun e-mail n’est envoyé.") : null));
          $("[data-confirmation] .espace__carte--succes").focus();
        } catch (e) {
          evenement.currentTarget.disabled = false;
          erreur.textContent = messageErreur(e);
          erreur.hidden = false;
        }
      },
    }, restantes <= 0 ? "Complet" : "Confirmer mon inscription");
    zone.append(h("div", { class: "espace__carte espace__carte--accent" },
      h("p", { class: "surtitre" }, "Inscription"),
      h("h2", {}, "Confirmez ", h("em", {}, "votre place.")),
      carteSession(cible, { places: restantes, prix }),
      prix < cible.prix ? h("p", { class: "note" }, membre ? "Tarif membre appliqué." : "Tarif étudiant appliqué.") : null,
      h("div", { class: "espace__actions" }, confirmer,
        h("button", { class: "bouton bouton--trait", type: "button", onclick: () => { oublierAttente(); afficherTableau(); } }, "Pas maintenant")),
      erreur));
  }

  // Comment allez-vous ?
  $("[data-point]").replaceChildren(blocPoint(point, rafraichir));
  $("[data-batterie]").replaceChildren(...[blocBatterie(batteries, rafraichir)].filter(Boolean));

  // Droits des étudiants : seulement dans l’espace étudiant
  const estEtudiant = profilCourant.profil === "etudiant";
  $("[data-section-droits]").hidden = !estEtudiant;
  $("[data-droits]").replaceChildren(...(estEtudiant ? [blocDroits()].filter(Boolean) : []));

  // Mes tickets et factures (suivi administratif ou adhésion Pro ; une invitation pour les autres indépendants)
  const zonePieces = blocPieces({ service, h, messageErreur, profil: profilCourant, adhesion, suivi, pieces, rafraichir });
  $("[data-section-pieces]").hidden = !zonePieces;
  $("[data-raccourci-pieces]").hidden = !zonePieces || !zonePieces.classList.contains("pieces");
  $("[data-pieces]").replaceChildren(...(zonePieces ? [zonePieces] : []));

  // Outils, simulations, Permis, ressources (gratuits, pour tout le monde)
  $("[data-mes-outils]").replaceChildren(blocOutils());
  $("[data-bien-etre]")?.replaceChildren(blocBienEtre());
  $("[data-meditation-jour]")?.replaceChildren(blocMeditationJour());
  $("[data-simulations]").replaceChildren(blocSimulations(simulations, rafraichir));
  blocPermis().then((bloc) => $("[data-permis]").replaceChildren(bloc));
  $("[data-ressources]").replaceChildren(blocRessources(ressources, inscriptions, parId));

  // Mes inscriptions
  const liste = $("[data-inscriptions]");
  liste.replaceChildren();
  if (!inscriptions.length) {
    liste.append(h("p", { class: "texte-2" }, "Aucune inscription pour le moment. Les ateliers et rencontres à venir sont un peu plus bas."));
  } else {
    const ligneInscription = (i) => {
      const s = parId[i.session_id];
      if (!s) return null;
      const passee = estPassee(s);
      const annulable = i.statut === "inscrite" && peutAnnuler(s);
      const confirmerAnnulation = h("div", { class: "espace__actions", hidden: true },
        h("span", { class: "note" }, "Annuler cette inscription ?"),
        h("button", {
          class: "bouton bouton--trait", type: "button",
          onclick: async (evenement) => {
            evenement.currentTarget.disabled = true;
            try { await service.annuler(i.id); await afficherTableau(); } catch (e) {
              evenement.currentTarget.disabled = false;
              confirmerAnnulation.append(h("p", { class: "formulaire__erreur", role: "alert" }, messageErreur(e)));
            }
          },
        }, "Oui, annuler"),
        h("button", { class: "bouton-lien", type: "button", onclick: () => { confirmerAnnulation.hidden = true; } }, "Non"));
      return h("li", { class: `espace__ligne${i.statut === "annulee" ? " espace__ligne--annulee" : ""}` },
        h("div", {},
          h("p", { class: "statut" }, i.statut === "annulee" ? "Annulée" : passee ? "Passée" : "À venir"),
          h("h3", {}, s.titre),
          h("p", { class: "note" }, `${libelleDate(s)} · ${s.lieu || "lieu communiqué bientôt"}`)),
        h("div", { class: "espace__ligne-droite" },
          h("p", { class: i.paiement === "a_payer" && i.statut !== "annulee" ? "statut statut--attente" : "statut" }, libellePaiement(i)),
          i.statut === "inscrite" && !passee ? boutonsAgenda(s) : null,
          i.statut === "inscrite" && i.paiement === "a_payer" ? boutonPayer("inscription", i.id, i.montant) : null,
          i.statut === "inscrite" && i.paiement === "a_payer" ? blocVirement(i.montant, i.id) : null,
          attestationDisponible(i, s) ? boutonAttestation(i, s) : null,
          annulable ? h("button", { class: "bouton-lien", type: "button", onclick: () => { confirmerAnnulation.hidden = false; } }, "Annuler") : null,
          confirmerAnnulation));
    };
    const triees = trierInscriptions(inscriptions, parId);
    const actives = triees.filter((i) => i.statut !== "annulee");
    const annulees = triees.filter((i) => i.statut === "annulee");
    liste.append(actives.length
      ? h("ul", { class: "espace__liste" }, actives.map(ligneInscription))
      : h("p", { class: "texte-2" }, "Aucune inscription en cours. Les ateliers et rencontres à venir sont un peu plus bas."));
    if (annulees.length) {
      liste.append(h("details", { class: "espace__annulees" },
        h("summary", {}, `Inscriptions annulées (${annulees.length})`),
        h("ul", { class: "espace__liste" }, annulees.map(ligneInscription))));
    }
  }

  // Renoncer au contrat ici
  $("[data-renoncer]").replaceChildren(await blocRenoncer(inscriptions, adhesion, parId, retractations));

  // Prochaines sessions
  const inscrites = new Set(inscriptions.filter((i) => i.statut === "inscrite").map((i) => i.session_id));
  const aVenir = sessions.filter((s) => !inscrites.has(s.id) && !estPassee(s) && s.id !== enAttente
    && !POLES_DATES_A_CONFIRMER.includes(Number(s.pole)));
  const zoneAVenir = $("[data-a-venir]");
  const montrerTout = zoneAVenir.dataset.tout === "1";
  const visibles = montrerTout ? aVenir : aVenir.slice(0, 4);
  zoneAVenir.replaceChildren(aVenir.length
    ? h("div", { class: "sessions-grille" }, visibles.map((s) => carteSession(s, {
      places: places[s.id], prix: tarif(s),
      enfants: h("button", {
        class: "bouton bouton--trait", type: "button", disabled: places[s.id] <= 0,
        onclick: () => {
          enAttente = s.id;
          afficherTableau().then(() => $("[data-confirmation]").scrollIntoView({ behavior: "smooth", block: "start" }));
        },
      }, places[s.id] <= 0 ? "Complet" : "M’inscrire"),
    })))
    : h("p", { class: "texte-2" }, "Vous êtes inscrit/e à toutes les sessions annoncées. Les prochaines dates arrivent bientôt."));
  if (aVenir.length > visibles.length) {
    zoneAVenir.append(h("button", {
      class: "bouton-lien espace__plus", type: "button",
      onclick: () => { zoneAVenir.dataset.tout = "1"; afficherTableau(); },
    }, aVenir.length - visibles.length === 1 ? "Voir l’autre session" : `Voir les ${aVenir.length - visibles.length} autres sessions`));
  }

  // Adhésion et profil
  $("[data-adhesion]").replaceChildren(blocAdhesion(adhesion, rafraichir));
  const p = profilCourant;
  $("[data-profil-court]").replaceChildren(
    h("span", {}, [PROFILS[p.profil], libelleDomaine(p.profil, p.domaine), p.metier].filter(Boolean).join(" · ")));
  $("[data-resume-profil]").replaceChildren(h("dl", { class: "espace__profil" },
    h("dt", {}, "Nom"), h("dd", {}, `${p.prenom} ${p.nom}`),
    h("dt", {}, "Profil"), h("dd", {}, PROFILS[p.profil] || "—"),
    h("dt", {}, p.profil === "etudiant" ? "Études" : "Domaine"), h("dd", {}, libelleDomaine(p.profil, p.domaine) || "—"),
    h("dt", {}, "Métier / études"), h("dd", {}, p.metier || "—"),
    h("dt", {}, "E-mail"), h("dd", {}, (await service.utilisateur())?.email || "—"),
    h("dt", {}, "Téléphone"), h("dd", {}, p.telephone || "—"),
    h("dt", {}, "Actualités"), h("dd", {}, p.newsletter ? "Oui" : "Non"),
    h("dt", {}, "Adhésion"), h("dd", {}, ...(adhesion?.statut === "active"
      ? [`${libelleFormule(adhesion)}${adhesion.fin ? ` · jusqu’au ${new Date(adhesion.fin).toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" })}` : ""} · `, h("a", { href: "#titre-adhesion" }, "voir ma carte")]
      : adhesion?.statut === "demandee" ? ["Demande en attente de paiement · ", h("a", { href: "#titre-adhesion" }, "voir")]
        : ["Pas encore membre · ", h("a", { href: "#titre-adhesion" }, "découvrir l’adhésion")]))));

  await chargerMessages();
  $("[data-a-faire]").replaceChildren(...[blocAFaire(aFaire({
    inscriptions, sessions: parId, adhesion,
    nonLus: messagesCourants.filter((m) => m.de_admin && !m.lu).length,
  }))].filter(Boolean));
  if (questionEnAttente) {
    const q = questionEnAttente;
    questionEnAttente = null;
    ["question", "outil"].forEach((cle) => parametres.delete(cle));
    history.replaceState(null, "", window.location.pathname + (parametres.toString() ? `?${parametres}` : ""));
    if (q.aide === "simulation") {
      // Résultats gardés par la page de l’outil : enregistrés dans « Mes simulations » et joints au message.
      let attente = null;
      try { attente = JSON.parse(localStorage.getItem("stell-question-simulation") || "null"); localStorage.removeItem("stell-question-simulation"); } catch { attente = null; }
      if (attente && Date.now() - (attente.ts || 0) < 864e5 && attente.outil) {
        const date = new Date().toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" });
        const titre = `${attente.nom || q.outil || "Simulation"} · ${date}`;
        let id = null;
        try { id = (await service.enregistrerSimulation({ outil: attente.outil, titre, resume: attente.resume || [], donnees: attente.donnees || {} }))?.id || null; } catch { id = null; }
        q.titre = titre;
        q.simulation = resumeSimulation({ id, outil: attente.outil, titre, resume: attente.resume || [] });
        if (id) $("[data-simulations]")?.replaceChildren(blocSimulations(await service.mesSimulations().catch(() => []), afficherTableau));
      }
    }
    setTimeout(() => poserQuestion(q), 50);
  }

  // Lien vers l’espace admin (seulement si la base confirme que la personne est administratrice)
  const lienAdmin = $("[data-lien-admin]");
  if (lienAdmin) {
    const admin = await service.estAdmin().catch(() => false);
    lienAdmin.hidden = !admin;
    if (admin) {
      const n = await service.nbDemandesNouvelles().catch(() => 0);
      $("[data-nb-demandes]").textContent = n ? `Vous avez ${n} nouvelle${n > 1 ? "s" : ""} demande${n > 1 ? "s" : ""}. ` : "";
    }
  }

  montrer("tableau");
  // Colonne de gauche (ordinateur et iPad), en dernier : elle reprend l’état des parties ci-dessus.
  const resume = $("[data-resume]");
  if (resume) { resume.replaceChildren(...blocResume(inscriptions, parId, adhesion)); resume.hidden = false; }
  brancherOnglets();
  ouvrirOnglet(ongletOuvert, { page: enPage });
}

// --- Aiguillage ------------------------------------------------------------------------------------
async function afficher() {
  try {
    const utilisateur = await service.utilisateur();
    if (!utilisateur) { afficherConnexion(); return; }
    profilCourant = await service.profil();
    if (!profilCourant) { afficherProfil(false); return; }
    await afficherTableau();
  } catch (e) {
    montrer("chargement");
    $("[data-etat=chargement]").replaceChildren(h("p", { class: "formulaire__erreur", role: "alert" }, messageErreur(e)));
  }
}

async function demarrer() {
  if (apercu) {
    // Aperçu privé : toujours la démonstration (les vrais comptes se testent sur le site).
    service = serviceDemo(sessionsPage);
    $("[data-demo]").hidden = false;
  } else if (estConfigure()) {
    service = await serviceSupabase();
  } else {
    const s = sessionsPage.find((x) => x.id === enAttente);
    if (s) {
      const lien = $("[data-lien-contact]");
      lien.href = `${lienSite("contact/")}?pole=${s.pole}&session=${encodeURIComponent(s.titre)}`;
    }
    montrer("bientot");
    return;
  }
  // Déconnexion : arrêter d’écouter les messages de la session précédente.
  service.surChangement((evenement) => { if (evenement === "SIGNED_OUT" && arretEcoute) { arretEcoute(); arretEcoute = null; } });
  service.surChangement((evenement) => (evenement === "recuperation" ? afficherNouveauMdp() : afficher()));
  if (retourRecuperation && await service.utilisateur()) { afficherNouveauMdp(); return; }
  await afficher();
}

demarrer().catch((e) => {
  montrer("chargement");
  $("[data-etat=chargement]").replaceChildren(h("p", { class: "formulaire__erreur", role: "alert" },
    "L’espace membre n’a pas pu se charger. Vérifiez votre connexion internet, puis rechargez la page."));
  console.error(e);
});
