// Stell’ A-cademy — « Méditation du jour » (textes à lire) dans Stell’ Méditation. Rien n’est enregistré ni envoyé.
import { TEXTES, indexDuJour } from "./moteurs/meditations-du-jour.js";
import { telechargerMeditation } from "./meditation-image.js";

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
    : index === indexHier ? "Méditation d’hier" : "Méditation choisie";
  carte.innerHTML = `<div class="texte-du-jour__tete">
      <p class="texte-du-jour__theme"><span class="visuellement-cache">Thème du jour : </span>${echapper(t.theme)}</p>
      <p class="texte-du-jour__signature"><span class="texte-du-jour__by">by</span> Stella K.</p>
    </div>
    <p class="texte-du-jour__actions texte-du-jour__actions--haut"><button type="button" class="bouton bouton--trait" data-telecharger>⬇ Télécharger la méditation</button></p>
    <h3 class="texte-du-jour__titre">${echapper(t.titre)}</h3>
    <p class="texte-du-jour__situation">${echapper(t.situation)}</p>
    <div class="texte-du-jour__regard"><h4>Un autre regard</h4><p>${echapper(t.regard)}</p></div>
    <div class="texte-du-jour__lecon"><h4>À retenir</h4><p>${echapper(t.lecon)}</p></div>
    <p class="texte-du-jour__actions"><button type="button" class="bouton bouton--trait" data-telecharger>⬇ Télécharger la méditation</button></p>
    ${index === aujourdHui ? "" : `<p><button type="button" class="bouton-lien" data-retour>Revenir à la méditation du jour</button></p>`}`;
  carte.querySelectorAll("[data-telecharger]").forEach((bouton) => bouton.addEventListener("click", async (e) => {
    const b = e.currentTarget; b.disabled = true; b.textContent = "Préparation…";
    try { await telechargerMeditation(t); } finally { b.disabled = false; b.textContent = "⬇ Télécharger la méditation"; }
  }));
  carte.querySelector("[data-retour]")?.addEventListener("click", () => afficher(aujourdHui, true));
  liste.querySelectorAll("button").forEach((b) => b.setAttribute("aria-current", String(Number(b.dataset.index) === index)));
  if (defiler) carte.scrollIntoView({ behavior: "smooth", block: "start" });
}

// La bibliothèque : tous les thèmes déjà écrits, par ordre alphabétique (sans tenir compte de « La », « Le », « L’ »…).
const sansArticle = (t) => t.replace(/^(la |le |les |l’|l')/i, "");
const tous = TEXTES.map((t, i) => ({ ...t, i })).sort((a, b) => sansArticle(a.theme).localeCompare(sansArticle(b.theme), "fr"));
liste.innerHTML = tous.map((t) => `<li><button type="button" class="bouton-lien" data-index="${t.i}">${echapper(t.theme)} · <em>${echapper(t.titre)}</em></button></li>`).join("");
liste.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-index]");
  if (b) afficher(Number(b.dataset.index), true);
});
// Recherche d’un mot (thème, titre ou texte), sans tenir compte des accents ni des majuscules.
const simplifier = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/’/g, "'");
const champ = document.getElementById("cherche-texte");
const resultats = document.getElementById("resultats-textes");
const statut = document.getElementById("statut-recherche");
function chercher() {
  const mots = simplifier(champ.value).split(/\s+/).filter((m) => m.length > 1);
  if (!mots.length) { resultats.hidden = true; resultats.innerHTML = ""; statut.textContent = ""; return; }
  const trouves = TEXTES.map((t, i) => {
    const theme = simplifier(t.theme), titre = simplifier(t.titre), corps = simplifier(`${t.situation} ${t.regard} ${t.lecon}`);
    let score = 0;
    for (const m of mots) {
      if (theme.includes(m)) score += 10; else if (titre.includes(m)) score += 5; else if (corps.includes(m)) score += 1; else return null;
    }
    return { t, i, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 8);
  resultats.innerHTML = trouves.map(({ t, i }) => `<li><button type="button" class="bouton-lien" data-index="${i}"><strong>${echapper(t.theme)}</strong> · <em>${echapper(t.titre)}</em></button></li>`).join("");
  resultats.hidden = !trouves.length;
  statut.textContent = trouves.length
    ? `${trouves.length} méditation${trouves.length > 1 ? "s" : ""} trouvée${trouves.length > 1 ? "s" : ""}.`
    : "Pas encore de méditation sur ce mot. De nouvelles arrivent chaque semaine : essayez un mot proche.";
}
champ.addEventListener("input", chercher);
champ.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); resultats.querySelector("button")?.click(); }
});
resultats.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-index]");
  if (b) afficher(Number(b.dataset.index), true);
});

// Méditation d’hier
const hier = new Date(); hier.setDate(hier.getDate() - 1);
const indexHier = indexDuJour(hier);
document.getElementById("texte-hier").addEventListener("click", () => afficher(indexHier, true));

afficher(aujourdHui < 0 ? 0 : aujourdHui);
