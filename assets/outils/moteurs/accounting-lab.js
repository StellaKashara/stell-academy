// Stell’ A-cademy — moteur « Stell’ Accounting Lab » : écritures comptables sur des cas FICTIFS. Spécification interne G5.
// Cas fermés uniquement : aucune importation de données réelles, aucun dossier comptable pour des tiers.
// Les comptes et solutions sont À FAIRE VALIDER par un professionnel habilité avant publication.

export const VERSION_MOTEUR = "accounting-lab 1.0.0";

/** Extrait simplifié du plan comptable minimum normalisé (PCMN) belge, à usage pédagogique. */
export const COMPTES = {
  "100": { nom: "Capital souscrit", classe: 1, nature: "passif" },
  "24": { nom: "Mobilier et matériel roulant", classe: 2, nature: "actif" },
  "2409": { nom: "Amortissements actés sur mobilier et matériel roulant", classe: 2, nature: "actif-correction" },
  "34": { nom: "Marchandises", classe: 3, nature: "actif" },
  "400": { nom: "Clients", classe: 4, nature: "actif" },
  "411": { nom: "TVA à récupérer", classe: 4, nature: "actif" },
  "440": { nom: "Fournisseurs", classe: 4, nature: "passif" },
  "451": { nom: "TVA à payer", classe: 4, nature: "passif" },
  "550": { nom: "Établissements de crédit : comptes courants", classe: 5, nature: "actif" },
  "570": { nom: "Caisses-espèces", classe: 5, nature: "actif" },
  "604": { nom: "Achats de marchandises", classe: 6, nature: "charge" },
  "61": { nom: "Services et biens divers", classe: 6, nature: "charge" },
  "630": { nom: "Dotations aux amortissements", classe: 6, nature: "charge" },
  "700": { nom: "Ventes et prestations de services", classe: 7, nature: "produit" },
};

export const FORMULES = {
  "AL-01": { nom: "Partie double", formule: "Σ débits = Σ crédits", explication: "Chaque écriture est équilibrée : le total au débit est égal au total au crédit." },
  "AL-02": { nom: "Solde d'un compte", formule: "Solde = Σ débits − Σ crédits", explication: "Solde positif : solde débiteur ; négatif : solde créditeur." },
  "AL-03": { nom: "Résultat (fictif)", formule: "Résultat = produits (classe 7) − charges (classe 6)", explication: "Calculé sur les seules écritures validées pendant la séance." },
};

const ok = (x) => typeof x === "number" && Number.isFinite(x);
const r2 = (x) => Math.round(x * 100) / 100 || 0; // évite « −0 »

/**
 * Exercices fictifs. Taux de TVA HYPOTHÉTIQUE de 21 % utilisé uniquement à titre d'exemple.
 * solution : [{ compte, debit?, credit? }]
 */
