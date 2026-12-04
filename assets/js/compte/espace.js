// Espace membre : connexion par lien e-mail, profil, inscriptions aux sessions, adhésion.
import { estConfigure } from "./config.js";
import {
  PROFILS, FORMULES, libelleDate, prixPour, libellePrix, libellePlaces, peutAnnuler, estPassee,
  emailValide, erreurMotDePasse, erreursProfil, messageErreur, trierInscriptions,
} from "./logique.js";
import { serviceSupabase, serviceDemo } from "./service.js";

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
  for (const enfant of enfants.flat()) {
    if (enfant == null || enfant === false) continue;
    el.append(enfant instanceof Node ? enfant : document.createTextNode(String(enfant)));
  }
  return el;
}

const sessionsPage = (() => {
  try { return JSON.parse($("#sessions-donnees")?.textContent || "[]"); } catch { return []; }
})();

const parametres = new URLSearchParams(window.location.search);
let enAttente = parametres.get("inscription");
// Retour depuis l’e-mail « mot de passe oublié » (lu avant que la bibliothèque ne nettoie l’adresse)
const retourRecuperation = /type=recovery/.test(window.location.hash);
let service = null;
let profilCourant = null;

// --- Affichage des états -------------------------------------------------------------------------
function montrer(etat) {
  $$("[data-etat]").forEach((bloc) => { bloc.hidden = bloc.dataset.etat !== etat; });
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
  rappel.hidden = !s;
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
  + (enAttente ? `?inscription=${encodeURIComponent(enAttente)}` : "");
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

// --- Profil ----------------------------------------------------------------------------------------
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
  form.newsletter.checked = Boolean(p.newsletter);
  form.accord.checked = modification;
  $$("input[name=profil]", form).forEach((r) => { r.checked = r.value === p.profil; });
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

function blocAdhesion(adhesion, rafraichir) {
  if (adhesion && adhesion.statut === "active") {
    const fin = adhesion.fin ? new Date(adhesion.fin).toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" }) : null;
    return h("div", { class: "espace__carte espace__carte--douce" },
      h("p", { class: "statut statut--ok" }, "Adhésion active"),
      h("p", {}, h("strong", {}, texteAdhesion(adhesion)), fin ? ` · jusqu’au ${fin}` : ""),
      h("p", { class: "note" }, "Vos tarifs membre s’appliquent automatiquement à vos inscriptions."));
  }
  if (adhesion && adhesion.statut === "demandee") {
    return h("div", { class: "espace__carte espace__carte--douce" },
      h("p", { class: "statut" }, "Demande reçue"),
      h("p", {}, h("strong", {}, texteAdhesion(adhesion))),
      h("p", { class: "texte-2" }, "Nous vous envoyons par e-mail les informations de paiement. Votre adhésion est activée dès réception, et vos tarifs membre s’appliquent alors automatiquement."));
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
    h("p", { class: "note" }, "Sans reconduction automatique. La formule Entreprise se règle à l’année. ",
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

async function afficherTableau() {
  const [sessions, places, inscriptions, adhesion] = await Promise.all([
    service.sessions(), service.placesRestantes(), service.mesInscriptions(), service.monAdhesion(),
  ]);
  const parId = Object.fromEntries(sessions.map((s) => [s.id, s]));
  const membre = adhesion?.statut === "active";
  const tarif = (s) => prixPour(s, { profil: profilCourant.profil, membre });
  const rafraichir = () => afficherTableau();

  $("[data-titre]").innerHTML = "";
  $("[data-titre]").append("Bonjour ", h("em", {}, `${profilCourant.prenom}.`));
  $("[data-intro]").textContent = "Retrouvez ici vos inscriptions, les prochaines sessions et votre adhésion au réseau.";

  // Confirmation d’une inscription demandée depuis un tableau de sessions
  const zone = $("[data-confirmation]");
  zone.replaceChildren();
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
              ? h("p", { class: "texte-2" }, `Montant : ${libellePrix(Number(ligne.montant))}. Nous vous envoyons par e-mail les informations de paiement par virement.`)
              : h("p", { class: "texte-2" }, "Cette session est gratuite pour vous."),
            cible.debut ? null : h("p", { class: "texte-2" }, "Séance individuelle : nous vous contactons pour fixer l’heure ensemble."),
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

  // Mes inscriptions
  const liste = $("[data-inscriptions]");
  liste.replaceChildren();
  if (!inscriptions.length) {
    liste.append(h("p", { class: "texte-2" }, "Vous n’êtes inscrit·e à aucune session pour le moment."));
  } else {
    liste.append(h("ul", { class: "espace__liste" }, trierInscriptions(inscriptions, parId).map((i) => {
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
          annulable ? h("button", { class: "bouton-lien", type: "button", onclick: () => { confirmerAnnulation.hidden = false; } }, "Annuler") : null,
          confirmerAnnulation));
    })));
  }

  // Prochaines sessions
  const inscrites = new Set(inscriptions.filter((i) => i.statut === "inscrite").map((i) => i.session_id));
  const aVenir = sessions.filter((s) => !inscrites.has(s.id) && !estPassee(s) && s.id !== enAttente);
  const zoneAVenir = $("[data-a-venir]");
  zoneAVenir.replaceChildren(aVenir.length
    ? h("div", { class: "sessions-grille" }, aVenir.map((s) => carteSession(s, {
      places: places[s.id], prix: tarif(s),
      enfants: h("button", {
        class: "bouton bouton--trait", type: "button", disabled: places[s.id] <= 0,
        onclick: () => {
          enAttente = s.id;
          afficherTableau().then(() => $("[data-confirmation]").scrollIntoView({ behavior: "smooth", block: "start" }));
        },
      }, places[s.id] <= 0 ? "Complet" : "M’inscrire"),
    })))
    : h("p", { class: "texte-2" }, "Vous êtes inscrit·e à toutes les sessions annoncées. Les prochaines dates arrivent bientôt."));

  // Adhésion et profil
  $("[data-adhesion]").replaceChildren(blocAdhesion(adhesion, rafraichir));
  const p = profilCourant;
  $("[data-resume-profil]").replaceChildren(h("dl", { class: "espace__profil" },
    h("dt", {}, "Nom"), h("dd", {}, `${p.prenom} ${p.nom}`),
    h("dt", {}, "Profil"), h("dd", {}, PROFILS[p.profil] || "—"),
    h("dt", {}, "E-mail"), h("dd", {}, (await service.utilisateur())?.email || "—"),
    h("dt", {}, "Téléphone"), h("dd", {}, p.telephone || "—"),
    h("dt", {}, "Actualités"), h("dd", {}, p.newsletter ? "Oui" : "Non")));

  montrer("tableau");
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
  if (estConfigure()) {
    service = await serviceSupabase();
  } else if (apercu) {
    service = serviceDemo(sessionsPage);
    $("[data-demo]").hidden = false;
  } else {
    const s = sessionsPage.find((x) => x.id === enAttente);
    if (s) {
      const lien = $("[data-lien-contact]");
      lien.href = `${lienSite("contact/")}?pole=${s.pole}&session=${encodeURIComponent(s.titre)}`;
    }
    montrer("bientot");
    return;
  }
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
