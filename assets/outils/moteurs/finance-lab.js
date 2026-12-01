// Stell’ A-cademy — moteur « Stell’ Finance Lab » : mathématiques financières et cas FICTIFS. Spécification interne G6.
// Aucune recommandation d'investissement ou de financement ; aucune donnée réelle.

export const VERSION_MOTEUR = "finance-lab 1.0.0";

export const FORMULES = {
  "FL-01": { nom: "Intérêts simples", formule: "C = P × (1 + r × t)", explication: "Les intérêts sont calculés chaque fois sur le capital de départ uniquement." },
  "FL-02": { nom: "Intérêts composés", formule: "C = P × (1 + r)^t", explication: "Les intérêts s'ajoutent au capital et produisent à leur tour des intérêts." },
  "FL-03": { nom: "Valeur actuelle", formule: "VA = C ÷ (1 + r)^t", explication: "Ce que vaut aujourd'hui une somme reçue dans t périodes, au taux d'actualisation r." },
  "FL-04": { nom: "Annuité constante", formule: "A = P × i ÷ (1 − (1 + i)^−n)", explication: "Montant constant qui rembourse un capital P en n périodes au taux périodique i. Si i = 0 : A = P ÷ n." },
  "FL-05": { nom: "Valeur actuelle nette (VAN)", formule: "VAN = Σ CF_t ÷ (1 + r)^t", explication: "Somme des flux actualisés, flux initial (négatif) compris. VAN positive : le projet fictif crée de la valeur au taux r." },
  "FL-06": { nom: "Taux de rendement interne (TRI)", formule: "TRI = taux r tel que VAN = 0", explication: "Calculé par approximations successives. Il peut ne pas exister, ou ne pas être unique si les flux changent plusieurs fois de signe." },
  "FL-07": { nom: "Délai de récupération", formule: "Première période où le cumul des flux devient positif ou nul", explication: "Combien de temps pour récupérer la mise de départ (sans actualisation)." },
  "FL-08": { nom: "Ratios (entreprise fictive)", formule: "Liquidité = actif courant ÷ passif courant ; marge = résultat ÷ CA ; endettement = dettes ÷ capitaux propres", explication: "Non calculable si le dénominateur est nul. Définitions simplifiées à but pédagogique." },
};

const ok = (x) => typeof x === "number" && Number.isFinite(x);

export const interetsSimples = (P, r, t) => P * (1 + r * t);
export const interetsComposes = (P, r, t) => P * (1 + r) ** t;
export const valeurActuelle = (C, r, t) => C / (1 + r) ** t;

export function annuite(P, i, n) {
  if (!(n > 0)) return null;
  if (Math.abs(i) < 1e-12) return P / n;
  return (P * i) / (1 - (1 + i) ** -n);
}

/** Tableau d'amortissement d'un emprunt à annuités constantes (solde final nul). */
export function tableauEmprunt(P, i, n) {
  const a = annuite(P, i, n);
  if (a == null) return null;
  const lignes = [];
  let solde = P;
  for (let k = 1; k <= n; k++) {
    const interet = solde * i;
    let capital = a - interet;
    if (k === n) capital = solde;
    solde -= capital;
    lignes.push({ periode: k, annuite: k === n ? capital + interet : a, interet, capital, solde: Math.abs(solde) < 1e-7 ? 0 : solde });
  }
  return { annuite: a, lignes, totalInterets: lignes.reduce((s, l) => s + l.interet, 0) };
}

export function van(flux, r) {
  return flux.reduce((s, cf, t) => s + cf / (1 + r) ** t, 0);
}

/** Changements de signe des flux (indique le risque de TRI multiples). */
export function changementsDeSigne(flux) {
  const s = flux.filter((x) => Math.abs(x) > 1e-12).map(Math.sign);
  let n = 0;
  for (let k = 1; k < s.length; k++) if (s[k] !== s[k - 1]) n++;
  return n;
}

