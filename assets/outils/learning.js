// Interface « Stell’ Learning ». Rien n'est enregistré ni envoyé : planning, minuteur et fiches restent dans la page.
import { planifier, versICS, FORMULES, VERSION_MOTEUR } from "./moteurs/learning.js";
import { val, num, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, barres, blocCalcul, brancherPDF, nombre, pourcent, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const resoudre = (c) => "err-" + c.replace(/\./g, "-");
let dernierPlan = null;

const taches = listeDynamique({
  conteneur: document.getElementById("taches"), boutonAjouter: document.getElementById("ajouter"), max: 20,
  titre: (i) => `Révision ${i + 1}`, prefixeErreur: "err-taches", onChange: recalculer,
  champs: [
    { nom: "nom", libelle: "Matière ou tâche", type: "texte" },
    { nom: "echeance", libelle: "Échéance", type: "date" },
    { nom: "heures", libelle: "Durée estimée", type: "nombre", suffixe: "h" },
    { nom: "difficulte", libelle: "Difficulté", type: "select", options: [["1", "facile"], ["2", "moyenne"], ["3", "difficile"]], defaut: "2" },
    { nom: "maitrise", libelle: "Maîtrise actuelle", type: "select", options: [["1", "1 – je débute"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5 – je maîtrise"]], defaut: "2" },
    { nom: "faites", libelle: "Heures déjà faites", type: "nombre", suffixe: "h" },
  ],
});

function lire() {
  return {
    debut: val(form, "debut"),
    disponibilites: [0, 1, 2, 3, 4, 5, 6].map((i) => num(form, `d${i}`) ?? 0),
    taches: taches.lire().map((t) => ({ nom: t.nom, echeance: t.echeance.trim(), heures: lireNombre(t.heures), difficulte: Number(t.difficulte), maitrise: Number(t.maitrise), faites: lireNombre(t.faites) ?? 0 })),
  };
}

function recalculer() {
  const e = lire();
  if (!e.debut || e.taches.some((t) => !t.echeance || t.heures == null)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez la date de début, puis pour chaque révision son échéance et sa durée estimée.</p>';
    annonce.textContent = ""; dernierPlan = null;
    return;
  }
  const r = planifier(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-taches"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés.</p>'; annonce.textContent = "Saisie à corriger."; dernierPlan = null; return; }
  dernierPlan = r;
  const o = r.output;
  const totalPlanifie = o.jours.reduce((s, j) => s + j.total, 0);
  const h = [];
  h.push(chiffres([
    chiffre("Heures planifiées", `${nombre(totalPlanifie, 1)} h`, `sur ${o.jours.length} jours`, "chiffre--principal"),
    chiffre("Non planifiées", `${nombre(o.nonPlanifie.reduce((s, x) => s + x.heures, 0), 1)} h`, o.nonPlanifie.length ? "manque de temps" : "tout est planifié", o.nonPlanifie.length ? "chiffre--negatif" : ""),
    chiffre("Progression", pourcent(o.progression), `${nombre(o.heuresFaites, 1)} h faites sur ${nombre(o.heuresPrevues, 1)} h`),
  ]));
  h.push(messages(r.warnings));
  h.push(barres(o.taches.map((t) => ({ libelle: t.nom, valeur: t.faites / t.heures })), pourcent, "Avancement par révision"));
  h.push(`<h3 class="resultats__titre">Votre planning</h3>`);
  const fmtDate = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long" });
  h.push(tableau(["Jour", "Révisions", "Total"], o.jours.filter((j) => j.capacite > 0).map((j) => [esc(fmtDate(j.date)), j.blocs.length ? j.blocs.map((b) => `${esc(b.nom)} (${nombre(b.heures, 1)} h)`).join("<br>") : "—", `${nombre(j.total, 1)} / ${nombre(j.capacite, 1)} h`])));
  h.push(`<div class="actions sans-impression"><button type="button" class="bouton bouton--trait" id="ics">Ajouter à mon agenda (.ics)</button></div><p class="note sans-impression">Le fichier est créé sur votre appareil ; les séances commencent à 18 h dans l’agenda.</p>`);
  h.push(blocCalcul(r, FORMULES, "planning indicatif : à ajuster selon votre énergie et vos imprévus. Si vous manquez une séance, indiquez les heures faites : le reste est replanifié automatiquement à partir de la date de début choisie.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `${nombre(totalPlanifie, 1)} heures planifiées.`;
}

res.addEventListener("click", (ev) => {
  if (ev.target.id !== "ics" || !dernierPlan) return;
  const blob = new Blob([versICS(dernierPlan, 18)], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "revisions-stell-academy.ics";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

function aujourdHui(dec = 0) {
  const d = new Date(); d.setDate(d.getDate() + dec);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function exemple() {
  remplirChamps(form, { debut: aujourdHui(), d0: "2", d1: "2", d2: "3", d3: "2", d4: "1", d5: "4", d6: "0" });
  taches.remplir([
    { nom: "Comptabilité", echeance: aujourdHui(10), heures: "8", difficulte: "3", maitrise: "2", faites: "1" },
    { nom: "Économie", echeance: aujourdHui(14), heures: "6", difficulte: "2", maitrise: "3", faites: "0" },
    { nom: "Anglais", echeance: aujourdHui(7), heures: "3", difficulte: "1", maitrise: "4", faites: "0" },
  ]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; taches.remplir([{}]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Learning", VERSION_MOTEUR);
exemple();

// ---------- Minuteur Pomodoro ----------
const $ = (id) => document.getElementById(id);
let phase = "travail", restant = 25 * 60, timer = null, seances = 0, totalTravail = 0;
const duree = (id, def) => { const n = lireNombre($(id).value); return n > 0 && n <= 180 ? Math.round(n) * 60 : def * 60; };
const afficher = () => { $("m-temps").textContent = `${String(Math.floor(restant / 60)).padStart(2, "0")}:${String(restant % 60).padStart(2, "0")}`; };
function tic() {
  restant -= 1;
  if (phase === "travail") totalTravail += 1;
  if (restant <= 0) {
    if (phase === "travail") { seances += 1; phase = "pause"; restant = duree("m-pause", 5); $("m-annonce").textContent = "Séance terminée : place à la pause."; }
    else { phase = "travail"; restant = duree("m-travail", 25); $("m-annonce").textContent = "Pause terminée : on reprend."; }
    $("m-phase").textContent = phase === "travail" ? "Travail" : "Pause";
    $("m-compte").textContent = seances;
  }
  $("m-total").textContent = `${Math.floor(totalTravail / 60)} min`;
  afficher();
}
$("m-demarrer").addEventListener("click", () => {
  if (timer) { clearInterval(timer); timer = null; $("m-demarrer").textContent = "Reprendre"; $("m-annonce").textContent = "Minuteur en pause."; return; }
  if ($("m-phase").textContent === "Prêt") { phase = "travail"; restant = duree("m-travail", 25); $("m-phase").textContent = "Travail"; }
  timer = setInterval(tic, 1000);
  $("m-demarrer").textContent = "Pause";
  $("m-annonce").textContent = "Minuteur démarré.";
});
$("m-reinit").addEventListener("click", () => {
  clearInterval(timer); timer = null; phase = "travail"; restant = duree("m-travail", 25);
  $("m-phase").textContent = "Prêt"; $("m-demarrer").textContent = "Démarrer"; afficher();
});
$("m-travail").addEventListener("input", () => { if (!timer && $("m-phase").textContent === "Prêt") { restant = duree("m-travail", 25); afficher(); } });

// ---------- Fiches de révision (en mémoire seulement) ----------
const fiches = [];
let courante = 0, verso = false;
function montrer() {
  $("f-compte").textContent = fiches.length ? `${fiches.length} fiche(s). Elles disparaissent quand vous fermez la page.` : "Aucune fiche pour l’instant.";
  $("f-carte").hidden = fiches.length === 0;
  if (!fiches.length) return;
  const f = fiches[courante % fiches.length];
  $("f-face").textContent = verso ? f.verso : f.recto;
  $("f-retourner").textContent = verso ? "Voir la question" : "Voir la réponse";
}
$("f-ajouter").addEventListener("click", () => {
  const r = $("f-recto").value.trim(), v = $("f-verso").value.trim();
  if (!r || !v) { $("f-compte").textContent = "Remplissez la question et la réponse."; return; }
  fiches.push({ recto: r, verso: v }); $("f-recto").value = ""; $("f-verso").value = ""; courante = fiches.length - 1; verso = false; montrer(); $("f-recto").focus();
});
$("f-retourner").addEventListener("click", () => { verso = !verso; montrer(); });
$("f-suivante").addEventListener("click", () => { courante = (courante + 1) % fiches.length; verso = false; montrer(); });
