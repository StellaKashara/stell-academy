// Stell’ A-cademy — moteur « Stell’ Dettes » : plan de remboursement de plusieurs dettes,
// méthode avalanche (taux le plus élevé d’abord) et boule de neige (plus petit solde d’abord).
// Module pur : aucune dépendance, aucun envoi. Calcul pédagogique, pas un conseil financier.

export const VERSION_MOTEUR = "dettes 1.0.0";
export const MAX_DETTES = 10;
export const MAX_MOIS = 600; // 50 ans : au-delà, on considère que la dette ne se rembourse pas

export const METHODES = {
  avalanche: "Avalanche : le taux le plus élevé d’abord",
  boule: "Boule de neige : la plus petite dette d’abord",
};

export const FORMULES = {
  "DE-01": { nom: "Intérêts du mois", formule: "solde × taux annuel ÷ 12", explication: "Taux annuel effectif simplifié en taux mensuel ; les frais éventuels ne sont pas comptés." },
  "DE-02": { nom: "Paiement du mois", formule: "minimum de chaque dette, puis le reste du budget sur la dette prioritaire", explication: "Quand une dette est soldée, sa mensualité s’ajoute au budget de la suivante (effet « boule de neige »)." },
  "DE-03": { nom: "Ordre de remboursement", formule: "avalanche : taux décroissant · boule de neige : solde croissant", explication: "L’avalanche coûte en général le moins d’intérêts ; la boule de neige donne des victoires plus rapides." },
  "DE-04": { nom: "Économie d’intérêts", formule: "intérêts en payant seulement les minimums − intérêts avec le plan", explication: "La comparaison « minimums seulement » garde chaque mensualité minimale, sans réaffecter l’argent libéré." },
};

const nb = (x) => (typeof x === "number" ? x : Number(String(x ?? "").replace(/\s/g, "").replace("€", "").replace(",", ".")));
const arrondi = (x) => Math.round(x * 100) / 100;

/**
 * Simule mois par mois.
 * @param {Array<{nom, solde, taux, minimum}>} dettes  taux en fraction annuelle (0.12 = 12 %)
 * @param {number} budget  montant mensuel total consacré aux dettes
 * @param {"avalanche"|"boule"|"minimums"} methode
 */
export function simuler(dettes, budget, methode) {
  const d = dettes.map((x, i) => ({ ...x, i, reste: x.solde, interets: 0, paye: 0, finMois: x.solde <= 0 ? 0 : null }));
  const ordre = [...d].sort(methode === "boule"
    ? (a, b) => a.solde - b.solde || b.taux - a.taux
    : (a, b) => b.taux - a.taux || a.solde - b.solde);
  let mois = 0;
  let interetsTotal = 0;
  const courbe = [d.reduce((s, x) => s + x.reste, 0)];
  while (d.some((x) => x.reste > 0.005) && mois < MAX_MOIS) {
    mois += 1;
    for (const x of d) {
      if (x.reste <= 0.005) continue;
      const interet = x.reste * x.taux / 12;
      x.reste += interet; x.interets += interet; interetsTotal += interet;
    }
    let disponible = methode === "minimums" ? Infinity : budget;
    for (const x of d) {
      if (x.reste <= 0.005) continue;
      const p = Math.min(x.minimum, x.reste, disponible);
      x.reste -= p; x.paye += p; disponible -= p;
    }
    if (methode !== "minimums") {
      for (const x of ordre) {
        if (disponible <= 0.005) break;
        if (x.reste <= 0.005) continue;
        const p = Math.min(x.reste, disponible);
        x.reste -= p; x.paye += p; disponible -= p;
      }
    }
    for (const x of d) if (x.reste <= 0.005 && x.finMois == null) { x.reste = 0; x.finMois = mois; }
    courbe.push(Math.max(d.reduce((s, x) => s + x.reste, 0), 0));
  }
  const termine = !d.some((x) => x.reste > 0.005);
  return {
    methode, termine, mois: termine ? mois : null,
    interets: arrondi(interetsTotal),
    totalPaye: arrondi(d.reduce((s, x) => s + x.paye, 0)),
    dettes: d.map((x) => ({ nom: x.nom, finMois: x.finMois, interets: arrondi(x.interets) })),
    ordre: ordre.map((x) => x.nom),
    courbe,
  };
}