/** TRI par dichotomie sur [−99 %, 1000 %]. Renvoie { tri, statut }. */
export function tri(flux) {
  const sc = changementsDeSigne(flux);
  if (sc === 0) return { tri: null, statut: "inexistant" };
  let a = -0.99, b = 10;
  let fa = van(flux, a), fb = van(flux, b);
  if (fa * fb > 0) return { tri: null, statut: "introuvable" };
  for (let k = 0; k < 200; k++) {
    const m = (a + b) / 2;
    const fm = van(flux, m);
    if (Math.abs(fm) < 1e-10) { a = b = m; break; }
    if (fa * fm < 0) { b = m; fb = fm; } else { a = m; fa = fm; }
  }
  return { tri: (a + b) / 2, statut: sc > 1 ? "multiple-possible" : "unique" };
}

export function delaiRecuperation(flux) {
  let cumul = 0;
  for (let t = 0; t < flux.length; t++) {
    cumul += flux[t];
    if (t > 0 && cumul >= -1e-9) return t;
  }
  return null;
}

export function ratio(numerateur, denominateur) {
  if (!ok(numerateur) || !ok(denominateur) || Math.abs(denominateur) < 1e-12) return null;
  return numerateur / denominateur;
}

export function analyserProjet(flux, r) {
  const erreurs = [];
  if (!Array.isArray(flux) || flux.length < 2 || !flux.every(ok)) erreurs.push({ champ: "flux", message: "Indiquez au moins deux flux (le premier est souvent l'investissement, négatif)." });
  if (!ok(r) || r <= -1) erreurs.push({ champ: "taux", message: "Taux d'actualisation supérieur à −100 %." });
  if (erreurs.length) return { ok: false, erreurs };
  const investissement = -Math.min(0, flux[0]);
  const gains = flux.slice(1).reduce((s, x) => s + x, 0);
  const t = tri(flux);
  return {
    ok: true,
    van: van(flux, r),
    tri: t.tri, statutTri: t.statut,
    delai: delaiRecuperation(flux),
    roi: investissement > 0 ? (gains - investissement) / investissement : null,
    actualises: flux.map((cf, k) => ({ periode: k, flux: cf, actualise: cf / (1 + r) ** k })),
  };
}

// ---------- Exercices à variantes contrôlées (paramètres tirés dans des listes fixes) ----------

