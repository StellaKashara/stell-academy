// Stell’ A-cademy — interface « Stell’ Trousse ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, RUBRIQUES } from "./moteurs/trousse.js";
import { afficherErreurs, brancherPDF, esc, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const EXEMPLE = {
  cinqMinutes: "Mettre ma chanson préférée\nBoire un grand verre d’eau\nOuvrir la fenêtre et respirer",
  activites: "Marcher au parc\nCuisiner un bon plat",
  personnes: "Ma sœur\nMon amie Sarah\nTélé-Accueil : 107",
  lieux: "La bibliothèque du quartier",
  phrases: "Un pas à la fois.\nJ’ai déjà traversé des moments difficiles.",
};
const lire = () => Object.fromEntries(Object.keys(RUBRIQUES).map((k) => [k, form.elements[k].value]));
const ecrire = (d) => { for (const k of Object.keys(RUBRIQUES)) form.elements[k].value = d[k] || ""; };

function recalculer() {
  const r = calculer(lire());
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => `err-${c}`, document.getElementById("erreurs"));
  if (!r.ok) { res.innerHTML = '<p class="note">Votre trousse apparaît ici au fur et à mesure.</p>'; annonce.textContent = ""; return; }
  const o = r.output;
  const h = ['<div class="trousse">'];
  for (const [k, rub] of Object.entries(RUBRIQUES)) {
    if (!o.trousse[k].length) continue;
    h.push(`<div class="trousse__bloc"><h3>${esc(rub.titre)}</h3><ul>${o.trousse[k].map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>`);
  }
  h.push("</div>");
  h.push('<p class="message message--ok"><strong>Le jour où ça va moins bien :</strong> relisez votre trousse et choisissez une seule chose. C’est déjà beaucoup.</p>');
  if (o.sansPersonne) h.push('<p class="note">Pensez à noter au moins une personne à qui parler. Et si personne n’est disponible : Télé-Accueil au 107, gratuit et anonyme, 24 h/24.</p>');
  h.push(`<details class="details"><summary>Pourquoi une trousse ?</summary><p>${esc(FORMULES["TR-01"].explication)}</p><p class="note">Outil ${VERSION_MOTEUR} · ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `Trousse : ${o.total} élément(s).`;
}

form.addEventListener("input", recalculer);
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { ecrire(EXEMPLE); recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; ecrire({}); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Trousse", VERSION_MOTEUR);
recalculer();
