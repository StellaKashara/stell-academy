// Stell’ A-cademy — interface « Stell’ Boussole ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_PISTES, ETAPES, CRITERES } from "./moteurs/boussole.js";
import { listeDynamique, afficherErreurs, brancherPDF, esc, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const NOTES = [["", "—"], ["1", "1 · pas du tout"], ["2", "2"], ["3", "3 · moyen"], ["4", "4"], ["5", "5 · tout à fait"]];

const liste = listeDynamique({
  conteneur: document.getElementById("pistes"),
  boutonAjouter: document.getElementById("ajouter"),
  max: MAX_PISTES, min: 1, prefixeErreur: "err-piste",
  titre: (i) => `Piste ${i + 1}`,
  champs: [
    { nom: "nom", libelle: "Piste (études, métier, formation…)", type: "texte" },
    ...Object.entries(CRITERES).map(([nom, libelle]) => ({ nom, libelle, type: "select", options: NOTES })),
    { nom: "pas", libelle: "Un premier petit pas", type: "texte", aide: "(facultatif)" },
  ],
  onChange: () => recalculer(),
});

const EXEMPLE = {
  aime: "Le contact avec les gens\nOrganiser des événements\nLes langues",
  pese: "Les longues heures seul·e devant l’ordinateur\nLes cours très théoriques",
  forces: "J’écoute bien\nJe suis organisé·e\nJe parle trois langues",
  valeurs: "Être utile aux autres\nAvoir un peu d’indépendance",
  contraintes: "Pas plus de 3 ans d’études\nRester à Bruxelles",
  pistes: [
    { nom: "Bachelier en communication", envie: "4", forces: "4", faisable: "5", pas: "Assister à une journée portes ouvertes" },
    { nom: "Assistant·e social·e", envie: "5", forces: "5", faisable: "4", pas: "Parler à une assistante sociale en poste" },
    { nom: "Tourisme à l’étranger", envie: "5", forces: "3", faisable: "2", pas: "" },
  ],
};

// Les zones de texte se lisent par leur balise : « forces » est aussi le nom d’une note des pistes.
const zoneTexte = (k) => form.querySelector(`textarea[name="${k}"]`);
const lire = () => ({ ...Object.fromEntries(Object.keys(ETAPES).map((k) => [k, zoneTexte(k).value])), pistes: liste.lire() });
function ecrire(d) {
  for (const k of Object.keys(ETAPES)) zoneTexte(k).value = d[k] || "";
  liste.remplir(d.pistes || []);
}
const etoiles = (n) => `<span class="notes" aria-label="${n} sur 5">${"●".repeat(n)}<span aria-hidden="true">${"○".repeat(5 - n)}</span></span>`;

function recalculer() {
  const r = calculer(lire());
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => {
    const m = /^pistes\.(\d+)\.(\w+)$/.exec(c);
    return m ? `err-piste-${m[1]}-${m[2]}` : `err-${c}`;
  }, document.getElementById("erreurs"));
  if (!r.ok) { res.innerHTML = '<p class="note">Votre bilan apparaît ici au fur et à mesure de vos réponses.</p>'; annonce.textContent = ""; return; }
  const o = r.output;
  const h = [];
  h.push('<div class="bilan">');
  for (const [k, etape] of Object.entries(ETAPES)) {
    if (!o.reflexion[k].length) continue;
    h.push(`<div class="bilan__bloc"><h3>${esc(etape.titre)}</h3><ul>${o.reflexion[k].map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>`);
  }
  h.push("</div>");
  if (o.pistes.length) {
    h.push('<h3 class="resultats__titre">Mes pistes, selon mes propres notes</h3><ol class="pistes">');
    for (const p of o.pistes) {
      h.push(`<li class="piste"><p class="piste__nom">${esc(p.nom)} <span class="note">(${p.total}/15)</span></p>
        <dl class="piste__notes">${Object.entries(CRITERES).map(([c, lib]) => `<div><dt>${esc(lib)}</dt><dd>${etoiles(p[c])}</dd></div>`).join("")}</dl>
        ${p.attention.length ? `<p class="message message--alerte">Point à creuser : ${p.attention.map((c) => esc(CRITERES[c].toLowerCase())).join(", ")}.</p>` : ""}
        ${p.pas ? `<p><strong>Premier pas :</strong> ${esc(p.pas)}</p>` : ""}</li>`);
    }
    h.push("</ol>");
  }
  if (o.questions.length) h.push(`<h3 class="resultats__titre">Pour aller plus loin</h3><ul>${o.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>`);
  h.push(`<p class="message message--ok">Ce bilan est un point de départ, pas une décision. Vous pouvez l’apporter à un rendez-vous pour en parler : <a href="${document.querySelector("[data-sauvegarde]")?.dataset.racine || "../../"}contact/?pole=1&sujet=${encodeURIComponent("Faire le point sur mon orientation")}#rendez-vous">prendre rendez-vous</a>.</p>`);
  h.push(`<details class="details"><summary>Comment lire ce bilan</summary><dl class="formules">${r.formulaIds.map((id) => `<div><dt>${esc(FORMULES[id].nom)} : <span class="formule">${esc(FORMULES[id].formule)}</span></dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl><p class="note">Outil ${VERSION_MOTEUR} · ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = o.pistes.length ? `Bilan mis à jour : ${o.pistes.length} piste(s).` : "Bilan mis à jour.";
}

form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { ecrire(EXEMPLE); recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; ecrire({ pistes: [] }); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Boussole", VERSION_MOTEUR);
ecrire({ pistes: [] });
recalculer();
