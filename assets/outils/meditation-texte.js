// Stell’ A-cademy — « Méditation du jour » (textes à lire) dans Stell’ Méditation. Rien n’est enregistré ni envoyé.
import { TEXTES, indexDuJour } from "./moteurs/meditations-du-jour.js";

const carte = document.getElementById("texte-du-jour");
const liste = document.getElementById("liste-textes");
const dateDuJour = document.getElementById("date-texte");
const aujourdHui = indexDuJour();
// Texte sûr, avec les espaces insécables de la typographie française (« … », : ; ? !).
const echapper = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])
  .replace(/« /g, "«\u00a0").replace(/ (»|:|;|\?|!)/g, "\u00a0$1");

function afficher(index, defiler = false) {
  const t = TEXTES[index];
  if (!t) return;
  dateDuJour.textContent = index === aujourdHui
    ? `Aujourd’hui, ${new Date().toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long" })}`
    : "Méditation choisie dans la liste";
  arreterLecture();
  texteCourant = t;
  carte.innerHTML = `<p class="surtitre">${echapper(t.theme)}</p>
    <h3 class="texte-du-jour__titre">${echapper(t.titre)}</h3>
    ${voix ? `<p class="texte-du-jour__ecoute"><button type="button" class="bouton bouton--trait" data-lire>▶ Écouter la méditation</button></p>` : ""}
    <p class="texte-du-jour__situation">${echapper(t.situation)}</p>
    <div class="texte-du-jour__regard"><h4>Un autre regard</h4><p>${echapper(t.regard)}</p></div>
    <div class="texte-du-jour__lecon"><h4>À retenir</h4><p>${echapper(t.lecon)}</p></div>
    <p class="texte-du-jour__signature" aria-label="Signé Stell’">— Stell’</p>
    ${index === aujourdHui ? "" : `<p><button type="button" class="bouton-lien" data-retour>Revenir à la méditation du jour</button></p>`}`;
  carte.querySelector("[data-lire]")?.addEventListener("click", basculerLecture);
  carte.querySelector("[data-retour]")?.addEventListener("click", () => afficher(aujourdHui, true));
  liste.querySelectorAll("button").forEach((b) => b.setAttribute("aria-current", String(Number(b.dataset.index) === index)));
  if (defiler) carte.scrollIntoView({ behavior: "smooth", block: "start" });
}

// Lecture à voix haute, avec la voix française de l’appareil (aucun envoi : synthèse vocale du navigateur).
const voix = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
let texteCourant = null;
let enLecture = false;
function choisirVoix() {
  const toutes = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang));
  const preferees = ["fr-BE", "fr-FR", "fr-CA", "fr-CH"];
  return toutes.find((v) => /premium|enhanced|natural|neural/i.test(v.name) && preferees.includes(v.lang))
    || preferees.map((l) => toutes.find((v) => v.lang === l)).find(Boolean) || toutes[0] || null;
}
function majBoutonLecture() {
  const b = carte.querySelector("[data-lire]");
  if (b) b.textContent = enLecture ? "■ Arrêter la lecture" : "▶ Écouter la méditation";
}
function arreterLecture() {
  if (!voix) return;
  enLecture = false;
  speechSynthesis.cancel();
  majBoutonLecture();
}
function basculerLecture() {
  if (enLecture) { arreterLecture(); return; }
  const t = texteCourant;
  if (!t) return;
  speechSynthesis.cancel();
  const morceaux = [`${t.theme}. ${t.titre}.`, t.situation, "Un autre regard.", t.regard, "À retenir.", t.lecon]
    .map((m) => m.replace(/(\p{L})\/(\p{L}+)/gu, "$1")); // « seul/e » est lu « seul »
  const v = choisirVoix();
  morceaux.forEach((m, i) => {
    const u = new SpeechSynthesisUtterance(m);
    u.lang = v?.lang || "fr-FR";
    if (v) u.voice = v;
    u.rate = 0.9; // un peu plus lent : rythme de méditation
    u.pitch = 1;
    if (i === morceaux.length - 1) u.onend = () => { enLecture = false; majBoutonLecture(); };
    speechSynthesis.speak(u);
  });
  enLecture = true;
  majBoutonLecture();
}
if (voix) speechSynthesis.getVoices(); // charge la liste des voix
document.addEventListener("visibilitychange", () => { if (document.hidden) arreterLecture(); });
window.addEventListener("pagehide", arreterLecture);

// La bibliothèque : tous les thèmes déjà écrits, par ordre alphabétique.
const tous = TEXTES.map((t, i) => ({ ...t, i })).sort((a, b) => a.theme.localeCompare(b.theme, "fr"));
liste.innerHTML = tous.map((t) => `<li><button type="button" class="bouton-lien" data-index="${t.i}">${echapper(t.theme)} · <em>${echapper(t.titre)}</em></button></li>`).join("");
liste.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-index]");
  if (b) afficher(Number(b.dataset.index), true);
});
afficher(aujourdHui < 0 ? 0 : aujourdHui);