export const EXERCICES = [
  { id: "apport", niveau: "Débutant", theme: "Constitution", enonce: "L'entreprise fictive Bougies Lumière dépose un apport en capital de 10 000 € sur son compte bancaire.",
    solution: [{ compte: "550", debit: 10000 }, { compte: "100", credit: 10000 }],
    indices: ["La banque augmente : c'est un compte d'actif qui augmente.", "L'apport des propriétaires va au capital (classe 1)."],
    explication: "La banque (550, actif) augmente au débit ; le capital (100, passif) augmente au crédit." },
  { id: "achat", niveau: "Débutant", theme: "Achats et TVA", enonce: "Bougies Lumière achète à crédit des marchandises pour 1 000 € HT, avec une TVA hypothétique de 21 %.",
    solution: [{ compte: "604", debit: 1000 }, { compte: "411", debit: 210 }, { compte: "440", credit: 1210 }],
    indices: ["Trois comptes : l'achat, la TVA récupérable et la dette envers le fournisseur.", "Le fournisseur attend 1 000 + 210 = 1 210 €."],
    explication: "Achats de marchandises (604) au débit pour le HT, TVA à récupérer (411) au débit, Fournisseurs (440) au crédit pour le TVAC." },
  { id: "vente", niveau: "Débutant", theme: "Ventes et TVA", enonce: "Bougies Lumière vend à crédit pour 2 000 € HT, avec une TVA hypothétique de 21 %.",
    solution: [{ compte: "400", debit: 2420 }, { compte: "700", credit: 2000 }, { compte: "451", credit: 420 }],
    indices: ["Le client doit le montant TVAC.", "La TVA facturée est une dette envers l'État : TVA à payer."],
    explication: "Clients (400) au débit pour le TVAC, Ventes (700) au crédit pour le HT, TVA à payer (451) au crédit." },
  { id: "paiement", niveau: "Débutant", theme: "Trésorerie", enonce: "Bougies Lumière paie son fournisseur 1 210 € par virement.",
    solution: [{ compte: "440", debit: 1210 }, { compte: "550", credit: 1210 }],
    indices: ["La dette envers le fournisseur disparaît.", "L'argent sort de la banque."],
    explication: "La dette (440) diminue au débit ; la banque (550) diminue au crédit." },
  { id: "encaissement", niveau: "Débutant", theme: "Trésorerie", enonce: "Un client de Bougies Lumière paie sa facture de 2 420 € par virement.",
    solution: [{ compte: "550", debit: 2420 }, { compte: "400", credit: 2420 }],
    indices: ["La banque augmente.", "La créance sur le client disparaît."],
    explication: "Banque (550) au débit ; Clients (400) au crédit." },
  { id: "loyer", niveau: "Intermédiaire", theme: "Charges", enonce: "Bougies Lumière paie par banque un loyer de 800 € (sans TVA dans cet exemple fictif).",
    solution: [{ compte: "61", debit: 800 }, { compte: "550", credit: 800 }],
    indices: ["Un loyer est un service : classe 6.", "Services et biens divers."],
    explication: "Services et biens divers (61) au débit ; banque (550) au crédit." },
  { id: "investissement", niveau: "Intermédiaire", theme: "Immobilisations", enonce: "Bougies Lumière achète un véhicule utilitaire de 15 000 € HT, TVA hypothétique de 21 %, payé par banque.",
    solution: [{ compte: "24", debit: 15000 }, { compte: "411", debit: 3150 }, { compte: "550", credit: 18150 }],
    indices: ["Le véhicule reste plusieurs années dans l'entreprise : c'est une immobilisation (classe 2).", "Mobilier et matériel roulant."],
    explication: "Mobilier et matériel roulant (24) au débit pour le HT ; TVA à récupérer (411) au débit ; banque (550) au crédit pour le TVAC. Dans la réalité, la récupération de la TVA sur un véhicule obéit à des règles particulières : à vérifier avec un professionnel." },
  { id: "amortissement", niveau: "Avancé", theme: "Clôture fictive", enonce: "À la clôture de l'exercice fictif, on acte un amortissement de 3 000 € sur le véhicule.",
    solution: [{ compte: "630", debit: 3000 }, { compte: "2409", credit: 3000 }],
    indices: ["La dotation est une charge (classe 6).", "Les amortissements actés se notent dans un sous-compte de la classe 2, au crédit."],
    explication: "Dotations aux amortissements (630) au débit ; amortissements actés (2409) au crédit." },
];

/**
 * Vérifie une écriture saisie.
 * lignes : [{ compte, debit, credit }] (montants ≥ 0, une seule colonne remplie par ligne)
 */
