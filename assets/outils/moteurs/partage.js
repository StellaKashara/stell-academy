// Stell’ A-cademy — moteur « Stell’ Partage » : partager des dépenses communes (couple, colocation,
// vacances entre amis) et trouver le plus petit nombre de virements pour être quittes.
// Module pur : aucune dépendance, aucun envoi.

export const VERSION_MOTEUR = "partage 1.0.0";
export const MAX_PERSONNES = 12;

export const MODES = {
  egal: "Parts égales",
  parts: "Selon un nombre de parts (ex. 2 pour un couple)",
  revenus: "Selon les revenus de chacun",
};

export const FORMULES = {
  "PA-01": { nom: "Part de chacun", formule: "total des dépenses × (poids de la personne ÷ somme des poids)", explication: "Poids = 1 pour tous (parts égales), le nombre de parts, ou le revenu indiqué." },
  "PA-02": { nom: "Solde", formule: "montant déjà payé − part due", explication: "Positif : la personne doit recevoir de l’argent. Négatif : elle doit en rendre." },
  "PA-03": { nom: "Virements", formule: "la personne qui doit le plus paie celle à qui on doit le plus, et ainsi de suite", explication: "Cette méthode donne au plus « nombre de personnes − 1 » virements." },
};

const nb = (x) => (typeof x === "number" ? x : Number(String(x ?? "").replace(/\s/g, "").replace("€", "").replace(",", ".")));
const centimes = (x) => Math.round(x * 100);

/** Répartit un total en centimes selon des poids, sans perdre ni créer de centime. */
export function repartir(totalCentimes, poids) {
  const somme = poids.reduce((s, p) => s + p, 0);
  const brut = poids.map((p) => (totalCentimes * p) / somme);
  const parts = brut.map(Math.floor);
  let reste = totalCentimes - parts.reduce((s, p) => s + p, 0);
  const ordre = brut.map((b, i) => [b - Math.floor(b), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; reste > 0; k = (k + 1) % ordre.length, reste -= 1) parts[ordre[k][1]] += 1;
  return parts;
}

/** Virements pour solder les comptes (montants en centimes). */
export function virements(soldes) {
  const crediteurs = soldes.map((s, i) => ({ i, s })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i);
  const debiteurs = soldes.map((s, i) => ({ i, s: -s })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i);
  const liste = [];
  let c = 0, d = 0;
  while (c < crediteurs.length && d < debiteurs.length) {
    const montant = Math.min(crediteurs[c].s, debiteurs[d].s);
    if (montant > 0) liste.push({ de: debiteurs[d].i, vers: crediteurs[c].i, montant });
    crediteurs[c].s -= montant; debiteurs[d].s -= montant;
    if (crediteurs[c].s === 0) c += 1;
    if (debiteurs[d].s === 0) d += 1;
  }
  return liste;
}

/**
 * @param {{ mode, personnes: [{ nom, paye, part }] }} e
 */
export function calculer(e) {
  const erreurs = [];
  const mode = MODES[e.mode] ? e.mode : "egal";
  const personnes = [];
  (e.personnes || []).slice(0, MAX_PERSONNES).forEach((p, i) => {
    const vide = !String(p.nom || "").trim() && !String(p.paye ?? "").trim() && !String(p.part ?? "").trim();
    if (vide) return;
    const paye = String(p.paye ?? "").trim() === "" ? 0 : nb(p.paye);
    const part = mode === "egal" ? 1 : nb(p.part);
    if (!(paye >= 0 && paye <= 10000000)) erreurs.push({ champ: `personnes.${i}.paye`, message: "Montant payé : 0 € ou plus." });
    if (mode !== "egal" && !(part > 0 && part <= 10000000)) {
      erreurs.push({ champ: `personnes.${i}.part`, message: mode === "revenus" ? "Indiquez le revenu (plus de 0 €)." : "Indiquez un nombre de parts (plus de 0)." });
    }
    personnes.push({ nom: String(p.nom || "").trim().slice(0, 40) || `Personne ${i + 1}`, paye, part });
  });
  if (personnes.length < 2) erreurs.push({ champ: "personnes", message: "Ajoutez au moins deux personnes." });
  const noms = personnes.map((p) => p.nom.toLowerCase());
  if (new Set(noms).size !== noms.length) erreurs.push({ champ: "personnes", message: "Donnez un nom différent à chaque personne." });
  if (erreurs.length) return { ok: false, erreurs };

  const payes = personnes.map((p) => centimes(p.paye));
  const total = payes.reduce((s, x) => s + x, 0);
  if (total === 0) return { ok: false, erreurs: [{ champ: "personnes", message: "Indiquez ce que chacun a déjà payé." }] };
  const dues = repartir(total, personnes.map((p) => p.part));
  const soldes = payes.map((p, i) => p - dues[i]);
  const liste = virements(soldes);
  return {
    ok: true,
    formulaIds: ["PA-01", "PA-02", "PA-03"],
    output: {
      mode, total: total / 100,
      personnes: personnes.map((p, i) => ({ nom: p.nom, paye: payes[i] / 100, due: dues[i] / 100, solde: soldes[i] / 100, pourcent: dues[i] / total })),
      virements: liste.map((v) => ({ de: personnes[v.de].nom, vers: personnes[v.vers].nom, montant: v.montant / 100 })),
      quittes: liste.length === 0,
    },
  };
}
