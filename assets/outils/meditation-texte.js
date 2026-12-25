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
  carte.innerHTML = `<div class="texte-du-jour__tete">
      <p class="texte-du-jour__theme"><span class="visuellement-cache">Thème du jour : </span>${echapper(t.theme)}</p>
      <p class="texte-du-jour__signature"><span class="texte-du-jour__by">by</span> Stella K.</p>
    </div>
    <h3 class="texte-du-jour__titre">${echapper(t.titre)}</h3>
    <p class="texte-du-jour__situation">${echapper(t.situation)}</p>
    <div class="texte-du-jour__regard"><h4>Un autre regard</h4><p>${echapper(t.regard)}</p></div>
    <div class="texte-du-jour__lecon"><h4>À retenir</h4><p>${echapper(t.lecon)}</p></div>
    ${index === aujourdHui ? "" : `<p><button type="button" class="bouton-lien" data-retour>Revenir à la méditation du jour</button></p>`}`;
  carte.querySelector("[data-retour]")?.addEventListener("click", () => afficher(aujourdHui, true));
  liste.querySelectorAll("button").forEach((b) => b.setAttribute("aria-current", String(Number(b.dataset.index) === index)));
  if (defiler) carte.scrollIntoView({ behavior: "smooth", block: "start" });
}

// La bibliothèque : tous les thèmes déjà écrits, par ordre alphabétique.
const tous = TEXTES.map((t, i) => ({ ...t, i })).sort((a, b) => a.theme.localeCompare(b.theme, "fr"));
liste.innerHTML = tous.map((t) => `<li><button type="button" class="bouton-lien" data-index="${t.i}">${echapper(t.theme)} · <em>${echapper(t.titre)}</em></button></li>`).join("");
liste.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-index]");
  if (b) afficher(Number(b.dataset.index), true);
});
afficher(aujourdHui < 0 ? 0 : aujourdHui);
