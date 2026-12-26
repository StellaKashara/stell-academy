// Entraînement de la rubrique « Permis de conduire – Théorie » (cahier des charges F1 à F7, E6).
// Les questions viennent de la page (seulement les questions validées ; questions fictives en aperçu privé).
// La progression est gardée sur l'appareil (stockage.js) ; rien n'est envoyé.
import { dessinerScene } from "./moteurs/scenes.js";
import { questionsApplicables, dansPeriode, corriger } from "./moteurs/validation.js";
import { statsSeance } from "./moteurs/scoring.js";
import { serieSimple, serieAdaptative } from "./moteurs/adaptatif.js";
import { graine } from "./moteurs/examens.js";
import { apresErreur, apresReussite, aReviser } from "./moteurs/revision.js";
import { maitriseNotion } from "./moteurs/progression.js";
import { lire, modifier, aujourdhui, donnees, contexte, banque as banqueDe, BANDEAUX } from "./stockage.js";
import { correction, optionsHTML, lireAVoixHaute, voixDisponible, brancherAffichage, imagePanneau, imageSujet } from "./commun.js";
import { esc, chiffre, chiffres, tableau, messages, brancherPDF } from "../outils/commun/ui.js";

const VERSION = "permis-entrainement 1.0.0";
const D = donnees();
const $ = (id) => document.getElementById(id);
const form = $("reglages");
const CONTEXTE = contexte(D);
const DEMO = CONTEXTE !== "publie"; // réponses d’aperçu gardées à part de la vraie progression
const CHAPITRES = Object.fromEntries(D.chapitres.map((c) => [c.slug, c]));
const pct = (x) => (x === null ? "données insuffisantes" : `${Math.round(x)} %`);

let serie = [], i = 0, journal = [], courante = null, ordre = [], valide = false;
let debutQuestion = 0, tempsActif = 0, enPause = false, chronoId = null, debutSerie = 0;

/** « Toute la Belgique » : les questions des trois régions réunies (demande de la fondatrice du 26/12/2026). */
const TOUTE_LA_BELGIQUE = "BE";
/** Questions utilisables pour la région choisie (ou pour toute la Belgique, sans doublon). */
function banque(region) {
  if (region !== TOUTE_LA_BELGIQUE) return banqueDe(D, region, aujourdhui(), { questionsApplicables, dansPeriode });
  const vues = new Map();
  for (const r of D.regions) for (const q of banqueDe(D, r.code, aujourdhui(), { questionsApplicables, dansPeriode })) vues.set(q.id, q);
  return [...vues.values()];
}

// ---------- Réglages ----------
brancherAffichage($("affichage"));
$("ecoute").hidden = !voixDisponible();
$("ecouter").addEventListener("click", () => {
  const texte = [courante.question, ...ordre.map((o, k) => `Réponse ${k + 1} : ${o.text}`)].join(". ");
  lireAVoixHaute(texte, Number($("vitesse-voix").value));
});
$("bandeau-demo").hidden = !BANDEAUX[CONTEXTE];
if (BANDEAUX[CONTEXTE]) $("bandeau-demo").innerHTML = BANDEAUX[CONTEXTE];
const memo = lire();
$("regions").innerHTML = [{ code: TOUTE_LA_BELGIQUE, nom: "Toute la Belgique" }, ...D.regions]
  .map((r) => `<label><input type="radio" name="region" value="${r.code}"${r.code === memo.region ? " checked" : ""}><span>${esc(r.nom)}</span></label>`).join("");
$("chapitre").innerHTML = D.chapitres.map((c) => `<option value="${c.slug}">${c.numero}. ${esc(c.titre)}</option>`).join("");
const params = new URLSearchParams(location.search);
if (params.get("mode") === "illustrees") form.elements.mode.value = "illustrees";
if (params.get("chapitre") && CHAPITRES[params.get("chapitre")]) {
  form.elements.mode.value = "chapitre";
  form.elements.chapitre.value = params.get("chapitre");
}

function majReglages() {
  const mode = form.elements.mode.value;
  form.querySelectorAll("[data-si]").forEach((el) => { el.hidden = el.dataset.si !== mode; });
  const region = form.elements.region.value;
  const n = region ? banque(region).length : 0;
  const aRevoir = aReviser(lire().revision, aujourdhui()).length;
  $("info-reglages").textContent = region
    ? `${n} question${n > 1 ? "s" : ""} disponible${n > 1 ? "s" : ""} ${region === TOUTE_LA_BELGIQUE ? "pour toute la Belgique" : "pour cette région"} · ${aRevoir} erreur${aRevoir > 1 ? "s" : ""} à revoir aujourd’hui.`
    : "Choisis ta région.";
}
form.addEventListener("change", (ev) => {
  if (ev.target.name === "region") modifier((d) => { d.region = ev.target.value; });
  majReglages();
});
form.addEventListener("submit", (ev) => ev.preventDefault());
majReglages();

