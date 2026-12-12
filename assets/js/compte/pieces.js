// « Mes tickets et factures » dans Mon espace : prendre une photo ou choisir un PDF, le ranger par mois,
// et télécharger le fichier du mois (archive .zip avec le tableau récapitulatif) pour le comptable.
import {
  CATEGORIES, COMPTES, accesPieces, erreurFichier, erreursPiece, lignePiece, parMois, libelleMois, libelleJour,
  montantEuros, libelleTaille, dimensionsReduites, fichiersDuMois, creerZip, nomArchive, aujourdhuiIso, TAILLE_MAX,
  moisDe, moisCourt, resumePieces, chercherPieces, miniatureValide, TAILLE_MINIATURE,
} from "./pieces-logique.js";
import { enregistrerFichier } from "../../outils/commun/ui.js";

const NB = " ";
// Mois affiché et recherche en cours : gardés quand la section est reconstruite (après un ajout, par exemple).
let moisChoisi = null;
let rechercheEnCours = "";
let detailOuvert = false;
let nbVisibles = 2;
let filtreCategorie = null;
let filtreCompte = null;
const reinitialiserDetail = () => { detailOuvert = false; nbVisibles = 2; filtreCategorie = null; filtreCompte = null; };

const surIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Réduit une photo (JPEG, côté le plus long 1 800 px) et crée sa miniature (120 px).
 *  Renvoie { blob, miniature } ; le fichier tel quel (sans miniature) s’il ne peut pas être lu. */
export async function reduirePhoto(fichier) {
  let source = null;
  try {
    source = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  } catch {
    source = await new Promise((ok) => {
      const img = new Image();
      const url = URL.createObjectURL(fichier);
      img.onload = () => { URL.revokeObjectURL(url); ok(img); };
      img.onerror = () => { URL.revokeObjectURL(url); ok(null); };
      img.src = url;
    });
  }
  if (!source) {
    if (["image/jpeg", "image/png", "image/webp"].includes(fichier.type) && fichier.size <= TAILLE_MAX) return { blob: fichier, miniature: null };
    throw new Error("photo_illisible");
  }
  const { l, h } = dimensionsReduites(source.width, source.height);
  const toile = document.createElement("canvas");
  toile.width = l; toile.height = h;
  const ctx = toile.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, l, h);
  ctx.drawImage(source, 0, 0, l, h);
  let miniature = null;
  try {
    const m = dimensionsReduites(source.width, source.height, TAILLE_MINIATURE);
    const petite = document.createElement("canvas");
    petite.width = m.l; petite.height = m.h;
    petite.getContext("2d").drawImage(toile, 0, 0, m.l, m.h);
    const url = petite.toDataURL("image/jpeg", 0.6);
    miniature = miniatureValide(url) ? url : null;
  } catch { miniature = null; }
  if (source.close) source.close();
  const blob = await new Promise((ok) => toile.toBlob(ok, "image/jpeg", 0.8));
  if (!blob) throw new Error("photo_illisible");
  return { blob, miniature };
}

/** Enregistre un fichier déjà prêt (à appeler directement dans un clic, pour Safari). */
export function enregistrer(octets, nom, type, message = () => {}) {
  let dansApercu = true;
  try { dansApercu = window.self !== window.top; } catch { dansApercu = true; }
  if (dansApercu) { enregistrerFichier(nom, octets, type, message); return; }
  const fichier = typeof File === "function" ? new File([octets], nom, { type }) : null;
  if (surIOS() && fichier && navigator.canShare && navigator.canShare({ files: [fichier] })) {
    navigator.share({ files: [fichier], title: nom }).catch(() => {});
    return;
  }
  const url = URL.createObjectURL(new Blob([octets], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom, rel: "noopener" });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}

