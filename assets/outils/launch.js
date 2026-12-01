// Interface « Stell’ Launch ». Liste d'étapes pédagogique ; rien n'est enregistré ni envoyé.
import { analyser, FORMULES, VERSION_MOTEUR, CHOIX, PHASES, ETAPES, PROFIL_DEFAUT, CONTENU } from "./moteurs/launch.js";
import { val, afficherErreurs, chiffre, chiffres, messages, blocCalcul, brancherPDF, esc, pourcent, barres, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { csv, word, telecharger, aujourdhui, brancherBrouillon, texte } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const zoneEtapes = document.getElementById("etapes");
const RACINE = document.querySelector('link[rel="stylesheet"]').getAttribute("href").replace(/assets\/css\/style\.css$/, "");
const SUFFIXE = location.pathname.endsWith("index.html") ? "index.html" : ""; // aperçu hors serveur
let VISIBLES = {};
try { VISIBLES = JSON.parse(document.getElementById("outils-visibles")?.textContent || "{}"); } catch { VISIBLES = {}; }

// Les menus du profil sont remplis à partir du moteur (une seule source pour les libellés).
for (const [k, options] of Object.entries(CHOIX)) {
  const sel = form.elements[k];
  if (sel) sel.innerHTML = Object.entries(options).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("");
}

/** État des étapes : { id: { fait, nonApplicable, note } } — en mémoire seulement. */
let etat = {};

function lienOutil(slug) {
  const nom = VISIBLES[slug];
  return nom ? `<a href="${RACINE}outils/${slug}/${SUFFIXE}">${esc(nom)}</a>` : "";
}

function lireProfil() {
  const p = {};
  for (const k of Object.keys(CHOIX)) p[k] = val(form, k);
  for (const k of ["personnel", "local", "enfants"]) p[k] = val(form, k);
  return p;
}

/** Dessine la liste des étapes (à chaque changement de profil seulement, pour ne pas perdre le focus). */
function dessinerEtapes(r) {
  const parPhase = Object.keys(PHASES).map((ph) => [ph, r.output.etapes.filter((e) => e.phase === ph && !e.horsProfil)]).filter(([, l]) => l.length);
  zoneEtapes.innerHTML = parPhase.map(([ph, liste]) => `<h3 class="resultats__titre">${esc(PHASES[ph])}</h3><ul class="produits">${liste.map((e) => {
    const outils = e.outils.map(lienOutil).filter(Boolean);
    return `<li class="produit" data-etape="${e.id}">
      <p class="produit__titre">${esc(e.titre)}</p>
      <p class="champ__aide produit__plein">${esc(e.detail)}</p>
      ${e.sources.length ? `<p class="champ__aide produit__plein">Source : ${e.sources.map((s) => `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.titre)}</a>`).join(" · ")}</p>` : ""}
      ${outils.length ? `<p class="champ__aide produit__plein">Outil lié : ${outils.join(" · ")}</p>` : ""}
      <label class="case"><input type="checkbox" data-champ="fait"${e.fait ? " checked" : ""}${e.nonApplicable ? " disabled" : ""}> C’est fait</label>
      <label class="case"><input type="checkbox" data-champ="nonApplicable"${etat[e.id]?.nonApplicable ? " checked" : ""}> Ne me concerne pas</label>
      <label class="champ produit__plein">Mes notes<input type="text" data-champ="note" value="${esc(e.note)}" autocomplete="off" maxlength="500"></label>
    </li>`;
  }).join("")}</ul>`).join("");
}