/** Générateur pseudo-aléatoire déterministe (mulberry32) : une graine → toujours le même exercice. */
export function alea(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const choisir = (rnd, liste) => liste[Math.floor(rnd() * liste.length)];
const eur = (x) => `${String(x).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} €`;

export const MODELES = [
  {
    id: "composes", titre: "Intérêts composés", niveau: "Débutant",
    generer(rnd) {
      const P = choisir(rnd, [1000, 2000, 5000]), r = choisir(rnd, [0.02, 0.03, 0.05]), t = choisir(rnd, [2, 3, 5]);
      return { enonce: `Un capital fictif de ${eur(P)} est placé à ${r * 100} % par an, intérêts composés, pendant ${t} ans. Quel est le capital final ?`, reponse: interetsComposes(P, r, t), unite: "€",
        etapes: [`C = ${P} × (1 + ${r})^${t}`, `= ${P} × ${(1 + r) ** t}`.replace(/(\.\d{6})\d+/, "$1"), `≈ ${Math.round(interetsComposes(P, r, t) * 100) / 100} €`], formule: "FL-02" };
    },
  },
  {
    id: "simples", titre: "Intérêts simples", niveau: "Débutant",
    generer(rnd) {
      const P = choisir(rnd, [1000, 1500, 4000]), r = choisir(rnd, [0.02, 0.04, 0.06]), t = choisir(rnd, [2, 3, 4]);
      return { enonce: `Un capital fictif de ${eur(P)} est placé à ${r * 100} % par an, intérêts simples, pendant ${t} ans. Quel est le capital final ?`, reponse: interetsSimples(P, r, t), unite: "€",
        etapes: [`C = ${P} × (1 + ${r} × ${t})`, `= ${Math.round(interetsSimples(P, r, t) * 100) / 100} €`], formule: "FL-01" };
    },
  },
  {
    id: "actualisation", titre: "Actualisation", niveau: "Intermédiaire",
    generer(rnd) {
      const C = choisir(rnd, [1100, 1210, 5000]), r = choisir(rnd, [0.05, 0.1]), t = choisir(rnd, [1, 2, 3]);
      return { enonce: `Une entreprise fictive recevra ${eur(C)} dans ${t} an(s). Quelle est la valeur actuelle de cette somme au taux de ${r * 100} % ?`, reponse: valeurActuelle(C, r, t), unite: "€",
        etapes: [`VA = ${C} ÷ (1 + ${r})^${t}`, `≈ ${Math.round(valeurActuelle(C, r, t) * 100) / 100} €`], formule: "FL-03" };
    },
  },
  {
    id: "annuite", titre: "Annuité d'emprunt", niveau: "Intermédiaire",
    generer(rnd) {
      const P = choisir(rnd, [1200, 6000, 10000]), r = choisir(rnd, [0, 0.03, 0.05]), n = choisir(rnd, [3, 4, 5]);
      const a = annuite(P, r, n);
      return { enonce: `Une entreprise fictive emprunte ${eur(P)} remboursables en ${n} annuités constantes au taux de ${r * 100} % par an. Quelle est l'annuité ?`, reponse: a, unite: "€",
        etapes: r === 0 ? [`Taux nul : A = ${P} ÷ ${n}`, `= ${Math.round(a * 100) / 100} €`] : [`A = ${P} × ${r} ÷ (1 − (1 + ${r})^−${n})`, `≈ ${Math.round(a * 100) / 100} €`], formule: "FL-04" };
    },
  },
  {
    id: "van", titre: "VAN d'un projet fictif", niveau: "Avancé",
    generer(rnd) {
      const I = choisir(rnd, [1000, 5000, 10000]), r = choisir(rnd, [0.05, 0.08, 0.1]);
      const f = [choisir(rnd, [0.3, 0.4, 0.5]), choisir(rnd, [0.4, 0.5]), choisir(rnd, [0.3, 0.4])].map((x) => Math.round(I * x));
      const flux = [-I, ...f];
      return { enonce: `Projet fictif : investissement de ${eur(I)} aujourd'hui, puis flux de ${f.map(eur).join(", ")} les trois années suivantes. Quelle est la VAN au taux de ${r * 100} % ?`, reponse: van(flux, r), unite: "€",
        etapes: [`VAN = −${I} + ${f.map((x, k) => `${x} ÷ ${1 + r}^${k + 1}`).join(" + ")}`, `≈ ${Math.round(van(flux, r) * 100) / 100} €`], formule: "FL-05" };
    },
  },
  {
    id: "ratio", titre: "Ratio de liquidité", niveau: "Débutant",
    generer(rnd) {
      const ac = choisir(rnd, [30000, 45000, 60000]), pc = choisir(rnd, [20000, 30000, 40000]);
      return { enonce: `Une entreprise fictive a ${eur(ac)} d'actif courant et ${eur(pc)} de passif courant. Quel est son ratio de liquidité (arrondi à 2 décimales) ?`, reponse: ac / pc, unite: "",
        etapes: [`Liquidité = ${ac} ÷ ${pc}`, `≈ ${Math.round((ac / pc) * 100) / 100}`], formule: "FL-08" };
    },
  },
];

export function genererExercice(modeleId, graine) {
  const m = MODELES.find((x) => x.id === modeleId);
  if (!m) return null;
  return { modele: m.id, titre: m.titre, niveau: m.niveau, graine, ...m.generer(alea(graine)) };
}

/** Correction déterministe : tolérance de 1 centime (ou 0,01 pour un ratio). */
export function corriger(exercice, reponse) {
  if (!ok(reponse)) return { juste: false, message: "Indiquez une réponse numérique." };
  const juste = Math.abs(reponse - exercice.reponse) < 0.011;
  return { juste, attendu: exercice.reponse, ecart: reponse - exercice.reponse };
}
