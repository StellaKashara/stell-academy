// Simulateurs payants : « aperçu gratuit, puis paiement » (décision de la fondatrice du 24/12/2026).
// Les prix des cartes et la note du haut de page sont écrits par la construction (_source/construire.py).
// - Page d’un outil payant : la saisie reste gratuite ; les résultats, le PDF, l’impression et la sauvegarde
//   s’ouvrent avec un accès payant (cet outil 30 jours, ou un pass).
// Les calculs restent faits sur l’appareil ; l’accès est vérifié dans la base (fonction a_acces_outil).
import { estConfigure } from "./config.js";
import { messageErreur } from "./logique.js";
import { serviceSupabase, serviceDemo } from "./service.js";
import { capturer, restituer } from "./saisies.js";
import { NIVEAUX, PASS, JOURS_OUTIL, niveauDe, prixOutil, euros } from "../outils-offres.js";

const CLE_SAISIE = "stell-saisie-avant-paiement";
const CLE_RETOUR = "stell-retour-outil";
const DUREE_GARDE = 2 * 60 * 60 * 1000; // les saisies gardées pour le retour de paiement s’effacent après 2 h

function el(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// 2. Page d’un outil -----------------------------------------------------------------------
const reglages = document.querySelector("[data-sauvegarde]");
const slug = reglages?.dataset.outil || "";
const apercu = reglages?.dataset.apercu === "1";
const racine = reglages?.dataset.racine || "../../";

function zoneResultats() {
  const bloc = document.querySelector(".outil__resultats");
  if (!bloc) return null;
  return bloc.querySelector("#res") || bloc.querySelector('div[id$="-resultats"]') || bloc.querySelector("#resultats");
}

function garderSaisies() {
  try { localStorage.setItem(CLE_SAISIE, JSON.stringify({ outil: slug, donnees: capturer(), ts: Date.now() })); } catch { /* sans stockage */ }
}
function reprendreSaisies() {
  try {
    const brut = localStorage.getItem(CLE_SAISIE);
    if (!brut) return;
    const g = JSON.parse(brut);
    if (g.outil !== slug) return;
    localStorage.removeItem(CLE_SAISIE);
    if (Date.now() - g.ts < DUREE_GARDE) restituer(g.donnees);
  } catch { /* rien à reprendre */ }
}

async function pageOutil() {
  const prix = prixOutil(slug);
  if (!prix) return; // outil gratuit ou inconnu : rien ne change
  const params = new URLSearchParams(location.search);
  const retourPaiement = params.get("paiement");
  reprendreSaisies(); // saisies d’avant la connexion ou le paiement

  // Verrouillé d’abord, tout de suite : rien ne s’affiche tant que l’accès n’est pas confirmé par la base.
  const etat = { service: null, connecte: false };
  const verrou = verrouiller(etat, prix, retourPaiement);
  if (!verrou) return;

  let ouvert = false;
  try {
    etat.service = apercu || !estConfigure() ? serviceDemo([], { racine }) : await serviceSupabase();
    etat.connecte = Boolean(await etat.service.utilisateur().catch(() => null));
    verrou.majBouton();
    ouvert = etat.connecte && await etat.service.accesOutil(slug);
    // Retour de la page de paiement : la confirmation de Stripe peut prendre quelques secondes.
    if (retourPaiement === "ok" && etat.connecte && !ouvert) {
      for (let i = 0; i < 10 && !ouvert; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        ouvert = await etat.service.accesOutil(slug);
      }
    }
  } catch {
    ouvert = false; // en cas de souci de connexion, les résultats restent masqués
  }
  if (retourPaiement) history.replaceState(null, "", location.pathname + location.hash);
  if (ouvert) verrou.ouvrir(retourPaiement === "ok");
}

function verrouiller(etat, prix, retourPaiement) {
  // Rien à réserver sur cette page (ni résultats, ni PDF, ni impression) : elle reste entièrement libre.
  const aVerrouiller = zoneResultats() || document.querySelector(".outil__actions button, #pdf, #imprimer");
  if (!aVerrouiller) return null;
  const nomNiveau = NIVEAUX[niveauDe(slug)]?.nom || "";
  const messageRetour = retourPaiement === "ok"
    ? `<p class="note" role="status"><strong>Paiement reçu.</strong> L’accès s’ouvre dans un instant : rechargez la page dans une minute. Si rien ne change, écrivez-nous.</p>`
    : retourPaiement === "annule" ? `<p class="note" role="status">Paiement annulé : rien n’a été débité.</p>` : "";
  const bandeau = el(`<section class="prix-bandeau"><div class="conteneur prix-bandeau__inner">
      <p><strong>Ce simulateur : ${euros(prix)}</strong> <span class="note">${nomNiveau ? nomNiveau.toLowerCase() + " · " : ""}accès ${JOURS_OUTIL} jours, sans abonnement</span></p>
      <p class="note">ou ${PASS.filter((p) => !p.reserve).map((p) => `${p.nom} ${euros(p.prix)}`).join(" · ")}</p>
      ${messageRetour}</div></section>`);
  document.querySelector(".hero")?.after(bandeau);

  // La fenêtre de choix de l’offre
  const offres = [{ id: "outil", nom: "Ce simulateur", detail: `accès ${JOURS_OUTIL} jours`, prix }, ...PASS];
  const dialogue = el(`<dialog class="prix-dialogue" aria-labelledby="prix-titre">
      <h2 id="prix-titre">Voir vos <em>résultats.</em></h2>
      <p>Chiffres, graphiques, scénarios, explications, PDF, impression et sauvegarde.</p>
      <fieldset class="prix-offres"><legend class="visuellement-cache">Choisissez votre accès</legend>
        ${offres.map((o, i) => `<label class="prix-offre"><input type="radio" name="prix-offre" value="${o.id}"${i === 0 ? " checked" : ""}>
          <span><strong>${o.nom}</strong><br><span class="note">${o.detail}</span></span><strong>${euros(o.prix)}</strong></label>`).join("")}
      </fieldset>
      <p class="note">Paiement sécurisé par Bancontact ou carte. Aucun renouvellement automatique. L’accès est lié à votre compte (gratuit) et commence dès le paiement : en payant, vous demandez l’accès immédiat et perdez votre droit de rétractation dès qu’il vous est fourni (<a href="${racine}conditions-generales/#offres-outils">conditions</a>).</p>
      <p class="formulaire__erreur" role="alert" hidden></p>
      <div class="actions"><button class="bouton bouton--plein" type="button" data-payer></button><button class="bouton bouton--trait" type="button" data-fermer>Plus tard</button></div>
    </dialog>`);
  document.body.append(dialogue);
  const boutonPayer = dialogue.querySelector("[data-payer]");
  const erreur = dialogue.querySelector(".formulaire__erreur");
  const choisie = () => offres.find((o) => o.id === dialogue.querySelector("input[name=prix-offre]:checked")?.value) || offres[0];
  const majBouton = () => {
    boutonPayer.textContent = etat.connecte ? `Payer ${euros(choisie().prix)}` : "Se connecter pour payer";
    dialogue.querySelectorAll(".prix-offre").forEach((l) => l.classList.toggle("prix-offre--choisie", l.querySelector("input").checked));
  };
  dialogue.addEventListener("change", majBouton);
  majBouton();
  dialogue.addEventListener("click", (e) => { if (e.target.closest("[data-fermer]") || e.target === dialogue) dialogue.close(); });
  boutonPayer.addEventListener("click", async () => {
    erreur.hidden = true;
    garderSaisies();
    if (!etat.connecte) {
      try { localStorage.setItem(CLE_RETOUR, JSON.stringify({ url: location.pathname, ts: Date.now() })); } catch { /* sans stockage */ }
      location.href = `${racine}mon-espace/${apercu ? "index.html" : ""}`;
      return;
    }
    boutonPayer.disabled = true;
    boutonPayer.textContent = "Ouverture de la page de paiement…";
    try {
      location.href = await etat.service.payerEnLigne("offre_outil", null, { offre: choisie().id, outil: slug });
    } catch (e) {
      const code = String(e?.message || "").match(/^[a-z_0-9]+$/)?.[0];
      erreur.textContent = messageErreur(e) + (code ? ` (code : ${code})` : "");
      erreur.hidden = false;
      boutonPayer.disabled = false;
      majBouton();
    }
  });
  const montrerDialogue = (e) => { e?.preventDefault(); e?.stopImmediatePropagation(); dialogue.showModal(); };

  // PDF, impression et sauvegarde : réservés à l’accès complet.
  let ouvert = false;
  const verrouBoutons = () => {
    if (ouvert) return;
    document.querySelectorAll(".outil__actions button, #pdf, #imprimer, [data-sauvegarde-ui]").forEach((b) => {
      if (b.dataset.prixVerrou || !/PDF|Imprimer|Enregistrer/i.test(b.textContent)) return;
      b.dataset.prixVerrou = "1";
      b.textContent = "🔒 " + b.textContent;
      b.addEventListener("click", montrerDialogue, true);
    });
  };
  verrouBoutons();
  setTimeout(verrouBoutons, 1500); // le bouton « Enregistrer » est ajouté un peu après le chargement

  // Résultats : entièrement masqués tant que l’accès n’est pas payé (décision de la fondatrice du 24/12/2026).
  const zone = zoneResultats();
  const cache = el(`<div class="prix-verrou sans-impression"><p><strong>Vos résultats sont prêts.</strong> Pour les voir (chiffres, graphiques, scénarios, explications), les télécharger en PDF ou les enregistrer : ${euros(prix)} pour ce simulateur, ou inclus dans le pass.</p>
      <button class="bouton bouton--plein" type="button">Voir mes résultats · ${euros(prix)}</button></div>`);
  cache.querySelector("button").addEventListener("click", () => dialogue.showModal());
  const appliquer = () => {
    const enfants = [...zone.children].filter((x) => x !== cache);
    // Seul le message d’attente (« Les résultats s’affichent ici… ») reste lisible.
    const attente = enfants.length === 1 && enfants[0].matches("p.note");
    if (!enfants.length || attente) { cache.remove(); return; }
    enfants.forEach((x) => { x.classList.add("prix-flou"); x.setAttribute("inert", ""); x.setAttribute("aria-hidden", "true"); });
    if (zone.firstElementChild !== cache) zone.prepend(cache);
  };
  const surveillance = zone ? new MutationObserver(() => { surveillance.disconnect(); appliquer(); surveillance.observe(zone, { childList: true }); }) : null;
  if (zone) { appliquer(); surveillance.observe(zone, { childList: true }); }

  return {
    majBouton,
    /** Accès confirmé : tout redevient visible et utilisable. */
    ouvrir(merci) {
      ouvert = true;
      surveillance?.disconnect();
      cache.remove();
      dialogue.remove();
      zone?.querySelectorAll(".prix-flou").forEach((x) => { x.classList.remove("prix-flou"); x.removeAttribute("inert"); x.removeAttribute("aria-hidden"); });
      document.querySelectorAll("[data-prix-verrou]").forEach((b) => {
        b.removeEventListener("click", montrerDialogue, true);
        b.textContent = b.textContent.replace(/^🔒 /, "");
        delete b.dataset.prixVerrou;
      });
      bandeau.replaceWith(el(`<section class="prix-bandeau"><div class="conteneur prix-bandeau__inner">
        <p><strong>${merci ? "Merci, votre paiement est confirmé." : "Accès complet ouvert."}</strong>
        <span class="note">Résultats, PDF, impression et sauvegarde disponibles.</span></p></div></section>`));
    },
  };
}

// 3. Démarrage ----------------------------------------------------------------------------
if (slug) pageOutil().catch(() => { /* l’outil reste utilisable */ });