const MESSAGES = {
  photo_illisible: "Cette photo n’a pas pu être lue. Essayez une autre photo, ou une capture d’écran du ticket.",
  piece_deja_envoyee: "Cette pièce a déjà été envoyée à votre comptable : elle ne peut plus être modifiée. Écrivez-nous si elle contient une erreur.",
  trop_de_pieces: "Vous avez atteint 3 000 pièces. Écrivez-nous pour faire de la place.",
};
const texteErreur = (e, messageErreur) => {
  const t = String(e?.message ?? e ?? "");
  const code = Object.keys(MESSAGES).find((c) => t.includes(c));
  if (code) return MESSAGES[code];
  if (/maximum allowed size|Payload too large|413/i.test(t)) return "Ce fichier est trop lourd (10 Mo au maximum).";
  if (/mime type|not supported/i.test(t)) return "Ce type de fichier n’est pas accepté : photo ou PDF uniquement.";
  if (/row-level security|violates/i.test(t)) return `Votre espace tickets n’est pas (ou plus) ouvert pour l’ajout. Écrivez-nous si c’est une erreur. (Détail : ${t.slice(0, 160)})`;
  if (/bucket not found/i.test(t)) return "L’espace de stockage des tickets n’est pas encore installé dans Supabase (fichier pieces.sql).";
  // Erreur inconnue : le détail technique aide à trouver la cause (il ne contient aucune donnée personnelle).
  return `${messageErreur(e)} (Détail : ${t.slice(0, 160) || "inconnu"})`;
};

/**
 * Bloc complet de la section. Renvoie null si la personne n’a pas accès (et n’est pas indépendante).
 * @param {{ service, h, messageErreur: Function, profil, adhesion, suivi, pieces, rafraichir: Function, lienAdhesion: string }} o
 */
