// Interface « Stell’ Diagnostic ». Aucune donnée n'est enregistrée ni envoyée.
import { QUESTIONS, DOMAINES, NIVEAUX, selectionner, prochaine, corriger, resultats, VERSION_MOTEUR } from "./moteurs/diagnostic.js";
import { lireNombre, chiffre, chiffres, tableau, barres, brancherPDF, pourcent, esc } from "./commun/ui.js";

const $ = (id) => document.getElementById(id);
const reglages = $("reglages");
const RACINE = document.querySelector('link[rel="stylesheet"]').getAttribute("href").replace(/assets\/css\/style\.css$/, "");
let pool = [], restantes = [], reps = [], courante = null, cible = 2, debut = 0, chronoId = null, valide = false;

$("domaines").innerHTML = Object.entries(DOMAINES).map(([k, l]) => `<label class="choix"><input type="checkbox" name="dom" value="${k}" checked><span>${esc(l)}</span></label>`).join("");

reglages.addEventListener("change", () => {
  const perso = reglages.elements.mode.value === "perso";
  reglages.querySelectorAll("[data-perso]").forEach((e) => { e.hidden = !perso; });
});
reglages.addEventListener("submit", (ev) => ev.preventDefault());

$("commencer").addEventListener("click", () => {
  const mode = reglages.elements.mode.value;
  const niveau = reglages.elements.niveau.value || null;
  const domaines = mode === "perso" ? [...reglages.querySelectorAll('[name="dom"]:checked')].map((c) => c.value) : null;
  const n = mode === "rapide" ? 8 : mode === "complet" ? 0 : lireNombre(reglages.elements.nombre.value);
  const err = $("err-reglages");
  if (mode === "perso" && (!domaines.length || !(n > 0))) { err.hidden = false; err.textContent = "Choisissez au moins un domaine et un nombre de questions supérieur à zéro."; return; }
  pool = selectionner({ domaines, niveau, nombre: 0 });
  if (!pool.length) { err.hidden = false; err.textContent = "Aucune question ne correspond à ces critères pour le moment."; return; }
  err.hidden = true;
  restantes = pool.slice();
  const max = n > 0 ? Math.min(n, pool.length) : pool.length;
  restantes.max = max;
  reps = []; cible = 2;
  reglages.hidden = true; $("resultats").hidden = true; $("quiz").hidden = false;
  if (reglages.elements.chrono.checked) {
    debut = Date.now(); $("chrono").hidden = false;
    chronoId = setInterval(() => { const s = Math.floor((Date.now() - debut) / 1000); $("chrono").textContent = `Temps : ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`; }, 1000);
  } else $("chrono").hidden = true;
  suivante();
});

function suivante() {
  if (reps.length >= restantes.max || !restantes.length) return terminer();
  courante = prochaine(restantes, cible, reps.length ? reps[reps.length - 1].question.domaine : null);
  restantes = Object.assign(restantes.filter((q) => q !== courante), { max: restantes.max });
  valide = false;
  $("progression").textContent = `Question ${reps.length + 1} sur ${restantes.max}`;
  $("meta").textContent = `${DOMAINES[courante.domaine]} · difficulté ${"●".repeat(courante.difficulte)}${"○".repeat(3 - courante.difficulte)}`;
  $("question").textContent = courante.question;
  let html = "";
  if (courante.type === "qcm") html = `<fieldset class="groupe"><legend class="visuellement-cache">Choisissez une réponse</legend><div class="choix-grille">${courante.choix.map((c, i) => `<label class="choix"><input type="radio" name="rep" value="${i}"><span>${esc(c)}</span></label>`).join("")}</div></fieldset>`;
  else if (courante.type === "vf") html = `<fieldset class="groupe"><legend class="visuellement-cache">Vrai ou faux</legend><div class="choix-grille"><label class="choix"><input type="radio" name="rep" value="true"><span>Vrai</span></label><label class="choix"><input type="radio" name="rep" value="false"><span>Faux</span></label></div></fieldset>`;
  else html = `<label class="champ">Votre réponse <input type="text" inputmode="decimal" id="rep-calcul" autocomplete="off"></label>`;
  $("reponse").innerHTML = html;
  $("retour").innerHTML = ""; $("valider").hidden = false; $("suivante").hidden = true;
  $("titre-question").focus?.();
}

