// Interface « Stell’ Templates » : modèles générés dans le navigateur.
import { filtrer, fichier, CATEGORIES, FORMATS, VERSION_MOTEUR } from "./moteurs/templates.js";
import { val, brancherPDF, esc } from "./commun/ui.js";
import { telecharger } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
function afficher() {
  const l = filtrer(val(form, "recherche"), { categorie: val(form, "categorie"), format: val(form, "format") });
  res.innerHTML = l.length ? `<p class="note">${l.length} modèle(s)</p><div class="cartes-modeles">${l.map((m) => `<article class="carte-modele"><p class="surtitre">${esc(CATEGORIES[m.categorie])} · ${esc(FORMATS[m.format])} · ${esc(m.niveau)}</p><h3>${esc(m.nom)}</h3><p>${esc(m.notice)}</p><p class="note">Pour : ${esc(m.publics)}</p>
    <div class="actions"><button type="button" class="bouton bouton--petit" data-modele="${m.id}">Modèle vierge</button><button type="button" class="bouton bouton--trait bouton--petit" data-modele="${m.id}" data-exemple="1">Exemple fictif</button></div></article>`).join("")}</div><p class="note">Modèles ${VERSION_MOTEUR}</p>`
    : '<p class="note">Aucun modèle ne correspond. Essayez un autre mot-clé.</p>';
  annonce.textContent = `${l.length} modèle(s) trouvé(s).`;
}
res.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-modele]");
  if (!b) return;
  const f = fichier(b.dataset.modele, !!b.dataset.exemple);
  telecharger(f.nom, f.contenu, f.type);
});
form.addEventListener("input", afficher);
form.addEventListener("change", afficher);
form.addEventListener("submit", (ev) => ev.preventDefault());
brancherPDF(document.getElementById("pdf"), "Stell’ Templates", VERSION_MOTEUR);
afficher();
