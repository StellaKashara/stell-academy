// Stell’ A-cademy — moteur « Stell’ Dividend » (D5) : dividendes et rémunération, sur cas fictifs prédéfinis uniquement.
// Aucune saisie de comptes réels, aucune recommandation, aucune présomption d'éligibilité ni de distribution autorisée.

export const VERSION_MOTEUR = "dividend 1.0.0";

export const CAS = [
  { id: "petit", titre: "Société fictive « Atelier Lumen »", montant: 10000, texte: "Une petite société fictive dispose de 10 000 € de bénéfice qu’elle pourrait attribuer à son dirigeant." },
  { id: "moyen", titre: "Société fictive « Studio Orion »", montant: 50000, texte: "Une société fictive dispose de 50 000 € avant toute attribution au dirigeant." },
  { id: "grand", titre: "Société fictive « Maison Céleste »", montant: 100000, texte: "Une société fictive dispose de 100 000 € avant toute attribution au dirigeant." },
];

/** Repères de taux (à valider ; plusieurs ont changé en 2026). */
export const REGIMES = {
  version: "BE-DIV-2026.1", verifieLe: "2026-12-01", revueAvant: "2027-03-31", valide: false,
  ordinaire: { libelle: "Dividende ordinaire", precompte: 0.3, note: "Repère : précompte mobilier de 30 %." },
  vvprbis: { libelle: "Dividende VVPR-bis", precompte: 0.18, note: "Repère : taux réduit, porté de 15 % à 18 % pour les dividendes payés à partir du 1er juillet 2026 (à partir du 3e exercice suivant l’apport). Conditions strictes (apport en numéraire, PME, nouvelles actions…) non vérifiées." },
  liquidation: { libelle: "Réserve de liquidation", cotisation: 0.1, precompte: 0.098, note: "Repère : cotisation distincte de 10 % à la constitution de la réserve, puis précompte réduit après la période d’attente (9,8 % pour les réserves constituées à partir de 2026). Conditions non vérifiées." },
  sources: [], // référence officielle (loi-programme 2026, Moniteur belge) à fournir par l'expert avant publication
};

export const FORMULES = {
  "DV-01": { nom: "Dividende net", formule: "Net = montant distribué × (1 − taux de précompte)", explication: "Exemple fictif : 1 000 € à 30 % → 700 €." },
  "DV-02": { nom: "Impôt de la société d’abord", formule: "Distribuable = bénéfice × (1 − taux d’impôt des sociétés hypothétique)", explication: "Un dividende vient d’un bénéfice déjà imposé dans la société : ce sont deux impôts distincts." },
  "DV-03": { nom: "Réserve de liquidation", formule: "Net = bénéfice après impôt × (1 − cotisation distincte) × (1 − précompte réduit)", explication: "La cotisation est payée par la société à la constitution ; le précompte, à la distribution." },
  "DV-04": { nom: "Rémunération (cas fictif)", formule: "Net = rémunération − cotisations sociales − impôt, avec impôt = (rémunération − cotisations) × taux hypothétique", explication: "Une rémunération est en principe une charge pour la société, mais elle est soumise aux cotisations et à l’impôt des personnes physiques." },
};

const fini = (x) => typeof x === "number" && Number.isFinite(x);
const frac = (x) => fini(x) && x >= 0 && x < 1;
export function reperesDisponibles(aujourdhui) { return !!aujourdhui && aujourdhui <= REGIMES.revueAvant; }

/** Dividende net simple : montant × (1 − taux). */
export function dividendeNet(montant, taux) { return montant * (1 - taux); }

/**
 * e : { cas (id prédéfini), taux: { isoc, ordinaire, vvprbis, cotisationLiquidation, liquidation, social, ipp }, aujourdhui }
 * Tous les taux sont des hypothèses du cas fictif (fractions).
 */
export function calculer(e) {
  const erreurs = [];
  const cas = CAS.find((c) => c.id === e.cas);
  if (!cas) erreurs.push({ champ: "cas", message: "Choisissez un cas fictif." });
  const t = e.taux || {};
  for (const k of ["isoc", "ordinaire", "vvprbis", "cotisationLiquidation", "liquidation", "social", "ipp"]) if (!frac(t[k])) erreurs.push({ champ: k, message: "Taux entre 0 et 99 %." });
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const B = cas.montant;
  const isoc = B * t.isoc, apresIsoc = B - isoc;
  const voie = (nom, impotSociete, autreSociete, precompteOuSocial, impotPersonne, net, note) => ({ nom, impotSociete, autreSociete, precompteOuSocial, impotPersonne, net, partNet: net / B, note });
  const ord = voie("Dividende ordinaire", isoc, 0, apresIsoc * t.ordinaire, 0, dividendeNet(apresIsoc, t.ordinaire), REGIMES.ordinaire.libelle);
  const vvpr = voie("Dividende VVPR-bis", isoc, 0, apresIsoc * t.vvprbis, 0, dividendeNet(apresIsoc, t.vvprbis), REGIMES.vvprbis.libelle);
  const cot = apresIsoc * t.cotisationLiquidation, res = apresIsoc - cot;
  const liq = voie("Réserve de liquidation", isoc, cot, res * t.liquidation, 0, dividendeNet(res, t.liquidation), REGIMES.liquidation.libelle);
  const social = B * t.social, ipp = (B - social) * t.ipp;
  const rem = voie("Rémunération", 0, 0, social, ipp, B - social - ipp, "Rémunération du dirigeant");
  const voies = [rem, ord, vvpr, liq];
  return {
    ok: true, engineVersion: VERSION_MOTEUR, ruleVersion: REGIMES.version,
    output: { cas, voies },
    assumptions: [
      "Cas fictifs prédéfinis : aucun montant réel ne peut être saisi.",
      "Tous les taux sont des hypothèses du cas fictif (les repères proposés sont à valider).",
      "L’outil ne vérifie aucune condition : distribution autorisée par le droit des sociétés, conditions VVPR-bis ou réserve de liquidation, taux réduit d’impôt des sociétés, cotisations minimales, frais professionnels…",
      "Rémunération : cotisations sociales et impôt simplifiés par deux taux ; les avantages de pension, de protection sociale et les effets sur la société ne sont pas comparés.",
    ],
    formulaIds: ["DV-01", "DV-02", "DV-03", "DV-04"],
    warnings: ["Comparaison chiffrée sur un cas fictif : elle ne dit pas quelle solution choisir. Ce choix relève d’un expert-comptable ou d’un conseiller fiscal certifié ITAA."],
    etapes: [
      { formule: "DV-02", calcul: `${B} × (1 − ${pc(t.isoc)}) = ${arr(apresIsoc)} €` },
      { formule: "DV-01", calcul: `${arr(apresIsoc)} × (1 − ${pc(t.ordinaire)}) = ${arr(ord.net)} €` },
      { formule: "DV-04", calcul: `${B} − ${arr(social)} − ${arr(ipp)} = ${arr(rem.net)} €` },
    ],
  };
}
const arr = (x) => String(Math.round(x * 100) / 100).replace(".", ",");
const pc = (x) => `${arr(x * 100)} %`;
