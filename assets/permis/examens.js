// Examens blancs de la rubrique « Permis de conduire – Théorie » (cahier des charges G1 à G6).
// Score calculé sur l'appareil selon le profil de la région (valeurs de référence à vérifier).
// Mode strict désactivé tant que le profil officiel n'est pas vérifié. Rien n'est envoyé.
import { dessinerScene } from "./moteurs/scenes.js";
import { questionsApplicables, dansPeriode, corriger } from "./moteurs/validation.js";
import { scoreExamen } from "./moteurs/scoring.js";
import { composerExamen, bilanReponses, ordreReponses, NB_SERIES_FIXES } from "./moteurs/examens.js";
import { apresErreur, apresReussite } from "./moteurs/revision.js";
import { lire, modifier, aujourdhui, donnees, contexte, banque as banqueDe, BANDEAUX } from "./stockage.js";
import { correction, optionsHTML, lireAVoixHaute, voixDisponible, appliquerAffichage, imagePanneau, imageSujet } from "./commun.js";
import { esc, chiffre, chiffres, tableau, messages, brancherPDF } from "../outils/commun/ui.js";

const VERSION = "permis-examens-ui 1.0.0";
const D = donnees();
const $ = (id) => document.getElementById(id);
const form = $("reglages");
const CONTEXTE = contexte(D);
const DEMO = CONTEXTE !== "publie";
const CHAPITRES = Object.fromEntries(D.chapitres.map((c) => [c.slug, c]));
const NOM_MODE = { accompagne: "Accompagné", progressif: "Progressif", strict: "Strict" };

let examen = null, i = 0, journal = [], valide = false, fin = 0, chronoId = null, debut = 0, instantane = null, mode = "accompagne", profil = null;

const banque = (region) => banqueDe(D, region, aujourdhui(), { questionsApplicables, dansPeriode });
const profilDe = (region) => D.profils.find((p) => p.region === region && p.categorie === "B");

// ---------- Réglages ----------
appliquerAffichage();
$("ecoute").hidden = !voixDisponible();
$("ecouter").addEventListener("click", () => {
  if (mode === "strict") return; // aucune aide en mode strict (G5)
  const q = examen[i];
  lireAVoixHaute([q.question, ...ordreReponses(q).map((o, k) => `Réponse ${k + 1} : ${o.text}`)].join(". "));
});
$("bandeau-demo").hidden = !BANDEAUX[CONTEXTE];
if (BANDEAUX[CONTEXTE]) $("bandeau-demo").innerHTML = BANDEAUX[CONTEXTE];
const memo = lire();
$("regions").innerHTML = D.regions.map((r) => `<label><input type="radio" name="region" value="${r.code}"${r.code === memo.region ? " checked" : ""}><span>${esc(r.nom)}</span></label>`).join("");
$("serie").innerHTML += Array.from({ length: NB_SERIES_FIXES }, (_, k) => `<option value="${k + 1}">Série fixe n° ${k + 1}</option>`).join("");

function majReglages() {
  const region = form.elements.region.value;
  form.querySelectorAll("[data-si]").forEach((el) => { el.hidden = el.dataset.si !== form.elements.mode.value; });
  // Le mode strict ne s'ouvre que si le profil officiel de la région est vérifié (G2)
  const strict = form.querySelector('input[value="strict"]');
  strict.disabled = !(region && profilDe(region)?.verifie);
  if (strict.disabled && strict.checked) form.elements.mode.value = "accompagne";
  if (!region) { $("info-reglages").textContent = "Choisis ta région."; return; }
  const n = banque(region).length;
  const p = profilDe(region);
  $("info-reglages").textContent = n >= p.nombre_questions
    ? `${n} questions disponibles pour cette région.`
    : `Pas encore assez de questions pour un examen blanc complet (${n} sur ${p.nombre_questions}). Les examens blancs s’ouvriront quand la banque sera suffisante.`;
}
form.addEventListener("change", (ev) => {
  if (ev.target.name === "region") modifier((d) => { d.region = ev.target.value; });
  majReglages();
});
form.addEventListener("submit", (ev) => ev.preventDefault());
majReglages();

