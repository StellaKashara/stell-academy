import { appliquerAffichage } from "./commun.js";
// Tableau de bord « Ma progression » (cahier des charges J1 à J7). Calculé sur l'appareil, rien n'est envoyé.
import { maitriseNotion, niveau, indicePreparation, tresBonnePreparation, recompenses, planRevision, VERSION_MOTEUR } from "./moteurs/progression.js";
import { aReviser } from "./moteurs/revision.js";
import { questionsApplicables, dansPeriode } from "./moteurs/validation.js";
import { lire, aujourdhui, donnees, contexte, banque as banqueDe, BANDEAUX } from "./stockage.js";
import { esc, chiffre, chiffres, tableau, messages, brancherPDF } from "../outils/commun/ui.js";

const D = donnees();
const $ = (id) => document.getElementById(id);
const CONTEXTE = contexte(D);
const DEMO = CONTEXTE !== "publie";
$("bandeau-demo").hidden = !BANDEAUX[CONTEXTE];
if (BANDEAUX[CONTEXTE]) $("bandeau-demo").innerHTML = BANDEAUX[CONTEXTE];
const pct = (x) => (x === null || x === undefined ? "données insuffisantes" : `${Math.round(x)} %`);
const moyenne = (t) => (t.length ? t.reduce((a, b) => a + b, 0) / t.length : null);
const ajouter = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

function tableauDeBord() {
  const m = lire();
  const auj = aujourdhui();
  const region = m.region;
  const banque = banqueDe(D, region || "BRU", auj, { questionsApplicables, dansPeriode });
  const rep = m.reponses.filter((r) => (DEMO ? r.demo : !r.demo));
  if (!rep.length) {
    $("res").innerHTML = `<p>Tu n’as encore répondu à aucune question. <a href="../entrainement/">Commence un entraînement</a> : ton tableau de bord se remplira au fil de tes réponses.</p>`;
    return;
  }
  const correctes = rep.filter((r) => r.correct).length;
  const uniques = new Set(rep.map((r) => r.questionId)).size;
  const parNotion = {};
  for (const r of rep) (parNotion[r.topic] ||= []).push(r);
  const maitrises = Object.fromEntries(Object.entries(parNotion).map(([t, rs]) => [t, maitriseNotion(rs, auj)]));
  const notionsApplicables = new Set(banque.map((q) => q.topic));
  const etudiees = [...notionsApplicables].filter((t) => parNotion[t]).length;

  // Maîtrise par chapitre : moyenne des notions évaluables du chapitre
  const chapitreDe = Object.fromEntries(rep.map((r) => [r.topic, r.chapter]));
  const parChapitre = D.chapitres.map((c) => {
    const ms = Object.entries(maitrises).filter(([t, v]) => chapitreDe[t] === c.slug && v !== null).map(([, v]) => v);
    const n = rep.filter((r) => r.chapter === c.slug).length;
    return { c, maitrise: moyenne(ms), n };
  });

  const examens = (m.examens || []).filter((x) => (DEMO ? x.demo : !x.demo) && x.complet && (!region || x.region === region));
  const graves = rep.filter((r) => r.grave);
  const reussiteGraves = graves.length ? (100 * graves.filter((r) => r.correct).length) / graves.length : null;
  const jours14 = new Set(rep.filter((r) => r.date > ajouter(auj, -14)).map((r) => r.date)).size;
  const objectif = 10; // jours de révision visés sur 14 jours (réglage par défaut, modifiable plus tard)
  const ind = indicePreparation({
    simulations: examens.map((x) => ({ score: Math.max(0, x.score), sur: x.sur })),
    maitrises: Object.values(maitrises),
    reussiteAggravees: reussiteGraves,
    notionsEtudiees: etudiees,
    notionsApplicables: notionsApplicables.size,
    joursRevision: jours14,
    objectifJours: objectif,
  }).output;
  const j5 = tresBonnePreparation({
    indice: ind.indice,
    simulations: examens.map((x) => ({ score: x.score, sur: x.sur, reussi: x.reussi, aggravees: x.aggravees })),
    couvertureNotions: notionsApplicables.size ? (100 * etudiees) / notionsApplicables.size : null,
    maitriseAggravees: reussiteGraves,
    maitrisesChapitres: parChapitre.map((x) => x.maitrise),
  });
  const aRevoir = aReviser(m.revision, auj).length;
  const scores = examens.map((x) => x.score);
  const priorite = parChapitre.filter((x) => x.maitrise !== null).sort((a, b) => a.maitrise - b.maitrise)[0]
    || parChapitre.find((x) => x.n === 0);
  const NOMS = { E: "examens blancs complets", M: "maîtrise des notions (au moins 5 questions par notion)", G: "questions à erreur grave", C: "notions étudiées", R: "jours de révision" };

  const badges = recompenses({
    seances: m.seances, chapitresEtudies: parChapitre.filter((x) => x.n > 0).length,
    maitriseChapitre: Object.fromEntries(parChapitre.map((x) => [x.c.slug, x.maitrise])),
    maitriseAggravees: reussiteGraves, joursConsecutifs: consecutifs(rep, auj),
    meilleureSerie: meilleureSerie(rep), examenParfait: examens.some((x) => x.score === x.sur),
    simulationsReussies: examens.filter((x) => x.reussi).length,
  });

  $("res").innerHTML = `${chiffres([
    chiffre("Indice de préparation", ind.indice === null ? "—" : `${Math.round(ind.indice)} / 100`, ind.indice === null ? "évaluation en cours" : (j5.atteint ? "Très bonne préparation" : "en progression"), "chiffre--principal"),
    chiffre("Réussite globale", pct((100 * correctes) / rep.length), `${correctes} bonnes réponses sur ${rep.length}`),
    chiffre("Questions différentes", `${uniques}`, `${etudiees} notion${etudiees > 1 ? "s" : ""} étudiée${etudiees > 1 ? "s" : ""} sur ${notionsApplicables.size}`),
    chiffre("Examens blancs", `${examens.length}`, examens.length ? `${examens.filter((x) => x.reussi).length} réussi(s) · meilleur ${Math.max(...scores)}/${examens[0].sur} · moyenne ${Math.round(moyenne(scores))}` : "aucun complet"),
    chiffre("À revoir aujourd’hui", `${aRevoir}`, "erreurs programmées"),
    chiffre("Régularité", `${jours14} jour${jours14 > 1 ? "s" : ""}`, "de révision sur les 14 derniers jours"),
  ])}
  ${messages([
    priorite ? `Prochaine priorité : ${priorite.c.titre}.` : null,
    ind.indice === null ? `L’indice se calculera quand tu auras : ${ind.manquantes.map((k) => NOMS[k]).join(", ")}.` : null,
    reussiteGraves !== null ? `Questions à erreur grave : ${pct(reussiteGraves)} de bonnes réponses.` : null,
  ].filter(Boolean), "info")}
  <h3>Maîtrise par chapitre</h3>
  ${tableau(["Chapitre", "Réponses", "Maîtrise", "Niveau"], parChapitre.map((x) => [`${x.c.numero}. ${esc(x.c.titre)}`, String(x.n), pct(x.maitrise), x.n ? niveau(x.maitrise) : "Non étudié"]))}
  <p class="note">Une notion est évaluée à partir de 5 questions différentes. Les réponses récentes comptent davantage (une réponse vieille de 30 jours compte deux fois moins).</p>
  <h3>« Très bonne préparation » : les conditions</h3>
  <ul class="permis-conditions">${j5.conditions.map((c) => `<li class="${c.ok ? "ok" : ""}">${c.ok ? "✓" : "○"} ${esc(c.libelle)}</li>`).join("")}</ul>
  <h3>Récompenses</h3>
  <ul class="permis-badges">${badges.map((b) => `<li class="${b.obtenue ? "obtenue" : ""}">${b.obtenue ? "★" : "☆"} ${esc(b.nom)}</li>`).join("")}</ul>`;
}

