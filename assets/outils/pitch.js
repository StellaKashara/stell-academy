// Stell’ A-cademy — « Stell’ Pitch » : se présenter en 30 secondes. Rien n'est envoyé : le texte se copie.
import { val, brancherPDF, esc, confirmerEffacement } from "./commun/ui.js";

const VERSION = "pitch 1.0.0";
const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const CONTEXTES = { rencontre: "Rencontre réseau", entretien: "Entretien (stage, emploi)", linkedin: "Profil LinkedIn", client: "Rendez-vous client" };
const EXEMPLES = {
  rencontre: { prenom: "Sarah", qui: "graphiste indépendante à Bruxelles", apport: "je crée des identités visuelles et des supports de communication", cible: "les petites entreprises et les associations qui veulent une image professionnelle", preuve: "l’an dernier, j’ai accompagné 14 structures, dont une association qui a doublé ses inscriptions après sa nouvelle affiche", difference: "je livre en deux semaines et j’explique chaque choix simplement", demande: "je cherche à rencontrer des imprimeurs et des agences de communication pour collaborer" },
  entretien: { prenom: "Yanis", qui: "étudiant en dernière année de bachelier en marketing", apport: "j’analyse les données des réseaux sociaux pour améliorer la communication d’une marque", cible: "les PME qui veulent mieux connaître leur public", preuve: "pendant mon projet de fin d’année, j’ai fait progresser l’engagement d’une page de 35 % en trois mois", difference: "je combine créativité et goût des chiffres", demande: "je cherche un stage de 15 semaines à partir de février dans une équipe marketing" },
};
const nettoyer = (t) => String(t || "").trim().replace(/[.;\s]+$/, "");
const maj = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
function construire(d) {
  const nom = d.prenom ? `Je m’appelle ${d.prenom}, ` : "";
  const court = [
    `${maj(nom + `je suis ${d.qui}`)}.`,
    d.apport && `Concrètement, ${d.apport}${d.cible ? `, pour ${d.cible}` : ""}.`,
    d.demande && `Aujourd’hui, ${d.demande}.`,
  ].filter(Boolean).join(" ");
  const long = [
    `${maj(nom + `je suis ${d.qui}`)}.`,
    d.apport && `Concrètement, ${d.apport}${d.cible ? `, pour ${d.cible}` : ""}.`,
    d.preuve && `Par exemple, ${d.preuve}.`,
    d.difference && `Ce qui me distingue : ${d.difference}.`,
    d.demande && `Aujourd’hui, ${d.demande}. Est-ce que vous connaîtriez quelqu’un qu’il serait utile que je rencontre ?`,
  ].filter(Boolean).join(" ");
  const titre = [maj(d.qui), d.cible && `pour ${d.cible}`].filter(Boolean).join(" ").slice(0, 220);
  const linkedin = [
    `${maj(d.apport || d.qui)}${d.cible ? `, pour ${d.cible}` : ""}.`,
    d.preuve && maj(d.preuve) + ".",
    d.difference && `Ma façon de travailler : ${d.difference}.`,
    d.demande && `${maj(d.demande)} : n’hésitez pas à me contacter.`,
  ].filter(Boolean).join("\n\n");
  return { court, long, titre, linkedin };
}
const mots = (t) => (t.match(/\S+/g) || []).length;
const duree = (t) => Math.round((mots(t) / 140) * 60);

