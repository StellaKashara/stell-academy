// Stell’ A-cademy — moteur « Stell’ Salary » (D4) : du brut au net, estimation pédagogique.
// Ni fiche de paie, ni calcul du précompte professionnel réel : les retenues sont des hypothèses (repères à valider).

export const VERSION_MOTEUR = "salary 1.0.0";
export const MAX_HYPOTHESES = 3;
export const PROFILS = { employe: "Salarié (employé)", etudiant: "Étudiant (contingent d’heures)", dirigeant: "Dirigeant d’entreprise (rémunération)" };

export const REPERES = {
  version: "BE-SALAIRE-2026.1", verifieLe: "2026-12-01", revueAvant: "2027-06-30", valide: false,
  profils: {
    employe: { onssPersonnel: 0.1307, patronal: 0.25, note: "Cotisation personnelle de 13,07 % (réduite pour les bas salaires par le bonus à l’emploi, non simulé) ; charges patronales d’environ 25 % (secteur privé marchand, réductions non comprises)." },
    etudiant: { onssPersonnel: 0.0271, patronal: 0.0542, note: "Cotisation de solidarité : 2,71 % à charge de l’étudiant et 5,42 % à charge de l’employeur, dans la limite du contingent de 650 heures par an." },
    dirigeant: { onssPersonnel: 0, patronal: 0, note: "Un dirigeant de société est en principe indépendant : pas de cotisation ONSS sur sa rémunération, mais des cotisations sociales d’indépendant (voir Stell’ Social)." },
  },
  sources: [
    { titre: "ONSS — Quels sont les types de cotisations ?", url: "https://www.socialsecurity.be/site_fr/employer/infos/employers_nsso/which-contributions.htm" },
    { titre: "ONSS — Instructions administratives : bonus à l’emploi", url: "https://www.socialsecurity.be/employer/instructions/dmfa/fr/latest/instructions/deductions/workers_reductions/workbonus.html" },
    { titre: "ONSS — Instructions administratives : étudiants", url: "https://www.socialsecurity.be/employer/instructions/dmfa/fr/latest/instructions/special_contributions/students.html" },
    { titre: "SPF Finances — Tax-Calc (estimation officielle de l’impôt)", url: "https://finances.belgium.be/fr/E-services/Tax-calc" },
  ],
};

export const FORMULES = {
  "SA-01": { nom: "Cotisations personnelles", formule: "ONSS = brut × taux personnel", explication: "Repère salarié : 13,07 % ; étudiant : 2,71 %." },
  "SA-02": { nom: "Précompte (hypothèse)", formule: "Précompte = (brut − ONSS + avantages imposables) × taux hypothétique", explication: "Le vrai précompte suit un barème officiel et votre situation familiale : ici, c’est un taux que vous choisissez." },
  "SA-03": { nom: "Net", formule: "Net = brut − ONSS − précompte − autres retenues + éléments nets", explication: "Exemple : 3 000 € brut − 600 € de retenues = 2 400 € net." },
  "SA-04": { nom: "Coût employeur", formule: "Coût = brut + charges patronales + avantages à charge de l’employeur", explication: "Exemple : 3 000 € + 600 € de charges = 3 600 €." },
  "SA-05": { nom: "Du net au brut", formule: "Brut tel que net(brut) = net visé, trouvé par essais successifs", explication: "Possible car le net augmente toujours avec le brut dans ce modèle simplifié." },
};

const fini = (x) => typeof x === "number" && Number.isFinite(x);
const frac = (x) => fini(x) && x >= 0 && x < 1;
export function reperesDisponibles(aujourdhui) { return !!aujourdhui && aujourdhui <= REPERES.revueAvant; }

/** Calcul mensuel pour un brut donné. h : { onss, precompte, autresRetenues, elementsNets, avantagesImposables, patronal, avantagesEmployeur } */
export function netDepuisBrut(brut, h) {
  const onss = brut * h.onss;
  const imposable = brut - onss + (h.avantagesImposables || 0);
  const precompte = Math.max(0, imposable) * h.precompte;
  const net = brut - onss - precompte - (h.autresRetenues || 0) + (h.elementsNets || 0);
  const charges = brut * h.patronal;
  return { brut, onss, imposable, precompte, net, charges, coutEmployeur: brut + charges + (h.avantagesEmployeur || 0) };
}

