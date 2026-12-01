// Stell’ A-cademy — moteur « Stell’ Invest » : projets et placements FICTIFS. Spécification interne F3.
// Aucune recommandation de placement ni d'investissement.
import { van, tri, delaiRecuperation, interetsSimples, interetsComposes } from "./finance-lab.js";

export const VERSION_MOTEUR = "invest 1.0.0";
export const MAX_PROJETS = 5;
export const MAX_ANNEES = 50;

export const FORMULES = {
  "IV-01": { nom: "VAN", formule: "VAN = Σ CF_t ÷ (1 + r)^t", explication: "Somme des flux actualisés au taux r, investissement compris." },
  "IV-02": { nom: "TRI", formule: "TRI = taux qui annule la VAN", explication: "Peut ne pas exister ou ne pas être unique si les flux changent plusieurs fois de signe." },
  "IV-03": { nom: "ROI", formule: "ROI = (gains − coûts) ÷ coûts", explication: "Rendement global sur la période, sans tenir compte du temps." },
  "IV-04": { nom: "Délai de récupération", formule: "Première année où le cumul des flux devient positif ou nul", explication: "Sans actualisation." },
  "IV-05": { nom: "Capitalisation", formule: "Simple : P(1 + r t) ; composée : P(1 + r)^t", explication: "Évolution d'un capital placé à un rendement hypothétique." },
  "IV-06": { nom: "Rendement réel", formule: "Réel = (1 + nominal) ÷ (1 + inflation) − 1", explication: "Le rendement une fois l'inflation déduite." },
};

const HYPOTHESES = [
  "Projets et placements fictifs : flux et rendements sont des hypothèses saisies.",
  "Les flux sont annuels, en fin d'année (l'année 0 = aujourd'hui).",
  "Aucun impôt ni frais n'est pris en compte, sauf s'ils sont inclus dans les flux.",
  "Aucune recommandation : comparer des projets fictifs ne dit pas quoi faire dans la réalité.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

export const rendementReel = (nominal, inflation) => (1 + nominal) / (1 + inflation) - 1;

/** Applique un scénario : les flux positifs (gains) sont multipliés, les flux négatifs (coûts) aussi selon leurs coefficients. */
export function scenario(flux, coefGains, coefCouts) {
  return flux.map((cf, t) => (t === 0 ? cf : cf >= 0 ? cf * coefGains : cf * coefCouts));
}

export function analyser(flux, r) {
  const investissement = flux.filter((x) => x < 0).reduce((s, x) => s - x, 0);
  const gains = flux.filter((x) => x > 0).reduce((s, x) => s + x, 0);
  const t = tri(flux);
  return {
    van: van(flux, r), tri: t.tri, statutTri: t.statut, delai: delaiRecuperation(flux),
    roi: investissement > 0 ? (gains - investissement) / investissement : null,
    cumul: flux.reduce((acc, x) => { acc.push((acc.length ? acc[acc.length - 1] : 0) + x); return acc; }, []),
  };
}

/**
 * @param {{ taux:number, projets:{ nom?:string, flux:number[] }[],
 *   scenarios?: { pessimiste:{gains:number, couts:number}, optimiste:{gains:number, couts:number} },
 *   placement?: { capital:number, versementAnnuel:number, rendement:number, inflation:number, annees:number }|null }} e
 */
export function calculer(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  if (!ok(e.taux) || e.taux <= -1) err("taux", "Taux d'actualisation supérieur à −100 %.");
  const pr = e.projets || [];
  if (pr.length > MAX_PROJETS) err("projets", `Maximum ${MAX_PROJETS} projets.`);
  pr.forEach((p, i) => {
    if (!Array.isArray(p.flux) || p.flux.length < 2 || !p.flux.every(ok)) err(`projets.${i}.flux`, "Au moins deux flux (année 0 puis années suivantes).");
    else if (p.flux.length > MAX_ANNEES + 1) err(`projets.${i}.flux`, `Maximum ${MAX_ANNEES} ans.`);
  });
  const pl = e.placement;
  if (pl) {
    if (!ok(pl.capital) || pl.capital < 0) err("placement.capital", "Capital positif.");
    if (!ok(pl.versementAnnuel) || pl.versementAnnuel < 0) err("placement.versementAnnuel", "Versement positif (0 accepté).");
    if (!ok(pl.rendement) || pl.rendement <= -1) err("placement.rendement", "Rendement supérieur à −100 %.");
    if (!ok(pl.inflation) || pl.inflation <= -1) err("placement.inflation", "Inflation supérieure à −100 %.");
    if (!ok(pl.annees) || !Number.isInteger(pl.annees) || pl.annees < 1 || pl.annees > MAX_ANNEES) err("placement.annees", `Durée entière de 1 à ${MAX_ANNEES} ans.`);
  }
  if (!pr.length && !pl) err("projets", "Ajoutez un projet ou un placement fictif.");
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };

  const sc = e.scenarios || { pessimiste: { gains: -0.2, couts: 0.1 }, optimiste: { gains: 0.1, couts: 0 } };
  const projets = pr.map((p, i) => {
    const nom = (p.nom && String(p.nom).trim()) || `Projet ${i + 1}`;
    return {
      nom, flux: p.flux,
      intermediaire: analyser(p.flux, e.taux),
      pessimiste: analyser(scenario(p.flux, 1 + sc.pessimiste.gains, 1 + sc.pessimiste.couts), e.taux),
      optimiste: analyser(scenario(p.flux, 1 + sc.optimiste.gains, 1 + sc.optimiste.couts), e.taux),
    };
  });
  // Sensibilité au taux d'actualisation
  const sensibilite = projets.map((p) => ({ nom: p.nom, points: [0, 0.02, 0.05, 0.08, 0.1, 0.15].map((r) => ({ taux: r, van: van(p.flux, r) })) }));

  let placement = null;
  if (pl) {
    const evolution = [];
    let capital = pl.capital, simple = pl.capital, verse = pl.capital;
    for (let a = 0; a <= pl.annees; a++) {
      if (a > 0) {
        capital = capital * (1 + pl.rendement) + pl.versementAnnuel;
        verse += pl.versementAnnuel;
      }
      simple = interetsSimples(pl.capital, pl.rendement, a) + pl.versementAnnuel * a;
      evolution.push({ annee: a, compose: capital, simple, verse, reel: capital / (1 + pl.inflation) ** a });
    }
    placement = { ...pl, evolution, final: capital, reel: evolution[evolution.length - 1].reel, rendementReel: rendementReel(pl.rendement, pl.inflation), compose: interetsComposes(pl.capital, pl.rendement, pl.annees) };
  }

  const warnings = [];
  projets.forEach((p) => {
    if (p.intermediaire.statutTri === "multiple-possible") warnings.push(`${p.nom} : les flux changent plusieurs fois de signe, le TRI peut ne pas être unique.`);
    if (p.pessimiste.van < 0 && p.intermediaire.van >= 0) warnings.push(`${p.nom} : la VAN devient négative dans le scénario pessimiste.`);
  });
  if (pl && pl.rendement < 0) warnings.push("Rendement négatif : le placement fictif perd de la valeur.");
  return {
    ok: true, engineVersion: VERSION_MOTEUR,
    output: { taux: e.taux, projets, sensibilite, placement },
    assumptions: HYPOTHESES.slice(),
    formulaIds: [...(projets.length ? ["IV-01", "IV-02", "IV-03", "IV-04"] : []), ...(pl ? ["IV-05", "IV-06"] : [])],
    warnings, etapes: [],
  };
}