function bloc(id, titre, texte, info) {
  return `<h3 class="resultats__titre">${esc(titre)}</h3>${info ? `<p class="note">${esc(info)}</p>` : ""}<div class="prompt-resultat" id="${id}">${texte.split("\n\n").map((p) => `<p>${esc(p)}</p>`).join("")}</div><div class="actions sans-impression"><button type="button" class="bouton bouton--trait bouton--petit" data-copier="${id}">Copier</button></div>`;
}
function recalculer() {
  const d = {};
  for (const k of ["prenom", "qui", "apport", "cible", "preuve", "difference", "demande"]) d[k] = nettoyer(val(form, k)).slice(0, 400);
  const ctx = CONTEXTES[val(form, "contexte")] ? val(form, "contexte") : "rencontre";
  if (d.qui.length < 3) { res.innerHTML = '<p class="note">Indiquez au moins qui vous êtes, ou chargez l’exemple.</p>'; annonce.textContent = ""; return; }
  const v = construire(d);
  const criteres = [
    ["Qui vous êtes", d.qui.length >= 3, "Dites votre métier ou vos études en quelques mots."],
    ["Ce que vous apportez", d.apport.length >= 10, "Décrivez ce que vous faites concrètement, avec un verbe d’action."],
    ["Pour qui", !!d.cible, "Précisez à qui vous vous adressez : c’est ce qui permet de vous recommander."],
    ["Une preuve", !!d.preuve, "Ajoutez un résultat, un chiffre ou une réalisation : on retient les exemples."],
    ["Ce qui vous distingue", !!d.difference, "Une qualité ou une méthode qui vous rend différent."],
    ["Une demande claire", d.demande.length >= 10, "Terminez par ce que vous cherchez : c’est ce qui déclenche l’aide."],
  ];
  const ok = criteres.filter((c) => c[1]).length;
  const h = [];
  h.push(`<dl class="chiffres"><div class="chiffre chiffre--principal"><dt>Qualité du pitch</dt><dd><span class="chiffre__valeur">${ok} / ${criteres.length}</span><span class="chiffre__detail">${ok >= 5 ? "pitch complet" : ok >= 3 ? "bonne base" : "à compléter"}</span></dd></div><div class="chiffre"><dt>Version courte</dt><dd><span class="chiffre__valeur">≈ ${duree(v.court)} s</span><span class="chiffre__detail">${mots(v.court)} mots, à l’oral</span></dd></div></dl>`);
  if (ctx === "linkedin") {
    h.push(bloc("p-titre", "Titre LinkedIn", v.titre, `${v.titre.length} caractères sur 220`));
    h.push(bloc("p-info", "Section « Infos »", v.linkedin, ""));
    h.push(bloc("p-court", "Version orale courte", v.court, `≈ ${duree(v.court)} secondes`));
  } else {
    h.push(bloc("p-court", `Version courte · ${CONTEXTES[ctx]}`, v.court, `≈ ${duree(v.court)} secondes : idéale pour se présenter en tour de table.`));
    h.push(bloc("p-long", "Version longue", v.long, `≈ ${duree(v.long)} secondes : quand on vous demande d’en dire plus.`));
  }
  const manque = criteres.filter((c) => !c[1]);
  if (manque.length) h.push(`<h3 class="resultats__titre">Pour l’améliorer</h3><ul class="liste-cases">${manque.map((c) => `<li><strong>${esc(c[0])}</strong> : ${esc(c[2])}</li>`).join("")}</ul>`);
  h.push(`<details class="details details--ouvert-impression"><summary>Conseils pour le dire à l’oral</summary><ul><li>Entraînez-vous à voix haute, jusqu’à ce que cela sonne naturel.</li><li>Adaptez votre demande à la personne en face de vous.</li><li>Terminez par une question : « Et vous, que cherchez-vous en ce moment ? »</li><li>Gardez 30 secondes : on vous posera des questions si on veut en savoir plus.</li></ul><p class="note">Outil ${VERSION} · ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `Qualité du pitch : ${ok} sur ${criteres.length}.`;
  res.querySelectorAll("[data-copier]").forEach((b) => b.addEventListener("click", () => copier(b)));
}
function copier(b) {
  const zone = document.getElementById(b.dataset.copier);
  const texte = [...zone.querySelectorAll("p")].map((p) => p.textContent).join("\n\n");
  const ok = () => { b.textContent = "Copié !"; setTimeout(() => { b.textContent = "Copier"; }, 1800); };
  const secours = () => { const r = document.createRange(); r.selectNodeContents(zone); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = "Texte sélectionné : copiez-le"; };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texte).then(ok, secours); else secours();
}
function remplir(e) { for (const k of Object.keys(EXEMPLES.rencontre)) form.elements[k].value = e ? e[k] : ""; }
form.addEventListener("input", recalculer);
form.addEventListener("change", (e) => { if (e.target.name === "contexte" && e.target.value === "entretien" && form.elements.qui.value === EXEMPLES.rencontre.qui) remplir(EXEMPLES.entretien); recalculer(); });
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { form.elements.contexte.value = "rencontre"; remplir(EXEMPLES.rencontre); recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; remplir(null); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Pitch", VERSION);
document.getElementById("exemple").click();