function historique(questions) {
  const d = lire();
  const auj = aujourdhui();
  const parNotion = {};
  for (const r of d.reponses) (parNotion[r.topic] ||= []).push(r);
  const faibles = new Set(Object.entries(parNotion).filter(([, rs]) => {
    const m = maitriseNotion(rs, auj);
    return m !== null && m < 60;
  }).map(([t]) => t));
  return {
    notionsFaibles: faibles,
    erreurs: new Set(aReviser(d.revision, auj)),
    vues: new Set(d.reponses.map((r) => r.questionId).filter((id) => questions.some((q) => q.id === id))),
  };
}

$("commencer").addEventListener("click", () => {
  const err = $("err-reglages");
  const region = form.elements.region.value;
  if (!region) { err.hidden = false; err.textContent = "Choisis d’abord ta région."; return; }
  const N = Number(form.elements.nombre.value);
  const mode = form.elements.mode.value;
  const pool = banque(region);
  let r;
  if (mode === "chapitre") r = serieSimple(pool, N, (q) => q.chapter === form.elements.chapitre.value);
  else if (mode === "difficulte") r = serieSimple(pool, N, (q) => q.difficulty === Number(form.elements.difficulte.value));
  else if (mode === "erreurs") {
    const ids = new Set(aReviser(lire().revision, aujourdhui()));
    r = serieSimple(pool, N, (q) => ids.has(q.id));
  } else if (mode === "graves") r = serieSimple(pool, N, (q) => q.severity === "aggravated");
  else if (mode === "illustrees") r = serieSimple(pool, N, (q) => !!q.illustration);
  else if (mode === "favoris") {
    const fav = new Set(lire().favoris);
    r = serieSimple(pool, N, (q) => fav.has(q.id));
  } else if (mode === "defi") {
    // Défi du jour : 10 questions, les mêmes pour tout le monde le même jour (et la même région)
    const jour = aujourdhui();
    r = serieSimple([...pool].sort((x, y) => (x.id < y.id ? -1 : 1)), 10, () => true, { rng: graine(Number(jour.replaceAll("-", ""))) });
  } else if (mode === "adaptatif") r = serieAdaptative(pool, N, historique(pool));
  else r = serieSimple(pool, N);
  serie = r.output.questions;
  if (!serie.length) {
    err.hidden = false;
    err.textContent = mode === "erreurs" ? "Aucune erreur à revoir aujourd’hui. Bravo !"
      : mode === "favoris" ? "Tu n’as pas encore de favoris : pendant une série, touche « ☆ Ajouter aux favoris »."
      : "Aucune question disponible pour ce choix pour le moment.";
    return;
  }
  err.hidden = !r.warnings.length;
  err.textContent = r.warnings.join(" ");
  i = 0; journal = []; tempsActif = 0; enPause = false; debutSerie = Date.now();
  form.hidden = true; $("resultats").hidden = true; $("quiz").hidden = false;
  clearInterval(chronoId);
  $("chrono").hidden = !form.elements.chrono.checked;
  if (form.elements.chrono.checked) chronoId = setInterval(afficherChrono, 1000);
  afficherQuestion();
});

