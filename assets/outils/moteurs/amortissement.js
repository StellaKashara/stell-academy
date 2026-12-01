// Stell’ A-cademy — moteur « Stell’ Amortissement » (calcul THÉORIQUE et pédagogique). Spécification interne D8.
// Ne produit pas de tableau destiné à une comptabilité réelle ; aucune règle fiscale n'est appliquée.

export const VERSION_MOTEUR = "amortissement 1.0.0";

export const FORMULES = {
  "AM-01": { nom: "Base amortissable", formule: "Base = coût − valeur résiduelle", explication: "La partie du coût du bien qui sera répartie sur sa durée d'utilisation." },
  "AM-02": { nom: "Linéaire", formule: "Annuité = base ÷ durée", explication: "Le même montant chaque année. Avec un prorata la première année, la dernière annuité complète le solde." },
  "AM-03": { nom: "Dégressif (théorique)", formule: "Annuité = min(VNC − résiduel, VNC × taux), taux = coefficient ÷ durée", explication: "Annuités plus fortes au début. Convention de l'outil : la dernière année amortit le solde restant jusqu'à la valeur résiduelle." },
  "AM-04": { nom: "Unités de production", formule: "Annuité = base × unités de la période ÷ unités totales prévues", explication: "L'amortissement suit l'usage réel du bien (heures, kilomètres, pièces produites…)." },
  "AM-05": { nom: "Prorata temporis", formule: "1re annuité = annuité × mois d'utilisation ÷ 12", explication: "Convention de l'outil : prorata en mois entiers la première année d'utilisation." },
  "AM-06": { nom: "Valeur nette comptable", formule: "VNC = coût − amortissements cumulés", explication: "Ne descend jamais sous la valeur résiduelle." },
};

const HYPOTHESES = [
  "Calcul théorique sur un bien fictif, à but pédagogique.",
  "Le prorata se calcule en mois entiers la première année.",
  "Aucune règle fiscale ou comptable belge n'est appliquée (durées, taux admis, conditions) : ce point relève d'un professionnel.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);
const EPS = 1e-9;

export function valider(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  if (!ok(e.cout) || e.cout <= 0) err("cout", "Indiquez le coût du bien (supérieur à zéro).");
  if (!ok(e.residuel) || e.residuel < 0) err("residuel", "Valeur résiduelle positive (0 accepté).");
  else if (ok(e.cout) && e.residuel >= e.cout) err("residuel", "La valeur résiduelle doit être inférieure au coût.");
  if (!ok(e.duree) || e.duree < 1 || e.duree > 50 || !Number.isInteger(e.duree)) err("duree", "Durée entière entre 1 et 50 ans.");
  if (e.moisPremiereAnnee != null && (!ok(e.moisPremiereAnnee) || e.moisPremiereAnnee < 1 || e.moisPremiereAnnee > 12 || !Number.isInteger(e.moisPremiereAnnee))) err("moisPremiereAnnee", "Nombre de mois entier entre 1 et 12.");
  if (e.coefficient != null && (!ok(e.coefficient) || e.coefficient <= 0)) err("coefficient", "Coefficient supérieur à zéro.");
  if (e.unites != null) {
    if (!ok(e.unitesTotales) || e.unitesTotales <= 0) err("unitesTotales", "Indiquez le total d'unités prévu.");
    if (!Array.isArray(e.unites) || !e.unites.length || !e.unites.every((u) => ok(u) && u >= 0)) err("unites", "Indiquez des unités positives pour chaque année.");
  }
  return erreurs;
}

function ligne(annee, dotation, cumul, cout) {
  return { annee, dotation, cumul, vnc: cout - cumul };
}

export function lineaire({ cout, residuel, duree, moisPremiereAnnee = 12 }) {
  const base = cout - residuel;
  const annuite = base / duree;
  const plan = [];
  let cumul = 0;
  const premier = (annuite * moisPremiereAnnee) / 12;
  for (let a = 1; cumul < base - EPS; a++) {
    const theo = a === 1 ? premier : annuite;
    const d = Math.min(theo, base - cumul);
    cumul += d;
    plan.push(ligne(a, d, cumul, cout));
    if (a > duree + 1) break;
  }
  return { base, annuite, plan };
}

export function degressif({ cout, residuel, duree, coefficient = 2, moisPremiereAnnee = 12 }) {
  const base = cout - residuel;
  const taux = coefficient / duree;
  const plan = [];
  let cumul = 0;
  const nb = moisPremiereAnnee < 12 ? duree + 1 : duree;
  for (let a = 1; a <= nb; a++) {
    const vnc = cout - cumul;
    let d;
    if (a === nb) d = vnc - residuel;
    else {
      const f = a === 1 ? moisPremiereAnnee / 12 : 1;
      d = Math.min(vnc - residuel, vnc * taux * f);
    }
    d = Math.max(0, d);
    cumul += d;
    plan.push(ligne(a, d, cumul, cout));
  }
  return { base, taux, plan };
}

export function unitesProduction({ cout, residuel, unites, unitesTotales }) {
  const base = cout - residuel;
  const plan = [];
  let cumul = 0;
  unites.forEach((u, i) => {
    const d = Math.min((base * u) / unitesTotales, base - cumul);
    cumul += d;
    plan.push({ ...ligne(i + 1, d, cumul, cout), unites: u });
  });
  return { base, plan };
}

export function calculer(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const mois = e.moisPremiereAnnee ?? 12;
  const lin = lineaire({ ...e, moisPremiereAnnee: mois });
  const deg = degressif({ ...e, coefficient: e.coefficient ?? 2, moisPremiereAnnee: mois });
  const uni = e.unites != null ? unitesProduction(e) : null;
  const warnings = [];
  if (uni) {
    const totalU = e.unites.reduce((s, u) => s + u, 0);
    if (totalU < e.unitesTotales - EPS) warnings.push("Les unités saisies n'atteignent pas le total prévu : le bien n'est pas entièrement amorti à la fin du tableau.");
    if (totalU > e.unitesTotales + EPS) warnings.push("Les unités saisies dépassent le total prévu : l'amortissement est plafonné à la base amortissable.");
  }
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: { base: lin.base, lineaire: lin, degressif: deg, unites: uni, moisPremiereAnnee: mois },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["AM-01", "AM-02", "AM-03", ...(uni ? ["AM-04"] : []), ...(mois < 12 ? ["AM-05"] : []), "AM-06"],
    warnings,
    etapes: [{ formule: "AM-02", calcul: `Annuité linéaire = (${e.cout} − ${e.residuel}) ÷ ${e.duree} = ${Math.round(lin.annuite * 100) / 100}` }],
  };
}

