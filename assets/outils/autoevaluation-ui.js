// Interface commune « Stell’ Business Check » et « Stell’ Entrepreneur ». Rien n'est enregistré ni envoyé.
import { evaluer, QUESTIONNAIRES, ECHELLE, STADES, FORMULES, VERSION_MOTEUR } from "./moteurs/autoevaluation.js";
import { chiffre, chiffres, tableau, brancherPDF, pourcent, esc } from "./commun/ui.js";
import { radar } from "./commun/graphique.js";

export function demarrer(cle) {
  const form = document.getElementById("form");
  const res = document.getElementById("res");
  const annonce = document.getElementById("annonce");
  const Q = QUESTIONNAIRES[cle];
  const RACINE = document.querySelector('link[rel="stylesheet"]').getAttribute("href").replace(/assets\/css\/style\.css$/, "");
  const conteneur = document.getElementById("questions");
  conteneur.innerHTML = Object.entries(Q.themes).map(([t, th]) => `<fieldset class="groupe"><legend>${esc(th.libelle)}</legend>${th.questions.map((q, i) => `
    <div class="question-ae" role="radiogroup" aria-labelledby="q-${t}-${i}">
      <p id="q-${t}-${i}">${esc(q)}</p>
      <div class="echelle">${ECHELLE.map(([v, l]) => `<label class="choix"><input type="radio" name="${t}-${i}" value="${v}"><span>${v} · ${esc(l)}</span></label>`).join("")}
        <label class="choix"><input type="radio" name="${t}-${i}" value="" checked><span>Non concerné</span></label></div>
    </div>`).join("")}</fieldset>`).join("");

  function lire() {
    const r = {};
    for (const [t, th] of Object.entries(Q.themes)) r[t] = th.questions.map((_, i) => { const v = form.elements[`${t}-${i}`].value; return v === "" ? null : Number(v); });
    return r;
  }
  function recalculer() {
    const reponses = lire();
    const r = evaluer(cle, reponses);
    if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Réponses invalides.</p>'; return; }
    const o = r.output;
    if (o.global == null) { res.innerHTML = '<p class="note">Répondez à quelques affirmations pour voir votre radar.</p>'; annonce.textContent = ""; return; }
    const lib = (k) => Q.themes[k].libelle;
    const h = [];
    const stade = form.elements.stade ? STADES[form.elements.stade.value] : null;
    h.push(chiffres([
      chiffre("Indicateur moyen", pourcent(o.global), "sur les thèmes évalués", "chiffre--principal"),
      chiffre("Thèmes évalués", `${o.themes.length - o.nonEvalues.length} / ${o.themes.length}`, o.nonEvalues.length ? `non évalués : ${o.nonEvalues.map(esc).join(", ")}` : ""),
      ...(stade ? [chiffre("Votre étape", esc(stade), "")] : []),
    ]));
    if (Q.niveaux) {
      const niv = Q.niveaux.find((n) => o.global < n.max) || Q.niveaux[Q.niveaux.length - 1];
      h.push(`<p class="message message--ok"><strong>Votre niveau : ${esc(niv.nom)}.</strong> ${esc(niv.conseil)} <a href="${RACINE}${niv.lien}">${esc(niv.libelleLien)}</a></p>`);
    }
    h.push(`<figure class="figure"><figcaption>Votre radar</figcaption>${radar(o.themes.map((t) => ({ libelle: t.libelle, valeur: t.indicateur })), `Radar : ${o.themes.map((t) => `${t.libelle} ${t.indicateur == null ? "non évalué" : pourcent(t.indicateur)}`).join(", ")}.`)}</figure>`);
    h.push(tableau(["Thème", "Indicateur", "Couverture"], o.themes.map((t) => [esc(t.libelle), t.indicateur == null ? "Non évalué" : pourcent(t.indicateur), `${t.reponses} / ${t.questions}`])));
    if (o.pointsForts.length) h.push(`<p class="message message--ok"><strong>Points forts :</strong> ${o.pointsForts.map(lib).map(esc).join(", ")}.</p>`);
    if (o.aApprofondir.length) {
      h.push(`<h3 class="resultats__titre">À approfondir</h3><ul class="liste-cases">${o.aApprofondir.map((k) => `<li><strong>${esc(lib(k))}</strong> : ${Q.themes[k].ressources.map((u) => `<a href="${RACINE}${u}">${esc(u.replace(/^(outils|poles)\//, "").replace(/\/$/, "").replace(/-/g, " "))}</a>`).join(" · ")}</li>`).join("")}</ul>`);
    }
    const aTravailler = [];
    for (const [t, th] of Object.entries(Q.themes)) th.questions.forEach((q, i) => { const v = reponses[t][i]; if (v != null && v <= 2) aTravailler.push(q); });
    if (aTravailler.length) h.push(`<h3 class="resultats__titre">Liste de progression</h3><p class="note">Les affirmations notées 1 ou 2. Les cases cochées ne sont pas enregistrées.</p><ul class="liste-cases">${aTravailler.map((q, k) => `<li><label class="case"><input type="checkbox" name="todo-${k}"> ${esc(q)}</label></li>`).join("")}</ul>`);
    h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><dl class="formules">${r.formulaIds.map((id) => `<div><dt><span class="formule">${esc(FORMULES[id].formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl>
      <p><strong>Limites :</strong> auto-évaluation selon vos réponses ; ce n’est ni une note financière, ni un diagnostic de vos comptes, ni un score d’aptitude officiel.</p><p class="note">Moteur ${VERSION_MOTEUR}</p></details>`);
    res.innerHTML = h.join("\n");
    annonce.textContent = `Indicateur moyen : ${pourcent(o.global)}.`;
  }
  form.addEventListener("change", (ev) => { if (!ev.target.name?.startsWith("todo-")) recalculer(); });
  form.addEventListener("submit", (ev) => ev.preventDefault());
  document.getElementById("exemple").addEventListener("click", () => {
    let k = 0;
    for (const [t, th] of Object.entries(Q.themes)) th.questions.forEach((_, i) => { const v = String([4, 3, 5, 2, 4, 1][(k++) % 6]); form.querySelector(`[name="${t}-${i}"][value="${v}"]`).checked = true; });
    recalculer();
  });
  document.getElementById("effacer").addEventListener("click", () => { form.querySelectorAll('input[type="radio"][value=""]').forEach((r) => { r.checked = true; }); recalculer(); });
  brancherPDF(document.getElementById("pdf"), Q.titre, VERSION_MOTEUR);
  document.getElementById("exemple").click();
}