$("valider").addEventListener("click", () => {
  if (valide) return;
  let r;
  if (courante.type === "calcul") r = lireNombre($("rep-calcul").value);
  else { const c = document.querySelector('[name="rep"]:checked'); if (!c) { $("retour").innerHTML = '<p class="message message--alerte">Choisissez une réponse.</p>'; return; } r = courante.type === "vf" ? c.value === "true" : Number(c.value); }
  if (courante.type === "calcul" && (r == null || Number.isNaN(r))) { $("retour").innerHTML = '<p class="message message--alerte">Indiquez un nombre.</p>'; return; }
  const juste = corriger(courante, r);
  valide = true;
  reps.push({ question: courante, reponse: r, juste });
  cible = Math.max(1, Math.min(3, cible + (juste ? 1 : -1)));
  const bonne = courante.type === "qcm" ? courante.choix[courante.reponse] : courante.type === "vf" ? (courante.reponse ? "Vrai" : "Faux") : String(courante.reponse).replace(".", ",");
  $("retour").innerHTML = `<p class="message ${juste ? "message--ok" : "message--alerte"}"><strong>${juste ? "Bonne réponse." : `Réponse attendue : ${esc(bonne)}.`}</strong> ${esc(courante.explication)}</p>`;
  $("valider").hidden = true; $("suivante").hidden = false; $("suivante").focus();
});
$("suivante").addEventListener("click", suivante);
$("arreter").addEventListener("click", () => terminer());

function terminer() {
  clearInterval(chronoId);
  const duree = reglages.elements.chrono.checked ? Math.floor((Date.now() - debut) / 1000) : null;
  $("quiz").hidden = true; $("resultats").hidden = false;
  if (!reps.length) { $("res").innerHTML = '<p class="note">Aucune réponse : pas de résultat.</p>'; return; }
  const r = resultats(reps);
  const evalues = r.parDomaine.filter((d) => d.score != null);
  const h = [];
  h.push(chiffres([
    chiffre("Bonnes réponses", `${r.bonnes} / ${r.total}`, pourcent(r.taux), "chiffre--principal"),
    chiffre("Difficulté moyenne", r.difficulteMoyenne.toFixed(1).replace(".", ","), "de 1 à 3"),
    ...(duree != null ? [chiffre("Durée", `${Math.floor(duree / 60)} min ${duree % 60} s`, "")] : []),
  ]));
  h.push(barres(evalues.map((d) => ({ libelle: d.libelle, valeur: d.score })), pourcent, "Score par compétence (points obtenus ÷ points possibles)"));
  const non = r.parDomaine.filter((d) => d.score == null).map((d) => d.libelle);
  if (non.length) h.push(`<p class="note">Non évalués dans ce test : ${non.map(esc).join(", ")}.</p>`);
  if (r.pointsForts.length) h.push(`<p class="message message--ok"><strong>Points forts :</strong> ${r.pointsForts.map(esc).join(", ")}.</p>`);
  if (r.aApprofondir.length) h.push(`<p class="message message--alerte"><strong>À approfondir :</strong> ${r.aApprofondir.map(esc).join(", ")}.</p>`);
  h.push(`<h3 class="resultats__titre">Pour progresser</h3><ul class="liste-cases">
    <li><a href="${RACINE}outils/finance-lab/">Stell’ Finance Lab</a> et <a href="${RACINE}outils/accounting-lab/">Stell’ Accounting Lab</a> pour s’entraîner sur des cas fictifs</li>
    <li><a href="${RACINE}outils/learning/">Stell’ Learning</a> pour planifier vos révisions</li>
    <li>Le pôle <a href="${RACINE}poles/formation-coaching/">Formation &amp; Coaching</a> pour être accompagné</li></ul>`);
  h.push(`<details class="details details--ouvert-impression"><summary>Correction détaillée</summary>${tableau(["Question", "Votre réponse", "Résultat", "Explication"], reps.map((x) => {
    const q = x.question;
    const v = q.type === "qcm" ? q.choix[x.reponse] : q.type === "vf" ? (x.reponse ? "Vrai" : "Faux") : String(x.reponse).replace(".", ",");
    return [esc(q.question), esc(v), x.juste ? "Juste" : "À revoir", esc(q.explication)];
  }))}</details>`);
  h.push(`<p class="note">Moteur ${VERSION_MOTEUR} · test du ${new Date().toLocaleDateString("fr-BE")}. Résultats non enregistrés.</p>`);
  $("res").innerHTML = h.join("\n");
  majAttestation(r);
}

function majAttestation(r) {
  const nom = $("nom-attestation").value.trim();
  const a = $("attestation");
  a.hidden = false;
  a.innerHTML = `<p class="surtitre">Attestation de participation</p>
    <p>${nom ? `<strong>${esc(nom)}</strong> a` : "La personne a"} participé le ${new Date().toLocaleDateString("fr-BE")} au test d’auto-évaluation Stell’&nbsp;Diagnostic (${r.total} questions, ${pourcent(r.taux)} de bonnes réponses).</p>
    <p class="note">Attestation de participation non diplômante, sans valeur officielle ni certification.</p>`;
}
$("nom-attestation").addEventListener("input", () => { if (reps.length) majAttestation(resultats(reps)); });
$("refaire").addEventListener("click", () => { $("resultats").hidden = true; reglages.hidden = false; $("attestation").hidden = true; });
brancherPDF($("pdf"), "Stell’ Diagnostic", VERSION_MOTEUR, { zones: ["res", "attestation"] });