/** Exercices corrigés (biens fictifs). La réponse attendue est calculée par le moteur. */
export const EXERCICES = [
  { id: "am1", enonce: "Une entreprise fictive achète une machine 1 000 €, valeur résiduelle 100 €, durée 3 ans, amortissement linéaire sans prorata. Quelle est l'annuité ?", reponse: () => lineaire({ cout: 1000, residuel: 100, duree: 3 }).annuite, explication: "Base = 1 000 − 100 = 900 ; 900 ÷ 3 = 300 € par an." },
  { id: "am2", enonce: "Même machine, mise en service au 1er juillet (6 mois la première année). Quelle est la première annuité ?", reponse: () => lineaire({ cout: 1000, residuel: 100, duree: 3, moisPremiereAnnee: 6 }).plan[0].dotation, explication: "300 × 6 ÷ 12 = 150 €." },
  { id: "am3", enonce: "Un véhicule fictif de 20 000 €, sans valeur résiduelle, est amorti sur 5 ans en dégressif théorique avec un coefficient 2. Quelle est la première annuité ?", reponse: () => degressif({ cout: 20000, residuel: 0, duree: 5, coefficient: 2 }).plan[0].dotation, explication: "Taux = 2 ÷ 5 = 40 % ; 20 000 × 40 % = 8 000 €." },
  { id: "am4", enonce: "Une imprimante fictive de 5 000 € (résiduel 0) doit produire 100 000 pages. La première année, elle en imprime 30 000. Quelle est l'annuité selon les unités de production ?", reponse: () => unitesProduction({ cout: 5000, residuel: 0, unites: [30000], unitesTotales: 100000 }).plan[0].dotation, explication: "5 000 × 30 000 ÷ 100 000 = 1 500 €." },
];

export function corriger(id, reponse) {
  const ex = EXERCICES.find((x) => x.id === id);
  if (!ex || !ok(reponse)) return { juste: false, attendu: ex ? ex.reponse() : null };
  const attendu = ex.reponse();
  return { juste: Math.abs(reponse - attendu) < 0.005, attendu, explication: ex.explication };
}