function afficherChrono() {
  const s = Math.floor((tempsActif + (enPause || valide ? 0 : Date.now() - debutQuestion)) / 1000);
  $("chrono").textContent = `Temps actif : ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
}

// ---------- Question ----------
function melanger(t) {
  const c = [...t];
  for (let k = c.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [c[k], c[j]] = [c[j], c[k]]; }
  return c;
}

function afficherQuestion() {
  courante = serie[i];
  valide = false;
  ordre = courante.type === "true_false" ? courante.options : melanger(courante.options);
  $("progression").textContent = `Question ${i + 1} sur ${serie.length}`;
  $("barre").style.width = `${(100 * i) / serie.length}%`;
  const ch = CHAPITRES[courante.chapter];
  $("meta").textContent = `${ch ? `${ch.numero}. ${ch.titre}` : ""} · difficulté ${courante.difficulty}/5`;
  $("question").textContent = courante.question;
  const imgP = courante.illustration ? "" : (imagePanneau(courante, D.panneauxImages) || imageSujet(courante));
  $("illustration").innerHTML = courante.illustration ? dessinerScene(courante.illustration) : imgP;
  $("illustration").hidden = !courante.illustration && !imgP;
  $("illustration").classList.toggle("permis-scene--panneau", !!imgP);
  $("reponse").innerHTML = optionsHTML(courante, ordre);
  $("retour").innerHTML = "";
  $("valider").hidden = false; $("passer").hidden = false; $("suivante").hidden = true;
  const favoris = lire().favoris;
  majFavori(favoris.includes(courante.id));
  debutQuestion = Date.now();
  $("titre-question").focus({ preventScroll: true });
}

function choix() {
  const coches = [...$("reponse").querySelectorAll('input[name="rep"]:checked')].map((x) => x.value);
  return courante.type === "multiple_choice" ? coches : (coches[0] ?? null);
}

function enregistrer(reponse) {
  if (valide) return;
  valide = true;
  tempsActif += Date.now() - debutQuestion;
  const c = corriger(courante, reponse);
  journal.push({ q: courante, c, reponse });
  const jour = aujourdhui();
  modifier((d) => {
    if (c.etat !== "ignoree") {
      d.reponses.push({ questionId: courante.id, variantGroup: courante.variantGroup, topic: courante.topic, chapter: courante.chapter, correct: c.etat === "correcte", grave: courante.severity === "aggravated", date: jour, demo: DEMO || undefined });
    }
    if (c.etat === "incorrecte") d.revision[courante.id] = apresErreur(jour);
    else if (c.etat === "correcte" && d.revision[courante.id]) d.revision[courante.id] = apresReussite(d.revision[courante.id], jour);
  });
  const immediate = form.elements.correction.value === "immediate";
  if (immediate) {
    $("retour").innerHTML = correction(courante, c, reponse);
    $("valider").hidden = true; $("passer").hidden = true; $("suivante").hidden = false;
    $("suivante").textContent = i + 1 < serie.length ? "Question suivante" : "Voir mes résultats";
    $("reponse").querySelectorAll("input").forEach((x) => { x.disabled = true; });
    $("suivante").focus();
  } else suite();
}

function suite() {
  i += 1;
  if (i >= serie.length) terminer();
  else afficherQuestion();
}

$("valider").addEventListener("click", () => {
  const r = choix();
  if (r === null || (Array.isArray(r) && !r.length)) {
    $("retour").innerHTML = '<p class="zone-erreurs">Choisis une réponse, ou appuie sur « Passer ».</p>';
    return;
  }
  enregistrer(r);
});
$("passer").addEventListener("click", () => enregistrer(null));
$("suivante").addEventListener("click", suite);
$("arreter").addEventListener("click", () => {
  if (!valide) tempsActif += Date.now() - debutQuestion;
  serie = serie.slice(0, journal.length);
  terminer();
});

$("pause").addEventListener("click", () => {
  enPause = !enPause;
  if (enPause && !valide) tempsActif += Date.now() - debutQuestion;
  else if (!enPause) debutQuestion = Date.now();
  $("pause").textContent = enPause ? "Reprendre" : "Pause";
  $("pause").setAttribute("aria-pressed", String(enPause));
  $("pause-info").hidden = !enPause;
  for (const id of ["question", "reponse", "valider", "passer"]) $(id).classList.toggle("permis-cache", enPause);
});

function majFavori(actif) {
  $("favori").textContent = actif ? "★ Dans tes favoris" : "☆ Ajouter aux favoris";
  $("favori").setAttribute("aria-pressed", String(actif));
}
$("favori").addEventListener("click", () => {
  const d = modifier((x) => {
    x.favoris = x.favoris.includes(courante.id) ? x.favoris.filter((id) => id !== courante.id) : [...x.favoris, courante.id];
  });
  majFavori(d.favoris.includes(courante.id));
});

document.addEventListener("keydown", (ev) => {
  if ($("quiz").hidden || enPause || ev.target.matches("select, textarea, input[type=text]")) return;
  if (/^[1-9]$/.test(ev.key) && !valide) {
    const inputs = $("reponse").querySelectorAll('input[name="rep"]');
    const x = inputs[Number(ev.key) - 1];
    if (x) { x.checked = x.type === "checkbox" ? !x.checked : true; x.focus(); }
  } else if (ev.key === "Enter" && !ev.target.matches("button, a")) {
    ev.preventDefault();
    (valide ? $("suivante") : $("valider")).click();
  }
});

// ---------- Résultats (F6, F7) ----------
function terminer() {
  clearInterval(chronoId);
  $("quiz").hidden = true; $("resultats").hidden = false;
  modifier((d) => { d.seances += 1; });
  const compte = { correcte: 0, incorrecte: 0, ignoree: 0 };
  for (const j of journal) compte[j.c.etat] += 1;
  const s = statsSeance({ correctes: compte.correcte, incorrectes: compte.incorrecte, ignorees: compte.ignoree, tempsActifMs: tempsActif }).output;
  const parCh = {};
  for (const j of journal) {
    const x = (parCh[j.q.chapter] ||= { c: 0, n: 0 });
    x.n += 1;
    if (j.c.etat === "correcte") x.c += 1;
  }
  const lignes = Object.entries(parCh).map(([slug, x]) => [esc(CHAPITRES[slug]?.titre ?? slug), `${x.c} / ${x.n}`, pct(x.n ? (100 * x.c) / x.n : null)]);
  const faibles = Object.entries(parCh).filter(([, x]) => x.n && x.c / x.n < 0.6).map(([slug]) => CHAPITRES[slug]?.titre ?? slug);
  const conseils = [];
  if (compte.incorrecte) conseils.push(`${compte.incorrecte} erreur${compte.incorrecte > 1 ? "s" : ""} ajoutée${compte.incorrecte > 1 ? "s" : ""} à ta liste de révision : elle${compte.incorrecte > 1 ? "s" : ""} reviendr${compte.incorrecte > 1 ? "ont" : "a"} demain, puis dans 3, 7, 14 et 30 jours.`);
  if (faibles.length) conseils.push(`À retravailler en priorité : ${faibles.join(", ")}.`);
  if (!compte.incorrecte && !compte.ignoree && journal.length) conseils.push("Sans faute : continue avec une série plus longue ou un autre chapitre.");
  const detail = journal.map((j, k) => `<details class="permis-detail"><summary>${k + 1}. ${{ correcte: "✓", incorrecte: "✗", ignoree: "–" }[j.c.etat]} ${esc(j.q.question)}</summary>${j.q.illustration ? `<div class="permis-scene">${dessinerScene(j.q.illustration)}</div>` : (imagePanneau(j.q, D.panneauxImages) || imageSujet(j.q)) ? `<div class="permis-scene permis-scene--panneau">${(imagePanneau(j.q, D.panneauxImages) || imageSujet(j.q))}</div>` : ""}${correction(j.q, j.c, j.reponse)}</details>`).join("");
  $("res").innerHTML = `${CONTEXTE === "demo" ? '<p class="avertissement">Démonstration : questions fictives, résultats sans valeur.</p>' : CONTEXTE === "relecture" ? '<p class="avertissement">Aperçu privé : questions en attente de validation par une personne agréée.</p>' : ""}
    ${chiffres([
      chiffre("Réussite", pct(s.reussite), `${compte.correcte} bonne${compte.correcte > 1 ? "s" : ""} réponse${compte.correcte > 1 ? "s" : ""} sur ${s.N}`, "chiffre--principal"),
      chiffre("Erreurs", String(compte.incorrecte), pct(s.erreur)),
      chiffre("Passées", String(compte.ignoree), pct(s.ignorees)),
      chiffre("Temps moyen", s.tempsMoyenMs === null ? "—" : `${Math.round(s.tempsMoyenMs / 1000)} s`, "par question répondue, pauses exclues"),
    ])}
    ${messages(conseils, "info")}
    <h3>Par chapitre</h3>
    ${tableau(["Chapitre", "Bonnes réponses", "Réussite"], lignes)}
    <h3>Correction détaillée</h3>
    ${detail}`;
  $("revoir").hidden = !compte.incorrecte;
  $("titre-resultats").focus();
  document.querySelector("[data-impression-date]").textContent = new Date().toLocaleDateString("fr-BE");
}

$("refaire").addEventListener("click", () => {
  $("resultats").hidden = true; form.hidden = false; majReglages();
  form.scrollIntoView({ behavior: "smooth" });
});
// Revoir tout de suite les erreurs de cette série (elles restent aussi programmées pour plus tard).
$("revoir").addEventListener("click", () => {
  serie = journal.filter((j) => j.c.etat === "incorrecte").map((j) => j.q);
  if (!serie.length) return;
  i = 0; journal = []; tempsActif = 0; enPause = false;
  $("resultats").hidden = true; $("quiz").hidden = false;
  afficherQuestion();
});
brancherPDF($("pdf"), "Permis de conduire – Théorie · Entraînement", VERSION);