/**
 * @param {{ budget, methode, dettes: [{ nom, solde, taux, minimum }] }} e  taux saisi en % annuel
 */
export function calculer(e) {
  const erreurs = [];
  const alertes = [];
  const budget = nb(e.budget);
  const methode = METHODES[e.methode] ? e.methode : "avalanche";
  const dettes = [];
  (e.dettes || []).slice(0, MAX_DETTES).forEach((x, i) => {
    const vide = !String(x.nom || "").trim() && !String(x.solde ?? "").trim() && !String(x.minimum ?? "").trim();
    if (vide) return;
    const solde = nb(x.solde), taux = String(x.taux ?? "").trim() === "" ? 0 : nb(x.taux), minimum = nb(x.minimum);
    if (!(solde > 0 && solde <= 10000000)) erreurs.push({ champ: `dettes.${i}.solde`, message: "Indiquez le montant restant dû (plus de 0 €)." });
    if (!(taux >= 0 && taux <= 100)) erreurs.push({ champ: `dettes.${i}.taux`, message: "Taux annuel entre 0 et 100 %." });
    if (!(minimum > 0 && minimum <= 1000000)) erreurs.push({ champ: `dettes.${i}.minimum`, message: "Indiquez la mensualité minimale (plus de 0 €)." });
    dettes.push({ nom: String(x.nom || "").trim().slice(0, 60) || `Dette ${i + 1}`, solde, taux: taux / 100, minimum, i });
  });
  if (!dettes.length) erreurs.push({ champ: "dettes", message: "Ajoutez au moins une dette." });
  const sommeMinimums = dettes.reduce((s, x) => s + (Number.isFinite(x.minimum) ? x.minimum : 0), 0);
  if (!(budget > 0 && budget <= 1000000)) erreurs.push({ champ: "budget", message: "Indiquez le montant que vous pouvez consacrer chaque mois à vos dettes." });
  else if (dettes.length && budget + 0.005 < sommeMinimums) {
    erreurs.push({ champ: "budget", message: `Votre budget doit couvrir au moins la somme des mensualités minimales (${arrondi(sommeMinimums)} €).` });
  }
  if (erreurs.length) return { ok: false, erreurs };

  for (const x of dettes) {
    if (x.minimum <= x.solde * x.taux / 12 + 0.005) {
      alertes.push(`« ${x.nom} » : la mensualité minimale ne couvre pas les intérêts du mois. En ne payant que ce minimum, cette dette ne diminuerait jamais.`);
    }
  }
  const plan = simuler(dettes, budget, methode);
  const autre = simuler(dettes, budget, methode === "avalanche" ? "boule" : "avalanche");
  const minimums = simuler(dettes, budget, "minimums");
  const totalDu = arrondi(dettes.reduce((s, x) => s + x.solde, 0));
  if (!plan.termine) alertes.push("Avec ce budget, les dettes ne seraient pas remboursées en 50 ans : il faut augmenter le montant mensuel ou demander de l’aide.");
  return {
    ok: true,
    formulaIds: ["DE-01", "DE-02", "DE-03", "DE-04"],
    alertes,
    output: {
      totalDu, budget, sommeMinimums: arrondi(sommeMinimums), supplement: arrondi(budget - sommeMinimums),
      plan, autre, minimums,
      economie: minimums.termine && plan.termine ? arrondi(minimums.interets - plan.interets) : null,
      moisGagnes: minimums.termine && plan.termine ? minimums.mois - plan.mois : null,
      ecartMethodes: plan.termine && autre.termine ? arrondi(autre.interets - plan.interets) : null,
    },
  };
}