export function blocPieces(o) {
  const { service, h, messageErreur, profil, adhesion, suivi, pieces, rafraichir } = o;
  const acces = accesPieces({ suivi, adhesion, profil: profil?.profil });
  if (acces.etat === "aucun") {
    if (profil?.profil !== "independant") return null;
    return h("div", { class: "espace__carte espace__carte--douce pieces__offre" },
      h("p", { class: "texte-2" }, h("strong", {}, "Rangez vos tickets et factures en une photo. "),
        "Ils sont classés par mois et prêts pour votre comptable. Cet espace est inclus dans l’adhésion Professionnel et dans le suivi administratif."),
      h("div", { class: "espace__actions" }, h("a", { class: "bouton bouton--trait", href: "#adhesion" }, "Voir l’adhésion")));
  }

  const racine = h("div", { class: "pieces" });
  const intro = acces.suivi
    ? "Prenez en photo vos tickets et factures, ou ajoutez un PDF : ils sont rangés par mois. Chaque mois, Stell’ A-cademy envoie le fichier à votre comptable."
    : "Prenez en photo vos tickets et factures, ou ajoutez un PDF : ils sont rangés par mois. Téléchargez ensuite le fichier du mois pour votre comptable.";
  racine.append(h("p", { class: "texte-2" }, intro));

  if (acces.etat === "lecture") {
    racine.append(h("p", { class: "message message--alerte", role: "status" },
      `Votre ${acces.suivi ? "suivi administratif" : "adhésion"} est terminé${acces.suivi ? "" : "e"} : vous ne pouvez plus ajouter de pièce. `,
      `Téléchargez vos fichiers avant le ${libelleJour(acces.effacementLe)} : ensuite, ils seront effacés.`));
  } else {
    racine.append(formulaireAjout());
  }

  const groupes = parMois(pieces);
  if (!groupes.length) {
    racine.append(h("p", { class: "note" }, "Aucune pièce pour le moment."));
  } else {
    racine.append(vueParMois(groupes));
  }
  racine.append(h("p", { class: "note" }, "Cet espace vous aide à rassembler vos pièces ; il ne remplace pas l’archivage légal. Gardez vos originaux ou une copie chez votre comptable."));
  return racine;

  // --- Ajout d’une pièce ------------------------------------------------------------------------
  function formulaireAjout() {
    const ouvrir = h("button", { class: "bouton bouton--plein", type: "button", "aria-expanded": "false" }, "Ajouter un ticket ou une facture");
    const erreur = h("p", { class: "formulaire__erreur", role: "alert", hidden: true });
    const apercu = h("div", { class: "pieces__apercu", hidden: true });
    let fichierPret = null; // Blob réduit ou PDF
    let miniaturePrete = null;
    let nomOriginal = "";

    const champFichier = h("input", { type: "file", name: "fichier", accept: "image/*,application/pdf", class: "visuellement-cache", id: "piece-fichier" });
    const choisir = h("label", { class: "bouton bouton--trait pieces__choisir", for: "piece-fichier" }, "Prendre une photo ou choisir un fichier");
    const err = (nom) => h("span", { class: "champ__erreur", "data-erreur-piece": nom, hidden: true });
    const options = (o2, choisi = "") => Object.entries(o2).map(([k, v]) => h("option", { value: k, selected: k === choisi }, v));

    const form = h("form", { class: "formulaire pieces__formulaire", hidden: true, novalidate: true },
      h("div", { class: "pieces__fichier" }, champFichier, choisir, apercu),
      err("fichier"),
      h("div", { class: "pieces__grille" },
        h("label", { class: "champ" }, "Date du ticket ou de la facture", h("input", { type: "date", name: "jour", value: aujourdhuiIso(), max: aujourdhuiIso(), required: true }), err("jour")),
        h("label", { class: "champ" }, "Montant total (TVA comprise)",
          h("span", { class: "champ__unite" }, h("input", { type: "text", name: "montant", inputmode: "decimal", autocomplete: "off", placeholder: "0,00" }), h("span", { "aria-hidden": "true" }, "€")),
          err("montant")),
        h("label", { class: "champ" }, "Catégorie", h("select", { name: "categorie" }, h("option", { value: "" }, "Choisissez…"), options(CATEGORIES)), err("categorie")),
        h("label", { class: "champ" }, "Fournisseur ou client", h("span", { class: "champ__aide" }, "(facultatif)"),
          h("input", { type: "text", name: "fournisseur", maxlength: "120", autocomplete: "off" }), err("fournisseur"))),
      h("fieldset", { class: "champ pieces__compte" }, h("legend", {}, "Payé avec"),
        h("div", { class: "choix-grille" },
          h("label", { class: "choix" }, h("input", { type: "radio", name: "compte", value: "pro", checked: true }), h("span", {}, "Mon compte professionnel")),
          h("label", { class: "choix" }, h("input", { type: "radio", name: "compte", value: "prive" }), h("span", {}, "Mon compte privé"))),
        err("compte")),
      h("label", { class: "champ" }, "Note", h("span", { class: "champ__aide" }, "(facultatif, par exemple « repas avec un client »)"),
        h("textarea", { name: "note", rows: "2", maxlength: "500" }), err("note")),
      h("div", { class: "formulaire__pied" },
        h("button", { class: "bouton bouton--trait", type: "button", onclick: fermer }, "Fermer"),
        h("button", { class: "bouton bouton--plein", type: "submit" }, "Ranger cette pièce")),
      erreur);

    const succes = h("p", { class: "message", role: "status", hidden: true });

    function fermer() {
      form.hidden = true; ouvrir.hidden = false; ouvrir.setAttribute("aria-expanded", "false"); ouvrir.focus();
    }
    ouvrir.addEventListener("click", () => {
      form.hidden = false; ouvrir.hidden = true; ouvrir.setAttribute("aria-expanded", "true"); succes.hidden = true; choisir.focus();
    });

    const montrerErreurs = (e) => {
      for (const span of form.querySelectorAll("[data-erreur-piece]")) {
        const m = e[span.dataset.erreurPiece];
        span.textContent = m || ""; span.hidden = !m;
      }
    };

    champFichier.addEventListener("change", async () => {
      const f = champFichier.files?.[0];
      fichierPret = null; miniaturePrete = null;
      apercu.replaceChildren(); apercu.hidden = true;
      const pb = erreurFichier(f);
      if (pb) { montrerErreurs({ fichier: pb }); return; }
      montrerErreurs({});
      nomOriginal = f.name || "";
      choisir.textContent = "Préparation…";
      try {
        if (f.type === "application/pdf") fichierPret = f;
        else ({ blob: fichierPret, miniature: miniaturePrete } = await reduirePhoto(f));
        if (fichierPret.size > TAILLE_MAX) throw new Error("Payload too large");
        apercu.hidden = false;
        if (f.type === "application/pdf") {
          apercu.append(h("p", { class: "pieces__pdf" }, h("span", { class: "pieces__etiquette" }, "PDF"), ` ${nomOriginal} · ${libelleTaille(f.size)}`));
        } else {
          const url = URL.createObjectURL(fichierPret);
          apercu.append(h("img", { src: url, alt: "Aperçu de la photo choisie", class: "pieces__miniature" }),
            h("span", { class: "note" }, `Photo réduite · ${libelleTaille(fichierPret.size)}`));
        }
      } catch (e) {
        fichierPret = null;
        montrerErreurs({ fichier: texteErreur(e, messageErreur) });
      } finally {
        choisir.textContent = fichierPret ? "Changer de photo ou de fichier" : "Prendre une photo ou choisir un fichier";
      }
    });

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      erreur.hidden = true;
      const v = Object.fromEntries(new FormData(form));
      const e = erreursPiece(v);
      if (!fichierPret) e.fichier = "Ajoutez d’abord la photo ou le PDF du ticket ou de la facture.";
      montrerErreurs(e);
      if (Object.keys(e).length) { form.querySelector("[data-erreur-piece]:not([hidden])")?.previousElementSibling?.focus?.(); return; }
      const bouton = form.querySelector('button[type="submit"]');
      bouton.disabled = true; bouton.textContent = "Envoi…";
      try {
        await service.ajouterPiece(fichierPret, lignePiece(v), nomOriginal, miniaturePrete);
        moisChoisi = moisDe(v.jour); rechercheEnCours = ""; reinitialiserDetail();
        await rafraichir();
        // Après le rafraîchissement, la section est reconstruite : message dans le nouveau bloc.
        const zone = document.querySelector("[data-pieces-succes]");
        if (zone) { zone.textContent = `Pièce rangée dans ${libelleMois(v.jour.slice(0, 7)).toLowerCase()}.`; zone.hidden = false; }
      } catch (err2) {
        erreur.textContent = texteErreur(err2, messageErreur); erreur.hidden = false;
        bouton.disabled = false; bouton.textContent = "Ranger cette pièce";
      }
    });

    succes.setAttribute("data-pieces-succes", "");
    return h("div", { class: "pieces__ajout" }, h("div", { class: "espace__actions" }, ouvrir), succes, form);
  }

  // --- Un mois à la fois : boutons de mois, recherche, résumé, liste compacte ---------------------
  function vueParMois(groupes) {
    if (!groupes.some((g) => g.mois === moisChoisi)) moisChoisi = groupes[0].mois;
    const zone = h("div", { class: "pieces__contenu", "aria-live": "polite" });
    const boutons = groupes.map((g) => h("button", {
      class: "pieces__puce", type: "button", "data-mois": g.mois, "aria-pressed": "false",
      onclick: () => { moisChoisi = g.mois; reinitialiserDetail(); rechercheEnCours = ""; champ.value = ""; dessiner(); },
    }, moisCourt(g.mois), g.envoye || !acces.suivi ? null : h("span", { class: "pieces__puce-point", title: "À envoyer" })));
    const champ = h("input", { type: "search", value: rechercheEnCours, autocomplete: "off", placeholder: "Fournisseur, note, montant…" });
    champ.addEventListener("input", () => { rechercheEnCours = champ.value; dessiner(); });

    function dessiner() {
      const q = rechercheEnCours.trim();
      for (const b of boutons) b.setAttribute("aria-pressed", String(!q && b.dataset.mois === moisChoisi));
      if (q) {
        const trouvees = chercherPieces(pieces, q);
        const r = resumePieces(trouvees);
        zone.replaceChildren(...[
          h("p", { class: "pieces__resultats" }, trouvees.length
            ? `${r.nb}${NB}résultat${r.nb > 1 ? "s" : ""} · ${montantEuros(r.total)}`
            : "Aucune pièce ne correspond à cette recherche."),
          trouvees.length ? h("ul", { class: "espace__liste pieces__liste" }, trouvees.map((p) => lignePieceUI(p, true))) : null,
        ].filter(Boolean));
        return;
      }
      const g = groupes.find((x) => x.mois === moisChoisi);
      zone.replaceChildren(resumeMois(g));
    }
    dessiner();
    return h("div", { class: "pieces__vue-mois" },
      h("div", { class: "pieces__barre" },
        h("div", { class: "pieces__puces", role: "group", "aria-label": "Choisir le mois" }, boutons),
        h("label", { class: "champ pieces__recherche" }, "Rechercher dans tous les mois", champ)),
      zone);
  }

  function resumeMois(g) {
    const r = resumePieces(g.pieces);
    const etat = acces.suivi
      ? (g.envoye ? "Envoyé au comptable" : g.nbEnvoyees ? `${g.nbEnvoyees} sur ${g.pieces.length} envoyées` : "Pas encore envoyé")
      : null;
    const zoneFichier = h("div", { class: "espace__actions" });
    const avis = h("span", { class: "note", role: "status" }, "Photos, PDF et tableau récapitulatif (Excel).");
    const preparer = h("button", { class: "bouton bouton--trait bouton--petit", type: "button" }, "Préparer le fichier du mois (.zip)");
    preparer.addEventListener("click", async () => {
      preparer.disabled = true; preparer.textContent = "Préparation…";
      try {
        const nomPersonne = [profil?.prenom, profil?.nom].filter(Boolean).join(" ");
        const fichiers = await fichiersDuMois(g.pieces, async (p) => new Uint8Array(await (await service.fichierPiece(p)).arrayBuffer()), { nom: nomPersonne });
        const zip = creerZip(fichiers);
        const nom = nomArchive(g.mois, nomPersonne);
        zoneFichier.replaceChildren(
          h("button", { class: "bouton bouton--plein bouton--petit", type: "button", onclick: () => enregistrer(zip, nom, "application/zip", (t) => { avis.textContent = t; }) },
            `Télécharger le fichier (${libelleTaille(zip.length)})`),
          avis);
      } catch (e) {
        preparer.disabled = false; preparer.textContent = "Préparer le fichier du mois (.zip)";
        zoneFichier.append(h("p", { class: "formulaire__erreur", role: "alert" }, texteErreur(e, messageErreur)));
      }
    });
    zoneFichier.append(preparer);
    // Fermé par défaut : une ligne de résumé ; « Voir le détail » ouvre la répartition et la liste des pièces.
    const idDetail = `pieces-detail-${g.mois}`;
    // Filtres (catégorie, compte) et liste courte : 2 tickets, puis « Voir 10 de plus ».
    const court = (t) => String(t).replace(/\s*\(.*\)$/, "");
    const filtre = (texte, actif, action) => h("button", { class: "pieces__filtre", type: "button", "aria-pressed": String(actif), onclick: action }, texte);
    const zoneFiltres = h("div", { class: "pieces__filtres" });
    const zoneListe = h("div", {});
    const detail = h("div", { class: "pieces__detail", id: idDetail, hidden: !detailOuvert }, zoneFiltres, zoneListe);
    function dessinerDetail() {
      const choisir = (cat, compte) => () => { filtreCategorie = cat; filtreCompte = compte; nbVisibles = 2; dessinerDetail(); };
      zoneFiltres.replaceChildren(
        h("div", { class: "pieces__filtres-ligne", role: "group", "aria-label": "Filtrer par compte" },
          filtre("Tous", !filtreCategorie && !filtreCompte, choisir(null, null)),
          r.pro ? filtre(`Compte pro ${montantEuros(r.pro)}`, filtreCompte === "pro", choisir(filtreCategorie, filtreCompte === "pro" ? null : "pro")) : null,
          r.prive ? filtre(`Compte privé ${montantEuros(r.prive)}`, filtreCompte === "prive", choisir(filtreCategorie, filtreCompte === "prive" ? null : "prive")) : null),
        h("div", { class: "pieces__filtres-ligne", role: "group", "aria-label": "Filtrer par catégorie" },
          r.categories.map((c) => filtre(`${court(c.libelle)} ${montantEuros(c.total)}`, filtreCategorie === c.categorie,
            choisir(filtreCategorie === c.categorie ? null : c.categorie, filtreCompte)))));
      const liste = g.pieces.filter((p) => (!filtreCategorie || p.categorie === filtreCategorie) && (!filtreCompte || p.compte === filtreCompte));
      const visibles = liste.slice(0, nbVisibles);
      const restants = liste.length - visibles.length;
      const filtre_actif = filtreCategorie || filtreCompte;
      zoneListe.replaceChildren(...[
        filtre_actif ? h("p", { class: "note" }, `${liste.length}${NB}pièce${liste.length > 1 ? "s" : ""} · ${montantEuros(resumePieces(liste).total)}`) : null,
        liste.length ? h("ul", { class: "espace__liste pieces__liste" }, visibles.map((p) => lignePieceUI(p, false)))
          : h("p", { class: "note" }, "Aucune pièce avec ce filtre."),
        restants > 0 || nbVisibles > 2 ? h("div", { class: "espace__actions pieces__plus" },
          restants > 0 ? h("button", { class: "bouton bouton--trait bouton--petit", type: "button", onclick: () => { nbVisibles += 10; dessinerDetail(); } },
            `Voir ${Math.min(10, restants)} de plus (${restants} restante${restants > 1 ? "s" : ""})`) : null,
          nbVisibles > 2 ? h("button", { class: "bouton-lien", type: "button", onclick: () => { nbVisibles = 2; dessinerDetail(); } }, "Réduire") : null) : null,
      ].filter(Boolean));
    }
    dessinerDetail();
    const basculer = h("button", { class: "bouton bouton--trait bouton--petit", type: "button", "aria-expanded": String(detailOuvert), "aria-controls": idDetail },
      detailOuvert ? "Masquer" : "Voir le détail");
    basculer.addEventListener("click", () => {
      detailOuvert = !detailOuvert;
      detail.hidden = !detailOuvert;
      basculer.setAttribute("aria-expanded", String(detailOuvert));
      basculer.textContent = detailOuvert ? "Masquer" : "Voir le détail";
    });
    zoneFichier.prepend(basculer);
    return h("div", { class: "pieces__resume" },
      h("div", { class: "pieces__resume-tete" },
        h("h3", {}, libelleMois(g.mois)),
        h("p", { class: "pieces__chiffres" }, `${r.nb}${NB}pièce${r.nb > 1 ? "s" : ""} · `, h("strong", {}, montantEuros(r.total))),
        etat ? h("span", { class: `statut${g.envoye ? "" : " statut--attente"}` }, etat) : null),
      zoneFichier,
      detail);
  }

  // --- Une pièce --------------------------------------------------------------------------------
  function lignePieceUI(p, avecMois = false) {
    const modifiable = acces.peutAjouter && !p.envoye_le;
    const zoneVue = h("div", { class: "pieces__vue", hidden: true });
    const zoneAction = h("div", { class: "pieces__zone-action" });
    const voir = h("button", { class: "bouton-lien", type: "button" }, "Voir");
    voir.addEventListener("click", async () => {
      if (!zoneVue.hidden) { zoneVue.hidden = true; voir.textContent = "Voir"; return; }
      voir.textContent = "Chargement…";
      try {
        const blob = await service.fichierPiece(p);
        const url = URL.createObjectURL(blob);
        zoneVue.replaceChildren(p.type_fichier === "application/pdf"
          ? h("a", { class: "bouton bouton--trait bouton--petit", href: url, target: "_blank", rel: "noopener" }, "Ouvrir le PDF")
          : h("img", { src: url, alt: `Ticket du ${libelleJour(p.jour)}`, class: "pieces__photo" }));
        zoneVue.hidden = false; voir.textContent = "Masquer";
      } catch (e) {
        voir.textContent = "Voir";
        zoneVue.replaceChildren(h("p", { class: "formulaire__erreur", role: "alert" }, texteErreur(e, messageErreur)));
        zoneVue.hidden = false;
      }
    });

    const supprimer = h("button", { class: "bouton-lien", type: "button", onclick: () => {
      zoneAction.replaceChildren(h("div", { class: "espace__actions" },
        h("span", { class: "note" }, p.envoye_le ? "Supprimer de votre espace ? Votre comptable l’a déjà reçue." : "Supprimer cette pièce ?"),
        h("button", { class: "bouton bouton--trait bouton--petit", type: "button", onclick: async (ev) => {
          ev.currentTarget.disabled = true;
          try { await service.supprimerPiece(p); await rafraichir(); } catch (e) {
            zoneAction.append(h("p", { class: "formulaire__erreur", role: "alert" }, texteErreur(e, messageErreur)));
          }
        } }, "Oui, supprimer"),
        h("button", { class: "bouton-lien", type: "button", onclick: () => zoneAction.replaceChildren() }, "Non")));
    } }, "Supprimer");

    const modifier = modifiable ? h("button", { class: "bouton-lien", type: "button", onclick: () => zoneAction.replaceChildren(formulaireModif(p)) }, "Modifier") : null;

    const titre = p.fournisseur || String(CATEGORIES[p.categorie] || "Pièce").replace(/\s*\(.*\)$/, "");
    const pdf = p.type_fichier === "application/pdf";
    const vignette = h("button", { class: `pieces__mini${pdf ? " pieces__mini--pdf" : ""}`, type: "button", "aria-label": `Voir le ${pdf ? "PDF" : "ticket"} : ${titre}`, onclick: () => { actions.hidden = false; ouvrir.setAttribute("aria-expanded", "true"); voir.click(); } },
      !pdf && miniatureValide(p.miniature) ? h("img", { src: p.miniature, alt: "" }) : h("span", { "aria-hidden": "true" }, pdf ? "PDF" : "Photo"));
    const jourCourt = avecMois ? libelleJour(p.jour) : libelleJour(p.jour).replace(/ \d{4}$/, "");
    const details = [jourCourt, p.envoye_le ? "envoyée" : null].filter(Boolean).join(" · ");
    const infos = [p.fournisseur ? String(CATEGORIES[p.categorie] || "").replace(/\s*\(.*\)$/, "") : null,
      p.compte === "prive" ? "compte privé" : "compte pro"].filter(Boolean).join(" · ");
    // Ligne fine : « Voir », « Modifier » et « Supprimer » n’apparaissent qu’en touchant le ticket.
    const actions = h("div", { class: "pieces__actions", hidden: true },
      h("span", { class: "note pieces__infos" }, infos, p.note ? ` · « ${p.note} »` : ""), voir, modifier, supprimer);
    const ouvrir = h("button", { class: "pieces__ouvrir", type: "button", "aria-expanded": "false" },
      h("span", { class: "pieces__titre" }, titre),
      h("span", { class: "pieces__date" }, details),
      h("span", { class: "pieces__montant" }, montantEuros(p.montant)));
    ouvrir.addEventListener("click", () => {
      actions.hidden = !actions.hidden;
      ouvrir.setAttribute("aria-expanded", String(!actions.hidden));
    });
    return h("li", { class: "pieces__ligne" }, vignette, ouvrir, actions, zoneVue, zoneAction);
  }

  function formulaireModif(p) {
    const erreur = h("p", { class: "formulaire__erreur", role: "alert", hidden: true });
    const montant = String(Number(p.montant).toFixed(2)).replace(".", ",");
    const f = h("form", { class: "formulaire pieces__modif", novalidate: true },
      h("div", { class: "pieces__grille" },
        h("label", { class: "champ" }, "Date", h("input", { type: "date", name: "jour", value: p.jour, max: aujourdhuiIso() })),
        h("label", { class: "champ" }, "Montant TVAC", h("span", { class: "champ__unite" }, h("input", { type: "text", name: "montant", inputmode: "decimal", value: montant }), h("span", { "aria-hidden": "true" }, "€"))),
        h("label", { class: "champ" }, "Catégorie", h("select", { name: "categorie" }, Object.entries(CATEGORIES).map(([k, v]) => h("option", { value: k, selected: k === p.categorie }, v)))),
        h("label", { class: "champ" }, "Fournisseur ou client", h("input", { type: "text", name: "fournisseur", maxlength: "120", value: p.fournisseur || "" }))),
      h("fieldset", { class: "champ pieces__compte" }, h("legend", {}, "Payé avec"),
        h("div", { class: "choix-grille" }, Object.entries(COMPTES).map(([k, v]) =>
          h("label", { class: "choix" }, h("input", { type: "radio", name: "compte", value: k, checked: k === p.compte }), h("span", {}, v))))),
      h("label", { class: "champ" }, "Note", h("textarea", { name: "note", rows: "2", maxlength: "500" }, p.note || "")),
      h("div", { class: "espace__actions" },
        h("button", { class: "bouton bouton--plein bouton--petit", type: "submit" }, "Enregistrer"),
        h("button", { class: "bouton-lien", type: "button", onclick: () => f.remove() }, "Annuler")),
      erreur);
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      const e = erreursPiece(v);
      if (Object.keys(e).length) { erreur.textContent = Object.values(e)[0]; erreur.hidden = false; return; }
      try { await service.modifierPiece(p.id, lignePiece(v)); await rafraichir(); } catch (err2) {
        erreur.textContent = texteErreur(err2, messageErreur); erreur.hidden = false;
      }
    });
    return f;
  }
}
