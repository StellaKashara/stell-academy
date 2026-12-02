// Accueil de la rubrique « Permis de conduire – Théorie ».
import { lire, modifier, toutEffacer, donnees } from "./stockage.js";

const D = donnees();
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function afficherRegion() {
  const choisie = lire().region;
  $("choix-region").innerHTML += D.regions.map((r) => `<label><input type="radio" name="region" value="${r.code}"${r.code === choisie ? " checked" : ""}><span>${esc(r.nom)}</span></label>`).join("");
  $("region-memo").textContent = choisie ? "" : "Choisis ta région pour commencer.";
  $("choix-region").addEventListener("change", (ev) => {
    const region = ev.target.value;
    modifier((d) => { d.region = region; });
    $("region-memo").textContent = `Région choisie : ${D.regions.find((r) => r.code === region).nom}.`;
  });
}

function afficherEtat() {
  const n = D.questions.length;
  const relecture = D.relecture?.length || 0;
  const demo = relecture ? 0 : D.demo.length;
  $("permis-compte").innerHTML = n
    ? `<strong>${n} question${n > 1 ? "s" : ""}</strong> rédigée${n > 1 ? "s" : ""} à partir des textes officiels. Les questions proposées dépendent de ta région et des règles en vigueur (de nouveaux codes s’appliquent à partir du 1er juin 2027).`
    : "<strong>Les premières questions validées arrivent bientôt.</strong>";
  if (n || relecture || demo) {
    $("permis-cta").innerHTML = `<a class="bouton bouton--nude" href="entrainement/">${n || relecture ? "Commencer un entraînement gratuit" : "Essayer l’entraînement (démonstration)"}</a>
      <a class="bouton bouton--trait" href="examens/">Examens blancs</a>`;
  }
  if (!n && relecture) {
    $("permis-compte").innerHTML += `<br><span class="badge-test badge-test--revue">Aperçu privé</span> ${relecture} questions rédigées à partir des textes officiels, relues par Stell’\u00a0A-cademy et en attente de validation par une personne agréée. Elles ne sont pas publiées.`;
  }
  if (!n && demo) {
    $("permis-compte").innerHTML += `<br><span class="badge-test badge-test--revue">Aperçu privé</span> ${demo} questions de démonstration au contenu fictif permettent de tester l’entraînement. Elles ne seront jamais publiées.`;
  }
}

$("tout-effacer").addEventListener("click", () => {
  if (!window.confirm("Effacer toute ta progression sur cet appareil ? Cette action est définitive.")) return;
  toutEffacer();
  document.querySelectorAll('#choix-region input').forEach((i) => { i.checked = false; });
  $("efface").textContent = "Ta progression a été effacée de cet appareil.";
});

afficherRegion();
afficherEtat();