$("commencer").addEventListener("click", () => {
  const err = $("err-reglages");
  const region = form.elements.region.value;
  if (!region) { err.hidden = false; err.textContent = "Choisis d’abord ta région."; return; }
  profil = profilDe(region);
  mode = form.elements.mode.value;
  const serie = form.elements.serie.value ? Number(form.elements.serie.value) : null;
  const r = composerExamen(banque(region), profil, { serie, mode });
  if (!r.ok) { err.hidden = false; err.textContent = r.erreurs.map((e) => e.message).join(" "); return; }
  err.hidden = true;
  examen = r.output.questions;
  instantane = { ...r.output.instantane, region, date: aujourdhui() };
  i = 0; journal = []; debut = Date.now();
  form.hidden = true; $("resultats").hidden = true; $("quiz").hidden = false;
  clearInterval(chronoId);
  $("chrono").hidden = mode !== "progressif";
  if (mode === "progressif") {
    fin = Date.now() + Number(form.elements.duree.value) * 60000;
    chronoId = setInterval(tic, 1000);
    tic();
  }
  afficher();
});

function tic() {
  const reste = Math.max(0, Math.round((fin - Date.now()) / 1000));
  $("chrono").textContent = `Temps restant : ${Math.floor(reste / 60)} min ${String(reste % 60).padStart(2, "0")} s`;
  if (reste === 0) terminer("temps");
}

// ---------- Questions ----------
function afficher() {
  const q = examen[i];
  valide = false;
  $("progression").textContent = `Question ${i + 1} / ${examen.length} · ${NOM_MODE[mode]}`;
  $("barre").style.width = `${(100 * i) / examen.length}%`;
  $("question").textContent = q.question;
  const imgP = q.illustration ? "" : (imagePanneau(q, D.panneauxImages) || imageSujet(q));
  $("illustration").innerHTML = q.illustration ? dessinerScene(q.illustration) : imgP;
  $("illustration").hidden = !q.illustration && !imgP;
  $("illustration").classList.toggle("permis-scene--panneau", !!imgP);
  // Réponses mélangées de façon reproductible (même ordre à chaque passage de la même question)
  $("reponse").innerHTML = optionsHTML(q, ordreReponses(q));
  $("retour").innerHTML = "";
  $("valider").hidden = false; $("passer").hidden = false; $("suivante").hidden = true;
  $("titre-question").focus({ preventScroll: true });
}

function repondre(reponse) {
  if (valide) return;
  valide = true;
  const q = examen[i];
  const c = corriger(q, reponse);
  journal.push({ q, c, reponse, etat: c.etat });
  if (mode === "accompagne") {
    $("retour").innerHTML = correction(q, c, reponse);
    $("reponse").querySelectorAll("input").forEach((x) => { x.disabled = true; });
    $("valider").hidden = true; $("passer").hidden = true; $("suivante").hidden = false;
    $("suivante").textContent = i + 1 < examen.length ? "Question suivante" : "Voir mon résultat";
    $("suivante").focus();
  } else suite();
}
function suite() {
  i += 1;
  if (i >= examen.length) terminer("complet");
  else afficher();
}
function choix() {
  const coches = [...$("reponse").querySelectorAll('input[name="rep"]:checked')].map((x) => x.value);
  return examen[i].type === "multiple_choice" ? coches : (coches[0] ?? null);
}
$("valider").addEventListener("click", () => {
  const r = choix();
  if (r === null || (Array.isArray(r) && !r.length)) {
    $("retour").innerHTML = '<p class="zone-erreurs">Choisis une réponse, ou appuie sur « Je ne sais pas ».</p>';
    return;
  }
  repondre(r);
});
$("passer").addEventListener("click", () => repondre(null));
$("suivante").addEventListener("click", suite);
$("arreter").addEventListener("click", () => {
  if (window.confirm("Arrêter l’examen blanc ? Il sera noté comme interrompu et ne comptera pas dans ta progression.")) terminer("interrompu");
});
document.addEventListener("keydown", (ev) => {
  if ($("quiz").hidden || ev.target.matches("select, textarea, input[type=text]")) return;
  if (/^[1-9]$/.test(ev.key) && !valide) {
    const x = $("reponse").querySelectorAll('input[name="rep"]')[Number(ev.key) - 1];
    if (x) { x.checked = x.type === "checkbox" ? !x.checked : true; x.focus(); }
  } else if (ev.key === "Enter" && !ev.target.matches("button, a")) {
    ev.preventDefault();
    (valide ? $("suivante") : $("valider")).click();
  }
});