function consecutifs(rep, auj) {
  const jours = new Set(rep.map((r) => r.date));
  let n = 0;
  for (let d = auj; jours.has(d); d = ajouter(d, -1)) n += 1;
  return n;
}
function meilleureSerie(rep) {
  let best = 0, cur = 0;
  for (const r of rep) { cur = r.correct ? cur + 1 : 0; best = Math.max(best, cur); }
  return best;
}

function plan() {
  const f = $("plan").elements;
  const r = planRevision({ jours: Number(f.jours.value), minutesParJour: Number(f.minutes.value), niveau: f.niveau.value });
  if (!r.ok) { $("res-plan").innerHTML = messages(r.erreurs.map((e) => e.message)); return; }
  const o = r.output;
  const h = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}` : `${min} min`);
  $("res-plan").innerHTML = `${tableau(["Activité", "Temps total", "Part"], [
    ["Cours", h(o.minutes.cours), `${Math.round((100 * o.minutes.cours) / o.total)} %`],
    ["Exercices", h(o.minutes.exercices), `${Math.round((100 * o.minutes.exercices) / o.total)} %`],
    ["Erreurs à revoir", h(o.minutes.erreurs), `${Math.round((100 * o.minutes.erreurs) / o.total)} %`],
    ["Examens blancs", h(o.minutes.simulations), `${Math.round((100 * o.minutes.simulations) / o.total)} %`],
  ], { pied: ["Total", h(o.total), "100 %"] })}
  <p class="note">Soit environ ${o.simulationsPossibles} examen${o.simulationsPossibles > 1 ? "s" : ""} blanc${o.simulationsPossibles > 1 ? "s" : ""} complet${o.simulationsPossibles > 1 ? "s" : ""} (30 minutes chacun).</p>
  ${messages(r.warnings)}`;
}
$("plan").addEventListener("change", plan);
$("plan").addEventListener("submit", (e) => e.preventDefault());

tableauDeBord();
plan();
document.querySelector("[data-impression-date]").textContent = new Date().toLocaleDateString("fr-BE");
brancherPDF($("pdf"), "Permis de conduire – Théorie · Ma progression", VERSION_MOTEUR);

appliquerAffichage();
