// Interface « Stell’ Invest » (projets fictifs). Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_PROJETS } from "./moteurs/invest.js";
import { val, num, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, nombre, pourcent, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { graphiqueDroites } from "./commun/graphique.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const p100 = (x) => { const n = lireNombre(x); return n == null || Number.isNaN(n) ? 0 : n / 100; };
const lireFlux = (t) => String(t || "").split(/[;|]/).map((x) => x.trim()).filter(Boolean).map((x) => { const n = lireNombre(x.replace(/[−–]/g, "-")); return n == null ? NaN : n; });

const projets = listeDynamique({
  conteneur: document.getElementById("projets"), boutonAjouter: document.getElementById("ajouter"), max: MAX_PROJETS, min: 0,
  titre: (i) => `Projet ${i + 1}`, prefixeErreur: "err-projets", onChange: recalculer,
  champs: [{ nom: "nom", libelle: "Nom", type: "texte" }, { nom: "flux", libelle: "Flux par année (année 0 d’abord)", type: "texte" }],
});

function lire() {
  const plC = num(form, "pl-capital");
  return {
    taux: (num(form, "taux") ?? NaN) / 100,
    projets: projets.lire().filter((p) => p.flux.trim()).map((p) => ({ nom: p.nom, flux: lireFlux(p.flux) })),
    scenarios: { pessimiste: { gains: p100(val(form, "pess-gains")), couts: p100(val(form, "pess-couts")) }, optimiste: { gains: p100(val(form, "opt-gains")), couts: p100(val(form, "opt-couts")) } },
    placement: plC == null ? null : { capital: plC, versementAnnuel: num(form, "pl-versement") ?? 0, rendement: p100(val(form, "pl-rendement")), inflation: p100(val(form, "pl-inflation")), annees: num(form, "pl-annees") },
  };
}
const resoudre = (c) => (c.startsWith("placement.") ? "err-pl-" + { capital: "capital", versementAnnuel: "versement", rendement: "rendement", inflation: "inflation", annees: "annees" }[c.split(".")[1]] : "err-" + c.replace(/\./g, "-"));

function recalculer() {
  const e = lire();
  if (!Number.isFinite(e.taux) || (!e.projets.length && !e.placement)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez le taux d’actualisation et au moins un projet (ou un placement fictif).</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-projets"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const h = [];
  if (o.projets.length) {
    const p = o.projets[0].intermediaire;
    h.push(chiffres([
      chiffre(`VAN · ${esc(o.projets[0].nom)}`, euros(p.van), `au taux de ${pourcent(o.taux)}`, "chiffre--principal" + (p.van < 0 ? " chiffre--negatif" : "")),
      chiffre("TRI", p.tri == null ? "Non calculable" : pourcent(p.tri), p.statutTri === "multiple-possible" ? "plusieurs TRI possibles" : ""),
      chiffre("ROI", p.roi == null ? "—" : pourcent(p.roi), "sur toute la durée"),
      chiffre("Délai de récupération", p.delai == null ? "Non atteint" : `${p.delai} an(s)`, "sans actualisation"),
    ]));
  }
  h.push(messages(r.warnings));
  if (o.projets.length) {
    h.push(`<h3 class="resultats__titre">Projets et scénarios</h3>`);
    const lignes = [];
    for (const pr of o.projets) for (const [k, n] of [["pessimiste", "pessimiste"], ["intermediaire", "intermédiaire"], ["optimiste", "optimiste"]]) {
      const a = pr[k];
      lignes.push([`${esc(pr.nom)} · ${n}`, euros(a.van), a.tri == null ? "—" : pourcent(a.tri), a.roi == null ? "—" : pourcent(a.roi), a.delai == null ? "—" : `${a.delai} an(s)`]);
    }
    h.push(tableau(["Projet · scénario", "VAN", "TRI", "ROI", "Récupération"], lignes));
    h.push(`<h3 class="resultats__titre">Sensibilité de la VAN au taux d’actualisation</h3>`);
    h.push(tableau(["Projet", ...o.sensibilite[0].points.map((x) => pourcent(x.taux))], o.sensibilite.map((s) => [esc(s.nom), ...s.points.map((x) => euros(x.van))])));
  }
  if (o.placement) {
    const pl = o.placement;
    h.push(`<h3 class="resultats__titre">Placement fictif sur ${pl.annees} an(s)</h3>`);
    h.push(chiffres([
      chiffre("Capital final (intérêts composés)", euros(pl.final), "hypothèse de rendement"),
      chiffre("En euros d’aujourd’hui", euros(pl.reel), `rendement réel ${pourcent(pl.rendementReel)}`),
      chiffre("Sommes versées", euros(pl.evolution[pl.evolution.length - 1].verse), ""),
    ]));
    const ev = pl.evolution;
    h.push(`<figure class="figure"><figcaption>Évolution du placement fictif</figcaption>`);
    h.push(graphiqueDroites({ xMax: pl.annees, yMax: Math.max(1, ...ev.map((x) => Math.max(x.compose, x.simple, x.verse))), yMin: Math.min(0, ...ev.map((x) => x.compose)),
      droites: [{ id: "ca", libelle: "Composés", points: ev.map((x) => [x.annee, x.compose]) }, { id: "couts", libelle: "Simples", points: ev.map((x) => [x.annee, x.simple]) }, { id: "fixes", libelle: "Euros d’aujourd’hui", points: ev.map((x) => [x.annee, x.reel]) }], intersection: null, reperes: [] },
      { titre: `Graphique : le placement fictif passe de ${euros(ev[0].compose)} à ${euros(pl.final)}, soit ${euros(pl.reel)} en euros d'aujourd'hui.`, libelleX: "Années", formatX: (x) => nombre(x, 0), formatY: (y) => nombre(y, 0) }));
    h.push(`<ul class="legende"><li class="legende__ca">Intérêts composés</li><li class="legende__couts">Intérêts simples</li><li class="legende__fixes">En euros d’aujourd’hui</li></ul></figure>`);
  }
  h.push(blocCalcul(r, FORMULES, "outil pédagogique sur des projets et placements fictifs ; il ne recommande aucun investissement ni produit financier.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = o.projets.length ? `VAN du premier projet : ${euros(o.projets[0].intermediaire.van)}.` : `Capital final du placement : ${euros(o.placement.final)}.`;
}

function exemple() {
  remplirChamps(form, { taux: "8", "pess-gains": "-20", "pess-couts": "10", "opt-gains": "10", "opt-couts": "0", "pl-capital": "5000", "pl-versement": "1000", "pl-rendement": "3", "pl-inflation": "2", "pl-annees": "10" });
  projets.remplir([{ nom: "Nouvelle machine", flux: "-10000 ; 3000 ; 4000 ; 4000 ; 3000" }, { nom: "Boutique en ligne", flux: "-4000 ; 1000 ; 1500 ; 2000" }]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; form.querySelectorAll('input[type="text"]').forEach((i) => { i.value = ""; }); projets.remplir([]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Invest", VERSION_MOTEUR);
exemple();