// ---------- Résultat (G6) ----------
function terminer(raison) {
  if ($("quiz").hidden) return;
  clearInterval(chronoId);
  // Temps écoulé : les questions non vues comptent comme sans réponse (selon le profil).
  if (raison === "temps") for (let k = journal.length; k < examen.length; k++) journal.push({ q: examen[k], c: corriger(examen[k], null), reponse: null, etat: "ignoree" });
  $("quiz").hidden = true; $("resultats").hidden = false;
  const complet = raison !== "interrompu";
  const duree = Math.round((Date.now() - debut) / 1000);
  const jour = aujourdhui();
  const b = bilanReponses(journal);
  let r = null;
  if (complet) r = scoreExamen(b, profil);

  const historique = lire().examens || [];
  const precedent = [...historique].reverse().find((x) => x.complet && x.region === instantane.region);
  modifier((d) => {
    d.seances += 1;
    d.examens = [...(d.examens || []), { ...instantane, complet, raison, score: r?.output.score ?? null, sur: profil.nombre_questions, reussi: r?.output.reussi ?? false, ...b, dureeS: duree, demo: DEMO || undefined }].slice(-100);
    for (const j of journal) {
      if (j.etat !== "ignoree") d.reponses.push({ questionId: j.q.id, variantGroup: j.q.variantGroup, topic: j.q.topic, chapter: j.q.chapter, correct: j.etat === "correcte", grave: j.q.severity === "aggravated", date: jour, examen: true, demo: DEMO || undefined });
      if (j.etat === "incorrecte") d.revision[j.q.id] = apresErreur(jour);
      else if (j.etat === "correcte" && d.revision[j.q.id]) d.revision[j.q.id] = apresReussite(d.revision[j.q.id], jour);
    }
  });

  const parCh = {};
  for (const j of journal) {
    const x = (parCh[j.q.chapter] ||= { c: 0, n: 0 });
    x.n += 1;
    if (j.etat === "correcte") x.c += 1;
  }
  const faibles = Object.entries(parCh).filter(([, x]) => x.c / x.n < 0.75).sort((a, b2) => a[1].c / a[1].n - b2[1].c / b2[1].n).map(([s]) => CHAPITRES[s]?.titre ?? s);
  const avert = [...(r?.warnings || [])];
  if (!complet) avert.unshift("Examen interrompu : pas de score, il ne compte pas dans ta progression.");
  if (raison === "temps") avert.unshift("Temps écoulé : les questions restantes sont comptées sans réponse.");
  if (faibles.length) avert.push(`Chapitres à retravailler en priorité : ${faibles.slice(0, 5).join(", ")}${faibles.length > 5 ? ` (et ${faibles.length - 5} autre${faibles.length > 6 ? "s" : ""})` : ""}.`);
  if (b.aggravees) avert.push(`${b.aggravees} erreur${b.aggravees > 1 ? "s" : ""} grave${b.aggravees > 1 ? "s" : ""} : chacune coûte 5 points. Revois ces règles en priorité.`);
  if (precedent && r) {
    const diff = r.output.score - precedent.score;
    avert.push(`Par rapport à ton examen précédent (${precedent.score}/${precedent.sur}) : ${diff > 0 ? `+${diff}` : diff} point${Math.abs(diff) > 1 ? "s" : ""}.`);
  }

  const o = r?.output;
  const cartes = complet ? [
    chiffre("Score", `${o.score} / ${o.sur}`, o.reussi ? "Réussi (seuil : 41)" : "Non réussi (seuil : 41)", "chiffre--principal"),
    chiffre("Bonnes réponses", `${b.bonnes}`, `${Math.round(o.pourcentageBonnes)} % des questions`),
    chiffre("Points perdus", `${o.pointsPerdus}`, `${b.ordinaires} erreur${b.ordinaires > 1 ? "s" : ""} · ${b.aggravees} grave${b.aggravees > 1 ? "s" : ""} · ${b.omises} sans réponse`),
    chiffre("Durée", `${Math.floor(duree / 60)} min ${String(duree % 60).padStart(2, "0")} s`, NOM_MODE[mode]),
  ] : [chiffre("Examen interrompu", `${journal.length} / ${examen.length}`, "questions vues", "chiffre--principal")];
  const lignesCh = Object.entries(parCh).map(([s, x]) => [esc(CHAPITRES[s]?.titre ?? s), `${x.c} / ${x.n}`]);
  const hist = [...(lire().examens || [])].filter((x) => x.region === instantane.region).slice(-10).reverse()
    .map((x) => [x.date, NOM_MODE[x.mode] ?? "", x.complet ? `${x.score} / ${x.sur}` : "interrompu", x.complet ? (x.reussi ? "Réussi" : "Non réussi") : "—"]);
  const detail = journal.map((j, k) => `<details class="permis-detail"><summary>${k + 1}. ${{ correcte: "✓", incorrecte: "✗", ignoree: "–" }[j.etat]}${j.q.severity === "aggravated" && j.etat !== "correcte" ? " (grave)" : ""} ${esc(j.q.question)}</summary>${j.q.illustration ? `<div class="permis-scene">${dessinerScene(j.q.illustration)}</div>` : (imagePanneau(j.q, D.panneauxImages) || imageSujet(j.q)) ? `<div class="permis-scene permis-scene--panneau">${(imagePanneau(j.q, D.panneauxImages) || imageSujet(j.q))}</div>` : ""}${correction(j.q, j.c, j.reponse)}</details>`).join("");

  $("res").innerHTML = `${CONTEXTE === "demo" ? '<p class="avertissement">Démonstration : questions fictives, résultat sans valeur.</p>' : CONTEXTE === "relecture" ? '<p class="avertissement">Aperçu privé : questions en attente de validation par une personne agréée.</p>' : ""}
    ${chiffres(cartes)}
    ${complet && o.score >= 0 ? `<p class="note">Le score tient compte des pénalités : ${o.pourcentageScore} % des points, mais ${o.pourcentageBonnes} % de bonnes réponses. Les deux chiffres sont différents, c’est normal.</p>` : ""}
    ${messages(avert, "alerte")}
    <h3>Par chapitre</h3>
    ${tableau(["Chapitre", "Bonnes réponses"], lignesCh)}
    <h3>Tes derniers examens blancs (${esc(D.regions.find((x) => x.code === instantane.region)?.nom ?? "")})</h3>
    ${tableau(["Date", "Mode", "Score", "Résultat"], hist)}
    <h3>Correction détaillée</h3>
    ${detail}`;
  document.querySelector("[data-impression-date]").textContent = new Date().toLocaleDateString("fr-BE");
  $("titre-resultats").focus();
}

$("refaire").addEventListener("click", () => {
  $("resultats").hidden = true; form.hidden = false; majReglages();
});
brancherPDF($("pdf"), "Permis de conduire – Théorie · Examen blanc", VERSION);