export function verifier(exerciceId, lignes) {
  const ex = EXERCICES.find((x) => x.id === exerciceId);
  const erreurs = [];
  const saisies = (lignes || []).filter((l) => l.compte || ok(l.debit) || ok(l.credit));
  if (!saisies.length) return { valide: false, equilibree: false, erreurs: ["Ajoutez au moins une ligne."] };
  saisies.forEach((l, i) => {
    if (!COMPTES[l.compte]) erreurs.push(`Ligne ${i + 1} : choisissez un compte.`);
    const d = ok(l.debit) ? l.debit : 0, c = ok(l.credit) ? l.credit : 0;
    if (d < 0 || c < 0) erreurs.push(`Ligne ${i + 1} : les montants ne peuvent pas être négatifs.`);
    if (d > 0 && c > 0) erreurs.push(`Ligne ${i + 1} : un montant au débit OU au crédit, pas les deux.`);
    if (d === 0 && c === 0) erreurs.push(`Ligne ${i + 1} : indiquez un montant.`);
  });
  const totalD = r2(saisies.reduce((s, l) => s + (ok(l.debit) ? l.debit : 0), 0));
  const totalC = r2(saisies.reduce((s, l) => s + (ok(l.credit) ? l.credit : 0), 0));
  const equilibree = Math.abs(totalD - totalC) < 0.005;
  if (!equilibree) erreurs.push(`L'écriture n'est pas équilibrée : ${totalD} au débit, ${totalC} au crédit.`);
  if (erreurs.length || !ex) return { valide: false, equilibree, totalD, totalC, erreurs };

  // Comparaison avec la solution (ordre indifférent ; lignes d'un même compte et d'un même côté additionnées)
  const agreger = (ls) => {
    const m = new Map();
    for (const l of ls) {
      for (const sens of ["debit", "credit"]) {
        if (ok(l[sens]) && l[sens] > 0) {
          const k = `${l.compte}|${sens}`;
          m.set(k, r2((m.get(k) || 0) + l[sens]));
        }
      }
    }
    return m;
  };
  const att = agreger(ex.solution), sai = agreger(saisies);
  const remarques = [];
  for (const [k, v] of att) {
    const [compte, sens] = k.split("|");
    const autre = `${compte}|${sens === "debit" ? "credit" : "debit"}`;
    if (sai.has(k)) {
      if (Math.abs(sai.get(k) - v) >= 0.005) remarques.push(`Le montant du compte ${compte} (${COMPTES[compte].nom}) n'est pas correct.`);
    } else if (sai.has(autre)) remarques.push(`Le compte ${compte} (${COMPTES[compte].nom}) est du mauvais côté.`);
    else remarques.push(`Il manque un compte : pensez à la classe ${COMPTES[compte].classe}.`);
  }
  for (const k of sai.keys()) {
    const [compte, sens] = k.split("|");
    const autre = `${compte}|${sens === "debit" ? "credit" : "debit"}`;
    if (!att.has(k) && !att.has(autre)) remarques.push(`Le compte ${compte} (${COMPTES[compte].nom}) n'intervient pas dans cette opération.`);
  }
  return { valide: remarques.length === 0, equilibree, totalD, totalC, erreurs: remarques, explication: remarques.length === 0 ? ex.explication : null };
}

/** Journal, grand livre, balance et résultat fictif à partir des écritures validées pendant la séance. */
export function syntheses(ecritures) {
  const journal = ecritures.map((e, k) => ({ numero: k + 1, libelle: e.libelle, lignes: e.lignes }));
  const comptes = new Map();
  for (const e of ecritures) {
    for (const l of e.lignes) {
      const c = comptes.get(l.compte) || { compte: l.compte, nom: COMPTES[l.compte].nom, debit: 0, credit: 0 };
      c.debit = r2(c.debit + (ok(l.debit) ? l.debit : 0));
      c.credit = r2(c.credit + (ok(l.credit) ? l.credit : 0));
      comptes.set(l.compte, c);
    }
  }
  const balance = [...comptes.values()].sort((a, b) => a.compte.localeCompare(b.compte)).map((c) => ({ ...c, solde: r2(c.debit - c.credit) }));
  const totalDebit = r2(balance.reduce((s, c) => s + c.debit, 0));
  const totalCredit = r2(balance.reduce((s, c) => s + c.credit, 0));
  const produits = r2(-balance.filter((c) => COMPTES[c.compte].classe === 7).reduce((s, c) => s + c.solde, 0));
  const charges = r2(balance.filter((c) => COMPTES[c.compte].classe === 6).reduce((s, c) => s + c.solde, 0));
  return { journal, balance, totalDebit, totalCredit, equilibree: Math.abs(totalDebit - totalCredit) < 0.005, produits, charges, resultat: r2(produits - charges) };
}