/** Inversion par dichotomie (fonction croissante). Renvoie null si le net visé est inatteignable. */
export function brutDepuisNet(netVise, h) {
  const pente = (1 - h.onss) * (1 - h.precompte);
  if (pente <= 0) return null;
  let bas = 0, haut = Math.max(1, (netVise + (h.autresRetenues || 0)) / pente * 2 + 1000);
  if (netDepuisBrut(bas, h).net > netVise) return null; // net visé plus bas que le net à brut nul
  for (let k = 0; k < 200; k++) {
    const m = (bas + haut) / 2;
    if (netDepuisBrut(m, h).net < netVise) bas = m; else haut = m;
  }
  return (bas + haut) / 2;
}

/**
 * Hypothèse : { nom, profil, sens:'brut'|'net', montant, fraction (temps de travail), onss, precompte, autresRetenues, elementsNets, avantagesImposables, patronal, avantagesEmployeur }
 */
export function calculer(e) {
  const erreurs = [];
  const hs = e.hypotheses || [];
  if (!hs.length) erreurs.push({ champ: "hypotheses", message: "Ajoutez au moins une hypothèse." });
  if (hs.length > MAX_HYPOTHESES) erreurs.push({ champ: "hypotheses", message: `${MAX_HYPOTHESES} hypothèses maximum.` });
  hs.forEach((h, i) => {
    const err = (c, m) => erreurs.push({ champ: `hypotheses.${i}.${c}`, message: m });
    if (!PROFILS[h.profil]) err("profil", "Choisissez un profil.");
    if (h.sens !== "brut" && h.sens !== "net") err("sens", "Choisissez brut ou net.");
    if (!fini(h.montant) || h.montant <= 0) err("montant", "Montant supérieur à 0.");
    if (!fini(h.fraction) || h.fraction <= 0 || h.fraction > 1) err("fraction", "Temps de travail entre 1 et 100 %.");
    for (const k of ["onss", "precompte"]) if (!frac(h[k])) err(k, "Taux entre 0 et 99 %.");
    if (!fini(h.patronal) || h.patronal < 0 || h.patronal > 1) err("patronal", "Taux entre 0 et 100 %.");
    for (const k of ["autresRetenues", "elementsNets", "avantagesImposables", "avantagesEmployeur"]) if (h[k] != null && (!fini(h[k]) || h[k] < 0)) err(k, "Montant positif (0 accepté).");
  });
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };

  const res = hs.map((h, i) => {
    let brut = h.sens === "brut" ? h.montant * h.fraction : brutDepuisNet(h.montant, h);
    const nom = (h.nom && String(h.nom).trim()) || `Hypothèse ${i + 1}`;
    if (brut == null) return { nom, profil: h.profil, sens: h.sens, impossible: true };
    const m = netDepuisBrut(brut, h);
    return { nom, profil: h.profil, sens: h.sens, impossible: false, ...m, annuel: { brut: m.brut * 12, net: m.net * 12, coutEmployeur: m.coutEmployeur * 12 }, partNet: m.net / m.coutEmployeur };
  });
  const warnings = [];
  if (res.some((x) => x.impossible)) warnings.push("Un net visé n’est pas atteignable avec ces retenues (par exemple s’il est inférieur aux éléments nets ajoutés).");
  if (hs.some((h) => h.profil === "dirigeant")) warnings.push("Dirigeant : sa rémunération n’est pas soumise à l’ONSS ; ses cotisations sociales d’indépendant sont à estimer avec Stell’ Social.");
  if (hs.some((h) => h.profil === "etudiant")) warnings.push("Étudiant : taux réduit seulement dans la limite du contingent d’heures ; au-delà, cotisations ordinaires.");
  warnings.push("Le 13e mois, le pécule de vacances et le bonus à l’emploi ont leurs propres règles : ils ne sont pas simulés.");
  return {
    ok: true, engineVersion: VERSION_MOTEUR, ruleVersion: REPERES.version,
    output: { hypotheses: res },
    assumptions: [
      "Tous les taux sont des hypothèses : les repères proposés sont généraux et ne remplacent pas un calcul de paie.",
      "Le précompte est simulé par un taux unique sur le revenu imposable, et non par le barème officiel.",
      "Montants mensuels ; l’annuel = mensuel × 12 (sans 13e mois ni pécule).",
      "Temps partiel : le brut temps plein est multiplié par le temps de travail.",
    ],
    formulaIds: ["SA-01", "SA-02", "SA-03", "SA-04", ...(hs.some((h) => h.sens === "net") ? ["SA-05"] : [])],
    warnings, etapes: [],
  };
}
