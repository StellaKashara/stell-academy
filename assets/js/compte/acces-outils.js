// Simulateurs payants : « aperçu gratuit, puis paiement » (décision de la fondatrice du 24/12/2026).
// Les prix des cartes et la note du haut de page sont écrits par la construction (_source/construire.py).
// - Page d’un outil payant : la saisie et le résultat principal restent gratuits ; le reste des résultats,
//   le PDF, l’impression et la sauvegarde s’ouvrent avec un accès payant (cet outil 30 jours, ou un pass).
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
  const service = apercu || !estConfigure() ? serviceDemo([], { racine }) : await serviceSupabase();
  const params = new URLSearchParams(location.search);
  const retourPaiement = params.get("paiement");

  // Saisies d’avant la connexion ou le paiement : remises en place.
  reprendreSaisies();

  const connecte = Boolean(await service.utilisateur().catch(() => null));
  let ouvert = connecte && await service.accesOutil(slug);
  // Retour de la page de paiement : la confirmation de Stripe peut prendre quelques secondes.
  if (retourPaiement === "ok" && connecte && !ouvert) {
    for (let i = 0; i < 10 && !ouvert; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      ouvert = await service.accesOutil(slug);
    }
  }
  if (retourPaiement) history.replaceState(null, "", location.pathname + location.hash);

  const hero = document.querySelector(".hero");
  if (ouvert) {
    hero?.after(el(`<section class="prix-bandeau"><div class="conteneur prix-bandeau__inner">
      <p><strong>${retourPaiement === "ok" ? "Merci, votre paiement est confirmé." : "Accès complet ouvert."}</strong>
      <span class="note">Résultats détaillés, PDF, impression et sauvegarde disponibles.</span></p></div></section>`));
    return;
  }
  verrouiller(service, prix, connecte, retourPaiement);
}

function verrouiller(service, prix, connecte, retourPaiement) {
  // Rien à réserver sur cette page (ni résultats, ni PDF, ni impression) : elle reste entièrement libre.
  const aVerrouiller = zoneResultats() || document.querySelector(".outil__actions button, #pdf, #imprimer");
  if (!aVerrouiller) return;
  const nomNiveau = NIVEAUX[niveauDe(slug)]?.nom || "";
  const messageRetour = retourPaiement === "ok"
    ? `<p class="note" role="status"><strong>Paiement reçu.</strong> L’accès s’ouvre dans un instant : rechargez la page dans une minute. Si rien ne change, écrivez-nous.</p>`
    : retourPaiement === "annule" ? `<p class="note" role="status">Paiement annulé : rien n’a été débité.</p>` : "";
  document.querySelector(".hero")?.after(el(`<section class="prix-bandeau"><div class="conteneur prix-bandeau__inner">
      <p><strong>Ce simulateur : ${euros(prix)}</strong> <span class="note">${nomNiveau ? nomNiveau.toLowerCase() + " · " : ""}accès ${JOURS_OUTIL} jours, sans abonnement</span></p>
      <p class="note">ou ${PASS.filter((p) => !p.reserve).map((p) => `${p.nom} ${euros(p.prix)}`).join(" · ")}</p>
      ${messageRetour}</div></section>`));

  // La fenêtre de choix de l’offre
  const offres = [{ id: "outil", nom: "Ce simulateur", detail: `accès ${JOURS_OUTIL} jours`, prix }, ...PASS];
  const dialogue = el(`<dialog class="prix-dialogue" aria-labelledby="prix-titre">
      <h2 id="prix-titre">Voir vos résultats <em>complets.</em></h2>
      <p>Détail des calculs, graphiques, scénarios, explications, PDF, impression et sauvegarde.</p>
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
    boutonPayer.textContent = connecte ? `Payer ${euros(choisie().prix)}` : "Se connecter pour payer";
    dialogue.querySelectorAll(".prix-offre").forEach((l) => l.classList.toggle("prix-offre--choisie", l.querySelector("input").checked));
  };
  dialogue.addEventListener("change", majBouton);
  majBouton();
  dialogue.addEventListener("click", (e) => { if (e.target.closest("[data-fermer]") || e.target === dialogue) dialogue.close(); });
  boutonPayer.addEventListener("click", async () => {
    erreur.hidden = true;
    garderSaisies();
    if (!connecte) {
      try { localStorage.setItem(CLE_RETOUR, JSON.stringify({ url: location.pathname, ts: Date.now() })); } catch { /* sans stockage */ }
      location.href = `${racine}mon-espace/${apercu ? "index.html" : ""}`;
      return;
    }
    boutonPayer.disabled = true;
    boutonPayer.textContent = "Ouverture de la page de paiement…";
    try {
      location.href = await service.payerEnLigne("offre_outil", null, { offre: choisie().id, outil: slug });
    } catch (e) {
      const code = String(e?.message || "").match(/^[a-z_0-9]+$/)?.[0];
      erreur.textContent = messageErreur(e) + (code ? ` (code : ${code})` : "");
      erreur.hidden = false;
      boutonPayer.disabled = false;
      majBouton();
    }
  });
  const ouvrir = (e) => { e?.preventDefault(); e?.stopImmediatePropagation(); dialogue.showModal(); };

  // PDF, impression et sauvegarde : réservés à l’accès complet.
  const verrouBoutons = () => document.querySelectorAll(".outil__actions button, #pdf, #imprimer, [data-sauvegarde-ui]").forEach((b) => {
    if (b.dataset.prixVerrou || !/PDF|Imprimer|Enregistrer/i.test(b.textContent)) return;
    b.dataset.prixVerrou = "1";
    b.textContent = "🔒 " + b.textContent;
    b.addEventListener("click", ouvrir, true);
  });
  verrouBoutons();
  setTimeout(verrouBoutons, 1500); // le bouton « Enregistrer » est ajouté un peu après le chargement

  // Résultats : le premier bloc reste lisible (le résultat principal), le reste est flouté.
  const zone = zoneResultats();
  if (!zone) return;
  const verrou = el(`<div class="prix-verrou sans-impression"><p><strong>Votre résultat principal est affiché.</strong> Le détail complet (calculs, graphiques, scénarios, explications, PDF) est disponible pour ${euros(prix)}, ou inclus dans le pass.</p>
      <button class="bouton bouton--plein" type="button">Voir mes résultats complets · ${euros(prix)}</button></div>`);
  verrou.querySelector("button").addEventListener("click", () => dialogue.showModal());
  const appliquer = () => {
    const enfants = [...zone.children].filter((x) => x !== verrou);
    const premier = enfants[0];
    const plusieursChiffres = premier?.matches(".chiffres") && premier.children.length > 1;
    if (!premier || (enfants.length < 2 && !plusieursChiffres)) { verrou.remove(); return; }
    enfants.forEach((x, i) => { x.classList.toggle("prix-flou", i > 0); x.toggleAttribute("inert", i > 0); });
    if (premier.matches(".chiffres")) [...premier.children].forEach((x, i) => x.classList.toggle("prix-flou", i > 0));
    if (premier.nextSibling !== verrou) premier.after(verrou);
  };
  const surveillance = new MutationObserver(() => { surveillance.disconnect(); appliquer(); surveillance.observe(zone, { childList: true }); });
  appliquer();
  surveillance.observe(zone, { childList: true });
}

// 3. Démarrage ----------------------------------------------------------------------------
if (slug) pageOutil().catch(() => { /* l’outil reste utilisable */ });
