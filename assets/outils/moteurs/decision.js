// Stell’ A-cademy — moteur « Stell’ Decision » (matrice de décision pondérée). Spécification interne H9.
// Classement mathématique selon VOS critères et VOS notes : ce n'est pas une recommandation.

export const VERSION_MOTEUR = "decision 1.0.0";
export const MAX_OPTIONS = 10;
export const MAX_CRITERES = 12;

export const FORMULES = {
  "DE-01": { nom: "Note normalisée", formule: "n = (note − min) ÷ (max − min)", explication: "Chaque note est ramenée entre 0 et 1 selon l'échelle du critère. Pour un critère à minimiser (prix, délai…), on inverse : n = (max − note) ÷ (max − min)." },
  "DE-02": { nom: "Score pondéré", formule: "Score = Σ (poids × n) ÷ Σ poids × 10", explication: "Moyenne des notes normalisées pondérée par l'importance de chaque critère, affichée sur 10." },
  "DE-03": { nom: "Sensibilité", formule: "Classement si le poids d'un critère est doublé ou mis à zéro", explication: "Montre si le classement dépend fortement d'un seul critère." },
};

const HYPOTHESES = [
  "Les critères, les poids et les notes sont choisis par vous.",
  "Le classement est un calcul : il ne tient pas compte de ce qui n'a pas été noté.",
];

const ok = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * @param {{ options:string[], criteres:{nom?:string, poids:number, sens:'max'|'min', min:number, max:number}[],
 *   notes:number[][] }} e  notes[option][critere]
 */
export function valider(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  const o = e.options || [], c = e.criteres || [];
  if (o.length < 2) err("options", "Ajoutez au moins deux options à comparer.");
  if (o.length > MAX_OPTIONS) err("options", `Maximum ${MAX_OPTIONS} options.`);
  if (!c.length) err("criteres", "Ajoutez au moins un critère.");
  if (c.length > MAX_CRITERES) err("criteres", `Maximum ${MAX_CRITERES} critères.`);
  c.forEach((k, j) => {
    if (!ok(k.poids) || k.poids < 0) err(`criteres.${j}.poids`, "Poids positif (0 accepté).");
    if (!["max", "min"].includes(k.sens)) err(`criteres.${j}.sens`, "Choisissez le sens.");
    if (!ok(k.min) || !ok(k.max) || k.max <= k.min) err(`criteres.${j}.echelle`, "L'échelle doit aller d'un minimum à un maximum plus grand.");
  });
  if (c.length && c.every((k) => ok(k.poids)) && c.reduce((s, k) => s + k.poids, 0) <= 0) err("criteres", "Au moins un critère doit avoir un poids supérieur à zéro.");
  o.forEach((_, i) => c.forEach((k, j) => {
    const n = e.notes?.[i]?.[j];
    if (!ok(n)) err(`notes.${i}.${j}`, "Note manquante.");
    else if (ok(k.min) && ok(k.max) && (n < k.min || n > k.max)) err(`notes.${i}.${j}`, `Note entre ${k.min} et ${k.max}.`);
  }));
  return erreurs;
}

function scores(e, poids) {
  const total = poids.reduce((s, p) => s + p, 0);
  if (total <= 0) return null;
  return e.options.map((_, i) => {
    const s = e.criteres.reduce((acc, k, j) => {
      const n = e.notes[i][j];
      const norm = k.sens === "min" ? (k.max - n) / (k.max - k.min) : (n - k.min) / (k.max - k.min);
      return acc + poids[j] * norm;
    }, 0);
    return (s / total) * 10;
  });
}

/** Rangs avec égalités (même score → même rang). */
function rangs(sc) {
  const r = sc.map((s) => 1 + sc.filter((t) => t > s + 1e-9).length);
  return r;
}

export function calculer(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const poids = e.criteres.map((k) => k.poids);
  const sc = scores(e, poids);
  const rg = rangs(sc);
  const classement = e.options.map((nom, i) => ({ nom: (nom && String(nom).trim()) || `Option ${i + 1}`, score: sc[i], rang: rg[i] }))
    .sort((a, b) => a.rang - b.rang || a.nom.localeCompare(b.nom));
  const egalites = rg.some((r, i) => rg.indexOf(r) !== i);
  const premier = classement.filter((c) => c.rang === 1).map((c) => c.nom);
  const sensibilite = e.criteres.map((k, j) => {
    const variante = (facteur) => {
      const p = poids.map((w, x) => (x === j ? w * facteur : w));
      const s = scores(e, p);
      if (!s) return null;
      const r = rangs(s);
      return e.options.map((nom, i) => ({ nom: (nom && String(nom).trim()) || `Option ${i + 1}`, rang: r[i] })).filter((x) => x.rang === 1).map((x) => x.nom);
    };
    return { critere: (k.nom && String(k.nom).trim()) || `Critère ${j + 1}`, double: variante(2), zero: variante(0) };
  });
  const warnings = [];
  if (egalites) warnings.push("Certaines options sont à égalité.");
  const instable = sensibilite.filter((s) => (s.double && s.double.join() !== premier.join()) || (s.zero && s.zero.join() !== premier.join()));
  if (instable.length) warnings.push(`Le premier du classement change si l'on modifie le poids de : ${instable.map((s) => s.critere).join(", ")}.`);
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: { classement, egalites, sensibilite, poidsTotal: poids.reduce((s, p) => s + p, 0) },
    assumptions: HYPOTHESES.slice(),
    formulaIds: ["DE-01", "DE-02", "DE-03"],
    warnings,
    etapes: [],
  };
}
