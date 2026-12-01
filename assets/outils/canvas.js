// Interface « Stell’ Canvas ». Plusieurs versions en mémoire de la page ; sauvegarde = brouillon téléchargé.
import { MODELES, VERSION_MOTEUR, MAX_VERSIONS, avancement, dupliquer, nettoyer } from "./moteurs/canvas.js";
import { brancherPDF, esc, pourcent, confirmerEffacement } from "./commun/ui.js";
import { telecharger, word, brancherBrouillon } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const info = document.getElementById("info-version");
let versions = [];
let courante = 0;

function afficherBlocs() {
  const v = versions[courante];
  const m = MODELES[v.modele];
  document.getElementById("blocs").innerHTML = m.blocs.map(([k, l, a]) => `<label class="champ">${esc(l)} <span class="champ__aide">${esc(a)}</span><textarea name="bloc-${k}" rows="3" maxlength="3000">${esc(v.blocs[k] || "")}</textarea></label>`).join("");
  form.elements.version.innerHTML = versions.map((x, i) => `<option value="${i}"${i === courante ? " selected" : ""}>${esc(x.nom)}</option>`).join("");
  form.elements["nom-version"].value = v.nom;
  form.elements.modele.value = v.modele;
  document.getElementById("dupliquer").disabled = document.getElementById("nouvelle").disabled = versions.length >= MAX_VERSIONS;
  document.getElementById("supprimer").hidden = versions.length <= 1;
}
function lireBlocs() {
  const v = versions[courante];
  for (const [k] of MODELES[v.modele].blocs) v.blocs[k] = form.elements[`bloc-${k}`].value;
}
const grille = (v) => `<div class="canvas canvas--${v.modele}">${MODELES[v.modele].blocs.map(([k, l]) => `<section class="canvas__bloc canvas__bloc--${k}"><h4>${esc(l)}</h4>${(v.blocs[k] || "").trim() ? `<p>${esc(v.blocs[k]).replace(/\n/g, "<br>")}</p>` : '<p class="note">—</p>'}</section>`).join("")}</div>`;

function afficher() {
  const v = versions[courante];
  const a = avancement(v.modele, v.blocs);
  const h = [`<p class="chiffre-ligne"><strong>${esc(v.nom)}</strong> · ${esc(MODELES[v.modele].libelle)} · ${a.remplis}/${a.total} blocs (${pourcent(a.part)})</p>`,
    `<article class="document" id="document"><h3>${esc(v.nom)}</h3>${grille(v)}<p class="note">${esc(MODELES[v.modele].attribution)}</p></article>`];
  if (a.manquants.length && a.remplis) h.push(`<p class="note">Encore à remplir : ${a.manquants.map(esc).join(", ")}.</p>`);
  if (versions.length > 1) {
    h.push(`<h3 class="resultats__titre">Comparer les versions</h3>`);
    const cles = [...new Set(versions.flatMap((x) => MODELES[x.modele].blocs.map(([k]) => k)))];
    const lib = (k) => (MODELES.bmc.blocs.find((b) => b[0] === k) || MODELES.lean.blocs.find((b) => b[0] === k))[1];
    h.push(`<div class="tableau-defile"><table class="tableau tableau--compact"><thead><tr><th scope="col">Bloc</th>${versions.map((x) => `<th scope="col">${esc(x.nom)}</th>`).join("")}</tr></thead><tbody>${cles.map((k) => `<tr><th scope="row">${esc(lib(k))}</th>${versions.map((x) => `<td>${MODELES[x.modele].blocs.some((b) => b[0] === k) ? esc(x.blocs[k] || "—") : '<span class="note">hors modèle</span>'}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
  }
  res.innerHTML = h.join("\n");
  annonce.textContent = `${a.remplis} blocs remplis sur ${a.total}.`;
}

form.addEventListener("input", (ev) => {
  if (ev.target.name === "nom-version") { versions[courante].nom = ev.target.value.slice(0, 80) || "Sans nom"; form.elements.version.options[courante].textContent = versions[courante].nom; }
  if (ev.target.name?.startsWith("bloc-")) lireBlocs();
  afficher();
});
form.addEventListener("change", (ev) => {
  if (ev.target.name === "version") { lireBlocs(); courante = Number(ev.target.value); afficherBlocs(); afficher(); }
  if (ev.target.name === "modele") { lireBlocs(); versions[courante].modele = ev.target.value; afficherBlocs(); afficher(); }
});
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("dupliquer").addEventListener("click", () => { lireBlocs(); const r = dupliquer(versions, courante); if (!r.ok) { info.textContent = r.message; return; } versions = r.versions; courante = versions.length - 1; afficherBlocs(); afficher(); info.textContent = "Version dupliquée."; });
document.getElementById("nouvelle").addEventListener("click", () => { lireBlocs(); versions.push({ nom: `Version ${versions.length + 1}`, modele: form.elements.modele.value, blocs: {} }); courante = versions.length - 1; afficherBlocs(); afficher(); info.textContent = "Nouvelle version créée."; });
document.getElementById("supprimer").addEventListener("click", () => { if (versions.length <= 1 || !window.confirm("Supprimer cette version ?")) return; versions.splice(courante, 1); courante = 0; afficherBlocs(); afficher(); info.textContent = "Version supprimée."; });
document.getElementById("word").addEventListener("click", () => { lireBlocs(); const corps = versions.map((v) => `<h2>${esc(v.nom)} — ${esc(MODELES[v.modele].libelle)}</h2><table>${MODELES[v.modele].blocs.map(([k, l]) => `<tr><th>${esc(l)}</th><td>${esc(v.blocs[k] || "").replace(/\n/g, "<br>")}</td></tr>`).join("")}</table><p><em>${esc(MODELES[v.modele].attribution)}</em></p>`).join(""); telecharger("canvas.doc", word("Modèle économique", `<h1>Modèle économique</h1>${corps}`), "application/msword"); });
brancherBrouillon({ format: "stell-canvas", version: 1, nomFichier: "canvas", lire: () => { lireBlocs(); return { versions }; }, ecrire: (v) => { versions = v; courante = 0; afficherBlocs(); }, nettoyer, apres: afficher });
const EXEMPLE = [{ nom: "Atelier Lumière (fictif)", modele: "bmc", blocs: { partenaires: "Fournisseur de cire végétale, marchés locaux", activites: "Fabrication, vente sur les marchés, réseaux sociaux", ressources: "Atelier, savoir-faire, matières premières", valeur: "Bougies naturelles coulées à la main, parfums personnalisés", relations: "Conseils en direct, lettre d’information", canaux: "Marchés, boutique en ligne, dépôts-vente", segments: "Particuliers 25-45 ans, boutiques cadeaux", couts: "Cire, parfums, emballages, stand", revenus: "Vente à l’unité, coffrets" } }];
function exemple() { versions = structuredClone(EXEMPLE); courante = 0; afficherBlocs(); afficher(); }
document.getElementById("exemple").addEventListener("click", () => { if (confirmerEffacement()) exemple(); });
document.getElementById("effacer").addEventListener("click", () => { if (confirmerEffacement()) { versions = [{ nom: "Version 1", modele: "bmc", blocs: {} }]; courante = 0; afficherBlocs(); afficher(); } });
brancherPDF(document.getElementById("pdf"), "Stell’ Canvas", VERSION_MOTEUR);
exemple();