let dernierProfil = "";
function recalculer() {
  const profil = lireProfil();
  const r = analyser(profil, etat, aujourdhui());
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => "err-" + c);
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les choix signalés.</p>'; annonce.textContent = "Saisie à corriger."; return null; }
  const cle = JSON.stringify(profil);
  if (cle !== dernierProfil) { dernierProfil = cle; dessinerEtapes(r); }
  const o = r.output;
  const h = [];
  h.push(chiffres([
    chiffre("Progression", o.progression == null ? "—" : pourcent(o.progression), `${o.faites} étape${o.faites > 1 ? "s" : ""} faite${o.faites > 1 ? "s" : ""} sur ${o.applicables}`, "chiffre--principal"),
    chiffre("Profil", esc(CHOIX.forme[o.profil.forme]), esc(`${CHOIX.activite[o.profil.activite]} · ${CHOIX.region[o.profil.region]}`)),
  ]));
  h.push(messages(r.warnings));
  h.push(barres(o.parPhase.map((x) => ({ libelle: x.libelle, valeur: x.faites / x.applicables })), pourcent, "Avancement par phase"));
  if (o.prochaines.length) h.push(`<h3 class="resultats__titre">Prochaines étapes</h3><ol>${o.prochaines.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>`);
  else h.push('<p class="message message--ok">Toutes les étapes applicables sont cochées. Faites relire votre situation par vos professionnels.</p>');
  if (o.questions.length) h.push(`<h3 class="resultats__titre">Questions à poser à vos professionnels</h3><ul>${o.questions.map((q) => `<li>${esc(q.question)}</li>`).join("")}</ul>`);
  h.push(blocCalcul(r, FORMULES, `liste générale d’information, vérifiée le ${CONTENU.verifieLe.split("-").reverse().join("/")} ; elle ne détermine pas vos obligations et ne remplace ni le guichet d’entreprises, ni un comptable, ni un notaire.`, VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Progression : ${o.faites} sur ${o.applicables} étapes.`;
  return r;
}

// Cases et notes de la liste d'étapes
zoneEtapes.addEventListener("input", (ev) => {
  const li = ev.target.closest("[data-etape]");
  const champ = ev.target.dataset.champ;
  if (!li || !champ) return;
  const id = li.dataset.etape;
  etat[id] = { ...(etat[id] || {}), [champ]: ev.target.type === "checkbox" ? ev.target.checked : ev.target.value };
  if (champ === "nonApplicable") {
    const fait = li.querySelector('[data-champ="fait"]');
    fait.disabled = ev.target.checked;
    if (ev.target.checked) { fait.checked = false; etat[id].fait = false; }
  }
  recalculer();
});
form.addEventListener("change", (ev) => { if (!ev.target.closest("#etapes")) recalculer(); });
form.addEventListener("submit", (ev) => ev.preventDefault());

// ---------- Exports ----------
function dossierWord() {
  const r = recalculer();
  if (!r) return;
  const o = r.output;
  const date = new Date().toLocaleDateString("fr-BE");
  const lignes = o.etapes.filter((e) => !e.horsProfil).map((e) => `<tr><td>${esc(PHASES[e.phase])}</td><td>${esc(e.titre)}</td><td>${e.nonApplicable ? "Ne me concerne pas" : e.fait ? "Fait" : "À faire"}</td><td>${esc(e.note)}</td></tr>`).join("");
  const corps = `<h1>Dossier de préparation — lancement d’activité</h1>
    <p>Stell’ A-cademy · Stell’ Launch · ${esc(date)} · moteur ${esc(VERSION_MOTEUR)}</p>
    <p><em>Document de travail personnel, pédagogique et non certifié. Il ne détermine pas vos obligations. À compléter et vérifier avec vos professionnels.</em></p>
    <h2>Profil</h2><p>${esc(CHOIX.forme[o.profil.forme])} · ${esc(CHOIX.activite[o.profil.activite])} · ${esc(CHOIX.region[o.profil.region])} · ${esc(CHOIX.secteur[o.profil.secteur])}</p>
    <h2>Avancement : ${o.faites} étape(s) sur ${o.applicables}</h2>
    <table><tr><th>Phase</th><th>Étape</th><th>Statut</th><th>Notes</th></tr>${lignes}</table>
    <h2>Questions à poser</h2><ul>${o.questions.map((q) => `<li>${esc(q.question)} <small>(${esc(q.etape)})</small></li>`).join("")}</ul>
    <h2>Liens officiels</h2><ul>${[...new Map(o.etapes.filter((e) => !e.nonApplicable).flatMap((e) => e.sources).map((s) => [s.url, s])).values()].map((s) => `<li>${esc(s.titre)} : ${esc(s.url)}</li>`).join("")}</ul>`;
  telecharger(`stell-launch-${aujourdhui()}.doc`, word("Dossier de préparation", corps), "application/msword");
}
function listeCSV() {
  const r = recalculer();
  if (!r) return;
  const lignes = [["Phase", "Étape", "Statut", "Notes", "Lien officiel"], ...r.output.etapes.filter((e) => !e.horsProfil).map((e) => [PHASES[e.phase], e.titre, e.nonApplicable ? "Ne me concerne pas" : e.fait ? "Fait" : "À faire", e.note, e.sources.map((s) => s.url).join(" ")])];
  telecharger(`stell-launch-${aujourdhui()}.csv`, csv(lignes), "text/csv;charset=utf-8");
}
document.getElementById("word").addEventListener("click", dossierWord);
document.getElementById("csv").addEventListener("click", listeCSV);

const IDS = new Set(ETAPES.map((e) => e.id));
brancherBrouillon({
  format: "stell-launch", version: 1, nomFichier: "stell-launch",
  lire: () => ({ profil: lireProfil(), etat }),
  nettoyer: (d) => {
    const p = { ...PROFIL_DEFAUT };
    const src = d.profil && typeof d.profil === "object" ? d.profil : {};
    for (const k of Object.keys(CHOIX)) if (Object.prototype.hasOwnProperty.call(CHOIX[k], src[k])) p[k] = src[k];
    for (const k of ["personnel", "local", "enfants"]) p[k] = src[k] === true;
    const e = {};
    for (const [id, s] of Object.entries(d.etat && typeof d.etat === "object" ? d.etat : {})) {
      if (IDS.has(id) && s && typeof s === "object") e[id] = { fait: s.fait === true, nonApplicable: s.nonApplicable === true, note: texte(s.note, 500) };
    }
    return { profil: p, etat: e };
  },
  ecrire: (d) => { remplirChamps(form, d.profil); etat = d.etat; dernierProfil = ""; },
  apres: recalculer,
});

function exemple() {
  remplirChamps(form, { forme: "personne-physique", activite: "complementaire", region: "wallonie", secteur: "services", tva: "oui", reglementee: "non", personnel: false, local: false, enfants: false });
  etat = { projet: { fait: true, note: "Graphisme pour petits commerces (exemple fictif)" }, budget: { fait: true }, acces: { fait: true, note: "Activité non réglementée selon le guichet (exemple)" } };
  dernierProfil = "";
  recalculer();
}
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => {
  if (!confirmerEffacement()) return;
  remplirChamps(form, PROFIL_DEFAUT); etat = {}; dernierProfil = ""; recalculer();
});
brancherPDF(document.getElementById("pdf"), "Stell’ Launch", VERSION_MOTEUR);
exemple();
