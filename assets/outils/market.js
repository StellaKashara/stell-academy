// Interface « Stell’ Market ». Aucune donnée de marché inventée ; rien n'est enregistré ni envoyé.
import { frequences, moyennePonderee, questionnaireTexte, TYPES_QUESTIONS, SOURCES, FORMULES, VERSION_MOTEUR } from "./moteurs/market.js";
import { val, num, lireNombre, listeDynamique, chiffre, chiffres, tableau, barres, brancherPDF, pourcent, nombre, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { telecharger, word, csv, brancherBrouillon, texte, liste } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const ZONES = [["cible", "Clientèle cible"], ["besoins", "Besoins et habitudes d’achat"], ["tendances", "Tendances"], ["offre", "L’offre existante"], ["demande", "La demande"], ["hypotheses", "Hypothèses à vérifier"], ["personas", "Profils clients hypothétiques"]];
const SIMPLES = ["q-titre", "q-intro", "r-question", "r-total", "r-type"];
const mk = (id, max, titre, champs) => listeDynamique({ conteneur: document.getElementById(id), boutonAjouter: document.getElementById(`ajouter-${id}`), max, min: 0, titre, prefixeErreur: `err-${id}`, onChange: recalculer, champs });
const concurrents = mk("concurrents", 10, (i) => `Concurrent ${i + 1}`, [{ nom: "nom", libelle: "Nom", type: "texte" }, { nom: "offre", libelle: "Offre et prix", type: "texte" }, { nom: "forces", libelle: "Points forts", type: "texte" }, { nom: "faiblesses", libelle: "Points faibles", type: "texte" }, { nom: "source", libelle: "Source de l’information", type: "texte" }]);
const questions = mk("questions", 30, (i) => `Question ${i + 1}`, [{ nom: "texte", libelle: "Question", type: "texte" }, { nom: "type", libelle: "Type", type: "select", options: Object.entries(TYPES_QUESTIONS) }, { nom: "options", libelle: "Options", type: "texte", aide: "pour les questions à choix" }]);
const reponses = mk("reponses", 20, (i) => `Réponse ${i + 1}`, [{ nom: "libelle", libelle: "Réponse", type: "texte" }, { nom: "effectif", libelle: "Nombre de personnes", type: "nombre" }]);
const valeurs = mk("valeurs", 30, (i) => `Valeur ${i + 1}`, [{ nom: "valeur", libelle: "Valeur", type: "nombre" }, { nom: "effectif", libelle: "Nombre de personnes", type: "nombre" }]);

function stats() {
  const rep = reponses.lire().map((x) => ({ libelle: x.libelle, effectif: lireNombre(x.effectif) ?? 0 })).filter((x) => x.libelle.trim() || x.effectif);
  const total = num(form, "r-total");
  const multiple = val(form, "r-type") === "multiple";
  let f = null;
  if (rep.length && !multiple) f = frequences(rep, total ?? undefined);
  // Choix multiples : chaque part se calcule sur le nombre de répondants ; la somme peut dépasser 100 %.
  if (rep.length && multiple) {
    if (!(total > 0)) f = { ok: false, message: "Choix multiples : indiquez le nombre de répondants." };
    else if (rep.some((x) => !(x.effectif >= 0) || x.effectif > total)) f = { ok: false, message: "Un effectif dépasse le nombre de répondants." };
    else f = { ok: true, total, lignes: rep.map((x) => ({ ...x, part: x.effectif / total, marge: 1.96 * Math.sqrt(((x.effectif / total) * (1 - x.effectif / total)) / total) })) };
  }
  const m = moyennePonderee(valeurs.lire().map((x) => ({ valeur: lireNombre(x.valeur), effectif: lireNombre(x.effectif) })));
  return { f, m, multiple };
}

function rapportHTML() {
  const z = ZONES.filter(([k]) => val(form, k).trim());
  const c = concurrents.lire().filter((x) => x.nom.trim());
  const { f, m } = stats();
  return `<h3>Étude de marché — document de travail</h3>
  ${z.map(([k, l]) => `<h4>${esc(l)}</h4><p>${esc(val(form, k)).replace(/\n/g, "<br>")}</p>`).join("")}
  ${c.length ? `<h4>Concurrents et alternatives</h4>${tableau(["Nom", "Offre et prix", "Points forts", "Points faibles", "Source"], c.map((x) => [esc(x.nom), esc(x.offre), esc(x.forces), esc(x.faiblesses), esc(x.source || "à préciser")]))}` : ""}
  ${f && f.ok ? `<h4>${esc(val(form, "r-question") || "Résultats")}</h4>${tableau(["Réponse", "Effectif", "Part", "Marge indicative"], f.lignes.map((l) => [esc(l.libelle), nombre(l.effectif, 0), pourcent(l.part), `± ${pourcent(l.marge)}`]))}<p class="note">${f.total} répondant(s).</p>` : ""}
  ${m ? `<h4>Question chiffrée</h4><p>Moyenne ${nombre(m.moyenne, 2)} · écart-type ${nombre(m.ecartType, 2)} · de ${nombre(m.min, 2)} à ${nombre(m.max, 2)} · ${m.total} réponses.</p>` : ""}`;
}

function recalculer() {
  const { f, m, multiple } = stats();
  const q = questions.lire().filter((x) => x.texte.trim()).length;
  const remplis = ZONES.filter(([k]) => val(form, k).trim()).length;
  const h = [chiffres([chiffre("Rubriques remplies", `${remplis} / ${ZONES.length}`, "", "chiffre--principal"), chiffre("Concurrents", String(concurrents.lire().filter((x) => x.nom.trim()).length), ""), chiffre("Questions", String(q), "dans votre questionnaire")])];
  if (f && f.ok) {
    h.push(`<h3 class="resultats__titre">${esc(val(form, "r-question") || "Résultats de votre question")}</h3>`);
    h.push(barres(f.lignes.map((l) => ({ libelle: l.libelle || "—", valeur: l.part })), (x) => pourcent(x)));
    h.push(`<p class="note">${f.total} répondant(s)${multiple ? " ; choix multiples : le total peut dépasser 100 %" : ""}. ${f.total < 30 ? "Échantillon très petit : à lire comme une tendance, pas comme une mesure." : "La marge indicative suppose un échantillon tiré au hasard."}</p>`);
  } else if (f && !f.ok) h.push(`<p class="message message--alerte">${esc(f.message)}</p>`);
  if (m) h.push(chiffres([chiffre("Moyenne de la question chiffrée", nombre(m.moyenne, 2), `${m.total} réponses`), chiffre("Écart-type", nombre(m.ecartType, 2), `de ${nombre(m.min, 2)} à ${nombre(m.max, 2)}`)]));
  h.push(`<article class="document" id="document">${rapportHTML()}</article>`);
  h.push(`<h3 class="resultats__titre">Sources officielles utiles</h3><ul class="liste-simple">${SOURCES.map(([n, u, d]) => `<li><a href="${u}" rel="noopener" target="_blank">${esc(n)}</a> — ${esc(d)}</li>`).join("")}</ul>`);
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><dl class="formules">${Object.entries(FORMULES).map(([id, x]) => `<div><dt><span class="formule">${esc(x.formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(x.explication)}</dd></div>`).join("")}</dl><p><strong>Limites :</strong> statistiques descriptives sur les chiffres que vous saisissez ; aucune donnée de marché n’est fournie ni inventée.</p><p class="note">Moteur ${VERSION_MOTEUR}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `${remplis} rubriques remplies.`;
}

document.getElementById("txt").addEventListener("click", () => telecharger("questionnaire.txt", "﻿" + questionnaireTexte(val(form, "q-titre"), val(form, "q-intro"), questions.lire()), "text/plain;charset=utf-8"));
document.getElementById("word").addEventListener("click", () => telecharger("etude-de-marche.doc", word("Étude de marché", rapportHTML() + `<h4>Questionnaire</h4><pre>${esc(questionnaireTexte(val(form, "q-titre"), val(form, "q-intro"), questions.lire()))}</pre>`), "application/msword"));
document.getElementById("csv").addEventListener("click", () => {
  const { f } = stats();
  telecharger("etude-de-marche.csv", csv([["Concurrent", "Offre et prix", "Points forts", "Points faibles", "Source"], ...concurrents.lire().map((x) => [x.nom, x.offre, x.forces, x.faiblesses, x.source]), [], ["Réponse", "Effectif", "Part (%)"], ...(f && f.ok ? f.lignes.map((l) => [l.libelle, l.effectif, Math.round(l.part * 1000) / 10]) : [])]), "text/csv;charset=utf-8");
});
const lire = () => ({ champs: Object.fromEntries([...ZONES.map(([k]) => k), ...SIMPLES].map((k) => [k, val(form, k)])), concurrents: concurrents.lire(), questions: questions.lire(), reponses: reponses.lire(), valeurs: valeurs.lire() });
const ecrire = (d) => { remplirChamps(form, d.champs); concurrents.remplir(d.concurrents); questions.remplir(d.questions); reponses.remplir(d.reponses); valeurs.remplir(d.valeurs); };
const propre = (x, cles, max) => liste(x, max).map((o) => Object.fromEntries(cles.map((k) => [k, texte(o?.[k], 500)])));
const nettoyer = (x) => ({ champs: Object.fromEntries([...ZONES.map(([k]) => k), ...SIMPLES].map((k) => [k, texte(x.champs?.[k], 5000)])), concurrents: propre(x.concurrents, ["nom", "offre", "forces", "faiblesses", "source"], 10),
  questions: propre(x.questions, ["texte", "type", "options"], 30).map((q) => ({ ...q, type: TYPES_QUESTIONS[q.type] ? q.type : "choix" })), reponses: propre(x.reponses, ["libelle", "effectif"], 20), valeurs: propre(x.valeurs, ["valeur", "effectif"], 30) });
brancherBrouillon({ format: "stell-market", version: 1, nomFichier: "etude-de-marche", lire, ecrire, nettoyer, apres: recalculer });
function exemple() {
  ecrire({ champs: { cible: "Particuliers de 25 à 45 ans, région namuroise (hypothèse à vérifier).", besoins: "Cadeaux faits main, produits naturels.", tendances: "À compléter avec des chiffres sourcés (Statbel, SPF Économie…).", offre: "Grandes enseignes et quelques artisans locaux.", demande: "", hypotheses: "Les clients sont prêts à payer 20 à 30 € pour une bougie artisanale.", personas: "Julie, 32 ans, offre des cadeaux faits main (profil imaginaire).",
    "q-titre": "Vos habitudes d’achat de bougies", "q-intro": "Enquête anonyme de 2 minutes pour un projet d’atelier (exemple fictif).", "r-question": "Achetez-vous des bougies artisanales ?", "r-total": "50", "r-type": "unique" },
    concurrents: [{ nom: "Enseigne de décoration (fictive)", offre: "Bougies industrielles, 5 à 15 €", forces: "Prix, disponibilité", faiblesses: "Peu personnalisé", source: "Visite en magasin" }],
    questions: [{ texte: "Achetez-vous des bougies artisanales ?", type: "choix", options: "Souvent ; Parfois ; Jamais" }, { texte: "Quel prix vous paraît acceptable pour une bougie artisanale ?", type: "nombre" }, { texte: "Qu’est-ce qui compte le plus pour vous ?", type: "multiple", options: "Parfum ; Cire naturelle ; Fabrication locale ; Prix" }],
    reponses: [{ libelle: "Souvent", effectif: "8" }, { libelle: "Parfois", effectif: "20" }, { libelle: "Jamais", effectif: "22" }],
    valeurs: [{ valeur: "15", effectif: "10" }, { valeur: "20", effectif: "18" }, { valeur: "25", effectif: "12" }, { valeur: "30", effectif: "5" }] });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { if (confirmerEffacement()) exemple(); });
document.getElementById("effacer").addEventListener("click", () => { if (confirmerEffacement()) { ecrire({ champs: Object.fromEntries([...ZONES.map(([k]) => k), ...SIMPLES].map((k) => [k, ""])), concurrents: [], questions: [], reponses: [], valeurs: [] }); remplirChamps(form, { "r-type": "unique" }); recalculer(); } });
brancherPDF(document.getElementById("pdf"), "Stell’ Market", VERSION_MOTEUR);
exemple();
