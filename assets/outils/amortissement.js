// Interface « Stell’ Amortissement » (calcul théorique sur bien fictif). Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, EXERCICES, corriger } from "./moteurs/amortissement.js";
import { val, num, lireNombre, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, nombre, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { graphiqueDroites } from "./commun/graphique.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const resoudre = (c) => "err-" + c.replace(/\./g, "-");

function lire() {
  const u = String(val(form, "unites")).trim();
  const unites = u ? u.split(/[;|]/).map((x) => lireNombre(x.trim())).map((x) => (x == null ? NaN : x)) : null;
  return {
    cout: num(form, "cout"), residuel: num(form, "residuel") ?? 0, duree: num(form, "duree"),
    moisPremiereAnnee: num(form, "moisPremiereAnnee"), coefficient: num(form, "coefficient") ?? 2,
    unites, unitesTotales: unites ? num(form, "unitesTotales") : null,
  };
}

function recalculer() {
  const e = lire();
  if (e.cout == null || e.duree == null) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez au moins le coût et la durée du bien.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre);
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const lin = o.lineaire, deg = o.degressif, uni = o.unites;
  const h = [];
  h.push(chiffres([
    chiffre("Annuité linéaire", euros(lin.annuite), o.moisPremiereAnnee < 12 ? `1re année : ${euros(lin.plan[0].dotation)} (prorata)` : "par an", "chiffre--principal"),
    chiffre("Base amortissable", euros(o.base), "coût − valeur résiduelle"),
    chiffre("1re annuité dégressive", euros(deg.plan[0].dotation), `taux ${nombre(deg.taux * 100, 2)} %`),
    ...(uni ? [chiffre("1re annuité (unités)", euros(uni.plan[0].dotation), "selon l’usage")] : []),
  ]));
  h.push(messages(r.warnings));
  const n = Math.max(lin.plan.length, deg.plan.length, uni ? uni.plan.length : 0);
  const lignes = [];
  for (let a = 0; a < n; a++) {
    const c = (p) => (p && p[a] ? `${euros(p[a].dotation)}<br><span class="note">VNC ${euros(p[a].vnc)}</span>` : "—");
    lignes.push([`Année ${a + 1}`, c(lin.plan), c(deg.plan), ...(uni ? [c(uni.plan)] : [])]);
  }
  h.push(`<h3 class="resultats__titre">Comparaison des méthodes (annuité et valeur nette en fin d’année)</h3>`);
  h.push(tableau(["Année", "Linéaire", "Dégressif", ...(uni ? ["Unités"] : [])], lignes));
  const pts = (plan) => [[0, e.cout], ...plan.map((x) => [x.annee, x.vnc])];
  h.push(`<figure class="figure"><figcaption>Évolution de la valeur nette comptable (bien fictif)</figcaption>`);
  h.push(graphiqueDroites({
    xMax: n, yMax: e.cout,
    droites: [{ id: "ca", libelle: "Linéaire", points: pts(lin.plan) }, { id: "couts", libelle: "Dégressif", points: pts(deg.plan) }, ...(uni ? [{ id: "fixes", libelle: "Unités", points: pts(uni.plan) }] : [])],
    intersection: null, reperes: [],
  }, { titre: `Graphique : la valeur nette passe de ${euros(e.cout)} à ${euros(e.residuel)} selon chaque méthode.`, libelleX: "Années", formatX: (x) => nombre(x, 0), formatY: (y) => nombre(y, 0) }));
  h.push(`<ul class="legende"><li class="legende__ca">Linéaire</li><li class="legende__couts">Dégressif</li>${uni ? '<li class="legende__fixes">Unités de production</li>' : ""}</ul></figure>`);
  h.push(blocCalcul(r, FORMULES, "calcul théorique et pédagogique sur un bien fictif ; aucune règle comptable ou fiscale réelle n’est appliquée.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Annuité linéaire ${euros(lin.annuite)}, première annuité dégressive ${euros(deg.plan[0].dotation)}.`;
}

// Exercices
const zoneEx = document.getElementById("liste-exercices");
zoneEx.innerHTML = EXERCICES.map((x, i) => `<article class="guide__bloc exercice" data-ex="${x.id}">
  <h3>Exercice ${i + 1}</h3><p>${esc(x.enonce)}</p>
  <label class="champ">Votre réponse <span class="champ__unite"><input type="text" inputmode="decimal" name="rep-${x.id}" autocomplete="off"><span aria-hidden="true">€</span></span></label>
  <button type="button" class="bouton bouton--plein bouton--petit" data-verifier>Vérifier</button>
  <p class="message" role="status" hidden></p>
</article>`).join("");
zoneEx.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-verifier]");
  if (!b) return;
  const art = b.closest("[data-ex]");
  const id = art.dataset.ex;
  const rep = lireNombre(art.querySelector("input").value);
  const c = corriger(id, rep);
  const m = art.querySelector(".message");
  m.hidden = false;
  m.className = "message " + (c.juste ? "message--ok" : "message--alerte");
  m.textContent = c.juste ? `Bonne réponse ! ${c.explication}` : `Pas tout à fait. Réponse attendue : ${euros(c.attendu)}. ${EXERCICES.find((x) => x.id === id).explication}`;
});

function exemple() {
  remplirChamps(form, { cout: "1000", residuel: "100", duree: "3", moisPremiereAnnee: "6", coefficient: "2", unitesTotales: "90000", unites: "30000 ; 40000 ; 20000" });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; form.querySelectorAll('input[type="text"]').forEach((i) => { i.value = ""; }); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Amortissement", VERSION_MOTEUR);
exemple();
